import { db } from '../db';
import { timeEntriesTable } from '../db/schema';
import { eq } from 'drizzle-orm';

export const deleteTimeEntry = async (id: number): Promise<void> => {
  try {
    // First check if the time entry exists
    const existingEntry = await db.select()
      .from(timeEntriesTable)
      .where(eq(timeEntriesTable.id, id))
      .execute();

    if (existingEntry.length === 0) {
      throw new Error(`Time entry with id ${id} not found`);
    }

    // Delete the time entry
    await db.delete(timeEntriesTable)
      .where(eq(timeEntriesTable.id, id))
      .execute();

  } catch (error) {
    console.error('Time entry deletion failed:', error);
    throw error;
  }
};