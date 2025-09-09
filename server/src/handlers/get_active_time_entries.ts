import { db } from '../db';
import { timeEntriesTable, tasksTable } from '../db/schema';
import { type TimeEntry } from '../schema';
import { isNull, eq } from 'drizzle-orm';

export const getActiveTimeEntries = async (): Promise<TimeEntry[]> => {
  try {
    // Query for active time entries (where end_time is null) with task information
    const results = await db.select()
      .from(timeEntriesTable)
      .innerJoin(tasksTable, eq(timeEntriesTable.task_id, tasksTable.id))
      .where(isNull(timeEntriesTable.end_time))
      .execute();

    // Transform the joined results back to TimeEntry format
    return results.map(result => ({
      id: result.time_entries.id,
      task_id: result.time_entries.task_id,
      start_time: result.time_entries.start_time,
      end_time: result.time_entries.end_time,
      duration_minutes: result.time_entries.duration_minutes,
      description: result.time_entries.description,
      created_at: result.time_entries.created_at
    }));
  } catch (error) {
    console.error('Failed to fetch active time entries:', error);
    throw error;
  }
};