import { useState, useEffect } from "react";
import { X, Tag, DollarSign, StickyNote, Clock } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import type { TimeEntryWithDetails, Project } from "@shared/schema";
import { format } from "date-fns";

interface TimeBlockModalProps {
  isOpen: boolean;
  onClose: () => void;
  timeEntry: TimeEntryWithDetails | null;
}

export function TimeBlockModal({ isOpen, onClose, timeEntry }: TimeBlockModalProps) {
  const [description, setDescription] = useState("");
  const [startTime, setStartTime] = useState("");
  const [endTime, setEndTime] = useState("");
  const [selectedProjectId, setSelectedProjectId] = useState<string>("");
  const queryClient = useQueryClient();

  // Fetch projects
  const { data: projects = [] } = useQuery<Project[]>({
    queryKey: ["/api/projects"],
  });

  // Create time entry mutation
  const createTimeEntryMutation = useMutation({
    mutationFn: async (data: {
      description?: string;
      projectId?: string;
      startTime: string;
      endTime?: string;
      duration?: number;
      userId: string;
    }) => {
      const response = await apiRequest("POST", "/api/time-entries", data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/time-entries"] });
      onClose();
    },
  });

  // Update time entry mutation
  const updateTimeEntryMutation = useMutation({
    mutationFn: async (data: {
      id: string;
      description?: string;
      projectId?: string;
      startTime?: string;
      endTime?: string;
      duration?: number;
    }) => {
      const response = await apiRequest("PUT", `/api/time-entries/${data.id}`, data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/time-entries"] });
      onClose();
    },
  });

  // Delete time entry mutation
  const deleteTimeEntryMutation = useMutation({
    mutationFn: async (id: string) => {
      const response = await apiRequest("DELETE", `/api/time-entries/${id}`);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/time-entries"] });
      onClose();
    },
  });

  useEffect(() => {
    if (timeEntry) {
      setDescription(timeEntry.description || "");
      setSelectedProjectId(timeEntry.projectId || "none");
      
      if (timeEntry.startTime) {
        const start = new Date(timeEntry.startTime);
        setStartTime(format(start, "HH:mm"));
      }
      
      if (timeEntry.endTime) {
        const end = new Date(timeEntry.endTime);
        setEndTime(format(end, "HH:mm"));
      }
    }
  }, [timeEntry]);

  const handleSave = () => {
    if (!timeEntry) return;

    const startDateTime = new Date(timeEntry.startTime);
    const [startHours, startMinutes] = startTime.split(':').map(Number);
    startDateTime.setHours(startHours, startMinutes, 0, 0);

    let endDateTime: Date | undefined;
    let duration: number | undefined;

    if (endTime) {
      endDateTime = new Date(timeEntry.startTime);
      const [endHours, endMinutes] = endTime.split(':').map(Number);
      endDateTime.setHours(endHours, endMinutes, 0, 0);
      
      // Handle next day
      if (endDateTime <= startDateTime) {
        endDateTime.setDate(endDateTime.getDate() + 1);
      }
      
      duration = Math.floor((endDateTime.getTime() - startDateTime.getTime()) / 1000);
    }

    // Check if this is a temp entry (new entry)
    if (timeEntry.id.startsWith('temp-')) {
      createTimeEntryMutation.mutate({
        description,
        projectId: selectedProjectId === "none" ? undefined : selectedProjectId,
        startTime: startDateTime.toISOString(),
        endTime: endDateTime?.toISOString(),
        duration,
        userId: timeEntry.userId,
      });
    } else {
      updateTimeEntryMutation.mutate({
        id: timeEntry.id,
        description,
        projectId: selectedProjectId === "none" ? undefined : selectedProjectId,
        startTime: startDateTime.toISOString(),
        endTime: endDateTime?.toISOString(),
        duration,
      });
    }
  };

  const handleDelete = () => {
    if (!timeEntry) return;
    if (confirm("Are you sure you want to delete this time entry?")) {
      deleteTimeEntryMutation.mutate(timeEntry.id);
    }
  };

  const selectedProject = projects.find(p => p.id === selectedProjectId);
  const durationHours = timeEntry?.duration ? (timeEntry.duration / 3600).toFixed(2) : "0.00";

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="w-96 max-w-full" data-testid="time-block-modal">
        <DialogHeader>
          <DialogTitle>{timeEntry?.description || "Edit Time Entry"}</DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {/* Project Selection */}
          <div>
            <Label className="text-sm font-medium mb-2">Project</Label>
            <div className="flex items-center space-x-2">
              {selectedProject && (
                <div 
                  className="w-3 h-3 rounded-full" 
                  style={{ backgroundColor: selectedProject.color }}
                />
              )}
              <Select value={selectedProjectId} onValueChange={setSelectedProjectId}>
                <SelectTrigger data-testid="select-project">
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
              <div className="flex items-center space-x-1 ml-auto">
                <Button variant="ghost" size="icon" className="h-6 w-6">
                  <Tag className="h-4 w-4" />
                </Button>
                <Button variant="ghost" size="icon" className="h-6 w-6">
                  <DollarSign className="h-4 w-4" />
                </Button>
                <Button variant="ghost" size="icon" className="h-6 w-6">
                  <StickyNote className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </div>

          {/* Time Range */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label className="text-sm font-medium mb-2">Start</Label>
              <div className="flex items-center space-x-2">
                <Input
                  type="time"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  data-testid="input-start-time"
                />
                <Clock className="h-4 w-4 text-muted-foreground" />
              </div>
            </div>
            <div>
              <Label className="text-sm font-medium mb-2">End</Label>
              <div className="flex items-center space-x-2">
                <Input
                  type="time"
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                  data-testid="input-end-time"
                />
                <span className="text-sm text-muted-foreground">{durationHours}h</span>
              </div>
            </div>
          </div>

          {/* Description */}
          <div>
            <Label className="text-sm font-medium mb-2">Description</Label>
            <Textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Add description..."
              rows={3}
              data-testid="textarea-description"
            />
          </div>
        </div>

        <DialogFooter className="flex justify-between">
          <Button 
            variant="destructive" 
            onClick={handleDelete}
            data-testid="button-delete-entry"
          >
            Delete
          </Button>
          <div className="flex space-x-2">
            <Button variant="outline" onClick={onClose} data-testid="button-cancel">
              Cancel
            </Button>
            <Button onClick={handleSave} data-testid="button-save">
              Save
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
