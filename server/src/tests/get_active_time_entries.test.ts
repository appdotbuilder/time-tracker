import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { tasksTable, timeEntriesTable } from '../db/schema';
import { getActiveTimeEntries } from '../handlers/get_active_time_entries';

describe('getActiveTimeEntries', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should return empty array when no active time entries exist', async () => {
    const result = await getActiveTimeEntries();
    
    expect(result).toEqual([]);
  });

  it('should return only active time entries (end_time is null)', async () => {
    // Create a test task first
    const taskResult = await db.insert(tasksTable)
      .values({
        title: 'Test Task',
        description: 'A task for testing',
        status: 'pending',
        priority: 'medium'
      })
      .returning()
      .execute();

    const taskId = taskResult[0].id;

    // Create active time entry (end_time is null)
    const activeEntry = await db.insert(timeEntriesTable)
      .values({
        task_id: taskId,
        start_time: new Date('2024-01-01T09:00:00Z'),
        end_time: null, // Active entry
        duration_minutes: null,
        description: 'Active work session'
      })
      .returning()
      .execute();

    // Create completed time entry (end_time is not null)
    await db.insert(timeEntriesTable)
      .values({
        task_id: taskId,
        start_time: new Date('2024-01-01T08:00:00Z'),
        end_time: new Date('2024-01-01T09:00:00Z'), // Completed entry
        duration_minutes: 60,
        description: 'Completed work session'
      })
      .returning()
      .execute();

    const result = await getActiveTimeEntries();

    // Should only return the active entry
    expect(result).toHaveLength(1);
    expect(result[0].id).toEqual(activeEntry[0].id);
    expect(result[0].task_id).toEqual(taskId);
    expect(result[0].start_time).toEqual(new Date('2024-01-01T09:00:00Z'));
    expect(result[0].end_time).toBeNull();
    expect(result[0].duration_minutes).toBeNull();
    expect(result[0].description).toEqual('Active work session');
    expect(result[0].created_at).toBeInstanceOf(Date);
  });

  it('should return multiple active time entries from different tasks', async () => {
    // Create two test tasks
    const task1Result = await db.insert(tasksTable)
      .values({
        title: 'Task 1',
        description: 'First task',
        status: 'in_progress',
        priority: 'high'
      })
      .returning()
      .execute();

    const task2Result = await db.insert(tasksTable)
      .values({
        title: 'Task 2',
        description: 'Second task',
        status: 'pending',
        priority: 'low'
      })
      .returning()
      .execute();

    const task1Id = task1Result[0].id;
    const task2Id = task2Result[0].id;

    // Create active time entries for both tasks
    const activeEntry1 = await db.insert(timeEntriesTable)
      .values({
        task_id: task1Id,
        start_time: new Date('2024-01-01T09:00:00Z'),
        end_time: null,
        duration_minutes: null,
        description: 'Working on task 1'
      })
      .returning()
      .execute();

    const activeEntry2 = await db.insert(timeEntriesTable)
      .values({
        task_id: task2Id,
        start_time: new Date('2024-01-01T10:00:00Z'),
        end_time: null,
        duration_minutes: null,
        description: 'Working on task 2'
      })
      .returning()
      .execute();

    const result = await getActiveTimeEntries();

    // Should return both active entries
    expect(result).toHaveLength(2);
    
    // Find entries by ID to verify content
    const entry1 = result.find(entry => entry.id === activeEntry1[0].id);
    const entry2 = result.find(entry => entry.id === activeEntry2[0].id);

    expect(entry1).toBeDefined();
    expect(entry1?.task_id).toEqual(task1Id);
    expect(entry1?.end_time).toBeNull();
    expect(entry1?.description).toEqual('Working on task 1');

    expect(entry2).toBeDefined();
    expect(entry2?.task_id).toEqual(task2Id);
    expect(entry2?.end_time).toBeNull();
    expect(entry2?.description).toEqual('Working on task 2');
  });

  it('should only return entries for existing tasks (join constraint)', async () => {
    // Create a test task
    const taskResult = await db.insert(tasksTable)
      .values({
        title: 'Valid Task',
        description: 'A valid task',
        status: 'pending',
        priority: 'medium'
      })
      .returning()
      .execute();

    const validTaskId = taskResult[0].id;

    // Create active time entry for valid task
    await db.insert(timeEntriesTable)
      .values({
        task_id: validTaskId,
        start_time: new Date('2024-01-01T09:00:00Z'),
        end_time: null,
        duration_minutes: null,
        description: 'Valid active entry'
      })
      .returning()
      .execute();

    const result = await getActiveTimeEntries();

    // Should return the entry for the valid task
    expect(result).toHaveLength(1);
    expect(result[0].task_id).toEqual(validTaskId);
    expect(result[0].description).toEqual('Valid active entry');
  });

  it('should handle entries with null description', async () => {
    // Create a test task
    const taskResult = await db.insert(tasksTable)
      .values({
        title: 'Test Task',
        description: 'A task for testing',
        status: 'pending',
        priority: 'medium'
      })
      .returning()
      .execute();

    const taskId = taskResult[0].id;

    // Create active time entry with null description
    await db.insert(timeEntriesTable)
      .values({
        task_id: taskId,
        start_time: new Date('2024-01-01T09:00:00Z'),
        end_time: null,
        duration_minutes: null,
        description: null // Explicitly null description
      })
      .returning()
      .execute();

    const result = await getActiveTimeEntries();

    expect(result).toHaveLength(1);
    expect(result[0].task_id).toEqual(taskId);
    expect(result[0].description).toBeNull();
    expect(result[0].end_time).toBeNull();
  });
});