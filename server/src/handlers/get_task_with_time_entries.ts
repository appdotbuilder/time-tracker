import { db } from '../db';
import { tasksTable, timeEntriesTable } from '../db/schema';
import { type TaskWithTimeEntries } from '../schema';
import { eq } from 'drizzle-orm';

export async function getTaskWithTimeEntries(taskId: number): Promise<TaskWithTimeEntries | null> {
  try {
    // First, check if the task exists
    const tasks = await db.select()
      .from(tasksTable)
      .where(eq(tasksTable.id, taskId))
      .execute();

    if (tasks.length === 0) {
      return null;
    }

    const task = tasks[0];

    // Get all time entries for this task
    const timeEntries = await db.select()
      .from(timeEntriesTable)
      .where(eq(timeEntriesTable.task_id, taskId))
      .execute();

    // Calculate total time from completed entries (those with end_time)
    let totalTimeMinutes = 0;
    
    const processedTimeEntries = timeEntries.map(entry => {
      let durationMinutes = entry.duration_minutes;
      
      // Calculate duration if both start and end times are present
      if (entry.start_time && entry.end_time && !durationMinutes) {
        durationMinutes = Math.floor(
          (entry.end_time.getTime() - entry.start_time.getTime()) / (1000 * 60)
        );
      }
      
      // Add to total if we have a duration
      if (durationMinutes) {
        totalTimeMinutes += durationMinutes;
      }
      
      return {
        ...entry,
        duration_minutes: durationMinutes
      };
    });

    return {
      id: task.id,
      title: task.title,
      description: task.description,
      status: task.status,
      priority: task.priority,
      due_date: task.due_date,
      created_at: task.created_at,
      updated_at: task.updated_at,
      time_entries: processedTimeEntries,
      total_time_minutes: totalTimeMinutes
    };
  } catch (error) {
    console.error('Failed to get task with time entries:', error);
    throw error;
  }
}