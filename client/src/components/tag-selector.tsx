import { useState } from "react";
import { X, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import type { Tag } from "@shared/schema";

interface TagSelectorProps {
  children: React.ReactNode;
  selectedTags?: Tag[];
  onTagsChange?: (tags: Tag[]) => void;
  showSelectedTags?: boolean; // New prop to control tag display
}

export function TagSelector({ children, selectedTags = [], onTagsChange, showSelectedTags = true }: TagSelectorProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [newTagName, setNewTagName] = useState("");
  const queryClient = useQueryClient();

  // Fetch existing tags
  const { data: allTags = [] } = useQuery<Tag[]>({
    queryKey: ["/api/tags"],
  });

  // Create new tag mutation
  const createTagMutation = useMutation({
    mutationFn: async (name: string) => {
      const response = await apiRequest("POST", "/api/tags", { name });
      return response.json();
    },
    onSuccess: (newTag) => {
      queryClient.invalidateQueries({ queryKey: ["/api/tags"] });
      // Add the new tag to selected tags
      const updatedTags = [...selectedTags, newTag];
      onTagsChange?.(updatedTags);
      setNewTagName("");
    },
  });

  const handleCreateTag = () => {
    if (newTagName.trim()) {
      createTagMutation.mutate(newTagName.trim());
    }
  };

  const handleTagToggle = (tag: Tag) => {
    const isSelected = selectedTags.some(t => t.id === tag.id);
    let updatedTags;
    
    if (isSelected) {
      updatedTags = selectedTags.filter(t => t.id !== tag.id);
    } else {
      updatedTags = [...selectedTags, tag];
    }
    
    onTagsChange?.(updatedTags);
  };

  const handleRemoveTag = (tagId: string) => {
    const updatedTags = selectedTags.filter(t => t.id !== tagId);
    onTagsChange?.(updatedTags);
  };

  return (
    <div className="space-y-2">
      {/* Display selected tags */}
      {showSelectedTags && selectedTags.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {selectedTags.map((tag) => (
            <Badge key={tag.id} variant="secondary" className="flex items-center gap-1">
              {tag.name}
              <Button
                variant="ghost"
                size="sm"
                className="h-3 w-3 p-0 hover:bg-transparent"
                onClick={() => handleRemoveTag(tag.id)}
              >
                <X className="h-2 w-2" />
              </Button>
            </Badge>
          ))}
        </div>
      )}

      {/* Tag selector popover */}
      <Popover open={isOpen} onOpenChange={setIsOpen}>
        <PopoverTrigger asChild>
          {children}
        </PopoverTrigger>
        <PopoverContent className="w-64" align="start">
          <div className="space-y-3">
            <h4 className="font-medium text-sm">Add Tags</h4>
            
            {/* Create new tag */}
            <div className="flex gap-2">
              <Input
                placeholder="New tag name"
                value={newTagName}
                onChange={(e) => setNewTagName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    handleCreateTag();
                  }
                }}
                className="flex-1"
              />
              <Button 
                size="sm" 
                onClick={handleCreateTag}
                disabled={!newTagName.trim() || createTagMutation.isPending}
              >
                <Plus className="h-4 w-4" />
              </Button>
            </div>

            {/* Existing tags */}
            {allTags.length > 0 && (
              <div className="space-y-1">
                <div className="text-xs text-muted-foreground">Existing tags</div>
                <div className="flex flex-wrap gap-1">
                  {allTags.map((tag) => {
                    const isSelected = selectedTags.some(t => t.id === tag.id);
                    return (
                      <Button
                        key={tag.id}
                        variant={isSelected ? "default" : "outline"}
                        size="sm"
                        onClick={() => handleTagToggle(tag)}
                        className="text-xs h-6"
                      >
                        {tag.name}
                      </Button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </PopoverContent>
      </Popover>
    </div>
  );
}