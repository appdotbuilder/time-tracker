import { db } from '../db';
import { timeEntriesTable } from '../db/schema';
import { type UpdateTimeEntryInput, type TimeEntry } from '../schema';
import { eq } from 'drizzle-orm';

export async function updateTimeEntry(input: UpdateTimeEntryInput): Promise<TimeEntry> {
  try {
    // First, get the existing time entry to validate it exists
    const existingEntries = await db.select()
      .from(timeEntriesTable)
      .where(eq(timeEntriesTable.id, input.id))
      .execute();

    if (existingEntries.length === 0) {
      throw new Error(`Time entry with id ${input.id} not found`);
    }

    const existingEntry = existingEntries[0];

    // Prepare update values - only include fields that are provided
    const updateValues: any = {};
    
    if (input.start_time !== undefined) {
      updateValues.start_time = input.start_time;
    }
    
    if (input.end_time !== undefined) {
      updateValues.end_time = input.end_time;
    }
    
    if (input.description !== undefined) {
      updateValues.description = input.description;
    }

    // Calculate duration if start_time or end_time are being updated
    const newStartTime = input.start_time || existingEntry.start_time;
    const newEndTime = input.end_time !== undefined ? input.end_time : existingEntry.end_time;
    
    if (newStartTime && newEndTime) {
      const durationMs = newEndTime.getTime() - newStartTime.getTime();
      const durationMinutes = Math.round(durationMs / (1000 * 60));
      updateValues.duration_minutes = durationMinutes;
    } else if (input.end_time === null) {
      // If end_time is explicitly set to null, clear duration
      updateValues.duration_minutes = null;
    }

    // Update the time entry
    const result = await db.update(timeEntriesTable)
      .set(updateValues)
      .where(eq(timeEntriesTable.id, input.id))
      .returning()
      .execute();

    return result[0];
  } catch (error) {
    console.error('Time entry update failed:', error);
    throw error;
  }
}