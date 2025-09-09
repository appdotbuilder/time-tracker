import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { tasksTable, timeEntriesTable } from '../db/schema';
import { deleteTask } from '../handlers/delete_task';
import { eq } from 'drizzle-orm';

describe('deleteTask', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should delete an existing task', async () => {
    // Create a test task
    const [task] = await db.insert(tasksTable)
      .values({
        title: 'Test Task',
        description: 'A task for testing deletion',
        status: 'pending',
        priority: 'medium'
      })
      .returning()
      .execute();

    // Verify task exists before deletion
    const tasksBefore = await db.select()
      .from(tasksTable)
      .where(eq(tasksTable.id, task.id))
      .execute();
    expect(tasksBefore).toHaveLength(1);

    // Delete the task
    await deleteTask(task.id);

    // Verify task is deleted
    const tasksAfter = await db.select()
      .from(tasksTable)
      .where(eq(tasksTable.id, task.id))
      .execute();
    expect(tasksAfter).toHaveLength(0);
  });

  it('should cascade delete associated time entries', async () => {
    // Create a test task
    const [task] = await db.insert(tasksTable)
      .values({
        title: 'Test Task with Time Entries',
        description: 'A task with time entries for testing cascade deletion',
        status: 'pending',
        priority: 'medium'
      })
      .returning()
      .execute();

    // Create associated time entries
    const [timeEntry1] = await db.insert(timeEntriesTable)
      .values({
        task_id: task.id,
        start_time: new Date('2024-01-01T10:00:00Z'),
        end_time: new Date('2024-01-01T12:00:00Z'),
        duration_minutes: 120,
        description: 'First time entry'
      })
      .returning()
      .execute();

    const [timeEntry2] = await db.insert(timeEntriesTable)
      .values({
        task_id: task.id,
        start_time: new Date('2024-01-02T14:00:00Z'),
        end_time: new Date('2024-01-02T16:30:00Z'),
        duration_minutes: 150,
        description: 'Second time entry'
      })
      .returning()
      .execute();

    // Verify time entries exist before deletion
    const timeEntriesBefore = await db.select()
      .from(timeEntriesTable)
      .where(eq(timeEntriesTable.task_id, task.id))
      .execute();
    expect(timeEntriesBefore).toHaveLength(2);

    // Delete the task
    await deleteTask(task.id);

    // Verify task is deleted
    const tasksAfter = await db.select()
      .from(tasksTable)
      .where(eq(tasksTable.id, task.id))
      .execute();
    expect(tasksAfter).toHaveLength(0);

    // Verify time entries are cascade deleted
    const timeEntriesAfter = await db.select()
      .from(timeEntriesTable)
      .where(eq(timeEntriesTable.task_id, task.id))
      .execute();
    expect(timeEntriesAfter).toHaveLength(0);
  });

  it('should throw error when deleting non-existent task', async () => {
    const nonExistentId = 99999;

    // Verify task doesn't exist
    const existingTasks = await db.select()
      .from(tasksTable)
      .where(eq(tasksTable.id, nonExistentId))
      .execute();
    expect(existingTasks).toHaveLength(0);

    // Attempt to delete non-existent task should throw error
    await expect(deleteTask(nonExistentId)).rejects.toThrow(/not found/i);
  });

  it('should not affect other tasks when deleting one task', async () => {
    // Create multiple test tasks
    const [task1] = await db.insert(tasksTable)
      .values({
        title: 'Task 1',
        description: 'First task',
        status: 'pending',
        priority: 'high'
      })
      .returning()
      .execute();

    const [task2] = await db.insert(tasksTable)
      .values({
        title: 'Task 2',
        description: 'Second task',
        status: 'in_progress',
        priority: 'low'
      })
      .returning()
      .execute();

    // Create time entries for both tasks
    await db.insert(timeEntriesTable)
      .values({
        task_id: task1.id,
        start_time: new Date('2024-01-01T10:00:00Z'),
        end_time: new Date('2024-01-01T11:00:00Z'),
        duration_minutes: 60,
        description: 'Time entry for task 1'
      })
      .execute();

    await db.insert(timeEntriesTable)
      .values({
        task_id: task2.id,
        start_time: new Date('2024-01-01T12:00:00Z'),
        end_time: new Date('2024-01-01T13:00:00Z'),
        duration_minutes: 60,
        description: 'Time entry for task 2'
      })
      .execute();

    // Delete task1
    await deleteTask(task1.id);

    // Verify task1 is deleted
    const task1After = await db.select()
      .from(tasksTable)
      .where(eq(tasksTable.id, task1.id))
      .execute();
    expect(task1After).toHaveLength(0);

    // Verify task2 still exists
    const task2After = await db.select()
      .from(tasksTable)
      .where(eq(tasksTable.id, task2.id))
      .execute();
    expect(task2After).toHaveLength(1);
    expect(task2After[0].title).toEqual('Task 2');

    // Verify task1's time entries are deleted but task2's remain
    const task1TimeEntries = await db.select()
      .from(timeEntriesTable)
      .where(eq(timeEntriesTable.task_id, task1.id))
      .execute();
    expect(task1TimeEntries).toHaveLength(0);

    const task2TimeEntries = await db.select()
      .from(timeEntriesTable)
      .where(eq(timeEntriesTable.task_id, task2.id))
      .execute();
    expect(task2TimeEntries).toHaveLength(1);
    expect(task2TimeEntries[0].description).toEqual('Time entry for task 2');
  });
});