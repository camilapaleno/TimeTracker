import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { insertProjectSchema, insertTagSchema, insertTimeEntrySchema, insertInvoiceSchema } from "@shared/schema";
import { z } from "zod";

export async function registerRoutes(app: Express): Promise<Server> {
  // Get default user ID (for simplicity in this demo)
  const defaultUser = await storage.getUserByUsername("camila");
  const defaultUserId = defaultUser?.id || "";

  // Projects
  app.get("/api/projects", async (req, res) => {
    try {
      const projects = await storage.getProjects(defaultUserId);
      res.json(projects);
    } catch (error) {
      console.error("Error fetching projects:", error);
      res.status(500).json({ error: "Failed to fetch projects" });
    }
  });

  app.post("/api/projects", async (req, res) => {
    try {
      const projectData = insertProjectSchema.parse({ ...req.body, userId: defaultUserId });
      const project = await storage.createProject(projectData);
      res.json(project);
    } catch (error) {
      res.status(400).json({ error: "Invalid project data" });
    }
  });

  app.put("/api/projects/:id", async (req, res) => {
    try {
      const { id } = req.params;
      const updates = req.body;
      const project = await storage.updateProject(id, updates);
      if (!project) {
        return res.status(404).json({ error: "Project not found" });
      }
      res.json(project);
    } catch (error) {
      res.status(500).json({ error: "Failed to update project" });
    }
  });

  app.delete("/api/projects/:id", async (req, res) => {
    try {
      const { id } = req.params;
      const success = await storage.deleteProject(id);
      if (!success) {
        return res.status(404).json({ error: "Project not found" });
      }
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: "Failed to delete project" });
    }
  });

  // Tags
  app.get("/api/tags", async (req, res) => {
    try {
      const tags = await storage.getTags(defaultUserId);
      res.json(tags);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch tags" });
    }
  });

  app.post("/api/tags", async (req, res) => {
    try {
      const tagData = insertTagSchema.parse({ ...req.body, userId: defaultUserId });
      const tag = await storage.createTag(tagData);
      res.json(tag);
    } catch (error) {
      res.status(400).json({ error: "Invalid tag data" });
    }
  });

  // Time Entries
  app.get("/api/time-entries", async (req, res) => {
    try {
      const { startDate, endDate, projectId } = req.query;
      const entries = await storage.getTimeEntries(
        defaultUserId,
        startDate ? new Date(startDate as string) : undefined,
        endDate ? new Date(endDate as string) : undefined,
        projectId as string
      );
      res.json(entries);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch time entries" });
    }
  });

  app.get("/api/time-entries/running", async (req, res) => {
    try {
      const runningEntry = await storage.getRunningTimeEntry(defaultUserId);
      res.json(runningEntry || null);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch running time entry" });
    }
  });

  app.post("/api/time-entries", async (req, res) => {
    try {
      // Convert ISO strings to Date objects for schema validation
      const processedBody = { ...req.body };
      if (processedBody.startTime) {
        processedBody.startTime = new Date(processedBody.startTime);
      }
      if (processedBody.endTime) {
        processedBody.endTime = new Date(processedBody.endTime);
      }
      const entryData = insertTimeEntrySchema.parse({ ...processedBody, userId: defaultUserId });
      const entry = await storage.createTimeEntry(entryData);
      res.json(entry);
    } catch (error) {
      console.error("Time entry validation error:", error);
      res.status(400).json({ error: "Invalid time entry data" });
    }
  });

  app.put("/api/time-entries/:id", async (req, res) => {
    try {
      const { id } = req.params;
      // Convert ISO strings to Date objects for consistency
      const processedUpdates = { ...req.body };
      if (processedUpdates.startTime) {
        processedUpdates.startTime = new Date(processedUpdates.startTime);
      }
      if (processedUpdates.endTime) {
        processedUpdates.endTime = new Date(processedUpdates.endTime);
      }
      const entry = await storage.updateTimeEntry(id, processedUpdates);
      if (!entry) {
        return res.status(404).json({ error: "Time entry not found" });
      }
      res.json(entry);
    } catch (error) {
      res.status(500).json({ error: "Failed to update time entry" });
    }
  });

  app.post("/api/time-entries/:id/stop", async (req, res) => {
    try {
      const { id } = req.params;
      
      if (!id || typeof id !== 'string') {
        return res.status(400).json({ error: "Invalid time entry ID" });
      }
      
      const entry = await storage.stopTimeEntry(id, new Date());
      if (!entry) {
        return res.status(404).json({ error: "Time entry not found" });
      }
      res.json(entry);
    } catch (error) {
      console.error("Error stopping time entry:", error);
      res.status(500).json({ error: "Failed to stop time entry", details: error.message });
    }
  });

  app.delete("/api/time-entries/:id", async (req, res) => {
    try {
      const { id } = req.params;
      const success = await storage.deleteTimeEntry(id);
      if (!success) {
        return res.status(404).json({ error: "Time entry not found" });
      }
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: "Failed to delete time entry" });
    }
  });

  // Time Entry Tags
  app.post("/api/time-entries/:id/tags", async (req, res) => {
    try {
      const { id } = req.params;
      const { tagId } = req.body;
      await storage.addTimeEntryTag(id, tagId);
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: "Failed to add tag to time entry" });
    }
  });

  app.delete("/api/time-entries/:entryId/tags/:tagId", async (req, res) => {
    try {
      const { entryId, tagId } = req.params;
      await storage.removeTimeEntryTag(entryId, tagId);
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: "Failed to remove tag from time entry" });
    }
  });

  // Invoices
  app.get("/api/invoices", async (req, res) => {
    try {
      const invoices = await storage.getInvoices(defaultUserId);
      res.json(invoices);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch invoices" });
    }
  });

  app.get("/api/invoices/:id", async (req, res) => {
    try {
      const { id } = req.params;
      const invoice = await storage.getInvoice(id);
      if (!invoice) {
        return res.status(404).json({ error: "Invoice not found" });
      }
      res.json(invoice);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch invoice" });
    }
  });

  app.post("/api/invoices", async (req, res) => {
    try {
      const invoiceData = insertInvoiceSchema.parse({ ...req.body, userId: defaultUserId });
      const invoice = await storage.createInvoice(invoiceData);
      res.json(invoice);
    } catch (error) {
      res.status(400).json({ error: "Invalid invoice data" });
    }
  });

  app.post("/api/invoices/:id/time-entries", async (req, res) => {
    try {
      const { id } = req.params;
      const { timeEntryId } = req.body;
      await storage.addTimeEntryToInvoice(id, timeEntryId);
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: "Failed to add time entry to invoice" });
    }
  });

  // Report generation
  app.post("/api/reports/export", async (req, res) => {
    try {
      const { startDate, endDate, projectId, format } = req.body;
      
      const entries = await storage.getTimeEntries(
        defaultUserId,
        startDate ? new Date(startDate) : undefined,
        endDate ? new Date(endDate) : undefined,
        projectId
      );

      const totalHours = entries.reduce((sum, entry) => sum + (entry.duration || 0) / 3600, 0);
      const totalAmount = entries.reduce((sum, entry) => {
        const rate = entry.hourlyRate || entry.project?.hourlyRate || 0;
        const hours = (entry.duration || 0) / 3600;
        return sum + (rate * hours);
      }, 0);

      const reportData = {
        entries,
        summary: {
          totalHours,
          totalAmount,
          entryCount: entries.length
        },
        dateRange: { startDate, endDate },
        projectId
      };

      if (format === 'invoice') {
        // For invoice format, include additional fields
        res.json({
          ...reportData,
          type: 'invoice',
          invoiceNumber: `INV-${Date.now()}`,
          dueDate: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000) // 14 days from now
        });
      } else {
        res.json({
          ...reportData,
          type: 'report'
        });
      }
    } catch (error) {
      res.status(500).json({ error: "Failed to generate report" });
    }
  });

  const httpServer = createServer(app);
  return httpServer;
}
