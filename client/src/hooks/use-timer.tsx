import { useState, useEffect, useRef } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import type { TimeEntry, TimeEntryWithDetails } from "@shared/schema";

export function useTimer() {
  const [seconds, setSeconds] = useState(0);
  const [description, setDescription] = useState("");
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);
  const intervalRef = useRef<NodeJS.Timeout | null>(null);
  const queryClient = useQueryClient();

  // Get running time entry
  const { data: runningEntry, isLoading } = useQuery<TimeEntry | null>({
    queryKey: ["/api/time-entries/running"],
    refetchInterval: 1000,
  });

  // Start timer mutation
  const startTimerMutation = useMutation({
    mutationFn: async (data: { description?: string; projectId?: string }) => {
      const response = await apiRequest("POST", "/api/time-entries", {
        description: data.description || "",
        startTime: new Date().toISOString(),
        isRunning: true,
        projectId: data.projectId || null,
        userId: "camila",
      });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/time-entries/running"] });
      queryClient.invalidateQueries({ queryKey: ["/api/time-entries"] });
    },
  });

  // Stop timer mutation
  const stopTimerMutation = useMutation({
    mutationFn: async (entryId: string) => {
      const response = await apiRequest("POST", `/api/time-entries/${entryId}/stop`);
      return response.json();
    },
    onSuccess: () => {
      // Clear the running entry immediately to provide instant feedback
      queryClient.setQueryData(["/api/time-entries/running"], null);
      queryClient.invalidateQueries({ queryKey: ["/api/time-entries/running"] });
      queryClient.invalidateQueries({ queryKey: ["/api/time-entries"] });
    },
  });

  // Update timer description mutation
  const updateTimerMutation = useMutation({
    mutationFn: async (data: { entryId: string; description: string; projectId?: string }) => {
      const response = await apiRequest("PUT", `/api/time-entries/${data.entryId}`, {
        description: data.description,
        projectId: data.projectId,
      });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/time-entries/running"] });
      queryClient.invalidateQueries({ queryKey: ["/api/time-entries"] });
    },
  });

  // Calculate current elapsed time
  useEffect(() => {
    if (runningEntry && runningEntry.startTime) {
      const startTime = new Date(runningEntry.startTime);
      const updateSeconds = () => {
        const now = new Date();
        const elapsed = Math.floor((now.getTime() - startTime.getTime()) / 1000);
        setSeconds(elapsed);
      };

      updateSeconds();
      intervalRef.current = setInterval(updateSeconds, 1000);

      return () => {
        if (intervalRef.current) {
          clearInterval(intervalRef.current);
        }
      };
    } else {
      setSeconds(0);
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
    }
  }, [runningEntry]);

  // Update local state when running entry changes
  useEffect(() => {
    if (runningEntry) {
      setDescription(runningEntry.description || "");
      setSelectedProjectId(runningEntry.projectId || null);
    } else {
      setDescription("");
      setSelectedProjectId(null);
    }
  }, [runningEntry]);

  const formatTime = (totalSeconds: number) => {
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const secs = totalSeconds % 60;
    return `${hours}:${minutes.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
  };

  const isRunning = !!runningEntry?.isRunning;

  const startTimer = () => {
    if (!isRunning) {
      startTimerMutation.mutate({
        description,
        projectId: selectedProjectId || undefined,
      });
    }
  };

  const stopTimer = () => {
    if (runningEntry?.id && isRunning) {
      stopTimerMutation.mutate(runningEntry.id);
    }
  };

  const toggleTimer = () => {
    if (isRunning) {
      stopTimer();
    } else {
      startTimer();
    }
  };

  const updateDescription = (newDescription: string) => {
    setDescription(newDescription);
    if (runningEntry?.id && isRunning) {
      updateTimerMutation.mutate({
        entryId: runningEntry.id,
        description: newDescription,
        projectId: selectedProjectId || undefined,
      });
    }
  };

  const updateProject = (projectId: string | null) => {
    setSelectedProjectId(projectId);
    if (runningEntry?.id && isRunning) {
      updateTimerMutation.mutate({
        entryId: runningEntry.id,
        description,
        projectId: projectId || undefined,
      });
    }
  };

  return {
    seconds,
    formattedTime: formatTime(seconds),
    description,
    selectedProjectId,
    isRunning,
    isLoading,
    startTimer,
    stopTimer,
    toggleTimer,
    updateDescription,
    updateProject,
    runningEntry,
  };
}
