import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { tasksTable } from '../db/schema';
import { type CreateTaskInput } from '../schema';
import { createTask } from '../handlers/create_task';
import { eq } from 'drizzle-orm';

// Test inputs with all fields including defaults
const basicTestInput: CreateTaskInput = {
  title: 'Test Task',
  description: 'A task for testing',
  priority: 'medium',
  due_date: null
};

const urgentTestInput: CreateTaskInput = {
  title: 'Urgent Task',
  description: null,
  priority: 'urgent',
  due_date: new Date('2024-12-31')
};

describe('createTask', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should create a task with basic input', async () => {
    const result = await createTask(basicTestInput);

    // Basic field validation
    expect(result.title).toEqual('Test Task');
    expect(result.description).toEqual('A task for testing');
    expect(result.priority).toEqual('medium');
    expect(result.status).toEqual('pending'); // Default from schema
    expect(result.due_date).toBeNull();
    expect(result.id).toBeDefined();
    expect(typeof result.id).toBe('number');
    expect(result.created_at).toBeInstanceOf(Date);
    expect(result.updated_at).toBeInstanceOf(Date);
  });

  it('should create a task with urgent priority and due date', async () => {
    const result = await createTask(urgentTestInput);

    expect(result.title).toEqual('Urgent Task');
    expect(result.description).toBeNull();
    expect(result.priority).toEqual('urgent');
    expect(result.status).toEqual('pending');
    expect(result.due_date).toEqual(new Date('2024-12-31'));
    expect(result.id).toBeDefined();
    expect(result.created_at).toBeInstanceOf(Date);
    expect(result.updated_at).toBeInstanceOf(Date);
  });

  it('should apply default priority when not specified', async () => {
    // Test input without explicit priority (will get Zod default)
    const inputWithoutPriority = {
      title: 'Default Priority Task',
      description: 'Testing default priority',
      due_date: null
    };

    // The Zod schema will apply the default 'medium' priority
    const result = await createTask(inputWithoutPriority as CreateTaskInput);

    expect(result.priority).toEqual('medium');
    expect(result.title).toEqual('Default Priority Task');
  });

  it('should save task to database', async () => {
    const result = await createTask(basicTestInput);

    // Query using proper drizzle syntax
    const tasks = await db.select()
      .from(tasksTable)
      .where(eq(tasksTable.id, result.id))
      .execute();

    expect(tasks).toHaveLength(1);
    expect(tasks[0].title).toEqual('Test Task');
    expect(tasks[0].description).toEqual('A task for testing');
    expect(tasks[0].priority).toEqual('medium');
    expect(tasks[0].status).toEqual('pending');
    expect(tasks[0].due_date).toBeNull();
    expect(tasks[0].created_at).toBeInstanceOf(Date);
    expect(tasks[0].updated_at).toBeInstanceOf(Date);
  });

  it('should handle all priority levels correctly', async () => {
    const priorities = ['low', 'medium', 'high', 'urgent'] as const;
    
    for (const priority of priorities) {
      const testInput: CreateTaskInput = {
        title: `Task with ${priority} priority`,
        description: `Testing ${priority} priority`,
        priority,
        due_date: null
      };

      const result = await createTask(testInput);
      expect(result.priority).toEqual(priority);
      expect(result.title).toEqual(`Task with ${priority} priority`);
    }
  });

  it('should handle various due date scenarios', async () => {
    // Future date
    const futureDate = new Date('2025-01-01');
    const futureTaskInput: CreateTaskInput = {
      title: 'Future Task',
      description: 'Task with future due date',
      priority: 'high',
      due_date: futureDate
    };

    const futureResult = await createTask(futureTaskInput);
    expect(futureResult.due_date).toEqual(futureDate);

    // Past date
    const pastDate = new Date('2020-01-01');
    const pastTaskInput: CreateTaskInput = {
      title: 'Past Task',
      description: 'Task with past due date',
      priority: 'low',
      due_date: pastDate
    };

    const pastResult = await createTask(pastTaskInput);
    expect(pastResult.due_date).toEqual(pastDate);

    // Null due date
    const nullDateInput: CreateTaskInput = {
      title: 'No Due Date Task',
      description: 'Task with no due date',
      priority: 'medium',
      due_date: null
    };

    const nullResult = await createTask(nullDateInput);
    expect(nullResult.due_date).toBeNull();
  });

  it('should create multiple tasks with unique IDs', async () => {
    const task1 = await createTask({
      title: 'First Task',
      description: 'First test task',
      priority: 'low',
      due_date: null
    });

    const task2 = await createTask({
      title: 'Second Task',
      description: 'Second test task',
      priority: 'high',
      due_date: new Date('2024-12-31')
    });

    expect(task1.id).toBeDefined();
    expect(task2.id).toBeDefined();
    expect(task1.id).not.toEqual(task2.id);
    expect(task1.title).toEqual('First Task');
    expect(task2.title).toEqual('Second Task');
  });

  it('should set created_at and updated_at to current time', async () => {
    const beforeCreation = new Date();
    const result = await createTask(basicTestInput);
    const afterCreation = new Date();

    expect(result.created_at).toBeInstanceOf(Date);
    expect(result.updated_at).toBeInstanceOf(Date);
    expect(result.created_at.getTime()).toBeGreaterThanOrEqual(beforeCreation.getTime());
    expect(result.created_at.getTime()).toBeLessThanOrEqual(afterCreation.getTime());
    expect(result.updated_at.getTime()).toBeGreaterThanOrEqual(beforeCreation.getTime());
    expect(result.updated_at.getTime()).toBeLessThanOrEqual(afterCreation.getTime());
  });
});