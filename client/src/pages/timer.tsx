import { useState } from "react";
import { Play, Pause, FolderPlus, Tag, StickyNote, DollarSign, MoreVertical, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { WeekPicker } from "@/components/week-picker";
import { CalendarGrid } from "@/components/calendar-grid";
import { useTimer } from "@/hooks/use-timer";
import { useQuery } from "@tanstack/react-query";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { Project, TimeEntryWithDetails } from "@shared/schema";
import { startOfWeek, endOfWeek } from "date-fns";

export default function Timer() {
  const [selectedDate, setSelectedDate] = useState(new Date());
  const {
    formattedTime,
    description,
    selectedProjectId,
    isRunning,
    toggleTimer,
    updateDescription,
    updateProject,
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

  return (
    <div className="flex flex-col h-full" data-testid="timer-page">
      {/* Header */}
      <header className="bg-card border-b border-border px-6 py-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-4">
            <h1 className="text-xl font-semibold" data-testid="page-title">Timer</h1>
          </div>
          
          {/* Timer Controls */}
          <div className="flex items-center space-x-4">
            {/* Timer Display */}
            <div className="text-2xl font-mono font-bold" data-testid="timer-display">
              {formattedTime}
            </div>
            
            {/* Action Icons */}
            <div className="flex items-center space-x-2">
              <Button variant="ghost" size="icon" title="Add Project" data-testid="button-add-project">
                <FolderPlus className="h-5 w-5 text-muted-foreground" />
              </Button>
              <Button variant="ghost" size="icon" title="Add Tag" data-testid="button-add-tag">
                <Tag className="h-5 w-5 text-muted-foreground" />
              </Button>
              <Button variant="ghost" size="icon" title="Add Note" data-testid="button-add-note">
                <StickyNote className="h-5 w-5 text-muted-foreground" />
              </Button>
              <Button variant="ghost" size="icon" title="Set Rate" data-testid="button-set-rate">
                <DollarSign className="h-5 w-5 text-muted-foreground" />
              </Button>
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

            {/* Settings */}
            <Button variant="ghost" size="icon" data-testid="button-settings">
              <MoreVertical className="h-5 w-5 text-muted-foreground" />
            </Button>
          </div>
        </div>

        {/* Timer Description */}
        <div className="mt-4">
          <Input
            type="text"
            placeholder="What are you working on?"
            value={description}
            onChange={(e) => updateDescription(e.target.value)}
            className="w-full bg-transparent text-lg font-medium border-none shadow-none px-0 focus-visible:ring-0"
            data-testid="input-timer-description"
          />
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

          <Button variant="ghost" size="icon" data-testid="button-add-entry">
            <Plus className="h-5 w-5" />
          </Button>
        </div>

        {/* Calendar Grid */}
        <CalendarGrid selectedDate={selectedDate} />
      </div>
    </div>
  );
}
