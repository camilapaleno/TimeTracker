# Overview

This is a time tracking application built with React, Express, and PostgreSQL. The application allows users to track time across different projects, organize entries with tags, generate reports, and create invoices from tracked time. It features a modern, responsive interface with a calendar-based time visualization system and real-time timer functionality.

# User Preferences

Preferred communication style: Simple, everyday language.

# System Architecture

## Frontend Architecture
- **Framework**: React with TypeScript using Vite as the build tool
- **Routing**: Wouter for client-side routing with pages for Timer, Reports, Projects, and Invoices
- **State Management**: TanStack Query (React Query) for server state management and API caching
- **UI Framework**: Radix UI components with shadcn/ui styling system and Tailwind CSS for styling
- **Layout**: Sidebar-based navigation with responsive design supporting both desktop and mobile views

## Backend Architecture
- **Framework**: Express.js with TypeScript for the REST API server
- **API Design**: RESTful endpoints organized by resource (projects, time-entries, tags, invoices)
- **Request Handling**: JSON-based request/response with comprehensive error handling middleware
- **Development Tools**: Hot module replacement with Vite integration for development workflow

## Data Storage Solutions
- **Database**: PostgreSQL with Drizzle ORM for type-safe database operations
- **Schema Design**: Relational model with tables for users, projects, time entries, tags, invoices, and junction tables for many-to-many relationships
- **Connection**: Neon Database serverless PostgreSQL for cloud hosting
- **Migrations**: Drizzle Kit for database schema migrations and management

## Key Features Architecture
- **Time Tracking**: Real-time timer with start/stop functionality and manual time entry editing
- **Project Management**: Color-coded projects with hourly rates and archiving capabilities
- **Calendar Interface**: Week-based calendar grid showing time blocks with drag-to-resize functionality
- **Reporting System**: Filterable time entry reports with export capabilities for both reports and invoices
- **Invoice Generation**: Convert tracked time into invoices with billing information and time entry associations

## Authentication and Authorization
- **User Management**: Basic user system with username-based identification
- **Session Handling**: Default user approach for demo purposes (user "camila")
- **Data Isolation**: User-scoped data access ensuring users only see their own records

# External Dependencies

## Core Framework Dependencies
- **@tanstack/react-query**: Server state management and API caching
- **wouter**: Lightweight client-side routing for React
- **drizzle-orm**: Type-safe ORM for PostgreSQL database operations
- **express**: Node.js web framework for the REST API backend

## Database and Storage
- **@neondatabase/serverless**: Serverless PostgreSQL database connection
- **drizzle-kit**: Database migration and schema management tool
- **connect-pg-simple**: PostgreSQL session store for Express sessions

## UI and Styling
- **@radix-ui/***: Headless UI components for accessibility and functionality
- **tailwindcss**: Utility-first CSS framework for styling
- **class-variance-authority**: Type-safe variant API for component styling
- **lucide-react**: Icon library for consistent iconography

## Development Tools
- **vite**: Fast build tool and development server
- **typescript**: Type safety across the entire application
- **@replit/vite-plugin-runtime-error-modal**: Development error handling
- **tsx**: TypeScript execution for Node.js development

## Additional Utilities
- **date-fns**: Date manipulation and formatting library
- **zod**: Runtime type validation and schema definition
- **react-hook-form**: Form handling with validation
- **embla-carousel-react**: Carousel component for UI interactions