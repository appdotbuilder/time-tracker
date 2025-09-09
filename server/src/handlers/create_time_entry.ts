import { type CreateTimeEntryInput, type TimeEntry } from '../schema';

export async function createTimeEntry(input: CreateTimeEntryInput): Promise<TimeEntry> {
    // This is a placeholder declaration! Real code should be implemented here.
    // The goal of this handler is creating a new time entry for a task.
    // Should validate that the task exists, create the time entry with start_time.
    // end_time and duration_minutes should be null initially (for ongoing time tracking).
    return Promise.resolve({
        id: 0, // Placeholder ID
        task_id: input.task_id,
        start_time: input.start_time,
        end_time: null, // Initially null for ongoing tracking
        duration_minutes: null, // Will be calculated when ended
        description: input.description,
        created_at: new Date()
    } as TimeEntry);
}