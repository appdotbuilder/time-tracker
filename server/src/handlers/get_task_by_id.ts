import { db } from '../db';
import { tasksTable } from '../db/schema';
import { type Task } from '../schema';
import { eq } from 'drizzle-orm';

export async function getTaskById(id: number): Promise<Task | null> {
  try {
    const results = await db.select()
      .from(tasksTable)
      .where(eq(tasksTable.id, id))
      .execute();

    if (results.length === 0) {
      return null;
    }

    const task = results[0];
    return {
      ...task,
      // Convert date fields to Date objects
      created_at: new Date(task.created_at),
      updated_at: new Date(task.updated_at),
      due_date: task.due_date ? new Date(task.due_date) : null
    };
  } catch (error) {
    console.error('Get task by ID failed:', error);
    throw error;
  }
}