import { db } from '../db';
import { tasksTable } from '../db/schema';
import { type Task } from '../schema';
import { desc } from 'drizzle-orm';

export const getTasks = async (): Promise<Task[]> => {
  try {
    // Fetch all tasks ordered by created_at descending (newest first)
    const results = await db.select()
      .from(tasksTable)
      .orderBy(desc(tasksTable.created_at))
      .execute();

    // Return tasks with proper type conversion for dates
    return results.map(task => ({
      ...task,
      // Ensure dates are properly typed as Date objects
      due_date: task.due_date,
      created_at: task.created_at,
      updated_at: task.updated_at
    }));
  } catch (error) {
    console.error('Failed to fetch tasks:', error);
    throw error;
  }
};