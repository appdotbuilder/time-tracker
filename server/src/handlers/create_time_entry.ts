import { db } from '../db';
import { timeEntriesTable, tasksTable } from '../db/schema';
import { type CreateTimeEntryInput, type TimeEntry } from '../schema';
import { eq } from 'drizzle-orm';

export const createTimeEntry = async (input: CreateTimeEntryInput): Promise<TimeEntry> => {
  try {
    // First, verify that the task exists
    const existingTask = await db.select()
      .from(tasksTable)
      .where(eq(tasksTable.id, input.task_id))
      .execute();

    if (existingTask.length === 0) {
      throw new Error(`Task with id ${input.task_id} not found`);
    }

    // Create the time entry
    const result = await db.insert(timeEntriesTable)
      .values({
        task_id: input.task_id,
        start_time: input.start_time,
        end_time: null, // Initially null for ongoing tracking
        duration_minutes: null, // Will be calculated when ended
        description: input.description
      })
      .returning()
      .execute();

    return result[0];
  } catch (error) {
    console.error('Time entry creation failed:', error);
    throw error;
  }
};