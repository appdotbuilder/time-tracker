import { useState, useEffect, useCallback } from 'react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

import { Badge } from '@/components/ui/badge';
import { Clock, CheckCircle2, AlertCircle, Play } from 'lucide-react';
import { trpc } from '@/utils/trpc';
import type { Task, TimeEntry, TimeTrackingSummary } from '../../server/src/schema';
import { TaskForm } from './components/TaskForm';
import { TaskList } from './components/TaskList';
import { TimeTracker } from './components/TimeTracker';
import { ReportsView } from './components/ReportsView';

function App() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [activeTimeEntries, setActiveTimeEntries] = useState<TimeEntry[]>([]);
  const [summaries, setSummaries] = useState<TimeTrackingSummary[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [activeTab, setActiveTab] = useState('tasks');

  const loadTasks = useCallback(async () => {
    try {
      const result = await trpc.getTasks.query();
      setTasks(result);
    } catch (error) {
      console.error('Failed to load tasks:', error);
    }
  }, []);

  const loadActiveTimeEntries = useCallback(async () => {
    try {
      const result = await trpc.getActiveTimeEntries.query();
      setActiveTimeEntries(result);
    } catch (error) {
      console.error('Failed to load active time entries:', error);
    }
  }, []);

  const loadSummaries = useCallback(async () => {
    try {
      const result = await trpc.getTimeTrackingSummary.query();
      setSummaries(result);
    } catch (error) {
      console.error('Failed to load summaries:', error);
    }
  }, []);

  const loadAllData = useCallback(async () => {
    setIsLoading(true);
    try {
      await Promise.all([
        loadTasks(),
        loadActiveTimeEntries(),
        loadSummaries()
      ]);
    } finally {
      setIsLoading(false);
    }
  }, [loadTasks, loadActiveTimeEntries, loadSummaries]);

  useEffect(() => {
    loadAllData();
  }, [loadAllData]);

  const handleTaskCreated = useCallback(async (newTask: Task) => {
    setTasks((prev: Task[]) => [...prev, newTask]);
    await loadSummaries();
  }, [loadSummaries]);

  const handleTaskUpdated = useCallback(async (updatedTask: Task) => {
    setTasks((prev: Task[]) => 
      prev.map((task: Task) => task.id === updatedTask.id ? updatedTask : task)
    );
    await loadSummaries();
  }, [loadSummaries]);

  const handleTaskDeleted = useCallback(async (deletedTaskId: number) => {
    setTasks((prev: Task[]) => prev.filter((task: Task) => task.id !== deletedTaskId));
    await loadSummaries();
  }, [loadSummaries]);

  const handleTimeTrackingUpdate = useCallback(async () => {
    await Promise.all([
      loadActiveTimeEntries(),
      loadSummaries()
    ]);
  }, [loadActiveTimeEntries, loadSummaries]);

  // Calculate stats
  const completedTasks = tasks.filter((task: Task) => task.status === 'completed').length;
  const activeTasks = tasks.filter((task: Task) => task.status !== 'completed' && task.status !== 'cancelled').length;
  const totalActiveTime = summaries.reduce((sum: number, summary: TimeTrackingSummary) => sum + summary.total_time_minutes, 0);

  const formatTime = (minutes: number): string => {
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;
    if (hours > 0) {
      return `${hours}h ${mins}m`;
    }
    return `${mins}m`;
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 p-4">
      <div className="container mx-auto max-w-7xl">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-4xl font-bold text-gray-800 mb-2 flex items-center gap-3">
            <Clock className="text-blue-600" />
            Task Tracker Pro
          </h1>
          <p className="text-gray-600">Manage your tasks and track your time efficiently</p>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
          <Card className="bg-white shadow-lg">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-600">Active Tasks</p>
                  <p className="text-3xl font-bold text-blue-600">{activeTasks}</p>
                </div>
                <AlertCircle className="h-8 w-8 text-blue-600" />
              </div>
            </CardContent>
          </Card>

          <Card className="bg-white shadow-lg">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-600">Completed</p>
                  <p className="text-3xl font-bold text-green-600">{completedTasks}</p>
                </div>
                <CheckCircle2 className="h-8 w-8 text-green-600" />
              </div>
            </CardContent>
          </Card>

          <Card className="bg-white shadow-lg">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-600">Active Timers</p>
                  <p className="text-3xl font-bold text-orange-600">{activeTimeEntries.length}</p>
                </div>
                <Play className="h-8 w-8 text-orange-600" />
              </div>
            </CardContent>
          </Card>

          <Card className="bg-white shadow-lg">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-600">Total Time</p>
                  <p className="text-3xl font-bold text-purple-600">{formatTime(totalActiveTime)}</p>
                </div>
                <Clock className="h-8 w-8 text-purple-600" />
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Active Time Entries Banner */}
        {activeTimeEntries.length > 0 && (
          <Card className="mb-6 border-orange-200 bg-orange-50">
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Play className="h-5 w-5 text-orange-600 animate-pulse" />
                  <span className="font-semibold text-orange-800">
                    {activeTimeEntries.length} active timer{activeTimeEntries.length > 1 ? 's' : ''} running
                  </span>
                </div>
                <div className="flex gap-2">
                  {activeTimeEntries.map((entry: TimeEntry) => (
                    <Badge key={entry.id} variant="outline" className="text-orange-700 border-orange-300">
                      Timer #{entry.id}
                    </Badge>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Main Content */}
        <Card className="bg-white shadow-xl">
          <CardHeader>
            <CardTitle className="text-2xl text-gray-800">Workspace</CardTitle>
          </CardHeader>
          <CardContent>
            <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
              <TabsList className="grid w-full grid-cols-4">
                <TabsTrigger value="tasks" className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4" />
                  Tasks
                </TabsTrigger>
                <TabsTrigger value="create" className="flex items-center gap-2">
                  <AlertCircle className="h-4 w-4" />
                  Create Task
                </TabsTrigger>
                <TabsTrigger value="tracker" className="flex items-center gap-2">
                  <Play className="h-4 w-4" />
                  Time Tracker
                </TabsTrigger>
                <TabsTrigger value="reports" className="flex items-center gap-2">
                  <Clock className="h-4 w-4" />
                  Reports
                </TabsTrigger>
              </TabsList>

              <TabsContent value="tasks" className="mt-6">
                <TaskList
                  tasks={tasks}
                  onTaskUpdated={handleTaskUpdated}
                  onTaskDeleted={handleTaskDeleted}
                  isLoading={isLoading}
                />
              </TabsContent>

              <TabsContent value="create" className="mt-6">
                <TaskForm
                  onTaskCreated={handleTaskCreated}
                />
              </TabsContent>

              <TabsContent value="tracker" className="mt-6">
                <TimeTracker
                  tasks={tasks}
                  activeTimeEntries={activeTimeEntries}
                  onTimeTrackingUpdate={handleTimeTrackingUpdate}
                />
              </TabsContent>

              <TabsContent value="reports" className="mt-6">
                <ReportsView
                  summaries={summaries}
                  tasks={tasks}
                  onFiltersChanged={loadSummaries}
                />
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export default App;