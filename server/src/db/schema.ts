import { serial, text, pgTable, timestamp, integer, pgEnum } from 'drizzle-orm/pg-core';
import { relations } from 'drizzle-orm';

// Define enums
export const priorityEnum = pgEnum('priority', ['low', 'medium', 'high', 'urgent']);
export const taskStatusEnum = pgEnum('task_status', ['pending', 'in_progress', 'completed', 'cancelled']);

// Tasks table
export const tasksTable = pgTable('tasks', {
  id: serial('id').primaryKey(),
  title: text('title').notNull(),
  description: text('description'), // Nullable by default
  status: taskStatusEnum('status').notNull().default('pending'),
  priority: priorityEnum('priority').notNull().default('medium'),
  due_date: timestamp('due_date'), // Nullable by default
  created_at: timestamp('created_at').defaultNow().notNull(),
  updated_at: timestamp('updated_at').defaultNow().notNull(),
});

// Time entries table
export const timeEntriesTable = pgTable('time_entries', {
  id: serial('id').primaryKey(),
  task_id: integer('task_id').notNull().references(() => tasksTable.id, { onDelete: 'cascade' }),
  start_time: timestamp('start_time').notNull(),
  end_time: timestamp('end_time'), // Nullable - null means currently running
  duration_minutes: integer('duration_minutes'), // Calculated field, nullable
  description: text('description'), // Nullable by default
  created_at: timestamp('created_at').defaultNow().notNull(),
});

// Define relations
export const tasksRelations = relations(tasksTable, ({ many }) => ({
  timeEntries: many(timeEntriesTable),
}));

export const timeEntriesRelations = relations(timeEntriesTable, ({ one }) => ({
  task: one(tasksTable, {
    fields: [timeEntriesTable.task_id],
    references: [tasksTable.id],
  }),
}));

// TypeScript types for the table schemas
export type Task = typeof tasksTable.$inferSelect; // For SELECT operations
export type NewTask = typeof tasksTable.$inferInsert; // For INSERT operations

export type TimeEntry = typeof timeEntriesTable.$inferSelect; // For SELECT operations
export type NewTimeEntry = typeof timeEntriesTable.$inferInsert; // For INSERT operations

// Important: Export all tables and relations for proper query building
export const tables = { 
  tasks: tasksTable, 
  timeEntries: timeEntriesTable 
};

export const allRelations = {
  tasksRelations,
  timeEntriesRelations
};