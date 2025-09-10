import { 
  type User, type InsertUser, type Project, type InsertProject,
  type Tag, type InsertTag, type TimeEntry, type InsertTimeEntry,
  type Invoice, type InsertInvoice, type TimeEntryWithDetails,
  type ProjectWithStats, type InvoiceWithDetails, type TimeEntryTag,
  type InvoiceTimeEntry
} from "@shared/schema";
import { randomUUID } from "crypto";

export interface IStorage {
  // Users
  getUser(id: string): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;

  // Projects
  getProjects(userId: string): Promise<ProjectWithStats[]>;
  getProject(id: string): Promise<Project | undefined>;
  createProject(project: InsertProject): Promise<Project>;
  updateProject(id: string, project: Partial<Project>): Promise<Project | undefined>;
  deleteProject(id: string): Promise<boolean>;

  // Tags
  getTags(userId: string): Promise<Tag[]>;
  createTag(tag: InsertTag): Promise<Tag>;
  deleteTag(id: string): Promise<boolean>;

  // Time Entries
  getTimeEntries(userId: string, startDate?: Date, endDate?: Date, projectId?: string): Promise<TimeEntryWithDetails[]>;
  getTimeEntry(id: string): Promise<TimeEntryWithDetails | undefined>;
  createTimeEntry(timeEntry: InsertTimeEntry): Promise<TimeEntry>;
  updateTimeEntry(id: string, timeEntry: Partial<TimeEntry>): Promise<TimeEntry | undefined>;
  deleteTimeEntry(id: string): Promise<boolean>;
  getRunningTimeEntry(userId: string): Promise<TimeEntry | undefined>;
  stopTimeEntry(id: string, endTime: Date): Promise<TimeEntry | undefined>;

  // Time Entry Tags
  addTimeEntryTag(timeEntryId: string, tagId: string): Promise<void>;
  removeTimeEntryTag(timeEntryId: string, tagId: string): Promise<void>;
  getTimeEntryTags(timeEntryId: string): Promise<Tag[]>;

  // Invoices
  getInvoices(userId: string): Promise<Invoice[]>;
  getInvoice(id: string): Promise<InvoiceWithDetails | undefined>;
  createInvoice(invoice: InsertInvoice): Promise<Invoice>;
  addTimeEntryToInvoice(invoiceId: string, timeEntryId: string): Promise<void>;
}

export class MemStorage implements IStorage {
  private users: Map<string, User> = new Map();
  private projects: Map<string, Project> = new Map();
  private tags: Map<string, Tag> = new Map();
  private timeEntries: Map<string, TimeEntry> = new Map();
  private timeEntryTags: Map<string, TimeEntryTag> = new Map();
  private invoices: Map<string, Invoice> = new Map();
  private invoiceTimeEntries: Map<string, InvoiceTimeEntry> = new Map();

  constructor() {
    // Initialize with sample user
    const userId = randomUUID();
    const user: User = {
      id: userId,
      username: "camila",
      password: "password",
      name: "Camila Paleno"
    };
    this.users.set(userId, user);

    // Initialize with sample projects
    const projects = [
      { name: "Sage Social", color: "#10b981", hourlyRate: 50 },
      { name: "ComfyUI", color: "#3b82f6", hourlyRate: 75 },
      { name: "DJ Print Group Newsletter", color: "#06b6d4", hourlyRate: 55 },
      { name: "KD Photography", color: "#f97316", hourlyRate: 45 },
      { name: "Algorhythm", color: "#8b5cf6", hourlyRate: 65 }
    ];

    projects.forEach(project => {
      const id = randomUUID();
      const fullProject: Project = {
        id,
        ...project,
        userId,
        createdAt: new Date(),
        archived: false
      };
      this.projects.set(id, fullProject);
    });
  }

  async getUser(id: string): Promise<User | undefined> {
    return this.users.get(id);
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    return Array.from(this.users.values()).find(user => user.username === username);
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const id = randomUUID();
    const user: User = { ...insertUser, id };
    this.users.set(id, user);
    return user;
  }

  async getProjects(userId: string): Promise<ProjectWithStats[]> {
    const projects = Array.from(this.projects.values())
      .filter(project => project.userId === userId && !project.archived);
    
    return projects.map(project => {
      const timeEntries = Array.from(this.timeEntries.values())
        .filter(entry => entry.projectId === project.id);
      
      const totalHours = timeEntries.reduce((sum, entry) => {
        return sum + (entry.duration || 0) / 3600; // Convert seconds to hours
      }, 0);

      let timeframe = 'No entries';
      if (timeEntries.length > 0) {
        try {
          const timestamps = timeEntries.map(e => {
            const startTime = e.startTime instanceof Date ? e.startTime : new Date(e.startTime);
            return isNaN(startTime.getTime()) ? 0 : startTime.getTime();
          }).filter(time => time > 0);
          
          if (timestamps.length > 0) {
            timeframe = new Date(Math.max(...timestamps)).toLocaleDateString();
          }
        } catch (timeError) {
          timeframe = 'Error calculating date';
        }
      }

      return {
        ...project,
        totalHours,
        timeframe
      };
    });
  }

  async getProject(id: string): Promise<Project | undefined> {
    return this.projects.get(id);
  }

  async createProject(project: InsertProject): Promise<Project> {
    const id = randomUUID();
    const fullProject: Project = {
      id,
      name: project.name,
      color: project.color || "#3b82f6",
      hourlyRate: project.hourlyRate || null,
      userId: project.userId,
      createdAt: new Date(),
      archived: false
    };
    this.projects.set(id, fullProject);
    return fullProject;
  }

  async updateProject(id: string, updates: Partial<Project>): Promise<Project | undefined> {
    const project = this.projects.get(id);
    if (!project) return undefined;
    
    const updatedProject = { ...project, ...updates };
    this.projects.set(id, updatedProject);
    return updatedProject;
  }

  async deleteProject(id: string): Promise<boolean> {
    return this.projects.delete(id);
  }

  async getTags(userId: string): Promise<Tag[]> {
    return Array.from(this.tags.values()).filter(tag => tag.userId === userId);
  }

  async createTag(tag: InsertTag): Promise<Tag> {
    const id = randomUUID();
    const fullTag: Tag = { ...tag, id };
    this.tags.set(id, fullTag);
    return fullTag;
  }

  async deleteTag(id: string): Promise<boolean> {
    return this.tags.delete(id);
  }

  async getTimeEntries(userId: string, startDate?: Date, endDate?: Date, projectId?: string): Promise<TimeEntryWithDetails[]> {
    let entries = Array.from(this.timeEntries.values()).filter(entry => entry.userId === userId);
    
    if (startDate) {
      entries = entries.filter(entry => entry.startTime >= startDate);
    }
    
    if (endDate) {
      entries = entries.filter(entry => entry.startTime <= endDate);
    }
    
    if (projectId) {
      entries = entries.filter(entry => entry.projectId === projectId);
    }

    return entries.map(entry => ({
      ...entry,
      project: entry.projectId ? this.projects.get(entry.projectId) : undefined,
      tags: this.getTimeEntryTagsSync(entry.id)
    }));
  }

  private getTimeEntryTagsSync(timeEntryId: string): Tag[] {
    const entryTags = Array.from(this.timeEntryTags.values())
      .filter(et => et.timeEntryId === timeEntryId);
    
    return entryTags.map(et => this.tags.get(et.tagId)).filter(Boolean) as Tag[];
  }

  async getTimeEntry(id: string): Promise<TimeEntryWithDetails | undefined> {
    const entry = this.timeEntries.get(id);
    if (!entry) return undefined;

    return {
      ...entry,
      project: entry.projectId ? this.projects.get(entry.projectId) : undefined,
      tags: await this.getTimeEntryTags(entry.id)
    };
  }

  async createTimeEntry(timeEntry: InsertTimeEntry): Promise<TimeEntry> {
    const id = randomUUID();
    const fullEntry: TimeEntry = { 
      id,
      description: timeEntry.description || null,
      startTime: timeEntry.startTime,
      endTime: timeEntry.endTime || null,
      duration: timeEntry.duration || null,
      projectId: timeEntry.projectId || null,
      userId: timeEntry.userId,
      isRunning: timeEntry.isRunning || false,
      hourlyRate: timeEntry.hourlyRate || null
    };
    this.timeEntries.set(id, fullEntry);
    return fullEntry;
  }

  async updateTimeEntry(id: string, updates: Partial<TimeEntry>): Promise<TimeEntry | undefined> {
    const entry = this.timeEntries.get(id);
    if (!entry) return undefined;
    
    const updatedEntry = { ...entry, ...updates };
    this.timeEntries.set(id, updatedEntry);
    return updatedEntry;
  }

  async deleteTimeEntry(id: string): Promise<boolean> {
    return this.timeEntries.delete(id);
  }

  async getRunningTimeEntry(userId: string): Promise<TimeEntry | undefined> {
    return Array.from(this.timeEntries.values())
      .find(entry => entry.userId === userId && entry.isRunning);
  }

  async stopTimeEntry(id: string, endTime: Date): Promise<TimeEntry | undefined> {
    const entry = this.timeEntries.get(id);
    if (!entry) {
      return undefined;
    }

    if (!entry.isRunning) {
      throw new Error("Time entry is not running");
    }

    // Ensure startTime is a Date object
    const startTime = entry.startTime instanceof Date ? entry.startTime : new Date(entry.startTime);
    
    if (isNaN(startTime.getTime())) {
      throw new Error("Invalid start time");
    }
    
    if (endTime <= startTime) {
      throw new Error("End time must be after start time");
    }

    const duration = Math.floor((endTime.getTime() - startTime.getTime()) / 1000);
    
    const updatedEntry: TimeEntry = {
      ...entry,
      endTime,
      duration,
      isRunning: false
    };
    
    this.timeEntries.set(id, updatedEntry);
    return updatedEntry;
  }

  async addTimeEntryTag(timeEntryId: string, tagId: string): Promise<void> {
    const id = randomUUID();
    const timeEntryTag: TimeEntryTag = { id, timeEntryId, tagId };
    this.timeEntryTags.set(id, timeEntryTag);
  }

  async removeTimeEntryTag(timeEntryId: string, tagId: string): Promise<void> {
    const entryTag = Array.from(this.timeEntryTags.values())
      .find(et => et.timeEntryId === timeEntryId && et.tagId === tagId);
    
    if (entryTag) {
      this.timeEntryTags.delete(entryTag.id);
    }
  }

  async getTimeEntryTags(timeEntryId: string): Promise<Tag[]> {
    const entryTags = Array.from(this.timeEntryTags.values())
      .filter(et => et.timeEntryId === timeEntryId);
    
    return entryTags.map(et => this.tags.get(et.tagId)).filter(Boolean) as Tag[];
  }

  async getInvoices(userId: string): Promise<Invoice[]> {
    return Array.from(this.invoices.values()).filter(invoice => invoice.userId === userId);
  }

  async getInvoice(id: string): Promise<InvoiceWithDetails | undefined> {
    const invoice = this.invoices.get(id);
    if (!invoice) return undefined;

    const invoiceTimeEntryIds = Array.from(this.invoiceTimeEntries.values())
      .filter(ite => ite.invoiceId === id)
      .map(ite => ite.timeEntryId);

    const timeEntries = await Promise.all(
      invoiceTimeEntryIds.map(id => this.getTimeEntry(id))
    );

    return {
      ...invoice,
      timeEntries: timeEntries.filter(Boolean) as TimeEntryWithDetails[]
    };
  }

  async createInvoice(invoice: InsertInvoice): Promise<Invoice> {
    const id = randomUUID();
    const fullInvoice: Invoice = {
      id,
      invoiceNumber: invoice.invoiceNumber,
      billedTo: invoice.billedTo,
      invoiceDate: invoice.invoiceDate,
      dueDate: invoice.dueDate,
      description: invoice.description || null,
      totalAmount: invoice.totalAmount,
      totalHours: invoice.totalHours,
      userId: invoice.userId,
      createdAt: new Date()
    };
    this.invoices.set(id, fullInvoice);
    return fullInvoice;
  }

  async addTimeEntryToInvoice(invoiceId: string, timeEntryId: string): Promise<void> {
    const id = randomUUID();
    const invoiceTimeEntry: InvoiceTimeEntry = { id, invoiceId, timeEntryId };
    this.invoiceTimeEntries.set(id, invoiceTimeEntry);
  }
}

export const storage = new MemStorage();
