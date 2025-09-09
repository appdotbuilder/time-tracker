import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { tasksTable, timeEntriesTable } from '../db/schema';
import { getTimeEntries } from '../handlers/get_time_entries';

// Test data setup
const testTask = {
  title: 'Test Task',
  description: 'A task for testing',
  status: 'pending' as const,
  priority: 'medium' as const,
  due_date: null
};

const anotherTask = {
  title: 'Another Task',
  description: 'Another task for testing',
  status: 'in_progress' as const,
  priority: 'high' as const,
  due_date: null
};

describe('getTimeEntries', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should return all time entries when no taskId provided', async () => {
    // Create test tasks
    const [task1, task2] = await db.insert(tasksTable)
      .values([testTask, anotherTask])
      .returning()
      .execute();

    // Create time entries for both tasks
    const startTime1 = new Date('2024-01-01T10:00:00Z');
    const startTime2 = new Date('2024-01-01T14:00:00Z');
    const startTime3 = new Date('2024-01-01T09:00:00Z'); // Earliest time

    await db.insert(timeEntriesTable)
      .values([
        {
          task_id: task1.id,
          start_time: startTime1,
          end_time: new Date('2024-01-01T11:00:00Z'),
          duration_minutes: 60,
          description: 'First entry'
        },
        {
          task_id: task2.id,
          start_time: startTime2,
          end_time: new Date('2024-01-01T15:00:00Z'),
          duration_minutes: 60,
          description: 'Second entry'
        },
        {
          task_id: task1.id,
          start_time: startTime3,
          end_time: null, // Currently running
          duration_minutes: null,
          description: 'Third entry'
        }
      ])
      .execute();

    const result = await getTimeEntries();

    // Should return all entries
    expect(result).toHaveLength(3);

    // Should be ordered by start_time descending (most recent first)
    expect(result[0].start_time).toEqual(startTime2); // Latest
    expect(result[1].start_time).toEqual(startTime1); // Middle
    expect(result[2].start_time).toEqual(startTime3); // Earliest

    // Verify all fields are properly returned
    expect(result[0].task_id).toBe(task2.id);
    expect(result[0].description).toBe('Second entry');
    expect(result[0].duration_minutes).toBe(60);
    expect(result[0].end_time).toBeInstanceOf(Date);

    // Verify null handling for running entry
    expect(result[2].end_time).toBeNull();
    expect(result[2].duration_minutes).toBeNull();
  });

  it('should return time entries for specific task when taskId provided', async () => {
    // Create test tasks
    const [task1, task2] = await db.insert(tasksTable)
      .values([testTask, anotherTask])
      .returning()
      .execute();

    // Create time entries for both tasks
    await db.insert(timeEntriesTable)
      .values([
        {
          task_id: task1.id,
          start_time: new Date('2024-01-01T10:00:00Z'),
          end_time: new Date('2024-01-01T11:00:00Z'),
          duration_minutes: 60,
          description: 'Task 1 entry 1'
        },
        {
          task_id: task2.id,
          start_time: new Date('2024-01-01T14:00:00Z'),
          end_time: new Date('2024-01-01T15:00:00Z'),
          duration_minutes: 60,
          description: 'Task 2 entry'
        },
        {
          task_id: task1.id,
          start_time: new Date('2024-01-01T16:00:00Z'),
          end_time: null,
          duration_minutes: null,
          description: 'Task 1 entry 2'
        }
      ])
      .execute();

    const result = await getTimeEntries(task1.id);

    // Should return only entries for task1
    expect(result).toHaveLength(2);
    result.forEach(entry => {
      expect(entry.task_id).toBe(task1.id);
    });

    // Should be ordered by start_time descending
    expect(result[0].start_time.getTime()).toBeGreaterThan(result[1].start_time.getTime());
    expect(result[0].description).toBe('Task 1 entry 2');
    expect(result[1].description).toBe('Task 1 entry 1');
  });

  it('should return empty array when no time entries exist', async () => {
    const result = await getTimeEntries();
    expect(result).toHaveLength(0);
  });

  it('should return empty array when no entries exist for specific task', async () => {
    // Create a task but no time entries
    const [task] = await db.insert(tasksTable)
      .values([testTask])
      .returning()
      .execute();

    const result = await getTimeEntries(task.id);
    expect(result).toHaveLength(0);
  });

  it('should return empty array for non-existent task', async () => {
    const result = await getTimeEntries(999);
    expect(result).toHaveLength(0);
  });

  it('should handle entries with various field combinations', async () => {
    // Create test task
    const [task] = await db.insert(tasksTable)
      .values([testTask])
      .returning()
      .execute();

    // Create entries with different field combinations
    await db.insert(timeEntriesTable)
      .values([
        {
          task_id: task.id,
          start_time: new Date('2024-01-01T10:00:00Z'),
          end_time: new Date('2024-01-01T11:00:00Z'),
          duration_minutes: 60,
          description: 'Full entry'
        },
        {
          task_id: task.id,
          start_time: new Date('2024-01-01T14:00:00Z'),
          end_time: null,
          duration_minutes: null,
          description: null
        }
      ])
      .execute();

    const result = await getTimeEntries(task.id);

    expect(result).toHaveLength(2);

    // Verify complete entry
    const completeEntry = result.find(e => e.description === 'Full entry');
    expect(completeEntry).toBeDefined();
    expect(completeEntry!.end_time).toBeInstanceOf(Date);
    expect(completeEntry!.duration_minutes).toBe(60);

    // Verify minimal entry
    const minimalEntry = result.find(e => e.description === null);
    expect(minimalEntry).toBeDefined();
    expect(minimalEntry!.end_time).toBeNull();
    expect(minimalEntry!.duration_minutes).toBeNull();
    expect(minimalEntry!.description).toBeNull();
  });
});