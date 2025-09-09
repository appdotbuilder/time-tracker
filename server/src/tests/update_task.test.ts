import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { tasksTable } from '../db/schema';
import { type UpdateTaskInput } from '../schema';
import { updateTask } from '../handlers/update_task';
import { eq } from 'drizzle-orm';

describe('updateTask', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  let testTaskId: number;

  beforeEach(async () => {
    // Create a test task to update
    const result = await db.insert(tasksTable)
      .values({
        title: 'Original Task',
        description: 'Original description',
        status: 'pending',
        priority: 'medium',
        due_date: new Date('2024-12-31')
      })
      .returning()
      .execute();
    
    testTaskId = result[0].id;
  });

  it('should update task title', async () => {
    const input: UpdateTaskInput = {
      id: testTaskId,
      title: 'Updated Task Title'
    };

    const result = await updateTask(input);

    expect(result.id).toEqual(testTaskId);
    expect(result.title).toEqual('Updated Task Title');
    expect(result.description).toEqual('Original description'); // Should remain unchanged
    expect(result.status).toEqual('pending'); // Should remain unchanged
    expect(result.priority).toEqual('medium'); // Should remain unchanged
    expect(result.updated_at).toBeInstanceOf(Date);

    // Verify in database
    const dbTask = await db.select()
      .from(tasksTable)
      .where(eq(tasksTable.id, testTaskId))
      .execute();

    expect(dbTask[0].title).toEqual('Updated Task Title');
    expect(dbTask[0].description).toEqual('Original description');
  });

  it('should update multiple fields', async () => {
    const input: UpdateTaskInput = {
      id: testTaskId,
      title: 'New Title',
      description: 'New description',
      status: 'in_progress',
      priority: 'high'
    };

    const result = await updateTask(input);

    expect(result.title).toEqual('New Title');
    expect(result.description).toEqual('New description');
    expect(result.status).toEqual('in_progress');
    expect(result.priority).toEqual('high');
    expect(result.due_date).toBeInstanceOf(Date); // Should remain unchanged
    expect(result.updated_at).toBeInstanceOf(Date);
  });

  it('should update description to null', async () => {
    const input: UpdateTaskInput = {
      id: testTaskId,
      description: null
    };

    const result = await updateTask(input);

    expect(result.description).toBeNull();
    expect(result.title).toEqual('Original Task'); // Should remain unchanged

    // Verify in database
    const dbTask = await db.select()
      .from(tasksTable)
      .where(eq(tasksTable.id, testTaskId))
      .execute();

    expect(dbTask[0].description).toBeNull();
  });

  it('should update due_date to null', async () => {
    const input: UpdateTaskInput = {
      id: testTaskId,
      due_date: null
    };

    const result = await updateTask(input);

    expect(result.due_date).toBeNull();

    // Verify in database
    const dbTask = await db.select()
      .from(tasksTable)
      .where(eq(tasksTable.id, testTaskId))
      .execute();

    expect(dbTask[0].due_date).toBeNull();
  });

  it('should update status to completed', async () => {
    const input: UpdateTaskInput = {
      id: testTaskId,
      status: 'completed'
    };

    const result = await updateTask(input);

    expect(result.status).toEqual('completed');
    expect(result.title).toEqual('Original Task'); // Should remain unchanged
  });

  it('should update priority to urgent', async () => {
    const input: UpdateTaskInput = {
      id: testTaskId,
      priority: 'urgent'
    };

    const result = await updateTask(input);

    expect(result.priority).toEqual('urgent');
  });

  it('should always update the updated_at timestamp', async () => {
    // Get original updated_at
    const originalTask = await db.select()
      .from(tasksTable)
      .where(eq(tasksTable.id, testTaskId))
      .execute();

    const originalUpdatedAt = originalTask[0].updated_at;

    // Wait a bit to ensure timestamp difference
    await new Promise(resolve => setTimeout(resolve, 10));

    const input: UpdateTaskInput = {
      id: testTaskId,
      title: 'Updated Title'
    };

    const result = await updateTask(input);

    expect(result.updated_at).toBeInstanceOf(Date);
    expect(result.updated_at.getTime()).toBeGreaterThan(originalUpdatedAt.getTime());

    // Verify in database
    const dbTask = await db.select()
      .from(tasksTable)
      .where(eq(tasksTable.id, testTaskId))
      .execute();

    expect(dbTask[0].updated_at.getTime()).toBeGreaterThan(originalUpdatedAt.getTime());
  });

  it('should throw error when task does not exist', async () => {
    const input: UpdateTaskInput = {
      id: 99999, // Non-existent task ID
      title: 'Updated Title'
    };

    await expect(updateTask(input)).rejects.toThrow(/Task with id 99999 not found/i);
  });

  it('should update with new due_date', async () => {
    const newDueDate = new Date('2025-06-15');
    const input: UpdateTaskInput = {
      id: testTaskId,
      due_date: newDueDate
    };

    const result = await updateTask(input);

    expect(result.due_date).toBeInstanceOf(Date);
    expect(result.due_date?.getTime()).toEqual(newDueDate.getTime());

    // Verify in database
    const dbTask = await db.select()
      .from(tasksTable)
      .where(eq(tasksTable.id, testTaskId))
      .execute();

    expect(dbTask[0].due_date?.getTime()).toEqual(newDueDate.getTime());
  });

  it('should handle minimal update with only id', async () => {
    const input: UpdateTaskInput = {
      id: testTaskId
    };

    const result = await updateTask(input);

    // Should still update the timestamp even if no other fields changed
    expect(result.id).toEqual(testTaskId);
    expect(result.title).toEqual('Original Task'); // Should remain unchanged
    expect(result.description).toEqual('Original description'); // Should remain unchanged
    expect(result.status).toEqual('pending'); // Should remain unchanged
    expect(result.priority).toEqual('medium'); // Should remain unchanged
    expect(result.updated_at).toBeInstanceOf(Date);
  });
});