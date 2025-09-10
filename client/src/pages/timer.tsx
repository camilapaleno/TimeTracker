import { useState, useEffect } from "react";
import { Play, Pause, FolderPlus, Tag, StickyNote, DollarSign, MoreVertical, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { WeekPicker } from "@/components/week-picker";
import { CalendarGrid } from "@/components/calendar-grid";
import { TagSelector } from "@/components/tag-selector";
import { useTimer } from "@/hooks/use-timer";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Textarea } from "@/components/ui/textarea";
import { apiRequest } from "@/lib/queryClient";
import type { Project, TimeEntryWithDetails, Tag as TagType } from "@shared/schema";
import { startOfWeek, endOfWeek } from "date-fns";

export default function Timer() {
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [runningEntryTags, setRunningEntryTags] = useState<TagType[]>([]);
  const [tempDescription, setTempDescription] = useState("");
  const [isDescriptionOpen, setIsDescriptionOpen] = useState(false);
  const queryClient = useQueryClient();
  
  const {
    formattedTime,
    description,
    selectedProjectId,
    isRunning,
    toggleTimer,
    updateDescription,
    updateProject,
    runningEntry,
  } = useTimer();

  // Fetch projects for the dropdown
  const { data: projects = [] } = useQuery<Project[]>({
    queryKey: ["/api/projects"],
  });

  // Calculate week total
  const weekStart = startOfWeek(selectedDate, { weekStartsOn: 1 });
  const weekEnd = endOfWeek(selectedDate, { weekStartsOn: 1 });
  
  const { data: weekEntries = [] } = useQuery<TimeEntryWithDetails[]>({
    queryKey: ["/api/time-entries", { 
      startDate: weekStart.toISOString(), 
      endDate: weekEnd.toISOString() 
    }],
  });

  const weekTotal = weekEntries.reduce((sum: number, entry: TimeEntryWithDetails) => sum + (entry.duration || 0), 0);
  const weekTotalFormatted = `${Math.floor(weekTotal / 3600)}:${Math.floor((weekTotal % 3600) / 60).toString().padStart(2, '0')}:00`;

  const selectedProject = projects.find(p => p.id === selectedProjectId);

  // Add tag to time entry mutation
  const addTagMutation = useMutation({
    mutationFn: async ({ timeEntryId, tagId }: { timeEntryId: string; tagId: string }) => {
      const response = await apiRequest("POST", `/api/time-entries/${timeEntryId}/tags`, { tagId });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/time-entries"] });
    }
  });

  // Remove tag from time entry mutation
  const removeTagMutation = useMutation({
    mutationFn: async ({ timeEntryId, tagId }: { timeEntryId: string; tagId: string }) => {
      const response = await apiRequest("DELETE", `/api/time-entries/${timeEntryId}/tags/${tagId}`);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/time-entries"] });
    }
  });

  // Get running entry details from the main time entries query 
  const runningEntryWithDetails = weekEntries.find(entry => entry.id === runningEntry?.id);

  // Update local tags when running entry changes
  useEffect(() => {
    if (runningEntryWithDetails?.tags) {
      setRunningEntryTags(runningEntryWithDetails.tags);
    } else if (!isRunning) {
      setRunningEntryTags([]);
    }
  }, [runningEntryWithDetails, isRunning]);

  // Helper function to manage tag associations for running entry
  const updateRunningEntryTags = async (newTags: TagType[], oldTags: TagType[]) => {
    if (!runningEntry?.id) return;
    
    const newTagIds = new Set(newTags.map(tag => tag.id));
    const oldTagIds = new Set(oldTags.map(tag => tag.id));
    
    // Add new tags
    for (const tag of newTags) {
      if (!oldTagIds.has(tag.id)) {
        await addTagMutation.mutateAsync({ timeEntryId: runningEntry.id, tagId: tag.id });
      }
    }
    
    // Remove old tags
    for (const tag of oldTags) {
      if (!newTagIds.has(tag.id)) {
        await removeTagMutation.mutateAsync({ timeEntryId: runningEntry.id, tagId: tag.id });
      }
    }
    
    setRunningEntryTags(newTags);
  };

  // Handle description changes
  const handleDescriptionSave = () => {
    updateDescription(tempDescription);
    setIsDescriptionOpen(false);
  };

  const handleDescriptionOpen = () => {
    setTempDescription(description || "");
    setIsDescriptionOpen(true);
  };

  return (
    <div className="flex flex-col h-full" data-testid="timer-page">
      {/* Header */}
      <header className="bg-card border-b border-card-border px-6 py-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-4">
            <h1 className="text-xl font-semibold" data-testid="page-title">Hello! Let's get to work.</h1>
          </div>
          
          {/* Timer Controls */}
          <div className="flex items-center space-x-4">
            {/* Timer Display */}
            <div className="text-2xl font-mono font-bold" data-testid="timer-display">
              {formattedTime}
            </div>
            
            {/* Action Icons */}
            <div className="flex items-center space-x-2">
              {/* Tag Selector - only show when timer is running */}
              {isRunning && runningEntry && (
                <TagSelector
                  selectedTags={runningEntryTags}
                  onTagsChange={(newTags) => updateRunningEntryTags(newTags, runningEntryTags)}
                  showSelectedTags={false}
                >
                  <Button variant="ghost" size="icon" title="Add Tag" data-testid="button-add-tag">
                    <Tag className={`h-5 w-5 ${runningEntryTags.length > 0 ? 'text-primary' : 'text-muted-foreground'}`} />
                  </Button>
                </TagSelector>
              )}
              {/* Disabled tag button when not running */}
              {!isRunning && (
                <Button variant="ghost" size="icon" title="Add Tag (Timer not running)" data-testid="button-add-tag" disabled>
                  <Tag className="h-5 w-5 text-muted-foreground" />
                </Button>
              )}

              {/* Description Editor - only show when timer is running */}
              {isRunning && runningEntry && (
                <Popover open={isDescriptionOpen} onOpenChange={setIsDescriptionOpen}>
                  <PopoverTrigger asChild>
                    <Button 
                      variant="ghost" 
                      size="icon" 
                      title="Add Description" 
                      data-testid="button-add-note"
                      onClick={handleDescriptionOpen}
                    >
                      <StickyNote className={`h-5 w-5 ${description ? 'text-primary' : 'text-muted-foreground'}`} />
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-80" align="start">
                    <div className="space-y-3">
                      <h4 className="font-medium text-sm">Description</h4>
                      <Textarea
                        placeholder="What are you working on?"
                        value={tempDescription}
                        onChange={(e) => setTempDescription(e.target.value)}
                        rows={3}
                      />
                      <div className="flex justify-end space-x-2">
                        <Button 
                          variant="outline" 
                          size="sm"
                          onClick={() => setIsDescriptionOpen(false)}
                        >
                          Cancel
                        </Button>
                        <Button 
                          size="sm"
                          onClick={handleDescriptionSave}
                        >
                          Save
                        </Button>
                      </div>
                    </div>
                  </PopoverContent>
                </Popover>
              )}
              {/* Disabled description button when not running */}
              {!isRunning && (
                <Button variant="ghost" size="icon" title="Add Description (Timer not running)" data-testid="button-add-note" disabled>
                  <StickyNote className="h-5 w-5 text-muted-foreground" />
                </Button>
              )}
            </div>

            {/* Project Selector */}
            <Select value={selectedProjectId || "none"} onValueChange={(value) => updateProject(value === "none" ? null : value)}>
              <SelectTrigger className="w-48" data-testid="select-timer-project">
                <SelectValue placeholder="Select project" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">No project</SelectItem>
                {projects.map((project) => (
                  <SelectItem key={project.id} value={project.id}>
                    <div className="flex items-center space-x-2">
                      <div 
                        className="w-3 h-3 rounded-full" 
                        style={{ backgroundColor: project.color }}
                      />
                      <span>{project.name}</span>
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {/* Play/Pause Button */}
            <Button 
              onClick={toggleTimer}
              className="p-3 rounded-full"
              data-testid="button-toggle-timer"
            >
              {isRunning ? (
                <Pause className="h-6 w-6" />
              ) : (
                <Play className="h-6 w-6" />
              )}
            </Button>

          </div>
        </div>


      </header>

      {/* Timer Content */}
      <div className="flex-1 p-6 overflow-auto">
        {/* Week Navigation */}
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center space-x-4">
            <WeekPicker selectedDate={selectedDate} onDateSelect={setSelectedDate} />
            
            <div className="text-sm text-muted-foreground">
              <span className="font-medium">WEEK TOTAL</span>
              <span className="ml-2" data-testid="week-total">{weekTotalFormatted}</span>
            </div>
          </div>

        </div>

        {/* Calendar Grid */}
        <CalendarGrid selectedDate={selectedDate} />
      </div>
    </div>
  );
}
