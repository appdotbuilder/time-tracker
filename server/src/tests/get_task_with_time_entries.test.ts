import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { tasksTable, timeEntriesTable } from '../db/schema';
import { getTaskWithTimeEntries } from '../handlers/get_task_with_time_entries';

describe('getTaskWithTimeEntries', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should return null for non-existent task', async () => {
    const result = await getTaskWithTimeEntries(999);
    expect(result).toBeNull();
  });

  it('should return task with empty time entries array', async () => {
    // Create a task without time entries
    const taskResults = await db.insert(tasksTable)
      .values({
        title: 'Task without time entries',
        description: 'A simple task',
        status: 'pending',
        priority: 'medium'
      })
      .returning()
      .execute();

    const taskId = taskResults[0].id;
    const result = await getTaskWithTimeEntries(taskId);

    expect(result).not.toBeNull();
    expect(result!.id).toBe(taskId);
    expect(result!.title).toBe('Task without time entries');
    expect(result!.description).toBe('A simple task');
    expect(result!.status).toBe('pending');
    expect(result!.priority).toBe('medium');
    expect(result!.time_entries).toEqual([]);
    expect(result!.total_time_minutes).toBe(0);
    expect(result!.created_at).toBeInstanceOf(Date);
    expect(result!.updated_at).toBeInstanceOf(Date);
  });

  it('should return task with time entries and calculate total time', async () => {
    // Create a task
    const taskResults = await db.insert(tasksTable)
      .values({
        title: 'Task with time tracking',
        description: 'A task with multiple time entries',
        status: 'in_progress',
        priority: 'high',
        due_date: new Date('2024-12-31')
      })
      .returning()
      .execute();

    const taskId = taskResults[0].id;

    // Create time entries with different scenarios
    const startTime1 = new Date('2024-01-15T09:00:00Z');
    const endTime1 = new Date('2024-01-15T10:30:00Z'); // 90 minutes
    
    const startTime2 = new Date('2024-01-15T14:00:00Z');
    const endTime2 = new Date('2024-01-15T15:00:00Z'); // 60 minutes
    
    const startTime3 = new Date('2024-01-16T10:00:00Z');
    // No end time - currently running entry

    await db.insert(timeEntriesTable)
      .values([
        {
          task_id: taskId,
          start_time: startTime1,
          end_time: endTime1,
          duration_minutes: 90,
          description: 'First work session'
        },
        {
          task_id: taskId,
          start_time: startTime2,
          end_time: endTime2,
          duration_minutes: 60,
          description: 'Second work session'
        },
        {
          task_id: taskId,
          start_time: startTime3,
          end_time: null,
          duration_minutes: null,
          description: 'Currently running session'
        }
      ])
      .execute();

    const result = await getTaskWithTimeEntries(taskId);

    expect(result).not.toBeNull();
    expect(result!.id).toBe(taskId);
    expect(result!.title).toBe('Task with time tracking');
    expect(result!.status).toBe('in_progress');
    expect(result!.priority).toBe('high');
    expect(result!.due_date).toEqual(new Date('2024-12-31'));
    expect(result!.time_entries).toHaveLength(3);
    expect(result!.total_time_minutes).toBe(150); // 90 + 60 + 0

    // Verify time entries are included
    const timeEntries = result!.time_entries;
    expect(timeEntries[0].description).toBe('First work session');
    expect(timeEntries[0].duration_minutes).toBe(90);
    expect(timeEntries[0].start_time).toEqual(startTime1);
    expect(timeEntries[0].end_time).toEqual(endTime1);

    expect(timeEntries[1].description).toBe('Second work session');
    expect(timeEntries[1].duration_minutes).toBe(60);

    expect(timeEntries[2].description).toBe('Currently running session');
    expect(timeEntries[2].duration_minutes).toBeNull();
    expect(timeEntries[2].end_time).toBeNull();
  });

  it('should calculate duration when duration_minutes is null but start/end times exist', async () => {
    // Create a task
    const taskResults = await db.insert(tasksTable)
      .values({
        title: 'Task for duration calculation',
        description: null,
        status: 'completed',
        priority: 'low'
      })
      .returning()
      .execute();

    const taskId = taskResults[0].id;

    // Create time entry without duration_minutes but with start/end times
    const startTime = new Date('2024-01-15T09:00:00Z');
    const endTime = new Date('2024-01-15T11:30:00Z'); // 150 minutes (2.5 hours)

    await db.insert(timeEntriesTable)
      .values({
        task_id: taskId,
        start_time: startTime,
        end_time: endTime,
        duration_minutes: null, // Let handler calculate this
        description: 'Work session without duration'
      })
      .execute();

    const result = await getTaskWithTimeEntries(taskId);

    expect(result).not.toBeNull();
    expect(result!.time_entries).toHaveLength(1);
    expect(result!.time_entries[0].duration_minutes).toBe(150);
    expect(result!.total_time_minutes).toBe(150);
  });

  it('should handle task with mixed time entry scenarios', async () => {
    // Create a task
    const taskResults = await db.insert(tasksTable)
      .values({
        title: 'Mixed scenario task',
        description: 'Task with various time entry types',
        status: 'in_progress',
        priority: 'urgent'
      })
      .returning()
      .execute();

    const taskId = taskResults[0].id;

    const now = new Date();
    const hourAgo = new Date(now.getTime() - 60 * 60 * 1000);

    await db.insert(timeEntriesTable)
      .values([
        // Entry with explicit duration
        {
          task_id: taskId,
          start_time: new Date('2024-01-15T09:00:00Z'),
          end_time: new Date('2024-01-15T10:00:00Z'),
          duration_minutes: 60,
          description: 'Explicit duration'
        },
        // Entry without duration but with times (should be calculated)
        {
          task_id: taskId,
          start_time: hourAgo,
          end_time: now,
          duration_minutes: null,
          description: 'Calculated duration'
        },
        // Running entry (no end time, no duration)
        {
          task_id: taskId,
          start_time: new Date(),
          end_time: null,
          duration_minutes: null,
          description: 'Running entry'
        }
      ])
      .execute();

    const result = await getTaskWithTimeEntries(taskId);

    expect(result).not.toBeNull();
    expect(result!.time_entries).toHaveLength(3);
    
    // First entry should keep explicit duration
    expect(result!.time_entries[0].duration_minutes).toBe(60);
    
    // Second entry should have calculated duration (approximately 60 minutes)
    expect(result!.time_entries[1].duration_minutes).toBeGreaterThanOrEqual(59);
    expect(result!.time_entries[1].duration_minutes).toBeLessThanOrEqual(61);
    
    // Third entry should remain null
    expect(result!.time_entries[2].duration_minutes).toBeNull();
    
    // Total should be sum of first two entries (around 120 minutes)
    expect(result!.total_time_minutes).toBeGreaterThanOrEqual(119);
    expect(result!.total_time_minutes).toBeLessThanOrEqual(121);
  });

  it('should handle task with only running time entries', async () => {
    // Create a task
    const taskResults = await db.insert(tasksTable)
      .values({
        title: 'Task with only running entries',
        status: 'in_progress',
        priority: 'medium'
      })
      .returning()
      .execute();

    const taskId = taskResults[0].id;

    // Create only running entries (no end time)
    await db.insert(timeEntriesTable)
      .values([
        {
          task_id: taskId,
          start_time: new Date(),
          end_time: null,
          duration_minutes: null,
          description: 'First running session'
        },
        {
          task_id: taskId,
          start_time: new Date(),
          end_time: null,
          duration_minutes: null,
          description: 'Second running session'
        }
      ])
      .execute();

    const result = await getTaskWithTimeEntries(taskId);

    expect(result).not.toBeNull();
    expect(result!.time_entries).toHaveLength(2);
    expect(result!.total_time_minutes).toBe(0); // No completed entries
    
    result!.time_entries.forEach(entry => {
      expect(entry.duration_minutes).toBeNull();
      expect(entry.end_time).toBeNull();
    });
  });
});