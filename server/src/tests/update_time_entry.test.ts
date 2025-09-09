import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { tasksTable, timeEntriesTable } from '../db/schema';
import { type UpdateTimeEntryInput } from '../schema';
import { updateTimeEntry } from '../handlers/update_time_entry';
import { eq } from 'drizzle-orm';

describe('updateTimeEntry', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  // Helper function to create a test task
  const createTestTask = async () => {
    const result = await db.insert(tasksTable)
      .values({
        title: 'Test Task',
        description: 'Task for testing time entries',
        status: 'pending',
        priority: 'medium'
      })
      .returning()
      .execute();
    return result[0];
  };

  // Helper function to create a test time entry
  const createTestTimeEntry = async (taskId: number) => {
    const startTime = new Date('2024-01-15T09:00:00Z');
    const endTime = new Date('2024-01-15T10:30:00Z');
    
    const result = await db.insert(timeEntriesTable)
      .values({
        task_id: taskId,
        start_time: startTime,
        end_time: endTime,
        duration_minutes: 90,
        description: 'Initial work session'
      })
      .returning()
      .execute();
    return result[0];
  };

  it('should update time entry description', async () => {
    const task = await createTestTask();
    const timeEntry = await createTestTimeEntry(task.id);

    const updateInput: UpdateTimeEntryInput = {
      id: timeEntry.id,
      description: 'Updated work session description'
    };

    const result = await updateTimeEntry(updateInput);

    expect(result.id).toEqual(timeEntry.id);
    expect(result.description).toEqual('Updated work session description');
    expect(result.task_id).toEqual(task.id);
    expect(result.start_time).toEqual(timeEntry.start_time);
    expect(result.end_time).toEqual(timeEntry.end_time);
    expect(result.duration_minutes).toEqual(90);
  });

  it('should update start_time and recalculate duration', async () => {
    const task = await createTestTask();
    const timeEntry = await createTestTimeEntry(task.id);

    const newStartTime = new Date('2024-01-15T09:30:00Z');
    const updateInput: UpdateTimeEntryInput = {
      id: timeEntry.id,
      start_time: newStartTime
    };

    const result = await updateTimeEntry(updateInput);

    expect(result.start_time).toEqual(newStartTime);
    expect(result.end_time).toEqual(timeEntry.end_time);
    expect(result.duration_minutes).toEqual(60); // 10:30 - 09:30 = 60 minutes
  });

  it('should update end_time and recalculate duration', async () => {
    const task = await createTestTask();
    const timeEntry = await createTestTimeEntry(task.id);

    const newEndTime = new Date('2024-01-15T11:00:00Z');
    const updateInput: UpdateTimeEntryInput = {
      id: timeEntry.id,
      end_time: newEndTime
    };

    const result = await updateTimeEntry(updateInput);

    expect(result.start_time).toEqual(timeEntry.start_time);
    expect(result.end_time).toEqual(newEndTime);
    expect(result.duration_minutes).toEqual(120); // 11:00 - 09:00 = 120 minutes
  });

  it('should update both start_time and end_time and recalculate duration', async () => {
    const task = await createTestTask();
    const timeEntry = await createTestTimeEntry(task.id);

    const newStartTime = new Date('2024-01-15T14:00:00Z');
    const newEndTime = new Date('2024-01-15T16:15:00Z');
    const updateInput: UpdateTimeEntryInput = {
      id: timeEntry.id,
      start_time: newStartTime,
      end_time: newEndTime
    };

    const result = await updateTimeEntry(updateInput);

    expect(result.start_time).toEqual(newStartTime);
    expect(result.end_time).toEqual(newEndTime);
    expect(result.duration_minutes).toEqual(135); // 16:15 - 14:00 = 135 minutes
  });

  it('should set end_time to null and clear duration for ongoing entries', async () => {
    const task = await createTestTask();
    const timeEntry = await createTestTimeEntry(task.id);

    const updateInput: UpdateTimeEntryInput = {
      id: timeEntry.id,
      end_time: null
    };

    const result = await updateTimeEntry(updateInput);

    expect(result.start_time).toEqual(timeEntry.start_time);
    expect(result.end_time).toBeNull();
    expect(result.duration_minutes).toBeNull();
  });

  it('should update multiple fields at once', async () => {
    const task = await createTestTask();
    const timeEntry = await createTestTimeEntry(task.id);

    const newStartTime = new Date('2024-01-15T08:00:00Z');
    const newEndTime = new Date('2024-01-15T12:00:00Z');
    const updateInput: UpdateTimeEntryInput = {
      id: timeEntry.id,
      start_time: newStartTime,
      end_time: newEndTime,
      description: 'Long morning work session'
    };

    const result = await updateTimeEntry(updateInput);

    expect(result.start_time).toEqual(newStartTime);
    expect(result.end_time).toEqual(newEndTime);
    expect(result.description).toEqual('Long morning work session');
    expect(result.duration_minutes).toEqual(240); // 12:00 - 08:00 = 240 minutes
  });

  it('should save changes to database', async () => {
    const task = await createTestTask();
    const timeEntry = await createTestTimeEntry(task.id);

    const updateInput: UpdateTimeEntryInput = {
      id: timeEntry.id,
      description: 'Database persistence test'
    };

    await updateTimeEntry(updateInput);

    // Verify the change was persisted
    const updatedEntries = await db.select()
      .from(timeEntriesTable)
      .where(eq(timeEntriesTable.id, timeEntry.id))
      .execute();

    expect(updatedEntries).toHaveLength(1);
    expect(updatedEntries[0].description).toEqual('Database persistence test');
  });

  it('should throw error for non-existent time entry', async () => {
    const updateInput: UpdateTimeEntryInput = {
      id: 999999, // Non-existent ID
      description: 'This should fail'
    };

    await expect(updateTimeEntry(updateInput)).rejects.toThrow(/not found/i);
  });

  it('should handle duration calculation correctly for different time zones', async () => {
    const task = await createTestTask();
    const timeEntry = await createTestTimeEntry(task.id);

    // Test with different time zone but same duration
    const newStartTime = new Date('2024-01-15T15:00:00+02:00'); // 13:00 UTC
    const newEndTime = new Date('2024-01-15T17:00:00+02:00');   // 15:00 UTC
    const updateInput: UpdateTimeEntryInput = {
      id: timeEntry.id,
      start_time: newStartTime,
      end_time: newEndTime
    };

    const result = await updateTimeEntry(updateInput);

    expect(result.duration_minutes).toEqual(120); // 2 hours regardless of timezone
  });

  it('should preserve unchanged fields when updating partial data', async () => {
    const task = await createTestTask();
    const timeEntry = await createTestTimeEntry(task.id);

    const updateInput: UpdateTimeEntryInput = {
      id: timeEntry.id,
      description: 'Only description updated'
    };

    const result = await updateTimeEntry(updateInput);

    // Unchanged fields should remain the same
    expect(result.task_id).toEqual(timeEntry.task_id);
    expect(result.start_time).toEqual(timeEntry.start_time);
    expect(result.end_time).toEqual(timeEntry.end_time);
    expect(result.duration_minutes).toEqual(timeEntry.duration_minutes);
    expect(result.created_at).toEqual(timeEntry.created_at);
    
    // Only description should change
    expect(result.description).toEqual('Only description updated');
  });
});