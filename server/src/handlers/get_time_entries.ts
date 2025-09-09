import { db } from '../db';
import { timeEntriesTable } from '../db/schema';
import { type TimeEntry } from '../schema';
import { eq, desc } from 'drizzle-orm';

export async function getTimeEntries(taskId?: number): Promise<TimeEntry[]> {
  try {
    // Build query conditionally
    const results = taskId !== undefined
      ? await db.select()
          .from(timeEntriesTable)
          .where(eq(timeEntriesTable.task_id, taskId))
          .orderBy(desc(timeEntriesTable.start_time))
          .execute()
      : await db.select()
          .from(timeEntriesTable)
          .orderBy(desc(timeEntriesTable.start_time))
          .execute();

    // Return results with proper date parsing (timestamps are already Date objects)
    return results.map(entry => ({
      ...entry,
      start_time: entry.start_time,
      end_time: entry.end_time,
      created_at: entry.created_at
    }));
  } catch (error) {
    console.error('Failed to get time entries:', error);
    throw error;
  }
}