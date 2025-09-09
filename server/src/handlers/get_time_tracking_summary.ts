import { db } from '../db';
import { tasksTable, timeEntriesTable } from '../db/schema';
import { type TimeTrackingSummary, type ReportFilterInput } from '../schema';
import { eq, and, gte, lte, sql, type SQL } from 'drizzle-orm';

export async function getTimeTrackingSummary(filters?: ReportFilterInput): Promise<TimeTrackingSummary[]> {
  try {
    // Build task-level conditions
    const taskConditions: SQL<unknown>[] = [];

    if (filters?.task_id) {
      taskConditions.push(eq(tasksTable.id, filters.task_id));
    }

    if (filters?.priority) {
      taskConditions.push(eq(tasksTable.priority, filters.priority));
    }

    if (filters?.status) {
      taskConditions.push(eq(tasksTable.status, filters.status));
    }

    // Build time entry filter conditions for conditional aggregation
    let timeEntryFilterSql = sql`1 = 1`; // Default to include all entries
    
    if (filters?.start_date && filters?.end_date) {
      timeEntryFilterSql = sql`${timeEntriesTable.start_time} >= ${filters.start_date} AND ${timeEntriesTable.start_time} <= ${filters.end_date}`;
    } else if (filters?.start_date) {
      timeEntryFilterSql = sql`${timeEntriesTable.start_time} >= ${filters.start_date}`;
    } else if (filters?.end_date) {
      timeEntryFilterSql = sql`${timeEntriesTable.start_time} <= ${filters.end_date}`;
    }

    // Build the main query with conditional aggregation
    let query = db
      .select({
        task_id: tasksTable.id,
        task_title: tasksTable.title,
        total_time_minutes: sql<number>`COALESCE(SUM(
          CASE 
            WHEN ${timeEntryFilterSql} AND ${timeEntriesTable.duration_minutes} IS NOT NULL 
            THEN ${timeEntriesTable.duration_minutes}
            ELSE 0
          END
        ), 0)`.as('total_time_minutes'),
        entry_count: sql<number>`COALESCE(SUM(
          CASE 
            WHEN ${timeEntryFilterSql} AND ${timeEntriesTable.id} IS NOT NULL 
            THEN 1
            ELSE 0
          END
        ), 0)`.as('entry_count'),
        last_worked: sql<string | null>`MAX(
          CASE 
            WHEN ${timeEntryFilterSql}
            THEN ${timeEntriesTable.start_time}
            ELSE NULL
          END
        )`.as('last_worked')
      })
      .from(tasksTable)
      .leftJoin(timeEntriesTable, eq(timeEntriesTable.task_id, tasksTable.id));

    // Apply task-level filters
    const conditionedQuery = taskConditions.length > 0 
      ? query.where(and(...taskConditions))
      : query;

    // Group by task and order by total time descending
    const results = await conditionedQuery
      .groupBy(tasksTable.id, tasksTable.title)
      .orderBy(sql`total_time_minutes DESC`)
      .execute();

    // Transform results to match schema requirements
    return results.map(result => ({
      task_id: result.task_id,
      task_title: result.task_title,
      total_time_minutes: Number(result.total_time_minutes) || 0,
      entry_count: Number(result.entry_count) || 0,
      last_worked: result.last_worked ? new Date(result.last_worked) : null
    }));
  } catch (error) {
    console.error('Time tracking summary query failed:', error);
    throw error;
  }
}