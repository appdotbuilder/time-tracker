import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { tasksTable, timeEntriesTable } from '../db/schema';
import { type EndTimeEntryInput } from '../schema';
import { endTimeEntry } from '../handlers/end_time_entry';
import { eq } from 'drizzle-orm';

describe('endTimeEntry', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  let taskId: number;
  let activeTimeEntryId: number;
  let endedTimeEntryId: number;

  beforeEach(async () => {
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

    taskId = taskResult[0].id;

    // Create an active time entry (end_time is null)
    const activeEntryResult = await db.insert(timeEntriesTable)
      .values({
        task_id: taskId,
        start_time: new Date('2024-01-01T10:00:00Z'),
        description: 'Working on test task'
      })
      .returning()
      .execute();

    activeTimeEntryId = activeEntryResult[0].id;

    // Create an already ended time entry
    const endedEntryResult = await db.insert(timeEntriesTable)
      .values({
        task_id: taskId,
        start_time: new Date('2024-01-01T08:00:00Z'),
        end_time: new Date('2024-01-01T09:00:00Z'),
        duration_minutes: 60,
        description: 'Already completed work'
      })
      .returning()
      .execute();

    endedTimeEntryId = endedEntryResult[0].id;
  });

  it('should end an active time entry successfully', async () => {
    const endTime = new Date('2024-01-01T12:00:00Z');
    const input: EndTimeEntryInput = {
      id: activeTimeEntryId,
      end_time: endTime
    };

    const result = await endTimeEntry(input);

    // Verify the returned time entry
    expect(result.id).toBe(activeTimeEntryId);
    expect(result.task_id).toBe(taskId);
    expect(result.start_time).toEqual(new Date('2024-01-01T10:00:00Z'));
    expect(result.end_time).toEqual(endTime);
    expect(result.duration_minutes).toBe(120); // 2 hours = 120 minutes
    expect(result.description).toBe('Working on test task');
  });

  it('should save the ended time entry to database', async () => {
    const endTime = new Date('2024-01-01T11:30:00Z');
    const input: EndTimeEntryInput = {
      id: activeTimeEntryId,
      end_time: endTime
    };

    await endTimeEntry(input);

    // Query the database to verify the entry was updated
    const entries = await db.select()
      .from(timeEntriesTable)
      .where(eq(timeEntriesTable.id, activeTimeEntryId))
      .execute();

    expect(entries).toHaveLength(1);
    expect(entries[0].end_time).toEqual(endTime);
    expect(entries[0].duration_minutes).toBe(90); // 1.5 hours = 90 minutes
  });

  it('should calculate duration correctly for different time spans', async () => {
    // Test with a 30-minute duration
    const endTime = new Date('2024-01-01T10:30:00Z');
    const input: EndTimeEntryInput = {
      id: activeTimeEntryId,
      end_time: endTime
    };

    const result = await endTimeEntry(input);

    expect(result.duration_minutes).toBe(30);
  });

  it('should round duration to nearest minute', async () => {
    // Test with 30.5 minutes (30 minutes 30 seconds)
    const endTime = new Date('2024-01-01T10:30:30Z');
    const input: EndTimeEntryInput = {
      id: activeTimeEntryId,
      end_time: endTime
    };

    const result = await endTimeEntry(input);

    expect(result.duration_minutes).toBe(31); // Should round up
  });

  it('should throw error if time entry does not exist', async () => {
    const input: EndTimeEntryInput = {
      id: 99999, // Non-existent ID
      end_time: new Date('2024-01-01T12:00:00Z')
    };

    expect(endTimeEntry(input)).rejects.toThrow(/Time entry with id 99999 not found/i);
  });

  it('should throw error if time entry is already ended', async () => {
    const input: EndTimeEntryInput = {
      id: endedTimeEntryId,
      end_time: new Date('2024-01-01T12:00:00Z')
    };

    expect(endTimeEntry(input)).rejects.toThrow(/Time entry with id .+ is already ended/i);
  });

  it('should handle end time before start time gracefully', async () => {
    // This should result in negative duration
    const endTime = new Date('2024-01-01T09:00:00Z'); // Before start time (10:00)
    const input: EndTimeEntryInput = {
      id: activeTimeEntryId,
      end_time: endTime
    };

    const result = await endTimeEntry(input);

    expect(result.duration_minutes).toBe(-60); // Negative duration
  });
});