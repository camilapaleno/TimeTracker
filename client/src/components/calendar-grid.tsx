import { useState, useRef, useCallback } from "react";
import { useQuery } from "@tanstack/react-query";
import type { TimeEntryWithDetails } from "@shared/schema";
import { format, startOfWeek, endOfWeek, eachHourOfInterval, isSameHour, addHours } from "date-fns";
import { TimeBlockModal } from "./time-block-modal";

interface CalendarGridProps {
  selectedDate: Date;
}

export function CalendarGrid({ selectedDate }: CalendarGridProps) {
  const [selectedTimeEntry, setSelectedTimeEntry] = useState<TimeEntryWithDetails | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [resizing, setResizing] = useState<{ entryId: string; handle: 'top' | 'bottom' } | null>(null);
  const [dragStart, setDragStart] = useState<{ y: number; startTime: Date; endTime?: Date } | null>(null);
  const gridRef = useRef<HTMLDivElement>(null);

  const weekStart = startOfWeek(selectedDate, { weekStartsOn: 1 });
  const weekEnd = endOfWeek(selectedDate, { weekStartsOn: 1 });

  // Fetch time entries for the week
  const { data: timeEntries = [], isLoading } = useQuery<TimeEntryWithDetails[]>({
    queryKey: ["/api/time-entries", { 
      startDate: weekStart.toISOString(), 
      endDate: weekEnd.toISOString() 
    }],
  });

  const weekdays = ["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"];
  const hours = Array.from({ length: 12 }, (_, i) => i + 9); // 9 AM to 8 PM

  // Calculate daily totals
  const dailyTotals = weekdays.map((_, dayIndex) => {
    const dayStart = new Date(weekStart);
    dayStart.setDate(dayStart.getDate() + dayIndex);
    
    const dayEntries = timeEntries.filter(entry => {
      const entryDate = new Date(entry.startTime);
      return entryDate.toDateString() === dayStart.toDateString();
    });

    const totalSeconds = dayEntries.reduce((sum, entry) => sum + (entry.duration || 0), 0);
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    return `${hours}:${minutes.toString().padStart(2, '0')}:00`;
  });

  const handleTimeBlockClick = (timeEntry: TimeEntryWithDetails) => {
    setSelectedTimeEntry(timeEntry);
    setIsModalOpen(true);
  };

  const getTimeBlockStyle = (entry: TimeEntryWithDetails, dayIndex: number) => {
    const startTime = new Date(entry.startTime);
    const endTime = entry.endTime ? new Date(entry.endTime) : new Date(startTime.getTime() + (entry.duration || 0) * 1000);
    
    // Calculate position based on hours (9 AM = 0, 10 AM = 64px, etc.)
    const startHour = startTime.getHours() + startTime.getMinutes() / 60;
    const endHour = endTime.getHours() + endTime.getMinutes() / 60;
    
    const top = Math.max(0, (startHour - 9) * 64); // 64px per hour
    const height = Math.max(16, (endHour - startHour) * 64); // Minimum 16px height
    
    return {
      top: `${top}px`,
      height: `${height}px`,
      left: '4px',
      right: '4px',
    };
  };

  const getTimeBlockColor = (entry: TimeEntryWithDetails) => {
    if (entry.project?.color) {
      const color = entry.project.color;
      // Convert hex to RGB and add opacity
      const r = parseInt(color.slice(1, 3), 16);
      const g = parseInt(color.slice(3, 5), 16);
      const b = parseInt(color.slice(5, 7), 16);
      return {
        backgroundColor: `rgba(${r}, ${g}, ${b}, 0.2)`,
        borderColor: `rgba(${r}, ${g}, ${b}, 0.4)`,
        color: color,
      };
    }
    return {
      backgroundColor: 'rgba(59, 130, 246, 0.2)',
      borderColor: 'rgba(59, 130, 246, 0.4)',
      color: '#3b82f6',
    };
  };

  const renderTimeBlock = (entry: TimeEntryWithDetails, dayIndex: number) => {
    const style = getTimeBlockStyle(entry, dayIndex);
    const colors = getTimeBlockColor(entry);
    
    return (
      <div
        key={entry.id}
        className="time-block absolute border-2 cursor-pointer transition-colors"
        style={{
          ...style,
          ...colors,
        }}
        onClick={() => handleTimeBlockClick(entry)}
        data-testid={`time-block-${entry.id}`}
      >
        <div className="p-2 overflow-hidden">
          <div className="text-xs font-medium truncate" style={{ color: colors.color }}>
            {entry.project?.name || "No Project"}
          </div>
          <div className="text-xs truncate" style={{ color: colors.color, opacity: 0.8 }}>
            {entry.description || "No description"}
          </div>
          {entry.duration && (
            <div className="text-xs" style={{ color: colors.color, opacity: 0.8 }}>
              {Math.floor(entry.duration / 3600)}:{Math.floor((entry.duration % 3600) / 60).toString().padStart(2, '0')}
            </div>
          )}
        </div>
        
        {/* Resize handles */}
        <div className="time-block-handle top" />
        <div className="time-block-handle bottom" />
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
      <div className="bg-card border border-border rounded-lg overflow-hidden" data-testid="calendar-grid">
        {/* Calendar Header */}
        <div className="grid grid-cols-8 border-b border-border">
          <div className="p-4 border-r border-border"></div>
          {weekdays.map((day, index) => (
            <div key={day} className="p-4 border-r border-border text-center last:border-r-0">
              <div className="text-sm font-medium">{day}</div>
              <div className="text-xs text-muted-foreground">{dailyTotals[index]}</div>
            </div>
          ))}
        </div>

        {/* Calendar Body */}
        <div className="relative" ref={gridRef}>
          <div className="grid grid-cols-8">
            {hours.map((hour) => (
              <div key={hour} className="contents">
                <div className="border-b border-border">
                  <div className="p-2 text-xs text-muted-foreground border-r border-border">
                    {hour === 12 ? "12:00 PM" : hour > 12 ? `${hour - 12}:00 PM` : `${hour}:00 AM`}
                  </div>
                  {Array.from({ length: 7 }, (_, dayIndex) => {
                    const dayStart = new Date(weekStart);
                    dayStart.setDate(dayStart.getDate() + dayIndex);
                    
                    // Find time entries for this day and hour
                    const dayEntries = timeEntries.filter(entry => {
                      const entryDate = new Date(entry.startTime);
                      return entryDate.toDateString() === dayStart.toDateString();
                    });

                    return (
                      <div
                        key={dayIndex}
                        className="h-16 border-r border-border relative last:border-r-0"
                        data-testid={`calendar-cell-${hour}-${dayIndex}`}
                      >
                        {dayEntries
                          .filter(entry => {
                            const startHour = new Date(entry.startTime).getHours();
                            const endTime = entry.endTime ? new Date(entry.endTime) : new Date(new Date(entry.startTime).getTime() + (entry.duration || 0) * 1000);
                            const endHour = endTime.getHours();
                            return startHour <= hour && hour < endHour;
                          })
                          .map(entry => renderTimeBlock(entry, dayIndex))}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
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
