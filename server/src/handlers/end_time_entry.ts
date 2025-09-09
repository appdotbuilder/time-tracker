import { db } from '../db';
import { timeEntriesTable } from '../db/schema';
import { type EndTimeEntryInput, type TimeEntry } from '../schema';
import { eq, isNull } from 'drizzle-orm';

export async function endTimeEntry(input: EndTimeEntryInput): Promise<TimeEntry> {
  try {
    // First, find the time entry and verify it exists and is currently active
    const existingEntries = await db.select()
      .from(timeEntriesTable)
      .where(eq(timeEntriesTable.id, input.id))
      .execute();

    if (existingEntries.length === 0) {
      throw new Error(`Time entry with id ${input.id} not found`);
    }

    const existingEntry = existingEntries[0];

    // Check if the time entry is already ended
    if (existingEntry.end_time !== null) {
      throw new Error(`Time entry with id ${input.id} is already ended`);
    }

    // Calculate duration in minutes
    const startTime = new Date(existingEntry.start_time);
    const endTime = new Date(input.end_time);
    const durationMs = endTime.getTime() - startTime.getTime();
    const durationMinutes = Math.round(durationMs / (1000 * 60));

    // Update the time entry with end_time and calculated duration
    const result = await db.update(timeEntriesTable)
      .set({
        end_time: input.end_time,
        duration_minutes: durationMinutes
      })
      .where(eq(timeEntriesTable.id, input.id))
      .returning()
      .execute();

    return result[0];
  } catch (error) {
    console.error('End time entry failed:', error);
    throw error;
  }
}