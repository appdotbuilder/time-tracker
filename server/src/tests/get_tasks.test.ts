import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { tasksTable } from '../db/schema';
import { type CreateTaskInput } from '../schema';
import { getTasks } from '../handlers/get_tasks';
import { eq } from 'drizzle-orm';

// Test data with all required fields
const testTask1: CreateTaskInput = {
  title: 'First Task',
  description: 'Description for first task',
  priority: 'high',
  due_date: new Date('2024-12-31')
};

const testTask2: CreateTaskInput = {
  title: 'Second Task',
  description: null,
  priority: 'low',
  due_date: null
};

const testTask3: CreateTaskInput = {
  title: 'Third Task',
  description: 'Description for third task',
  priority: 'medium',
  due_date: new Date('2024-06-15')
};

describe('getTasks', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should return empty array when no tasks exist', async () => {
    const result = await getTasks();
    
    expect(result).toEqual([]);
    expect(Array.isArray(result)).toBe(true);
  });

  it('should return all tasks from database', async () => {
    // Insert test tasks
    await db.insert(tasksTable)
      .values([
        {
          title: testTask1.title,
          description: testTask1.description,
          priority: testTask1.priority,
          due_date: testTask1.due_date
        },
        {
          title: testTask2.title,
          description: testTask2.description,
          priority: testTask2.priority,
          due_date: testTask2.due_date
        }
      ])
      .execute();

    const result = await getTasks();

    expect(result).toHaveLength(2);
    
    // Since tasks are ordered by created_at desc, the order might vary
    // Let's find tasks by title instead of assuming order
    const tasksByTitle = result.reduce((acc, task) => {
      acc[task.title] = task;
      return acc;
    }, {} as Record<string, typeof result[0]>);

    // Verify first task
    const firstTask = tasksByTitle['First Task'];
    expect(firstTask.title).toEqual('First Task');
    expect(firstTask.description).toEqual('Description for first task');
    expect(firstTask.priority).toEqual('high');
    expect(firstTask.status).toEqual('pending'); // Default status
    expect(firstTask.due_date).toBeInstanceOf(Date);
    expect(firstTask.id).toBeDefined();
    expect(firstTask.created_at).toBeInstanceOf(Date);
    expect(firstTask.updated_at).toBeInstanceOf(Date);

    // Verify second task
    const secondTask = tasksByTitle['Second Task'];
    expect(secondTask.title).toEqual('Second Task');
    expect(secondTask.description).toBeNull();
    expect(secondTask.priority).toEqual('low');
    expect(secondTask.status).toEqual('pending');
    expect(secondTask.due_date).toBeNull();
    expect(secondTask.id).toBeDefined();
    expect(secondTask.created_at).toBeInstanceOf(Date);
    expect(secondTask.updated_at).toBeInstanceOf(Date);
  });

  it('should return tasks ordered by created_at descending', async () => {
    // Insert tasks with slight delay to ensure different timestamps
    await db.insert(tasksTable)
      .values({
        title: 'First Task',
        description: 'First task description',
        priority: 'medium',
        due_date: null
      })
      .execute();

    // Small delay to ensure different created_at timestamps
    await new Promise(resolve => setTimeout(resolve, 10));

    await db.insert(tasksTable)
      .values({
        title: 'Second Task',
        description: 'Second task description',
        priority: 'high',
        due_date: null
      })
      .execute();

    await new Promise(resolve => setTimeout(resolve, 10));

    await db.insert(tasksTable)
      .values({
        title: 'Third Task',
        description: 'Third task description',
        priority: 'low',
        due_date: null
      })
      .execute();

    const result = await getTasks();

    expect(result).toHaveLength(3);
    
    // Should be ordered by created_at descending (newest first)
    expect(result[0].title).toEqual('Third Task');
    expect(result[1].title).toEqual('Second Task');
    expect(result[2].title).toEqual('First Task');

    // Verify ordering by comparing timestamps
    expect(result[0].created_at >= result[1].created_at).toBe(true);
    expect(result[1].created_at >= result[2].created_at).toBe(true);
  });

  it('should handle tasks with different priorities and statuses', async () => {
    // Insert task and then update its status to test different enum values
    const insertResult = await db.insert(tasksTable)
      .values({
        title: 'Test Task',
        description: 'Test description',
        priority: 'urgent',
        due_date: new Date('2024-01-01')
      })
      .returning()
      .execute();

    const taskId = insertResult[0].id;

    // Update task status
    await db.update(tasksTable)
      .set({ 
        status: 'in_progress',
        updated_at: new Date()
      })
      .where(eq(tasksTable.id, taskId))
      .execute();

    const result = await getTasks();

    expect(result).toHaveLength(1);
    const task = result[0];
    
    expect(task.title).toEqual('Test Task');
    expect(task.description).toEqual('Test description');
    expect(task.priority).toEqual('urgent');
    expect(task.status).toEqual('in_progress');
    expect(task.due_date).toBeInstanceOf(Date);
    expect(task.created_at).toBeInstanceOf(Date);
    expect(task.updated_at).toBeInstanceOf(Date);
  });

  it('should handle tasks with null values correctly', async () => {
    await db.insert(tasksTable)
      .values({
        title: 'Minimal Task',
        description: null,
        priority: 'medium',
        due_date: null
      })
      .execute();

    const result = await getTasks();

    expect(result).toHaveLength(1);
    const task = result[0];

    expect(task.title).toEqual('Minimal Task');
    expect(task.description).toBeNull();
    expect(task.priority).toEqual('medium');
    expect(task.status).toEqual('pending');
    expect(task.due_date).toBeNull();
    expect(task.id).toBeDefined();
    expect(task.created_at).toBeInstanceOf(Date);
    expect(task.updated_at).toBeInstanceOf(Date);
  });

  it('should return tasks with all enum values correctly', async () => {
    // Test all priority and status combinations
    const testTasks = [
      { title: 'Low Priority Task', priority: 'low' as const, status: 'pending' as const },
      { title: 'Medium Priority Task', priority: 'medium' as const, status: 'in_progress' as const },
      { title: 'High Priority Task', priority: 'high' as const, status: 'completed' as const },
      { title: 'Urgent Priority Task', priority: 'urgent' as const, status: 'cancelled' as const }
    ];

    // Insert all test tasks
    for (const task of testTasks) {
      await db.insert(tasksTable)
        .values({
          title: task.title,
          description: null,
          priority: task.priority,
          due_date: null
        })
        .execute();
      
      // Update status for variety
      if (task.status !== 'pending') {
        const insertedTasks = await db.select()
          .from(tasksTable)
          .where(eq(tasksTable.title, task.title))
          .execute();
          
        await db.update(tasksTable)
          .set({ status: task.status })
          .where(eq(tasksTable.id, insertedTasks[0].id))
          .execute();
      }
    }

    const result = await getTasks();

    expect(result).toHaveLength(4);
    
    // Verify each task has correct enum values
    const tasksByTitle = result.reduce((acc, task) => {
      acc[task.title] = task;
      return acc;
    }, {} as Record<string, typeof result[0]>);

    expect(tasksByTitle['Low Priority Task'].priority).toEqual('low');
    expect(tasksByTitle['Low Priority Task'].status).toEqual('pending');
    
    expect(tasksByTitle['Medium Priority Task'].priority).toEqual('medium');
    expect(tasksByTitle['Medium Priority Task'].status).toEqual('in_progress');
    
    expect(tasksByTitle['High Priority Task'].priority).toEqual('high');
    expect(tasksByTitle['High Priority Task'].status).toEqual('completed');
    
    expect(tasksByTitle['Urgent Priority Task'].priority).toEqual('urgent');
    expect(tasksByTitle['Urgent Priority Task'].status).toEqual('cancelled');
  });
});