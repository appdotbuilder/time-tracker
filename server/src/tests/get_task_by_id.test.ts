import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { tasksTable } from '../db/schema';
import { getTaskById } from '../handlers/get_task_by_id';

describe('getTaskById', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should return a task when found', async () => {
    // Create a test task
    const testTask = {
      title: 'Test Task',
      description: 'A task for testing',
      priority: 'high' as const,
      status: 'in_progress' as const,
      due_date: new Date('2024-12-31')
    };

    const insertResult = await db.insert(tasksTable)
      .values(testTask)
      .returning()
      .execute();

    const createdTask = insertResult[0];

    // Get the task by ID
    const result = await getTaskById(createdTask.id);

    // Verify the result
    expect(result).not.toBeNull();
    expect(result!.id).toBe(createdTask.id);
    expect(result!.title).toBe('Test Task');
    expect(result!.description).toBe('A task for testing');
    expect(result!.priority).toBe('high');
    expect(result!.status).toBe('in_progress');
    expect(result!.due_date).toBeInstanceOf(Date);
    expect(result!.due_date!.toISOString().substring(0, 10)).toBe('2024-12-31');
    expect(result!.created_at).toBeInstanceOf(Date);
    expect(result!.updated_at).toBeInstanceOf(Date);
  });

  it('should return null when task is not found', async () => {
    const result = await getTaskById(999);
    expect(result).toBeNull();
  });

  it('should handle task with null description and due_date', async () => {
    // Create a test task with minimal fields
    const testTask = {
      title: 'Minimal Task',
      description: null,
      priority: 'medium' as const,
      status: 'pending' as const,
      due_date: null
    };

    const insertResult = await db.insert(tasksTable)
      .values(testTask)
      .returning()
      .execute();

    const createdTask = insertResult[0];

    // Get the task by ID
    const result = await getTaskById(createdTask.id);

    // Verify the result
    expect(result).not.toBeNull();
    expect(result!.id).toBe(createdTask.id);
    expect(result!.title).toBe('Minimal Task');
    expect(result!.description).toBeNull();
    expect(result!.priority).toBe('medium');
    expect(result!.status).toBe('pending');
    expect(result!.due_date).toBeNull();
    expect(result!.created_at).toBeInstanceOf(Date);
    expect(result!.updated_at).toBeInstanceOf(Date);
  });

  it('should handle all priority levels correctly', async () => {
    const priorities = ['low', 'medium', 'high', 'urgent'] as const;
    const createdTasks = [];

    // Create tasks with different priorities
    for (const priority of priorities) {
      const testTask = {
        title: `${priority} Priority Task`,
        description: `Task with ${priority} priority`,
        priority: priority,
        status: 'pending' as const,
        due_date: null
      };

      const insertResult = await db.insert(tasksTable)
        .values(testTask)
        .returning()
        .execute();

      createdTasks.push(insertResult[0]);
    }

    // Verify each task can be retrieved correctly
    for (let i = 0; i < createdTasks.length; i++) {
      const task = createdTasks[i];
      const priority = priorities[i];
      
      const result = await getTaskById(task.id);
      
      expect(result).not.toBeNull();
      expect(result!.priority).toBe(priority);
      expect(result!.title).toBe(`${priority} Priority Task`);
      expect(result!.description).toBe(`Task with ${priority} priority`);
    }
  });

  it('should handle all status levels correctly', async () => {
    const statuses = ['pending', 'in_progress', 'completed', 'cancelled'] as const;
    const createdTasks = [];

    // Create tasks with different statuses
    for (const status of statuses) {
      const testTask = {
        title: `${status} Status Task`,
        description: `Task with ${status} status`,
        priority: 'medium' as const,
        status: status,
        due_date: null
      };

      const insertResult = await db.insert(tasksTable)
        .values(testTask)
        .returning()
        .execute();

      createdTasks.push(insertResult[0]);
    }

    // Verify each task can be retrieved correctly
    for (let i = 0; i < createdTasks.length; i++) {
      const task = createdTasks[i];
      const status = statuses[i];
      
      const result = await getTaskById(task.id);
      
      expect(result).not.toBeNull();
      expect(result!.status).toBe(status);
      expect(result!.title).toBe(`${status} Status Task`);
      expect(result!.description).toBe(`Task with ${status} status`);
    }
  });

  it('should convert date fields to proper Date objects', async () => {
    const testTask = {
      title: 'Date Test Task',
      description: 'Testing date conversion',
      priority: 'low' as const,
      status: 'pending' as const,
      due_date: new Date('2024-06-15T10:30:00Z')
    };

    const insertResult = await db.insert(tasksTable)
      .values(testTask)
      .returning()
      .execute();

    const createdTask = insertResult[0];
    const result = await getTaskById(createdTask.id);

    expect(result).not.toBeNull();
    expect(result!.created_at).toBeInstanceOf(Date);
    expect(result!.updated_at).toBeInstanceOf(Date);
    expect(result!.due_date).toBeInstanceOf(Date);
    
    // Verify the due date is correctly converted
    expect(result!.due_date!.toISOString().substring(0, 10)).toBe('2024-06-15');
  });
});