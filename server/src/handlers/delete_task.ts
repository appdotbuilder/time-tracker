import { db } from '../db';
import { tasksTable } from '../db/schema';
import { eq } from 'drizzle-orm';

export async function deleteTask(id: number): Promise<void> {
  try {
    // First, check if the task exists
    const existingTask = await db.select()
      .from(tasksTable)
      .where(eq(tasksTable.id, id))
      .execute();

    if (existingTask.length === 0) {
      throw new Error(`Task with id ${id} not found`);
    }

    // Delete the task - time entries will be cascade deleted due to foreign key constraint
    await db.delete(tasksTable)
      .where(eq(tasksTable.id, id))
      .execute();

  } catch (error) {
    console.error('Task deletion failed:', error);
    throw error;
  }
}