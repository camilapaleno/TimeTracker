import { useState } from "react";
import { Plus, Pin, MoreHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import type { ProjectWithStats } from "@shared/schema";
import { useToast } from "@/hooks/use-toast";

export default function Projects() {
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [editingProject, setEditingProject] = useState<ProjectWithStats | null>(null);
  const [selectedProjects, setSelectedProjects] = useState<Set<string>>(new Set());
  const [showFilter, setShowFilter] = useState("all");
  const [newProject, setNewProject] = useState({
    name: "",
    gradientIndex: 0,
    hourlyRate: "",
  });
  
  const queryClient = useQueryClient();
  const { toast } = useToast();

  // Fetch projects
  const { data: projects = [], isLoading } = useQuery<ProjectWithStats[]>({
    queryKey: ["/api/projects"],
  });

  // Create project mutation
  const createProjectMutation = useMutation({
    mutationFn: async (projectData: { name: string; gradientIndex: number; hourlyRate?: number }) => {
      const response = await apiRequest("POST", "/api/projects", projectData);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/projects"] });
      setIsCreateModalOpen(false);
      setNewProject({ name: "", gradientIndex: 0, hourlyRate: "" });
      toast({ title: "Project created successfully" });
    },
    onError: () => {
      toast({ title: "Failed to create project", variant: "destructive" });
    },
  });

  // Update project mutation
  const updateProjectMutation = useMutation({
    mutationFn: async (data: { id: string; updates: Partial<ProjectWithStats> }) => {
      const response = await apiRequest("PUT", `/api/projects/${data.id}`, data.updates);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/projects"] });
      setEditingProject(null);
      toast({ title: "Project updated successfully" });
    },
    onError: () => {
      toast({ title: "Failed to update project", variant: "destructive" });
    },
  });

  // Delete project mutation
  const deleteProjectMutation = useMutation({
    mutationFn: async (id: string) => {
      const response = await apiRequest("DELETE", `/api/projects/${id}`);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/projects"] });
      toast({ title: "Project deleted successfully" });
    },
    onError: () => {
      toast({ title: "Failed to delete project", variant: "destructive" });
    },
  });

  const handleCreateProject = () => {
    if (!newProject.name.trim()) {
      toast({ title: "Project name is required", variant: "destructive" });
      return;
    }

    createProjectMutation.mutate({
      name: newProject.name,
      gradientIndex: newProject.gradientIndex,
      hourlyRate: newProject.hourlyRate ? parseFloat(newProject.hourlyRate) : undefined,
    });
  };

  const handleUpdateProject = () => {
    if (!editingProject) return;

    updateProjectMutation.mutate({
      id: editingProject.id,
      updates: {
        name: editingProject.name,
        gradientIndex: editingProject.gradientIndex,
        hourlyRate: editingProject.hourlyRate,
      },
    });
  };

  const toggleProjectSelection = (projectId: string) => {
    const newSelection = new Set(selectedProjects);
    if (newSelection.has(projectId)) {
      newSelection.delete(projectId);
    } else {
      newSelection.add(projectId);
    }
    setSelectedProjects(newSelection);
  };

  const toggleAllProjects = () => {
    if (selectedProjects.size === projects.length) {
      setSelectedProjects(new Set());
    } else {
      setSelectedProjects(new Set(projects.map(project => project.id)));
    }
  };

  const filteredProjects = projects.filter(project => {
    if (showFilter === "archived") return project.archived;
    return !project.archived; // "all" and other filters show non-archived
  });

  const formatHours = (hours: number) => {
    return `${hours.toFixed(1)} h`;
  };

  const gradientOptions = [
    { index: 0, name: "Blue Ocean", description: "Calm blue gradient" },
    { index: 1, name: "Emerald Forest", description: "Fresh green gradient" },
    { index: 2, name: "Golden Sunset", description: "Warm amber gradient" },
    { index: 3, name: "Ruby Fire", description: "Bold red gradient" },
    { index: 4, name: "Purple Dream", description: "Rich purple gradient" },
    { index: 5, name: "Cyan Wave", description: "Cool cyan gradient" },
    { index: 6, name: "Orange Glow", description: "Vibrant orange gradient" },
    { index: 7, name: "Spring Green", description: "Bright lime gradient" },
    { index: 8, name: "Pink Blossom", description: "Soft pink gradient" },
    { index: 9, name: "Indigo Night", description: "Deep indigo gradient" },
  ];

  return (
    <div className="flex flex-col h-full" data-testid="projects-page">
      <div className="flex-1 p-6 overflow-auto">
        <div className="flex items-center justify-between mb-6">
          <h1 className="text-2xl font-semibold" data-testid="page-title">Projects</h1>
          <Button 
            onClick={() => setIsCreateModalOpen(true)}
            className="flex items-center space-x-2"
            data-testid="button-new-project"
          >
            <Plus className="w-4 h-4" />
            <span>New project</span>
          </Button>
        </div>

        {/* Filter */}
        <div className="mb-6">
          <Select value={showFilter} onValueChange={setShowFilter}>
            <SelectTrigger className="w-fit">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Show All, except Archived</SelectItem>
              <SelectItem value="archived">Show Archived</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* Projects Table */}
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full" data-testid="projects-table">
              <thead className="border-b border-card-border">
                <tr className="text-left">
                  <th className="p-4">
                    <Checkbox
                      checked={selectedProjects.size === filteredProjects.length && filteredProjects.length > 0}
                      onCheckedChange={toggleAllProjects}
                      data-testid="checkbox-select-all-projects"
                    />
                  </th>
                  <th className="p-4 font-medium text-muted-foreground">PROJECT</th>
                  <th className="p-4 font-medium text-muted-foreground">TIMEFRAME</th>
                  <th className="p-4 font-medium text-muted-foreground">TIME STATUS</th>
                  <th className="p-4 font-medium text-muted-foreground">HOURLY RATE</th>
                  <th className="p-4 font-medium text-muted-foreground">ACTIONS</th>
                </tr>
              </thead>
              <tbody>
                {isLoading ? (
                  <tr>
                    <td colSpan={6} className="p-8 text-center text-muted-foreground">
                      Loading projects...
                    </td>
                  </tr>
                ) : filteredProjects.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-8 text-center text-muted-foreground">
                      {showFilter === "archived" ? "No archived projects found." : "No projects found. Create your first project to get started."}
                    </td>
                  </tr>
                ) : (
                  filteredProjects.map((project) => (
                    <tr key={project.id} className="border-b border-card-border hover:bg-muted/50" data-testid={`project-row-${project.id}`}>
                      <td className="p-4">
                        <Checkbox
                          checked={selectedProjects.has(project.id)}
                          onCheckedChange={() => toggleProjectSelection(project.id)}
                        />
                      </td>
                      <td className="p-4">
                        <div className="flex items-center space-x-3">
                          <div 
                            className={`w-3 h-3 rounded-full project-gradient-${project.gradientIndex || 0}`}
                          />
                          <span 
                            className="font-medium cursor-pointer hover:underline" 
                            onClick={() => setEditingProject(project)}
                            data-testid={`project-name-${project.id}`}
                          >
                            {project.name}
                          </span>
                        </div>
                      </td>
                      <td className="p-4">{project.timeframe}</td>
                      <td className="p-4">{formatHours(project.totalHours)}</td>
                      <td className="p-4">
                        {project.hourlyRate ? `$${project.hourlyRate}/hr` : "-"}
                      </td>
                      <td className="p-4">
                        <div className="flex items-center space-x-2">
                          <Button variant="ghost" size="icon" className="h-6 w-6">
                            <Pin className="w-4 h-4" />
                          </Button>
                          <Button variant="ghost" size="icon" className="h-6 w-6">
                            <MoreHorizontal className="w-4 h-4" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </Card>
      </div>

      {/* Create Project Modal */}
      <Dialog open={isCreateModalOpen} onOpenChange={setIsCreateModalOpen}>
        <DialogContent className="w-96 max-w-full" data-testid="create-project-modal">
          <DialogHeader>
            <DialogTitle>Create New Project</DialogTitle>
          </DialogHeader>

          <div className="space-y-4">
            <div>
              <Label className="text-sm font-medium mb-2">Project Name</Label>
              <Input
                value={newProject.name}
                onChange={(e) => setNewProject({ ...newProject, name: e.target.value })}
                placeholder="Enter project name"
                data-testid="input-project-name"
              />
            </div>

            <div>
              <Label className="text-sm font-medium mb-2">Gradient</Label>
              <div className="grid grid-cols-5 gap-2">
                {gradientOptions.map((gradient) => (
                  <button
                    key={gradient.index}
                    className={`w-12 h-8 rounded border-2 transition-all ${
                      newProject.gradientIndex === gradient.index ? "border-foreground scale-105" : "border-border"
                    } project-gradient-${gradient.index}`}
                    onClick={() => setNewProject({ ...newProject, gradientIndex: gradient.index })}
                    title={gradient.name}
                    data-testid={`gradient-option-${gradient.index}`}
                  />
                ))}
              </div>
            </div>

            <div>
              <Label className="text-sm font-medium mb-2">Hourly Rate (Optional)</Label>
              <Input
                type="number"
                value={newProject.hourlyRate}
                onChange={(e) => setNewProject({ ...newProject, hourlyRate: e.target.value })}
                placeholder="Enter hourly rate"
                min="0"
                step="0.01"
                data-testid="input-project-rate"
              />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setIsCreateModalOpen(false)} data-testid="button-cancel-create">
              Cancel
            </Button>
            <Button onClick={handleCreateProject} data-testid="button-create-project">
              Create Project
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Project Modal */}
      <Dialog open={!!editingProject} onOpenChange={() => setEditingProject(null)}>
        <DialogContent className="w-96 max-w-full" data-testid="edit-project-modal">
          <DialogHeader>
            <DialogTitle>Edit Project</DialogTitle>
          </DialogHeader>

          {editingProject && (
            <div className="space-y-4">
              <div>
                <Label className="text-sm font-medium mb-2">Project Name</Label>
                <Input
                  value={editingProject.name}
                  onChange={(e) => setEditingProject({ ...editingProject, name: e.target.value })}
                  placeholder="Enter project name"
                  data-testid="input-edit-project-name"
                />
              </div>

              <div>
                <Label className="text-sm font-medium mb-2">Gradient</Label>
                <div className="grid grid-cols-5 gap-2">
                  {gradientOptions.map((gradient) => (
                    <button
                      key={gradient.index}
                      className={`w-12 h-8 rounded border-2 transition-all ${
                        editingProject.gradientIndex === gradient.index ? "border-foreground scale-105" : "border-border"
                      } project-gradient-${gradient.index}`}
                      onClick={() => setEditingProject({ ...editingProject, gradientIndex: gradient.index })}
                      title={gradient.name}
                      data-testid={`edit-gradient-option-${gradient.index}`}
                    />
                  ))}
                </div>
              </div>

              <div>
                <Label className="text-sm font-medium mb-2">Hourly Rate (Optional)</Label>
                <Input
                  type="number"
                  value={editingProject.hourlyRate || ""}
                  onChange={(e) => setEditingProject({ 
                    ...editingProject, 
                    hourlyRate: e.target.value ? parseFloat(e.target.value) : null 
                  })}
                  placeholder="Enter hourly rate"
                  min="0"
                  step="0.01"
                  data-testid="input-edit-project-rate"
                />
              </div>
            </div>
          )}

          <DialogFooter className="flex justify-between">
            <Button 
              variant="destructive" 
              onClick={() => {
                if (editingProject && confirm("Are you sure you want to delete this project?")) {
                  deleteProjectMutation.mutate(editingProject.id);
                }
              }}
              data-testid="button-delete-project"
            >
              Delete
            </Button>
            <div className="flex space-x-2">
              <Button variant="outline" onClick={() => setEditingProject(null)} data-testid="button-cancel-edit">
                Cancel
              </Button>
              <Button onClick={handleUpdateProject} data-testid="button-save-project">
                Save Changes
              </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
