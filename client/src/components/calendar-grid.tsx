import { useState, useRef, useCallback, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import type { TimeEntryWithDetails, TimeEntry, Project } from "@shared/schema";
import { format, startOfWeek, endOfWeek, eachHourOfInterval, isSameHour, addHours } from "date-fns";
import { TimeBlockModal } from "./time-block-modal";

interface CalendarGridProps {
  selectedDate: Date;
}

export function CalendarGrid({ selectedDate }: CalendarGridProps) {
  const [selectedTimeEntry, setSelectedTimeEntry] = useState<TimeEntryWithDetails | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [resizing, setResizing] = useState<{ entryId: string; handle: 'top' | 'bottom' } | null>(null);
  const [dragStart, setDragStart] = useState<{ y: number; startTime: Date; endTime?: Date; dayIndex: number } | null>(null);
  const [isCreatingTimeBlock, setIsCreatingTimeBlock] = useState(false);
  const [currentTime, setCurrentTime] = useState(new Date());
  const gridRef = useRef<HTMLDivElement>(null);

  const weekStart = startOfWeek(selectedDate, { weekStartsOn: 1 });
  const weekEnd = endOfWeek(selectedDate, { weekStartsOn: 1 });

  // Fetch time entries for the week
  const { data: timeEntries = [], isLoading } = useQuery<TimeEntryWithDetails[]>({
    queryKey: ["/api/time-entries", weekStart.toISOString(), weekEnd.toISOString()],
    queryFn: async () => {
      const params = new URLSearchParams({
        startDate: weekStart.toISOString(),
        endDate: weekEnd.toISOString()
      });
      const response = await fetch(`/api/time-entries?${params}`);
      if (!response.ok) throw new Error('Failed to fetch time entries');
      return response.json();
    },
  });

  // Fetch running time entry
  const { data: runningEntry } = useQuery<TimeEntry | null>({
    queryKey: ["/api/time-entries/running"],
    refetchInterval: 1000,
  });

  // Fetch projects for project display
  const { data: projects = [] } = useQuery<Project[]>({
    queryKey: ["/api/projects"],
  });

  // Update current time every minute
  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date());
    }, 60000); // Update every minute

    return () => clearInterval(timer);
  }, []);

  const weekdays = ["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"];
  const hours = Array.from({ length: 24 }, (_, i) => i); // 0 (12 AM) to 23 (11 PM)

  // Convert screen position to time
  const getTimeFromPosition = useCallback((y: number, dayIndex: number) => {
    if (!gridRef.current) return null;
    
    const rect = gridRef.current.getBoundingClientRect();
    const scrollTop = gridRef.current.scrollTop;
    const relativeY = y - rect.top + scrollTop;
    const hourHeight = 64; // 64px per hour
    const hour = Math.floor(relativeY / hourHeight); // Starting from 0 (12 AM)
    const minute = Math.floor(((relativeY % hourHeight) / hourHeight) * 60);
    
    const dayStart = new Date(weekStart);
    dayStart.setDate(dayStart.getDate() + dayIndex);
    dayStart.setHours(hour, minute, 0, 0);
    
    return dayStart;
  }, [weekStart]);

  // Merge running entry with time entries for display
  const allEntries = [...timeEntries];
  if (runningEntry && runningEntry.isRunning) {
    // Check if the running entry is already in timeEntries to avoid duplicates
    const existingIndex = allEntries.findIndex(entry => entry.id === runningEntry.id);
    // Find the project data for the running entry
    const runningProject = runningEntry.projectId ? projects.find(p => p.id === runningEntry.projectId) : undefined;
    const runningAsDisplay: TimeEntryWithDetails = {
      ...runningEntry,
      endTime: currentTime,
      duration: Math.floor((currentTime.getTime() - new Date(runningEntry.startTime).getTime()) / 1000),
      project: runningProject,
      tags: []
    };
    
    if (existingIndex >= 0) {
      // Replace the existing entry with the updated running entry
      allEntries[existingIndex] = runningAsDisplay;
    } else {
      // Add the running entry if it's not already there
      allEntries.push(runningAsDisplay);
    }
  }

  // Calculate daily totals
  const dailyTotals = weekdays.map((_, dayIndex) => {
    const dayStart = new Date(weekStart);
    dayStart.setDate(dayStart.getDate() + dayIndex);
    
    const dayEntries = allEntries.filter(entry => {
      const entryDate = new Date(entry.startTime);
      return entryDate.toDateString() === dayStart.toDateString();
    });

    const totalSeconds = dayEntries.reduce((sum, entry) => sum + (entry.duration || 0), 0);
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    return `${hours}:${minutes.toString().padStart(2, '0')}:00`;
  });

  // Get current time line position
  const getCurrentTimeLinePosition = () => {
    const hour = currentTime.getHours() + currentTime.getMinutes() / 60;
    return hour * 64; // 64px per hour, starting from 0
  };

  const handleTimeBlockClick = (timeEntry: TimeEntryWithDetails) => {
    setSelectedTimeEntry(timeEntry);
    setIsModalOpen(true);
  };

  const getTimeBlockStyle = (entry: TimeEntryWithDetails, dayIndex: number) => {
    const startTime = new Date(entry.startTime);
    const endTime = entry.endTime ? new Date(entry.endTime) : new Date(startTime.getTime() + (entry.duration || 0) * 1000);
    
    // Calculate position based on hours (0 AM = 0, 1 AM = 64px, etc.)
    const startHour = startTime.getHours() + startTime.getMinutes() / 60;
    const endHour = endTime.getHours() + endTime.getMinutes() / 60;
    
    const top = Math.max(0, startHour * 64); // 64px per hour
    const height = Math.max(16, (endHour - startHour) * 64); // Minimum 16px height
    
    return {
      top: `${top}px`,
      height: `${height}px`,
      left: '4px',
      right: '4px',
    };
  };

  const getTimeBlockGradient = (entry: TimeEntryWithDetails) => {
    if (entry.project?.gradientIndex !== undefined) {
      return `project-gradient-${entry.project.gradientIndex}`;
    }
    // Default gradient for projects without gradientIndex
    return 'project-gradient-0';
  };

  const renderTimeBlock = (entry: TimeEntryWithDetails, dayIndex: number) => {
    const style = getTimeBlockStyle(entry, dayIndex);
    const gradientClass = getTimeBlockGradient(entry);
    const isRunning = runningEntry && entry.id === runningEntry.id;
    
    return (
      <div
        key={entry.id}
        className={`time-block absolute border-2 cursor-pointer transition-colors ${gradientClass} ${isRunning ? 'animate-pulse' : ''}`}
        style={style}
        onClick={() => handleTimeBlockClick(entry)}
        data-testid={`time-block-${entry.id}`}
      >
        <div className="p-2 overflow-hidden">
          <div className="text-xs font-medium truncate text-white">
            {entry.project?.name || "No Project"} {isRunning ? '(Running)' : ''}
          </div>
          <div className="text-xs truncate text-white opacity-90">
            {entry.description || "No description"}
          </div>
          {entry.duration && (
            <div className="text-xs text-white opacity-90">
              {Math.floor(entry.duration / 3600)}:{Math.floor((entry.duration % 3600) / 60).toString().padStart(2, '0')}
            </div>
          )}
        </div>
        
        {/* Resize handles - hide for running entries */}
        {!isRunning && (
          <>
            <div className="time-block-handle top" />
            <div className="time-block-handle bottom" />
          </>
        )}
      </div>
    );
  };

  if (isLoading) {
    return (
      <div className="bg-card border border-border rounded-lg p-6">
        <div className="text-center text-muted-foreground">Loading calendar...</div>
      </div>
    );
  }

  return (
    <>
      <div className="bg-card border border-card-border rounded-lg overflow-hidden flex flex-col" data-testid="calendar-grid">
        {/* Calendar Header - Fixed */}
        <div className="flex border-b border-card-border bg-card sticky top-0 z-10">
          <div className="w-20 p-4 border-r border-card-border"></div>
          <div className="flex-1 grid grid-cols-7">
            {weekdays.map((day, index) => (
              <div key={day} className="p-4 border-r border-card-border text-center last:border-r-0">
                <div className="text-sm font-medium">{day}</div>
                <div className="text-xs text-muted-foreground">{dailyTotals[index]}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Calendar Body - Scrollable */}
        <div className="flex overflow-auto" style={{ height: '500px' }} ref={gridRef}>
          {/* Time Column */}
          <div className="w-20 border-r border-card-border" style={{ height: hours.length * 64 }}>
            {hours.map((hour) => (
              <div key={hour} className="h-16 border-b border-card-border flex items-center justify-center">
                <div className="text-xs text-muted-foreground">
                  {hour === 0 ? "12:00 AM" : hour === 12 ? "12:00 PM" : hour > 12 ? `${hour - 12}:00 PM` : `${hour}:00 AM`}
                </div>
              </div>
            ))}
          </div>
          
          {/* Days Grid */}
          <div className="flex-1 grid grid-cols-7">
            {Array.from({ length: 7 }, (_, dayIndex) => {
              const dayStart = new Date(weekStart);
              dayStart.setDate(dayStart.getDate() + dayIndex);
              
              // Find time entries for this day
              const dayEntries = allEntries.filter(entry => {
                const entryDate = new Date(entry.startTime);
                return entryDate.toDateString() === dayStart.toDateString();
              });

              return (
                <div
                  key={dayIndex}
                  className="border-r border-card-border relative last:border-r-0"
                  style={{ height: hours.length * 64 }} // 64px per hour
                  data-testid={`calendar-day-${dayIndex}`}
                  onMouseDown={(e) => {
                    const time = getTimeFromPosition(e.clientY, dayIndex);
                    if (time) {
                      setDragStart({ y: e.clientY, startTime: time, dayIndex });
                      setIsCreatingTimeBlock(true);
                    }
                  }}
                  onMouseMove={(e) => {
                    if (dragStart && isCreatingTimeBlock && dragStart.dayIndex === dayIndex) {
                      const endTime = getTimeFromPosition(e.clientY, dayIndex);
                      if (endTime) {
                        setDragStart({ ...dragStart, endTime });
                      }
                    }
                  }}
                  onMouseUp={() => {
                    if (dragStart && dragStart.endTime && isCreatingTimeBlock) {
                      // Create new time entry
                      const duration = Math.floor((dragStart.endTime.getTime() - dragStart.startTime.getTime()) / 1000);
                      if (duration > 0) {
                        const newTimeEntry: TimeEntryWithDetails = {
                          id: 'temp-' + Date.now(),
                          description: null,
                          startTime: dragStart.startTime,
                          endTime: dragStart.endTime,
                          duration,
                          projectId: null,
                          userId: 'camila',
                          isRunning: false,
                          hourlyRate: null,
                          project: undefined,
                          tags: []
                        };
                        setSelectedTimeEntry(newTimeEntry);
                        setIsModalOpen(true);
                      }
                    }
                    setDragStart(null);
                    setIsCreatingTimeBlock(false);
                  }}
                >
                  {/* Hour lines */}
                  {hours.map((hour, hourIndex) => (
                    <div
                      key={hour}
                      className="absolute border-b border-card-border w-full"
                      style={{ top: hourIndex * 64, height: 64 }}
                    />
                  ))}
                  
                  {/* Time blocks */}
                  {dayEntries.map(entry => renderTimeBlock(entry, dayIndex))}
                  
                  {/* Current time indicator - only show if today */}
                  {dayStart.toDateString() === currentTime.toDateString() && (
                    <div
                      className="absolute z-10 w-full border-t-2 border-red-500"
                      style={{
                        top: getCurrentTimeLinePosition(),
                        left: 0,
                        right: 0,
                      }}
                    >
                      <div className="absolute -left-2 -top-1 w-2 h-2 bg-red-500 rounded-full"></div>
                    </div>
                  )}
                  
                  {/* Preview for drag creation */}
                  {dragStart && isCreatingTimeBlock && dragStart.endTime && dragStart.dayIndex === dayIndex && (
                    <div
                      className="absolute project-gradient-0 border-2 opacity-50"
                      style={{
                        top: Math.min(
                          (dragStart.startTime.getHours() + dragStart.startTime.getMinutes() / 60) * 64,
                          (dragStart.endTime.getHours() + dragStart.endTime.getMinutes() / 60) * 64
                        ),
                        height: Math.abs(
                          (dragStart.endTime.getHours() + dragStart.endTime.getMinutes() / 60) - 
                          (dragStart.startTime.getHours() + dragStart.startTime.getMinutes() / 60)
                        ) * 64,
                        left: 4,
                        right: 4
                      }}
                    />
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <TimeBlockModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        timeEntry={selectedTimeEntry}
      />
    </>
  );
}
