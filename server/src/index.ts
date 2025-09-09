import { initTRPC } from '@trpc/server';
import { createHTTPServer } from '@trpc/server/adapters/standalone';
import 'dotenv/config';
import cors from 'cors';
import superjson from 'superjson';
import { z } from 'zod';

// Import all schemas
import {
  createTaskInputSchema,
  updateTaskInputSchema,
  createTimeEntryInputSchema,
  endTimeEntryInputSchema,
  updateTimeEntryInputSchema,
  reportFilterInputSchema
} from './schema';

// Import all handlers
import { createTask } from './handlers/create_task';
import { getTasks } from './handlers/get_tasks';
import { getTaskById } from './handlers/get_task_by_id';
import { updateTask } from './handlers/update_task';
import { deleteTask } from './handlers/delete_task';
import { createTimeEntry } from './handlers/create_time_entry';
import { endTimeEntry } from './handlers/end_time_entry';
import { getTimeEntries } from './handlers/get_time_entries';
import { updateTimeEntry } from './handlers/update_time_entry';
import { deleteTimeEntry } from './handlers/delete_time_entry';
import { getTaskWithTimeEntries } from './handlers/get_task_with_time_entries';
import { getTimeTrackingSummary } from './handlers/get_time_tracking_summary';
import { getActiveTimeEntries } from './handlers/get_active_time_entries';

const t = initTRPC.create({
  transformer: superjson,
});

const publicProcedure = t.procedure;
const router = t.router;

const appRouter = router({
  // Health check
  healthcheck: publicProcedure.query(() => {
    return { status: 'ok', timestamp: new Date().toISOString() };
  }),

  // Task management routes
  createTask: publicProcedure
    .input(createTaskInputSchema)
    .mutation(({ input }) => createTask(input)),

  getTasks: publicProcedure
    .query(() => getTasks()),

  getTaskById: publicProcedure
    .input(z.object({ id: z.number() }))
    .query(({ input }) => getTaskById(input.id)),

  updateTask: publicProcedure
    .input(updateTaskInputSchema)
    .mutation(({ input }) => updateTask(input)),

  deleteTask: publicProcedure
    .input(z.object({ id: z.number() }))
    .mutation(({ input }) => deleteTask(input.id)),

  // Time entry management routes
  createTimeEntry: publicProcedure
    .input(createTimeEntryInputSchema)
    .mutation(({ input }) => createTimeEntry(input)),

  endTimeEntry: publicProcedure
    .input(endTimeEntryInputSchema)
    .mutation(({ input }) => endTimeEntry(input)),

  getTimeEntries: publicProcedure
    .input(z.object({ taskId: z.number().optional() }))
    .query(({ input }) => getTimeEntries(input.taskId)),

  updateTimeEntry: publicProcedure
    .input(updateTimeEntryInputSchema)
    .mutation(({ input }) => updateTimeEntry(input)),

  deleteTimeEntry: publicProcedure
    .input(z.object({ id: z.number() }))
    .mutation(({ input }) => deleteTimeEntry(input.id)),

  // Advanced queries and reports
  getTaskWithTimeEntries: publicProcedure
    .input(z.object({ taskId: z.number() }))
    .query(({ input }) => getTaskWithTimeEntries(input.taskId)),

  getTimeTrackingSummary: publicProcedure
    .input(reportFilterInputSchema.optional())
    .query(({ input }) => getTimeTrackingSummary(input)),

  getActiveTimeEntries: publicProcedure
    .query(() => getActiveTimeEntries()),
});

export type AppRouter = typeof appRouter;

async function start() {
  const port = process.env['SERVER_PORT'] || 2022;
  const server = createHTTPServer({
    middleware: (req, res, next) => {
      cors()(req, res, next);
    },
    router: appRouter,
    createContext() {
      return {};
    },
  });
  server.listen(port);
  console.log(`TRPC server listening at port: ${port}`);
}

start();