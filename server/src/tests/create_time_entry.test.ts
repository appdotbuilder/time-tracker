import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { tasksTable, timeEntriesTable } from '../db/schema';
import { type CreateTimeEntryInput } from '../schema';
import { createTimeEntry } from '../handlers/create_time_entry';
import { eq } from 'drizzle-orm';

// Test input
const testInput: CreateTimeEntryInput = {
  task_id: 1,
  start_time: new Date('2024-01-15T10:00:00Z'),
  description: 'Working on implementation'
};

describe('createTimeEntry', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should create a time entry', async () => {
    // First create a task
    await db.insert(tasksTable).values({
      title: 'Test Task',
      description: 'A task for testing',
      status: 'pending',
      priority: 'medium'
    }).execute();

    const result = await createTimeEntry(testInput);

    // Basic field validation
    expect(result.task_id).toEqual(1);
    expect(result.start_time).toEqual(testInput.start_time);
    expect(result.end_time).toBeNull();
    expect(result.duration_minutes).toBeNull();
    expect(result.description).toEqual('Working on implementation');
    expect(result.id).toBeDefined();
    expect(result.created_at).toBeInstanceOf(Date);
  });

  it('should save time entry to database', async () => {
    // First create a task
    await db.insert(tasksTable).values({
      title: 'Test Task',
      description: 'A task for testing',
      status: 'pending',
      priority: 'medium'
    }).execute();

    const result = await createTimeEntry(testInput);

    // Query the database to verify the time entry was saved
    const timeEntries = await db.select()
      .from(timeEntriesTable)
      .where(eq(timeEntriesTable.id, result.id))
      .execute();

    expect(timeEntries).toHaveLength(1);
    expect(timeEntries[0].task_id).toEqual(1);
    expect(timeEntries[0].start_time).toEqual(testInput.start_time);
    expect(timeEntries[0].end_time).toBeNull();
    expect(timeEntries[0].duration_minutes).toBeNull();
    expect(timeEntries[0].description).toEqual('Working on implementation');
    expect(timeEntries[0].created_at).toBeInstanceOf(Date);
  });

  it('should create time entry with null description', async () => {
    // First create a task
    await db.insert(tasksTable).values({
      title: 'Test Task',
      description: 'A task for testing',
      status: 'pending',
      priority: 'medium'
    }).execute();

    const inputWithNullDescription: CreateTimeEntryInput = {
      task_id: 1,
      start_time: new Date('2024-01-15T10:00:00Z'),
      description: null
    };

    const result = await createTimeEntry(inputWithNullDescription);

    expect(result.description).toBeNull();
    expect(result.task_id).toEqual(1);
    expect(result.start_time).toEqual(inputWithNullDescription.start_time);
  });

  it('should throw error when task does not exist', async () => {
    // Don't create a task, so task_id 1 won't exist
    const inputWithInvalidTaskId: CreateTimeEntryInput = {
      task_id: 999,
      start_time: new Date('2024-01-15T10:00:00Z'),
      description: 'This should fail'
    };

    await expect(createTimeEntry(inputWithInvalidTaskId))
      .rejects.toThrow(/task with id 999 not found/i);
  });

  it('should handle different start times correctly', async () => {
    // Create a task
    await db.insert(tasksTable).values({
      title: 'Time Test Task',
      description: 'Testing time handling',
      status: 'pending',
      priority: 'high'
    }).execute();

    const pastTime = new Date('2024-01-01T08:30:00Z');
    const inputWithPastTime: CreateTimeEntryInput = {
      task_id: 1,
      start_time: pastTime,
      description: 'Started in the past'
    };

    const result = await createTimeEntry(inputWithPastTime);

    expect(result.start_time).toEqual(pastTime);
    expect(result.end_time).toBeNull();
    expect(result.duration_minutes).toBeNull();

    // Verify it was saved correctly
    const savedEntry = await db.select()
      .from(timeEntriesTable)
      .where(eq(timeEntriesTable.id, result.id))
      .execute();

    expect(savedEntry[0].start_time).toEqual(pastTime);
  });
});