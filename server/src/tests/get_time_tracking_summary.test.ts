import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { tasksTable, timeEntriesTable } from '../db/schema';
import { type ReportFilterInput } from '../schema';
import { getTimeTrackingSummary } from '../handlers/get_time_tracking_summary';

// Test data setup
const createTestTask = async (title: string, priority: 'low' | 'medium' | 'high' | 'urgent' = 'medium', status: 'pending' | 'in_progress' | 'completed' | 'cancelled' = 'pending') => {
  const result = await db.insert(tasksTable)
    .values({
      title,
      description: `Description for ${title}`,
      priority,
      status,
      due_date: null
    })
    .returning()
    .execute();
  return result[0];
};

const createTestTimeEntry = async (taskId: number, startTime: Date, durationMinutes: number, description?: string) => {
  const endTime = new Date(startTime.getTime() + (durationMinutes * 60 * 1000));
  
  const result = await db.insert(timeEntriesTable)
    .values({
      task_id: taskId,
      start_time: startTime,
      end_time: endTime,
      duration_minutes: durationMinutes,
      description
    })
    .returning()
    .execute();
  return result[0];
};

describe('getTimeTrackingSummary', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should return empty array when no tasks exist', async () => {
    const result = await getTimeTrackingSummary();
    expect(result).toEqual([]);
  });

  it('should return tasks with zero time when no time entries exist', async () => {
    const task = await createTestTask('Test Task');

    const result = await getTimeTrackingSummary();

    expect(result).toHaveLength(1);
    expect(result[0].task_id).toEqual(task.id);
    expect(result[0].task_title).toEqual('Test Task');
    expect(result[0].total_time_minutes).toEqual(0);
    expect(result[0].entry_count).toEqual(0);
    expect(result[0].last_worked).toBeNull();
  });

  it('should calculate summary correctly for single task with time entries', async () => {
    const task = await createTestTask('Development Task');
    const startTime1 = new Date('2024-01-15T09:00:00Z');
    const startTime2 = new Date('2024-01-15T14:00:00Z');

    await createTestTimeEntry(task.id, startTime1, 120, 'Morning work');
    await createTestTimeEntry(task.id, startTime2, 90, 'Afternoon work');

    const result = await getTimeTrackingSummary();

    expect(result).toHaveLength(1);
    expect(result[0].task_id).toEqual(task.id);
    expect(result[0].task_title).toEqual('Development Task');
    expect(result[0].total_time_minutes).toEqual(210); // 120 + 90
    expect(result[0].entry_count).toEqual(2);
    expect(result[0].last_worked).toEqual(startTime2); // Latest start time
  });

  it('should handle multiple tasks with different amounts of time', async () => {
    const task1 = await createTestTask('Task 1');
    const task2 = await createTestTask('Task 2');
    const task3 = await createTestTask('Task 3');

    // Task 1: 180 minutes total
    await createTestTimeEntry(task1.id, new Date('2024-01-15T09:00:00Z'), 120);
    await createTestTimeEntry(task1.id, new Date('2024-01-15T14:00:00Z'), 60);

    // Task 2: 240 minutes total
    await createTestTimeEntry(task2.id, new Date('2024-01-15T10:00:00Z'), 240);

    // Task 3: no time entries

    const result = await getTimeTrackingSummary();

    expect(result).toHaveLength(3);
    
    // Results should be ordered by total time descending
    expect(result[0].task_id).toEqual(task2.id);
    expect(result[0].total_time_minutes).toEqual(240);
    expect(result[0].entry_count).toEqual(1);

    expect(result[1].task_id).toEqual(task1.id);
    expect(result[1].total_time_minutes).toEqual(180);
    expect(result[1].entry_count).toEqual(2);

    expect(result[2].task_id).toEqual(task3.id);
    expect(result[2].total_time_minutes).toEqual(0);
    expect(result[2].entry_count).toEqual(0);
  });

  it('should filter by date range correctly', async () => {
    const task1 = await createTestTask('Task 1');
    const task2 = await createTestTask('Task 2');

    // Task 1: entries both inside and outside date range
    await createTestTimeEntry(task1.id, new Date('2024-01-10T09:00:00Z'), 60);
    await createTestTimeEntry(task1.id, new Date('2024-01-20T09:00:00Z'), 120);
    await createTestTimeEntry(task1.id, new Date('2024-01-30T09:00:00Z'), 90);

    // Task 2: entries only outside date range
    await createTestTimeEntry(task2.id, new Date('2024-01-05T09:00:00Z'), 180);

    const filters: ReportFilterInput = {
      start_date: new Date('2024-01-15T00:00:00Z'),
      end_date: new Date('2024-01-25T23:59:59Z')
    };

    const result = await getTimeTrackingSummary(filters);

    expect(result).toHaveLength(2);
    
    const task1Result = result.find(r => r.task_id === task1.id);
    const task2Result = result.find(r => r.task_id === task2.id);

    expect(task1Result?.total_time_minutes).toEqual(120); // Only entry on 2024-01-20
    expect(task1Result?.entry_count).toEqual(1);

    expect(task2Result?.total_time_minutes).toEqual(0); // No entries in range
    expect(task2Result?.entry_count).toEqual(0);
  });

  it('should filter by task_id correctly', async () => {
    const task1 = await createTestTask('Task 1');
    const task2 = await createTestTask('Task 2');

    await createTestTimeEntry(task1.id, new Date('2024-01-15T09:00:00Z'), 120);
    await createTestTimeEntry(task2.id, new Date('2024-01-15T10:00:00Z'), 90);

    const filters: ReportFilterInput = {
      task_id: task1.id
    };

    const result = await getTimeTrackingSummary(filters);

    expect(result).toHaveLength(1);
    expect(result[0].task_id).toEqual(task1.id);
    expect(result[0].total_time_minutes).toEqual(120);
  });

  it('should filter by priority correctly', async () => {
    const task1 = await createTestTask('High Priority Task', 'high');
    const task2 = await createTestTask('Medium Priority Task', 'medium');
    const task3 = await createTestTask('Low Priority Task', 'low');

    await createTestTimeEntry(task1.id, new Date('2024-01-15T09:00:00Z'), 120);
    await createTestTimeEntry(task2.id, new Date('2024-01-15T10:00:00Z'), 90);
    await createTestTimeEntry(task3.id, new Date('2024-01-15T11:00:00Z'), 60);

    const filters: ReportFilterInput = {
      priority: 'high'
    };

    const result = await getTimeTrackingSummary(filters);

    expect(result).toHaveLength(1);
    expect(result[0].task_id).toEqual(task1.id);
    expect(result[0].total_time_minutes).toEqual(120);
  });

  it('should filter by status correctly', async () => {
    const task1 = await createTestTask('Completed Task', 'medium', 'completed');
    const task2 = await createTestTask('In Progress Task', 'medium', 'in_progress');
    const task3 = await createTestTask('Pending Task', 'medium', 'pending');

    await createTestTimeEntry(task1.id, new Date('2024-01-15T09:00:00Z'), 120);
    await createTestTimeEntry(task2.id, new Date('2024-01-15T10:00:00Z'), 90);
    await createTestTimeEntry(task3.id, new Date('2024-01-15T11:00:00Z'), 60);

    const filters: ReportFilterInput = {
      status: 'completed'
    };

    const result = await getTimeTrackingSummary(filters);

    expect(result).toHaveLength(1);
    expect(result[0].task_id).toEqual(task1.id);
    expect(result[0].total_time_minutes).toEqual(120);
  });

  it('should handle multiple filters combined', async () => {
    const task1 = await createTestTask('High Priority Completed', 'high', 'completed');
    const task2 = await createTestTask('High Priority Pending', 'high', 'pending');
    const task3 = await createTestTask('Medium Priority Completed', 'medium', 'completed');

    await createTestTimeEntry(task1.id, new Date('2024-01-15T09:00:00Z'), 120);
    await createTestTimeEntry(task2.id, new Date('2024-01-15T10:00:00Z'), 90);
    await createTestTimeEntry(task3.id, new Date('2024-01-15T11:00:00Z'), 60);

    const filters: ReportFilterInput = {
      priority: 'high',
      status: 'completed',
      start_date: new Date('2024-01-14T00:00:00Z'),
      end_date: new Date('2024-01-16T23:59:59Z')
    };

    const result = await getTimeTrackingSummary(filters);

    expect(result).toHaveLength(1);
    expect(result[0].task_id).toEqual(task1.id);
    expect(result[0].total_time_minutes).toEqual(120);
  });

  it('should handle tasks with incomplete time entries (no duration)', async () => {
    const task = await createTestTask('Task with Incomplete Entry');

    // Create a time entry without end_time and duration (running entry)
    await db.insert(timeEntriesTable)
      .values({
        task_id: task.id,
        start_time: new Date('2024-01-15T09:00:00Z'),
        end_time: null,
        duration_minutes: null,
        description: 'Currently running'
      })
      .execute();

    // Create a completed time entry
    await createTestTimeEntry(task.id, new Date('2024-01-15T10:00:00Z'), 120);

    const result = await getTimeTrackingSummary();

    expect(result).toHaveLength(1);
    expect(result[0].task_id).toEqual(task.id);
    expect(result[0].total_time_minutes).toEqual(120); // Only completed entry counted
    expect(result[0].entry_count).toEqual(2); // Both entries counted
    expect(result[0].last_worked).toEqual(new Date('2024-01-15T10:00:00Z')); // Latest start time
  });
});