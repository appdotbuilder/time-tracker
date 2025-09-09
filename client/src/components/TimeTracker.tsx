import { useState, useEffect, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@/components/ui/alert-dialog';
import { 
  Play, 
  Square, 
  Clock, 
  Edit, 
  Trash2, 
  Timer,

  AlertCircle
} from 'lucide-react';
import { format } from 'date-fns';
import { trpc } from '@/utils/trpc';
import type { 
  Task, 
  TimeEntry, 
  CreateTimeEntryInput, 
  EndTimeEntryInput,
  UpdateTimeEntryInput 
} from '../../../server/src/schema';

interface TimeTrackerProps {
  tasks: Task[];
  activeTimeEntries: TimeEntry[];
  onTimeTrackingUpdate: () => Promise<void>;
}

export function TimeTracker({ tasks, activeTimeEntries, onTimeTrackingUpdate }: TimeTrackerProps) {
  const [selectedTaskId, setSelectedTaskId] = useState<string>('');
  const [description, setDescription] = useState('');
  const [isStarting, setIsStarting] = useState(false);
  const [allTimeEntries, setAllTimeEntries] = useState<TimeEntry[]>([]);
  const [isLoadingEntries, setIsLoadingEntries] = useState(false);
  const [currentTime, setCurrentTime] = useState(new Date());

  // Update current time every second for live timer display
  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentTime(new Date());
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  const loadTimeEntries = useCallback(async () => {
    setIsLoadingEntries(true);
    try {
      const entries = await trpc.getTimeEntries.query({});
      setAllTimeEntries(entries);
    } catch (error) {
      console.error('Failed to load time entries:', error);
    } finally {
      setIsLoadingEntries(false);
    }
  }, []);

  useEffect(() => {
    loadTimeEntries();
  }, [loadTimeEntries]);

  const handleStartTimer = async () => {
    if (!selectedTaskId) return;
    
    setIsStarting(true);
    try {
      const startData: CreateTimeEntryInput = {
        task_id: parseInt(selectedTaskId),
        start_time: new Date(),
        description: description || null
      };
      
      await trpc.createTimeEntry.mutate(startData);
      await onTimeTrackingUpdate();
      await loadTimeEntries();
      
      // Reset form
      setSelectedTaskId('');
      setDescription('');
    } catch (error) {
      console.error('Failed to start timer:', error);
    } finally {
      setIsStarting(false);
    }
  };

  const handleStopTimer = async (entryId: number) => {
    try {
      const endData: EndTimeEntryInput = {
        id: entryId,
        end_time: new Date()
      };
      
      await trpc.endTimeEntry.mutate(endData);
      await onTimeTrackingUpdate();
      await loadTimeEntries();
    } catch (error) {
      console.error('Failed to stop timer:', error);
    }
  };

  const handleDeleteTimeEntry = async (entryId: number) => {
    try {
      await trpc.deleteTimeEntry.mutate({ id: entryId });
      await loadTimeEntries();
      await onTimeTrackingUpdate();
    } catch (error) {
      console.error('Failed to delete time entry:', error);
    }
  };

  const formatDuration = (start: Date, end?: Date): string => {
    const endTime = end || currentTime;
    const diffMs = endTime.getTime() - start.getTime();
    const minutes = Math.floor(diffMs / 60000);
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;
    
    if (hours > 0) {
      return `${hours}h ${mins}m`;
    }
    return `${mins}m`;
  };

  const getTaskById = (taskId: number) => {
    return tasks.find((task: Task) => task.id === taskId);
  };

  const availableTasks = tasks.filter((task: Task) => 
    task.status !== 'completed' && task.status !== 'cancelled'
  );

  return (
    <div className="space-y-6">
      {/* Start Timer Section */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Timer className="h-5 w-5 text-blue-600" />
            Start Time Tracking
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <label className="text-sm font-medium">Select Task</label>
              <Select value={selectedTaskId} onValueChange={setSelectedTaskId}>
                <SelectTrigger>
                  <SelectValue placeholder="Choose a task to track..." />
                </SelectTrigger>
                <SelectContent>
                  {availableTasks.map((task: Task) => (
                    <SelectItem key={task.id} value={task.id.toString()}>
                      <div className="flex items-center justify-between w-full">
                        <span>{task.title}</span>
                        <Badge variant="outline" className="ml-2 text-xs">
                          {task.priority}
                        </Badge>
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            
            <div className="space-y-2">
              <label className="text-sm font-medium">Description (Optional)</label>
              <Input
                value={description}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setDescription(e.target.value)}
                placeholder="What are you working on?"
              />
            </div>
          </div>
          
          <Button 
            onClick={handleStartTimer}
            disabled={!selectedTaskId || isStarting}
            className="w-full md:w-auto"
          >
            {isStarting ? (
              <>
                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2" />
                Starting...
              </>
            ) : (
              <>
                <Play className="mr-2 h-4 w-4" />
                Start Timer
              </>
            )}
          </Button>
        </CardContent>
      </Card>

      {/* Active Timers */}
      {activeTimeEntries.length > 0 && (
        <Card className="border-green-200 bg-green-50">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-green-800">
              <Clock className="h-5 w-5 animate-pulse" />
              Active Timers ({activeTimeEntries.length})
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {activeTimeEntries.map((entry: TimeEntry) => {
                const task = getTaskById(entry.task_id);
                return (
                  <div key={entry.id} className="bg-white p-4 rounded-lg border border-green-200">
                    <div className="flex items-center justify-between">
                      <div className="flex-1">
                        <h4 className="font-semibold text-gray-800">
                          {task ? task.title : `Task #${entry.task_id}`}
                        </h4>
                        {entry.description && (
                          <p className="text-sm text-gray-600 mt-1">{entry.description}</p>
                        )}
                        <div className="flex items-center gap-4 mt-2 text-sm text-gray-500">
                          <span>Started: {format(entry.start_time, 'HH:mm')}</span>
                          <span className="font-medium text-green-600">
                            Running: {formatDuration(entry.start_time)}
                          </span>
                        </div>
                      </div>
                      <Button
                        onClick={() => handleStopTimer(entry.id)}
                        variant="outline"
                        className="text-red-600 hover:text-red-700 border-red-200 hover:border-red-300"
                      >
                        <Square className="mr-2 h-4 w-4" />
                        Stop
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Recent Time Entries */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Clock className="h-5 w-5 text-gray-600" />
            Recent Time Entries
          </CardTitle>
        </CardHeader>
        <CardContent>
          {isLoadingEntries ? (
            <div className="flex items-center justify-center p-8">
              <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-blue-600" />
              <span className="ml-2 text-gray-600">Loading entries...</span>
            </div>
          ) : allTimeEntries.length === 0 ? (
            <div className="text-center p-8">
              <AlertCircle className="h-12 w-12 text-gray-400 mx-auto mb-4" />
              <p className="text-gray-500">No time entries yet. Start tracking your first task!</p>
            </div>
          ) : (
            <div className="space-y-3">
              {allTimeEntries
                .sort((a, b) => b.start_time.getTime() - a.start_time.getTime())
                .slice(0, 10)
                .map((entry: TimeEntry) => {
                  const task = getTaskById(entry.task_id);
                  const isActive = !entry.end_time;
                  
                  return (
                    <div 
                      key={entry.id} 
                      className={`p-4 rounded-lg border ${
                        isActive 
                          ? 'bg-green-50 border-green-200' 
                          : 'bg-white border-gray-200'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex-1">
                          <h4 className="font-semibold text-gray-800">
                            {task ? task.title : `Task #${entry.task_id}`}
                          </h4>
                          {entry.description && (
                            <p className="text-sm text-gray-600 mt-1">{entry.description}</p>
                          )}
                          <div className="flex items-center gap-4 mt-2 text-sm text-gray-500">
                            <span>
                              {format(entry.start_time, 'MMM d, HH:mm')}
                              {entry.end_time && ` - ${format(entry.end_time, 'HH:mm')}`}
                            </span>
                            <span className={`font-medium ${isActive ? 'text-green-600' : 'text-blue-600'}`}>
                              {isActive ? 'Running: ' : 'Duration: '}
                              {formatDuration(entry.start_time, entry.end_time || undefined)}
                            </span>
                          </div>
                        </div>
                        
                        <div className="flex items-center gap-2">
                          {isActive ? (
                            <Button
                              onClick={() => handleStopTimer(entry.id)}
                              variant="outline"
                              size="sm"
                              className="text-red-600 hover:text-red-700"
                            >
                              <Square className="h-4 w-4" />
                            </Button>
                          ) : (
                            <>
                              <Dialog>
                                <DialogTrigger asChild>
                                  <Button variant="outline" size="sm">
                                    <Edit className="h-4 w-4" />
                                  </Button>
                                </DialogTrigger>
                                <DialogContent>
                                  <DialogHeader>
                                    <DialogTitle>Edit Time Entry</DialogTitle>
                                  </DialogHeader>
                                  <EditTimeEntryForm
                                    entry={entry}
                                    onUpdate={async () => {
                                      await loadTimeEntries();
                                      await onTimeTrackingUpdate();
                                    }}
                                  />
                                </DialogContent>
                              </Dialog>
                              
                              <AlertDialog>
                                <AlertDialogTrigger asChild>
                                  <Button 
                                    variant="outline" 
                                    size="sm"
                                    className="text-red-600 hover:text-red-700"
                                  >
                                    <Trash2 className="h-4 w-4" />
                                  </Button>
                                </AlertDialogTrigger>
                                <AlertDialogContent>
                                  <AlertDialogHeader>
                                    <AlertDialogTitle>Delete Time Entry</AlertDialogTitle>
                                    <AlertDialogDescription>
                                      Are you sure you want to delete this time entry? This action cannot be undone.
                                    </AlertDialogDescription>
                                  </AlertDialogHeader>
                                  <AlertDialogFooter>
                                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                                    <AlertDialogAction
                                      onClick={() => handleDeleteTimeEntry(entry.id)}
                                      className="bg-red-600 hover:bg-red-700"
                                    >
                                      Delete
                                    </AlertDialogAction>
                                  </AlertDialogFooter>
                                </AlertDialogContent>
                              </AlertDialog>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

interface EditTimeEntryFormProps {
  entry: TimeEntry;
  onUpdate: () => Promise<void>;
}

function EditTimeEntryForm({ entry, onUpdate }: EditTimeEntryFormProps) {
  const [formData, setFormData] = useState({
    description: entry.description || '',
    start_time: format(entry.start_time, "yyyy-MM-dd'T'HH:mm"),
    end_time: entry.end_time ? format(entry.end_time, "yyyy-MM-dd'T'HH:mm") : ''
  });
  const [isUpdating, setIsUpdating] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsUpdating(true);
    
    try {
      const updateData: UpdateTimeEntryInput = {
        id: entry.id,
        description: formData.description || null,
        start_time: new Date(formData.start_time),
        end_time: formData.end_time ? new Date(formData.end_time) : null
      };
      
      await trpc.updateTimeEntry.mutate(updateData);
      await onUpdate();
    } catch (error) {
      console.error('Failed to update time entry:', error);
    } finally {
      setIsUpdating(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <label className="text-sm font-medium">Description</label>
        <Textarea
          value={formData.description}
          onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) =>
            setFormData(prev => ({ ...prev, description: e.target.value }))
          }
          placeholder="What were you working on?"
        />
      </div>
      
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="text-sm font-medium">Start Time</label>
          <Input
            type="datetime-local"
            value={formData.start_time}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
              setFormData(prev => ({ ...prev, start_time: e.target.value }))
            }
            required
          />
        </div>
        
        <div>
          <label className="text-sm font-medium">End Time</label>
          <Input
            type="datetime-local"
            value={formData.end_time}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
              setFormData(prev => ({ ...prev, end_time: e.target.value }))
            }
          />
        </div>
      </div>
      
      <div className="flex justify-end gap-2">
        <Button type="submit" disabled={isUpdating}>
          {isUpdating ? 'Updating...' : 'Update Entry'}
        </Button>
      </div>
    </form>
  );
}