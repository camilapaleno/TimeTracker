import { useState } from "react";
import { ChevronLeft, ChevronRight, Calendar } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { format, startOfWeek, endOfWeek, addWeeks, subWeeks, startOfMonth, endOfMonth, eachDayOfInterval, isSameDay, isSameMonth } from "date-fns";

interface WeekPickerProps {
  selectedDate: Date;
  onDateSelect: (date: Date) => void;
}

export function WeekPicker({ selectedDate, onDateSelect }: WeekPickerProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [currentMonth, setCurrentMonth] = useState(selectedDate);
  const [timeframe, setTimeframe] = useState<string>("this-week");

  const weekStart = startOfWeek(selectedDate, { weekStartsOn: 1 });
  const weekEnd = endOfWeek(selectedDate, { weekStartsOn: 1 });

  const formatWeekRange = (date: Date) => {
    const start = startOfWeek(date, { weekStartsOn: 1 });
    const end = endOfWeek(date, { weekStartsOn: 1 });
    const weekNumber = Math.ceil(
      ((start.getTime() - new Date(start.getFullYear(), 0, 1).getTime()) / 86400000 + 1) / 7
    );
    return `${format(start, "MMM d")} - ${format(end, "MMM d")} · W${weekNumber}`;
  };

  const handleQuickSelect = (type: string) => {
    const today = new Date();
    let newDate = today;

    switch (type) {
      case "today":
        newDate = today;
        break;
      case "yesterday":
        newDate = new Date(today);
        newDate.setDate(today.getDate() - 1);
        break;
      case "this-week":
        newDate = today;
        break;
      case "last-week":
        newDate = subWeeks(today, 1);
        break;
    }

    onDateSelect(newDate);
    setTimeframe(type);
    setIsOpen(false);
  };

  const navigateWeek = (direction: "prev" | "next") => {
    const newDate = direction === "prev" ? subWeeks(selectedDate, 1) : addWeeks(selectedDate, 1);
    onDateSelect(newDate);
  };

  const navigateMonth = (direction: "prev" | "next") => {
    const newMonth = direction === "prev" 
      ? new Date(currentMonth.getFullYear(), currentMonth.getMonth() - 1, 1)
      : new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 1);
    setCurrentMonth(newMonth);
  };

  const handleDateClick = (date: Date) => {
    onDateSelect(date);
    setTimeframe("custom");
    setIsOpen(false);
  };

  const monthStart = startOfMonth(currentMonth);
  const monthEnd = endOfMonth(currentMonth);
  const calendarDays = eachDayOfInterval({ start: monthStart, end: monthEnd });

  const weekdays = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

  return (
    <div className="flex items-center space-x-4" data-testid="week-picker">
      <Button
        variant="ghost"
        size="icon"
        onClick={() => navigateWeek("prev")}
        data-testid="button-previous-week"
      >
        <ChevronLeft className="h-5 w-5" />
      </Button>

      <Popover open={isOpen} onOpenChange={setIsOpen}>
        <PopoverTrigger asChild>
          <Button 
            variant="outline" 
            className="flex items-center space-x-2"
            data-testid="button-week-selector"
          >
            <Calendar className="h-4 w-4" />
            <span>{formatWeekRange(selectedDate)}</span>
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-80 p-4" data-testid="week-picker-dropdown">
          {/* Quick Options */}
          <div className="space-y-2 mb-4">
            <label className="flex items-center space-x-2">
              <input
                type="radio"
                name="timeframe"
                value="today"
                checked={timeframe === "today"}
                onChange={() => handleQuickSelect("today")}
                className="w-4 h-4"
              />
              <span>Today</span>
            </label>
            <label className="flex items-center space-x-2">
              <input
                type="radio"
                name="timeframe"
                value="yesterday"
                checked={timeframe === "yesterday"}
                onChange={() => handleQuickSelect("yesterday")}
                className="w-4 h-4"
              />
              <span>Yesterday</span>
            </label>
            <label className="flex items-center space-x-2">
              <input
                type="radio"
                name="timeframe"
                value="this-week"
                checked={timeframe === "this-week"}
                onChange={() => handleQuickSelect("this-week")}
                className="w-4 h-4"
              />
              <span>This week</span>
            </label>
            <label className="flex items-center space-x-2">
              <input
                type="radio"
                name="timeframe"
                value="last-week"
                checked={timeframe === "last-week"}
                onChange={() => handleQuickSelect("last-week")}
                className="w-4 h-4"
              />
              <span>Last week</span>
            </label>
            <label className="flex items-center space-x-2">
              <input
                type="radio"
                name="timeframe"
                value="custom"
                checked={timeframe === "custom"}
                onChange={() => setTimeframe("custom")}
                className="w-4 h-4"
              />
              <span>Custom</span>
            </label>
          </div>

          {/* Mini Calendar */}
          <div className="border-t border-border pt-4">
            <div className="flex items-center justify-between mb-3">
              <Button
                variant="ghost"
                size="icon"
                onClick={() => navigateMonth("prev")}
                className="h-6 w-6"
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <span className="font-medium">{format(currentMonth, "MMMM yyyy")}</span>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => navigateMonth("next")}
                className="h-6 w-6"
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
            
            <div className="grid grid-cols-7 gap-1 text-sm">
              {weekdays.map((day) => (
                <div key={day} className="text-center text-muted-foreground py-1 text-xs">
                  {day}
                </div>
              ))}
              
              {calendarDays.map((day) => (
                <Button
                  key={day.toISOString()}
                  variant="ghost"
                  size="sm"
                  className={`h-8 w-8 p-0 text-sm ${
                    isSameDay(day, selectedDate) 
                      ? "bg-primary text-primary-foreground" 
                      : "hover:bg-muted"
                  } ${
                    !isSameMonth(day, currentMonth) ? "text-muted-foreground" : ""
                  }`}
                  onClick={() => handleDateClick(day)}
                  data-testid={`calendar-day-${day.getDate()}`}
                >
                  {day.getDate()}
                </Button>
              ))}
            </div>
          </div>
        </PopoverContent>
      </Popover>

      <Button
        variant="ghost"
        size="icon"
        onClick={() => navigateWeek("next")}
        data-testid="button-next-week"
      >
        <ChevronRight className="h-5 w-5" />
      </Button>
    </div>
  );
}
