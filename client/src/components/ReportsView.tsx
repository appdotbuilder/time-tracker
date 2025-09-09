import { useState, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { 
  BarChart3, 
  PieChart, 
  Calendar as CalendarIcon, 
  Clock, 
  TrendingUp,
  Filter,

  AlertCircle
} from 'lucide-react';
import { format, startOfWeek, endOfWeek, startOfMonth, endOfMonth } from 'date-fns';

import { trpc } from '@/utils/trpc';
import type { 
  TimeTrackingSummary, 
  Task, 
  Priority, 
  TaskStatus, 
  ReportFilterInput 
} from '../../../server/src/schema';

interface ReportsViewProps {
  summaries: TimeTrackingSummary[];
  tasks: Task[];
  onFiltersChanged: () => Promise<void>;
}

export function ReportsView({ summaries, tasks }: ReportsViewProps) {
  const [filters, setFilters] = useState<ReportFilterInput>({});
  const [dateRange, setDateRange] = useState<'today' | 'week' | 'month' | 'custom'>('week');
  const [startDate, setStartDate] = useState<Date | undefined>(undefined);
  const [endDate, setEndDate] = useState<Date | undefined>(undefined);
  const [isLoadingFiltered, setIsLoadingFiltered] = useState(false);
  const [filteredSummaries, setFilteredSummaries] = useState<TimeTrackingSummary[]>(summaries);

  const applyFilters = useCallback(async () => {
    setIsLoadingFiltered(true);
    try {
      const filterData: ReportFilterInput = { ...filters };
      
      // Apply date range
      const today = new Date();
      switch (dateRange) {
        case 'today':
          filterData.start_date = today;
          filterData.end_date = today;
          break;
        case 'week':
          filterData.start_date = startOfWeek(today);
          filterData.end_date = endOfWeek(today);
          break;
        case 'month':
          filterData.start_date = startOfMonth(today);
          filterData.end_date = endOfMonth(today);
          break;
        case 'custom':
          if (startDate) filterData.start_date = startDate;
          if (endDate) filterData.end_date = endDate;
          break;
      }
      
      const result = await trpc.getTimeTrackingSummary.query(filterData);
      setFilteredSummaries(result);
    } catch (error) {
      console.error('Failed to load filtered summaries:', error);
      setFilteredSummaries(summaries);
    } finally {
      setIsLoadingFiltered(false);
    }
  }, [filters, dateRange, startDate, endDate, summaries]);

  const clearFilters = () => {
    setFilters({});
    setDateRange('week');
    setStartDate(undefined);
    setEndDate(undefined);
    setFilteredSummaries(summaries);
  };

  // Calculate statistics
  const totalTime = filteredSummaries.reduce((sum: number, s: TimeTrackingSummary) => sum + s.total_time_minutes, 0);
  const totalEntries = filteredSummaries.reduce((sum: number, s: TimeTrackingSummary) => sum + s.entry_count, 0);
  const averageTimePerTask = filteredSummaries.length > 0 ? totalTime / filteredSummaries.length : 0;
  
  // Get top tasks by time
  const topTasks = [...filteredSummaries]
    .sort((a, b) => b.total_time_minutes - a.total_time_minutes)
    .slice(0, 5);

  // Group by priority and status
  const tasksByPriority = tasks.reduce((acc, task: Task) => {
    acc[task.priority] = (acc[task.priority] || 0) + 1;
    return acc;
  }, {} as Record<Priority, number>);

  const tasksByStatus = tasks.reduce((acc, task: Task) => {
    acc[task.status] = (acc[task.status] || 0) + 1;
    return acc;
  }, {} as Record<TaskStatus, number>);

  const formatTime = (minutes: number): string => {
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;
    if (hours > 0) {
      return `${hours}h ${mins}m`;
    }
    return `${mins}m`;
  };



  const getPriorityColor = (priority: Priority) => {
    switch (priority) {
      case 'low': return 'bg-green-500';
      case 'medium': return 'bg-yellow-500';
      case 'high': return 'bg-orange-500';
      case 'urgent': return 'bg-red-500';
      default: return 'bg-gray-500';
    }
  };

  const getStatusColor = (status: TaskStatus) => {
    switch (status) {
      case 'pending': return 'bg-gray-500';
      case 'in_progress': return 'bg-blue-500';
      case 'completed': return 'bg-green-500';
      case 'cancelled': return 'bg-red-500';
      default: return 'bg-gray-500';
    }
  };

  return (
    <div className="space-y-6">
      {/* Filters */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Filter className="h-5 w-5 text-blue-600" />
            Report Filters
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            {/* Date Range */}
            <div className="space-y-2">
              <label className="text-sm font-medium">Date Range</label>
              <Select value={dateRange} onValueChange={(value: 'today' | 'week' | 'month' | 'custom') => setDateRange(value)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="today">Today</SelectItem>
                  <SelectItem value="week">This Week</SelectItem>
                  <SelectItem value="month">This Month</SelectItem>
                  <SelectItem value="custom">Custom Range</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Task Filter */}
            <div className="space-y-2">
              <label className="text-sm font-medium">Task</label>
              <Select 
                value={filters.task_id?.toString() || 'all'} 
                onValueChange={(value) => 
                  setFilters(prev => ({ 
                    ...prev, 
                    task_id: value === 'all' ? undefined : parseInt(value) 
                  }))
                }
              >
                <SelectTrigger>
                  <SelectValue placeholder="All Tasks" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Tasks</SelectItem>
                  {tasks.map((task: Task) => (
                    <SelectItem key={task.id} value={task.id.toString()}>
                      {task.title}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Priority Filter */}
            <div className="space-y-2">
              <label className="text-sm font-medium">Priority</label>
              <Select 
                value={filters.priority || 'all'} 
                onValueChange={(value: Priority | 'all') => 
                  setFilters(prev => ({ 
                    ...prev, 
                    priority: value === 'all' ? undefined : value 
                  }))
                }
              >
                <SelectTrigger>
                  <SelectValue placeholder="All Priorities" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Priorities</SelectItem>
                  <SelectItem value="low">Low</SelectItem>
                  <SelectItem value="medium">Medium</SelectItem>
                  <SelectItem value="high">High</SelectItem>
                  <SelectItem value="urgent">Urgent</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Status Filter */}
            <div className="space-y-2">
              <label className="text-sm font-medium">Status</label>
              <Select 
                value={filters.status || 'all'} 
                onValueChange={(value: TaskStatus | 'all') => 
                  setFilters(prev => ({ 
                    ...prev, 
                    status: value === 'all' ? undefined : value 
                  }))
                }
              >
                <SelectTrigger>
                  <SelectValue placeholder="All Statuses" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Statuses</SelectItem>
                  <SelectItem value="pending">Pending</SelectItem>
                  <SelectItem value="in_progress">In Progress</SelectItem>
                  <SelectItem value="completed">Completed</SelectItem>
                  <SelectItem value="cancelled">Cancelled</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Custom Date Range */}
          {dateRange === 'custom' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="text-sm font-medium">Start Date</label>
                <Popover>
                  <PopoverTrigger asChild>
                    <Button
                      variant="outline"
                      className={`w-full justify-start text-left font-normal ${
                        !startDate ? 'text-muted-foreground' : ''
                      }`}
                    >
                      <CalendarIcon className="mr-2 h-4 w-4" />
                      {startDate ? format(startDate, 'PPP') : 'Pick start date'}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0">
                    <Calendar
                      mode="single"
                      selected={startDate}
                      onSelect={setStartDate}
                      initialFocus
                    />
                  </PopoverContent>
                </Popover>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium">End Date</label>
                <Popover>
                  <PopoverTrigger asChild>
                    <Button
                      variant="outline"
                      className={`w-full justify-start text-left font-normal ${
                        !endDate ? 'text-muted-foreground' : ''
                      }`}
                    >
                      <CalendarIcon className="mr-2 h-4 w-4" />
                      {endDate ? format(endDate, 'PPP') : 'Pick end date'}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0">
                    <Calendar
                      mode="single"
                      selected={endDate}
                      onSelect={setEndDate}
                      initialFocus
                    />
                  </PopoverContent>
                </Popover>
              </div>
            </div>
          )}

          <div className="flex gap-2">
            <Button onClick={applyFilters} disabled={isLoadingFiltered}>
              {isLoadingFiltered ? 'Applying...' : 'Apply Filters'}
            </Button>
            <Button variant="outline" onClick={clearFilters}>
              Clear Filters
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Statistics Overview */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Total Time</p>
                <p className="text-3xl font-bold text-blue-600">{formatTime(totalTime)}</p>
              </div>
              <Clock className="h-8 w-8 text-blue-600" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Time Entries</p>
                <p className="text-3xl font-bold text-green-600">{totalEntries}</p>
              </div>
              <BarChart3 className="h-8 w-8 text-green-600" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Tracked Tasks</p>
                <p className="text-3xl font-bold text-purple-600">{filteredSummaries.length}</p>
              </div>
              <PieChart className="h-8 w-8 text-purple-600" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Avg per Task</p>
                <p className="text-3xl font-bold text-orange-600">{formatTime(Math.round(averageTimePerTask))}</p>
              </div>
              <TrendingUp className="h-8 w-8 text-orange-600" />
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Top Tasks by Time */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BarChart3 className="h-5 w-5 text-blue-600" />
              Top Tasks by Time
            </CardTitle>
          </CardHeader>
          <CardContent>
            {topTasks.length === 0 ? (
              <div className="text-center p-8">
                <AlertCircle className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                <p className="text-gray-500">No time tracking data available.</p>
              </div>
            ) : (
              <div className="space-y-4">
                {topTasks.map((summary: TimeTrackingSummary) => {
                  const percentage = totalTime > 0 ? (summary.total_time_minutes / totalTime) * 100 : 0;
                  return (
                    <div key={summary.task_id} className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-medium text-gray-700 truncate">
                          {summary.task_title}
                        </span>
                        <div className="flex items-center gap-2">
                          <span className="text-sm text-gray-600">{formatTime(summary.total_time_minutes)}</span>
                          <Badge variant="outline" className="text-xs">
                            {summary.entry_count} entries
                          </Badge>
                        </div>
                      </div>
                      <Progress value={percentage} className="h-2" />
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Task Distribution */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <PieChart className="h-5 w-5 text-green-600" />
              Task Distribution
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* By Priority */}
            <div>
              <h4 className="font-semibold text-gray-700 mb-3">By Priority</h4>
              <div className="space-y-2">
                {Object.entries(tasksByPriority).map(([priority, count]) => (
                  <div key={priority} className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className={`w-3 h-3 rounded-full ${getPriorityColor(priority as Priority)}`} />
                      <span className="text-sm capitalize">{priority}</span>
                    </div>
                    <Badge variant="outline">{count}</Badge>
                  </div>
                ))}
              </div>
            </div>

            {/* By Status */}
            <div>
              <h4 className="font-semibold text-gray-700 mb-3">By Status</h4>
              <div className="space-y-2">
                {Object.entries(tasksByStatus).map(([status, count]) => (
                  <div key={status} className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className={`w-3 h-3 rounded-full ${getStatusColor(status as TaskStatus)}`} />
                      <span className="text-sm capitalize">{status.replace('_', ' ')}</span>
                    </div>
                    <Badge variant="outline">{count}</Badge>
                  </div>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Detailed Time Entries */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Clock className="h-5 w-5 text-purple-600" />
            Detailed Time Summary
          </CardTitle>
        </CardHeader>
        <CardContent>
          {filteredSummaries.length === 0 ? (
            <div className="text-center p-8">
              <AlertCircle className="h-12 w-12 text-gray-400 mx-auto mb-4" />
              <p className="text-gray-500">No data available for the selected filters.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredSummaries
                .sort((a, b) => b.total_time_minutes - a.total_time_minutes)
                .map((summary: TimeTrackingSummary) => (
                  <div key={summary.task_id} className="bg-gray-50 p-4 rounded-lg">
                    <div className="flex items-center justify-between">
                      <div className="flex-1">
                        <h4 className="font-semibold text-gray-800">{summary.task_title}</h4>
                        <div className="flex items-center gap-4 mt-1 text-sm text-gray-600">
                          <span>Total: {formatTime(summary.total_time_minutes)}</span>
                          <span>Entries: {summary.entry_count}</span>
                          {summary.last_worked && (
                            <span>Last worked: {format(summary.last_worked, 'MMM d, yyyy')}</span>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}