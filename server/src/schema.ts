import { z } from 'zod';

// Priority enum schema
export const prioritySchema = z.enum(['low', 'medium', 'high', 'urgent']);
export type Priority = z.infer<typeof prioritySchema>;

// Task status enum schema
export const taskStatusSchema = z.enum(['pending', 'in_progress', 'completed', 'cancelled']);
export type TaskStatus = z.infer<typeof taskStatusSchema>;

// Task schema
export const taskSchema = z.object({
  id: z.number(),
  title: z.string(),
  description: z.string().nullable(),
  status: taskStatusSchema,
  priority: prioritySchema,
  due_date: z.coerce.date().nullable(),
  created_at: z.coerce.date(),
  updated_at: z.coerce.date()
});

export type Task = z.infer<typeof taskSchema>;

// Time entry schema
export const timeEntrySchema = z.object({
  id: z.number(),
  task_id: z.number(),
  start_time: z.coerce.date(),
  end_time: z.coerce.date().nullable(),
  duration_minutes: z.number().int().nullable(),
  description: z.string().nullable(),
  created_at: z.coerce.date()
});

export type TimeEntry = z.infer<typeof timeEntrySchema>;

// Input schema for creating tasks
export const createTaskInputSchema = z.object({
  title: z.string().min(1, "Title is required"),
  description: z.string().nullable(),
  priority: prioritySchema.default('medium'),
  due_date: z.coerce.date().nullable()
});

export type CreateTaskInput = z.infer<typeof createTaskInputSchema>;

// Input schema for updating tasks
export const updateTaskInputSchema = z.object({
  id: z.number(),
  title: z.string().min(1, "Title is required").optional(),
  description: z.string().nullable().optional(),
  status: taskStatusSchema.optional(),
  priority: prioritySchema.optional(),
  due_date: z.coerce.date().nullable().optional()
});

export type UpdateTaskInput = z.infer<typeof updateTaskInputSchema>;

// Input schema for creating time entries
export const createTimeEntryInputSchema = z.object({
  task_id: z.number(),
  start_time: z.coerce.date(),
  description: z.string().nullable()
});

export type CreateTimeEntryInput = z.infer<typeof createTimeEntryInputSchema>;

// Input schema for ending time entries
export const endTimeEntryInputSchema = z.object({
  id: z.number(),
  end_time: z.coerce.date()
});

export type EndTimeEntryInput = z.infer<typeof endTimeEntryInputSchema>;

// Input schema for updating time entries
export const updateTimeEntryInputSchema = z.object({
  id: z.number(),
  start_time: z.coerce.date().optional(),
  end_time: z.coerce.date().nullable().optional(),
  description: z.string().nullable().optional()
});

export type UpdateTimeEntryInput = z.infer<typeof updateTimeEntryInputSchema>;

// Task with time entries schema (for detailed views)
export const taskWithTimeEntriesSchema = z.object({
  id: z.number(),
  title: z.string(),
  description: z.string().nullable(),
  status: taskStatusSchema,
  priority: prioritySchema,
  due_date: z.coerce.date().nullable(),
  created_at: z.coerce.date(),
  updated_at: z.coerce.date(),
  time_entries: z.array(timeEntrySchema),
  total_time_minutes: z.number()
});

export type TaskWithTimeEntries = z.infer<typeof taskWithTimeEntriesSchema>;

// Time tracking summary schema
export const timeTrackingSummarySchema = z.object({
  task_id: z.number(),
  task_title: z.string(),
  total_time_minutes: z.number(),
  entry_count: z.number(),
  last_worked: z.coerce.date().nullable()
});

export type TimeTrackingSummary = z.infer<typeof timeTrackingSummarySchema>;

// Report filter input schema
export const reportFilterInputSchema = z.object({
  start_date: z.coerce.date().optional(),
  end_date: z.coerce.date().optional(),
  task_id: z.number().optional(),
  priority: prioritySchema.optional(),
  status: taskStatusSchema.optional()
});

export type ReportFilterInput = z.infer<typeof reportFilterInputSchema>;