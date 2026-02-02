# Akwaaba Gigs - Connecting real people to real gigs

## Overview

Akwaaba Gigs is a job marketplace platform designed to connect verified professionals with trusted employers. It features integrated ID verification, real-time application tracking, and an admin dashboard for comprehensive management. The platform supports job listings, application submissions with ID document uploads, real-time status updates via WebSockets, and email-based application tracking. Its core purpose is to facilitate secure and efficient job placement by ensuring the authenticity of both job seekers and posters, fostering trust within the marketplace.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend
- **Framework**: React 18 with TypeScript
- **Routing**: Wouter
- **State Management**: TanStack React Query
- **UI Components**: shadcn/ui (built on Radix UI)
- **Styling**: Tailwind CSS (with light/dark modes)
- **Build Tool**: Vite

### Backend
- **Framework**: Express.js 5.x on Node.js
- **Server**: HTTP with WebSocket support (`ws` library)
- **API Design**: RESTful (`/api/*`)
- **Real-time Updates**: WebSocket server (`/ws`) for application status changes.

### Data Layer
- **ORM**: Drizzle ORM with PostgreSQL
- **Schema Validation**: Zod with drizzle-zod
- **Storage Abstraction**: Interface-based (`IStorage`)
- **Database Config**: PostgreSQL via `DATABASE_URL`

### Key Design Patterns
- **Shared Schema**: Types and validation in `/shared/schema.ts`
- **Path Aliases**: `@/` for client, `@shared/` for shared modules
- **Form Handling**: React Hook Form with Zod resolver
- **Theme System**: CSS variables-based theming

### Core Features
- **Application Flow**: Job listings, detailed views, application forms with document upload, success confirmation.
- **Admin Dashboard (`/hardtanh`)**: Hidden portal for application, gig poster, and gig seeker verification/rejection. Features statistics, search, filtering, custom rejection reasons, and automated email notifications.
- **Dual-Role Functionality**: Verified gig seekers can also post gigs, automatically creating and verifying their poster profile.
- **Gig Poster Features**: Create business profiles, GH Card upload for verification, define offer amounts (GHS), specify Ghana locations and service area range, upload up to 5 gig images, manage gig status (active, pending_service, completed, inactive, closed, draft).
- **Gig Seeker Profiles**: Created via signup or job application, tracks verification status (`unverified`, `pending`, `verified`, `rejected`), and chat enablement.
- **Gig Category System**: 12 Ghana-relevant categories (Home Services, Transportation, Events, Beauty & Wellness, Tech & Digital, Education, Construction, Agriculture, Business, Security, Health, Other). Category is mandatory when posting gigs. Existing gigs auto-categorized via keyword matching or admin API.
- **Rating System**: Gig posters can rate gig seekers (1-5 stars) after job completion. Seeker profiles display average ratings and reviews.
- **Chat/Messaging System**: Real-time, job-specific conversations between verified posters and chat-enabled seekers. Supports file sharing (images, documents up to 10MB). Job posters can view seeker profiles including ID verification documents directly in the chat window.
- **File Uploads**: Securely handles GH Cards, gig images, and ID documents to AWS S3.
- **S3 Job Post Backup**: All job post data is backed up to S3 (`job-posts/{jobId}.json`) for permanent record.
- **Admin Loopback API**: Direct API access for developers/admins for production data management (create/update/verify profiles).

## External Dependencies

- **Database**: PostgreSQL
- **UI Frameworks**: Radix UI, Tailwind CSS, Lucide React (icons)
- **Real-time Communication**: `ws` (WebSocket library)
- **Validation**: Zod
- **Form Management**: React Hook Form
- **Build Tools**: Vite, esbuild, tsx
- **Cloud Storage**: AWS S3 (for file uploads and backups)
- **Email Service**: Resend (for automated notifications, requires `RESEND_API_KEY`)