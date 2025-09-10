import { useState } from "react";
import { Share, ExternalLink, Calendar, Folder, Tag, X, Plus, MoreHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useQuery, useMutation } from "@tanstack/react-query";
import type { TimeEntryWithDetails, Project } from "@shared/schema";
import { format, startOfMonth, subMonths } from "date-fns";

export default function Reports() {
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);
  const [startDate, setStartDate] = useState(format(subMonths(new Date(), 3), "yyyy-MM-dd"));
  const [endDate, setEndDate] = useState(format(new Date(), "yyyy-MM-dd"));
  const [selectedEntries, setSelectedEntries] = useState<Set<string>>(new Set());

  // Fetch projects
  const { data: projects = [] } = useQuery<Project[]>({
    queryKey: ["/api/projects"],
  });

  // Fetch time entries with filters
  const { data: timeEntries = [], isLoading } = useQuery<TimeEntryWithDetails[]>({
    queryKey: ["/api/time-entries", startDate, endDate, selectedProjectId],
    queryFn: async () => {
      const params = new URLSearchParams({
        startDate: new Date(startDate).toISOString(),
        endDate: new Date(endDate).toISOString(),
      });
      if (selectedProjectId) {
        params.append('projectId', selectedProjectId);
      }
      const response = await fetch(`/api/time-entries?${params}`);
      if (!response.ok) throw new Error('Failed to fetch time entries');
      return response.json();
    },
  });

  // Export report mutation
  const exportReportMutation = useMutation({
    mutationFn: async (format: 'report' | 'invoice') => {
      const response = await fetch("/api/reports/export", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          startDate,
          endDate,
          projectId: selectedProjectId,
          format,
          selectedEntries: Array.from(selectedEntries)
        }),
      });
      return response.json();
    },
    onSuccess: (data) => {
      // In a real app, this would trigger a file download
      console.log("Export data:", data);
      alert(`${data.type === 'invoice' ? 'Invoice' : 'Report'} exported successfully!`);
    },
  });

  const selectedProject = projects.find(p => p.id === selectedProjectId);
  
  // Calculate totals
  const totalHours = timeEntries.reduce((sum, entry) => sum + (entry.duration || 0) / 3600, 0);
  const billableEntries = timeEntries.filter(entry => entry.hourlyRate && entry.hourlyRate > 0);
  const billableHours = billableEntries.reduce((sum, entry) => sum + (entry.duration || 0) / 3600, 0);
  const totalAmount = timeEntries.reduce((sum, entry) => {
    const rate = entry.hourlyRate || entry.project?.hourlyRate || 0;
    const hours = (entry.duration || 0) / 3600;
    return sum + (rate * hours);
  }, 0);

  const toggleEntrySelection = (entryId: string) => {
    const newSelection = new Set(selectedEntries);
    if (newSelection.has(entryId)) {
      newSelection.delete(entryId);
    } else {
      newSelection.add(entryId);
    }
    setSelectedEntries(newSelection);
  };

  const toggleAllEntries = () => {
    if (selectedEntries.size === timeEntries.length) {
      setSelectedEntries(new Set());
    } else {
      setSelectedEntries(new Set(timeEntries.map(entry => entry.id)));
    }
  };

  const formatDuration = (seconds: number) => {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    return `${hours}:${minutes.toString().padStart(2, '0')}:00`;
  };

  return (
    <div className="flex flex-col h-full" data-testid="reports-page">
      <div className="flex-1 p-6 overflow-auto">
        <div className="mb-6">
          <div className="flex items-center justify-between">
            <h1 className="text-2xl font-semibold" data-testid="page-title">Reports</h1>
            <div className="flex items-center space-x-3">
              <Button 
                onClick={() => exportReportMutation.mutate('report')}
                className="flex items-center space-x-2"
                data-testid="button-export-report"
              >
                <Share className="w-4 h-4" />
                <span>Save and share</span>
              </Button>
              <Button 
                variant="ghost" 
                size="icon"
                onClick={() => exportReportMutation.mutate('invoice')}
                data-testid="button-export-invoice"
              >
                <ExternalLink className="w-4 h-4" />
              </Button>
            </div>
          </div>
        </div>

        {/* Filters */}
        <div className="flex items-center space-x-4 mb-6">
          {/* Date Range Filter */}
          <Popover>
            <PopoverTrigger asChild>
              <Button variant="outline" className="flex items-center space-x-2" data-testid="button-date-filter">
                <Calendar className="w-4 h-4" />
                <span>{format(new Date(startDate), "MMM d, yyyy")} - {format(new Date(endDate), "MMM d, yyyy")}</span>
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-80 p-4">
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium mb-1">Start Date</label>
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="w-full bg-input border border-border rounded px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">End Date</label>
                  <input
                    type="date"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="w-full bg-input border border-border rounded px-3 py-2"
                  />
                </div>
              </div>
            </PopoverContent>
          </Popover>

          {/* Project Filter */}
          {selectedProject && (
            <div className="flex items-center space-x-2 px-4 py-2 bg-card border border-border rounded-md">
              <Folder className="w-4 h-4" />
              <div className="w-3 h-3 rounded-full" style={{ backgroundColor: selectedProject.color }} />
              <span>Project is {selectedProject.name}</span>
              <Button
                variant="ghost"
                size="icon"
                className="h-4 w-4 ml-2"
                onClick={() => setSelectedProjectId(null)}
              >
                <X className="w-3 h-3" />
              </Button>
            </div>
          )}

          {!selectedProject && (
            <Popover>
              <PopoverTrigger asChild>
                <Button variant="outline" className="flex items-center space-x-2">
                  <Folder className="w-4 h-4" />
                  <span>All Projects</span>
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-64">
                <div className="space-y-2">
                  {projects.map((project) => (
                    <Button
                      key={project.id}
                      variant="ghost"
                      className="w-full justify-start"
                      onClick={() => setSelectedProjectId(project.id)}
                    >
                      <div className="w-3 h-3 rounded-full mr-2" style={{ backgroundColor: project.color }} />
                      {project.name}
                    </Button>
                  ))}
                </div>
              </PopoverContent>
            </Popover>
          )}
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-3 gap-6 mb-8">
          <Card>
            <CardContent className="p-6">
              <div className="text-sm text-muted-foreground mb-2">Total Hours</div>
              <div className="text-2xl font-semibold" data-testid="total-hours">
                {formatDuration(totalHours * 3600)}
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-6">
              <div className="text-sm text-muted-foreground mb-2">Billable Hours</div>
              <div className="text-2xl font-semibold" data-testid="billable-hours">
                {billableHours > 0 ? formatDuration(billableHours * 3600) : "-"}
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-6">
              <div className="text-sm text-muted-foreground mb-2">Amount</div>
              <div className="text-2xl font-semibold" data-testid="total-amount">
                {totalAmount > 0 ? `$${totalAmount.toFixed(2)}` : "-"}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Time Entries Table */}
        <Card>
          <div className="flex items-center justify-between p-4 border-b border-card-border">
            <h3 className="font-medium">
              All time entries from {format(new Date(startDate), "MM/dd/yyyy")} to {format(new Date(endDate), "MM/dd/yyyy")}
            </h3>
            <Button variant="ghost" className="flex items-center space-x-2 text-primary">
              <Plus className="w-4 h-4" />
              <span>Add entry</span>
            </Button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full" data-testid="time-entries-table">
              <thead className="border-b border-card-border">
                <tr className="text-left">
                  <th className="p-4 font-medium text-muted-foreground">
                    <Checkbox
                      checked={selectedEntries.size === timeEntries.length && timeEntries.length > 0}
                      onCheckedChange={toggleAllEntries}
                      data-testid="checkbox-select-all"
                    />
                  </th>
                  <th className="p-4 font-medium text-muted-foreground">DESCRIPTION</th>
                  <th className="p-4 font-medium text-muted-foreground">DURATION</th>
                  <th className="p-4 font-medium text-muted-foreground">PROJECT</th>
                  <th className="p-4 font-medium text-muted-foreground">TAGS</th>
                  <th className="p-4 font-medium text-muted-foreground">START DATE</th>
                  <th className="p-4 font-medium text-muted-foreground">START TIME</th>
                  <th className="p-4 font-medium text-muted-foreground">STOP</th>
                  <th className="p-4"></th>
                </tr>
              </thead>
              <tbody>
                {isLoading ? (
                  <tr>
                    <td colSpan={9} className="p-8 text-center text-muted-foreground">
                      Loading time entries...
                    </td>
                  </tr>
                ) : timeEntries.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="p-8 text-center text-muted-foreground">
                      No time entries found for the selected period.
                    </td>
                  </tr>
                ) : (
                  timeEntries.map((entry) => (
                    <tr key={entry.id} className="border-b border-card-border hover:bg-muted/50" data-testid={`entry-row-${entry.id}`}>
                      <td className="p-4">
                        <Checkbox
                          checked={selectedEntries.has(entry.id)}
                          onCheckedChange={() => toggleEntrySelection(entry.id)}
                        />
                      </td>
                      <td className="p-4 font-medium">{entry.description || "No description"}</td>
                      <td className="p-4">{formatDuration(entry.duration || 0)}</td>
                      <td className="p-4">
                        {entry.project ? (
                          <div className="flex items-center space-x-2">
                            <div 
                              className="w-3 h-3 rounded-full" 
                              style={{ backgroundColor: entry.project.color }}
                            />
                            <span>{entry.project.name}</span>
                          </div>
                        ) : (
                          "-"
                        )}
                      </td>
                      <td className="p-4">-</td>
                      <td className="p-4">{format(new Date(entry.startTime), "MM/dd/yyyy")}</td>
                      <td className="p-4">{format(new Date(entry.startTime), "h:mm a")}</td>
                      <td className="p-4">
                        {entry.endTime ? format(new Date(entry.endTime), "h:mm a") : "-"}
                      </td>
                      <td className="p-4">
                        <Button variant="ghost" size="icon" className="h-6 w-6">
                          <MoreHorizontal className="w-4 h-4" />
                        </Button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </div>
  );
}
