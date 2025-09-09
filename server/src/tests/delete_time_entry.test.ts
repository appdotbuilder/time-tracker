import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { tasksTable, timeEntriesTable } from '../db/schema';
import { deleteTimeEntry } from '../handlers/delete_time_entry';
import { eq } from 'drizzle-orm';

describe('deleteTimeEntry', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should delete an existing time entry', async () => {
    // Create a task first
    const taskResult = await db.insert(tasksTable)
      .values({
        title: 'Test Task',
        description: 'Task for testing time entry deletion',
        status: 'pending',
        priority: 'medium'
      })
      .returning()
      .execute();

    const taskId = taskResult[0].id;

    // Create a time entry
    const timeEntryResult = await db.insert(timeEntriesTable)
      .values({
        task_id: taskId,
        start_time: new Date('2024-01-01T09:00:00Z'),
        end_time: new Date('2024-01-01T10:00:00Z'),
        duration_minutes: 60,
        description: 'Test time entry'
      })
      .returning()
      .execute();

    const timeEntryId = timeEntryResult[0].id;

    // Verify time entry exists before deletion
    const beforeDeletion = await db.select()
      .from(timeEntriesTable)
      .where(eq(timeEntriesTable.id, timeEntryId))
      .execute();

    expect(beforeDeletion).toHaveLength(1);
    expect(beforeDeletion[0].description).toEqual('Test time entry');

    // Delete the time entry
    await deleteTimeEntry(timeEntryId);

    // Verify time entry no longer exists
    const afterDeletion = await db.select()
      .from(timeEntriesTable)
      .where(eq(timeEntriesTable.id, timeEntryId))
      .execute();

    expect(afterDeletion).toHaveLength(0);
  });

  it('should delete a time entry without end_time (active timer)', async () => {
    // Create a task first
    const taskResult = await db.insert(tasksTable)
      .values({
        title: 'Test Task',
        description: 'Task for testing active time entry deletion',
        status: 'in_progress',
        priority: 'high'
      })
      .returning()
      .execute();

    const taskId = taskResult[0].id;

    // Create an active time entry (no end_time)
    const timeEntryResult = await db.insert(timeEntriesTable)
      .values({
        task_id: taskId,
        start_time: new Date('2024-01-01T09:00:00Z'),
        end_time: null,
        duration_minutes: null,
        description: 'Active time entry'
      })
      .returning()
      .execute();

    const timeEntryId = timeEntryResult[0].id;

    // Verify active time entry exists
    const beforeDeletion = await db.select()
      .from(timeEntriesTable)
      .where(eq(timeEntriesTable.id, timeEntryId))
      .execute();

    expect(beforeDeletion).toHaveLength(1);
    expect(beforeDeletion[0].end_time).toBeNull();
    expect(beforeDeletion[0].duration_minutes).toBeNull();

    // Delete the active time entry
    await deleteTimeEntry(timeEntryId);

    // Verify time entry no longer exists
    const afterDeletion = await db.select()
      .from(timeEntriesTable)
      .where(eq(timeEntriesTable.id, timeEntryId))
      .execute();

    expect(afterDeletion).toHaveLength(0);
  });

  it('should throw error when deleting non-existent time entry', async () => {
    const nonExistentId = 999999;

    // Attempt to delete non-existent time entry
    await expect(deleteTimeEntry(nonExistentId))
      .rejects
      .toThrow(/time entry with id 999999 not found/i);
  });

  it('should not affect other time entries when deleting one', async () => {
    // Create a task first
    const taskResult = await db.insert(tasksTable)
      .values({
        title: 'Test Task',
        description: 'Task with multiple time entries',
        status: 'in_progress',
        priority: 'medium'
      })
      .returning()
      .execute();

    const taskId = taskResult[0].id;

    // Create multiple time entries
    const timeEntry1Result = await db.insert(timeEntriesTable)
      .values({
        task_id: taskId,
        start_time: new Date('2024-01-01T09:00:00Z'),
        end_time: new Date('2024-01-01T10:00:00Z'),
        duration_minutes: 60,
        description: 'First time entry'
      })
      .returning()
      .execute();

    const timeEntry2Result = await db.insert(timeEntriesTable)
      .values({
        task_id: taskId,
        start_time: new Date('2024-01-01T11:00:00Z'),
        end_time: new Date('2024-01-01T12:00:00Z'),
        duration_minutes: 60,
        description: 'Second time entry'
      })
      .returning()
      .execute();

    const timeEntry1Id = timeEntry1Result[0].id;
    const timeEntry2Id = timeEntry2Result[0].id;

    // Verify both time entries exist
    const beforeDeletion = await db.select()
      .from(timeEntriesTable)
      .where(eq(timeEntriesTable.task_id, taskId))
      .execute();

    expect(beforeDeletion).toHaveLength(2);

    // Delete only the first time entry
    await deleteTimeEntry(timeEntry1Id);

    // Verify first time entry is deleted but second remains
    const afterDeletion = await db.select()
      .from(timeEntriesTable)
      .where(eq(timeEntriesTable.task_id, taskId))
      .execute();

    expect(afterDeletion).toHaveLength(1);
    expect(afterDeletion[0].id).toEqual(timeEntry2Id);
    expect(afterDeletion[0].description).toEqual('Second time entry');
  });

  it('should handle deletion with zero id', async () => {
    // Attempt to delete with zero id (should fail)
    await expect(deleteTimeEntry(0))
      .rejects
      .toThrow(/time entry with id 0 not found/i);
  });

  it('should handle deletion with negative id', async () => {
    // Attempt to delete with negative id (should fail)
    await expect(deleteTimeEntry(-1))
      .rejects
      .toThrow(/time entry with id -1 not found/i);
  });
});