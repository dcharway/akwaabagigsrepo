import { z } from "zod";
import { pgTable, text, varchar, integer, timestamp, jsonb, serial } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";

// =============================================
// Drizzle Database Tables
// =============================================

// Gig Categories - Ghana-relevant service categories like Thumbtack
export const GIG_CATEGORIES = [
  { value: "home-services", label: "Home Services", keywords: ["cleaning", "plumbing", "electrical", "repair", "maintenance", "handyman", "carpentry", "painting", "tiling"] },
  { value: "transportation", label: "Transportation & Delivery", keywords: ["driver", "delivery", "moving", "courier", "logistics", "transport", "uber", "bolt"] },
  { value: "events", label: "Events & Entertainment", keywords: ["catering", "dj", "decoration", "photography", "videography", "event", "wedding", "party", "mc", "music"] },
  { value: "beauty-wellness", label: "Beauty & Wellness", keywords: ["hairdressing", "makeup", "barber", "salon", "spa", "massage", "nails", "beauty", "braiding"] },
  { value: "tech-digital", label: "Tech & Digital", keywords: ["web", "design", "social media", "computer", "phone", "repair", "software", "data entry", "typing", "graphics"] },
  { value: "education", label: "Education & Training", keywords: ["tutor", "teacher", "training", "lesson", "coaching", "school", "math", "english", "french"] },
  { value: "construction", label: "Construction & Trades", keywords: ["building", "mason", "welding", "roofing", "construction", "renovation", "steel", "concrete", "block"] },
  { value: "agriculture", label: "Agriculture & Gardening", keywords: ["farming", "garden", "landscaping", "lawn", "plants", "farm", "agriculture", "crop"] },
  { value: "business", label: "Business Services", keywords: ["accounting", "consulting", "legal", "secretary", "admin", "office", "bookkeeping", "tax"] },
  { value: "security", label: "Security & Safety", keywords: ["security", "guard", "watchman", "cctv", "protection", "safety"] },
  { value: "health", label: "Health & Care", keywords: ["nurse", "caregiver", "health", "medical", "elderly", "nanny", "childcare", "babysitter"] },
  { value: "other", label: "Other", keywords: [] },
] as const;

export type GigCategory = typeof GIG_CATEGORIES[number]["value"];

// Helper function to auto-categorize a job based on title and description
export function matchJobCategory(title: string, description: string): GigCategory {
  const text = `${title} ${description}`.toLowerCase();
  
  for (const category of GIG_CATEGORIES) {
    if (category.value === "other") continue; // Skip "other" - it's the fallback
    
    for (const keyword of category.keywords) {
      if (text.includes(keyword.toLowerCase())) {
        return category.value;
      }
    }
  }
  
  return "other"; // Default fallback
}

export const jobsTable = pgTable("jobs", {
  id: varchar("id", { length: 36 }).primaryKey().default(sql`gen_random_uuid()`),
  title: text("title").notNull(),
  company: text("company").notNull(),
  description: text("description").notNull(),
  location: text("location").notNull(),
  locationRange: varchar("location_range", { length: 10 }),
  salary: text("salary").notNull(),
  offerAmount: integer("offer_amount"),
  employmentType: varchar("employment_type", { length: 20 }).notNull(),
  category: varchar("category", { length: 30 }),
  requirements: jsonb("requirements").$type<string[]>().default([]),
  gigImages: jsonb("gig_images").$type<string[]>().default([]),
  postedBy: text("posted_by").notNull(),
  posterId: varchar("poster_id", { length: 36 }),
  postedDate: timestamp("posted_date").defaultNow().notNull(),
  status: varchar("status", { length: 20 }).notNull().default("active"),
});

export const applicationsTable = pgTable("applications", {
  id: varchar("id", { length: 36 }).primaryKey().default(sql`gen_random_uuid()`),
  jobId: varchar("job_id", { length: 36 }).notNull(),
  fullName: text("full_name").notNull(),
  email: text("email").notNull(),
  phone: text("phone").notNull(),
  position: text("position").notNull(),
  idDocumentName: text("id_document_name").notNull(),
  idDocumentType: text("id_document_type").notNull(),
  resumeName: text("resume_name").notNull(),
  applicationDate: timestamp("application_date").defaultNow().notNull(),
  status: varchar("status", { length: 30 }).notNull().default("pending_verification"),
  verificationResult: jsonb("verification_result"),
  verifiedDate: timestamp("verified_date"),
  rejectionReason: text("rejection_reason"),
  rejectionResolution: text("rejection_resolution"),
});

export const gigPosterProfilesTable = pgTable("gig_poster_profiles", {
  id: varchar("id", { length: 36 }).primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id", { length: 50 }).notNull().unique(),
  businessName: text("business_name").notNull(),
  businessDescription: text("business_description"),
  contactEmail: text("contact_email").notNull(),
  contactPhone: text("contact_phone"),
  location: text("location"),
  website: text("website"),
  profilePictureUrl: text("profile_picture_url"),
  ghCardImage: text("gh_card_image"),
  ghCardNumber: varchar("gh_card_number", { length: 10 }),
  verificationStatus: varchar("verification_status", { length: 20 }).notNull().default("unverified"),
  rejectionReason: text("rejection_reason"),
  rejectionResolution: text("rejection_resolution"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const ratingsTable = pgTable("ratings", {
  id: varchar("id", { length: 36 }).primaryKey().default(sql`gen_random_uuid()`),
  jobId: varchar("job_id", { length: 36 }).notNull(),
  applicationId: varchar("application_id", { length: 36 }).notNull(),
  posterId: varchar("poster_id", { length: 36 }).notNull(),
  posterName: text("poster_name").notNull(),
  gigSeekerId: text("gig_seeker_id").notNull(),
  gigSeekerName: text("gig_seeker_name").notNull(),
  rating: integer("rating").notNull(),
  review: text("review"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// Gig Seeker Profiles Table - for tracking gig seeker verification
export const gigSeekerProfilesTable = pgTable("gig_seeker_profiles", {
  id: varchar("id", { length: 36 }).primaryKey().default(sql`gen_random_uuid()`),
  email: text("email").notNull().unique(),
  fullName: text("full_name").notNull(),
  phone: text("phone"),
  location: text("location"),
  profilePictureUrl: text("profile_picture_url"),
  idDocumentUrl: text("id_document_url"),
  idDocumentType: text("id_document_type"),
  verificationStatus: varchar("verification_status", { length: 20 }).notNull().default("unverified"),
  verificationNotes: text("verification_notes"),
  rejectionReason: text("rejection_reason"),
  rejectionResolution: text("rejection_resolution"),
  canChat: varchar("can_chat", { length: 5 }).notNull().default("false"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// Chat Conversations Table
export const conversationsTable = pgTable("conversations", {
  id: varchar("id", { length: 36 }).primaryKey().default(sql`gen_random_uuid()`),
  jobId: varchar("job_id", { length: 36 }),
  jobTitle: text("job_title").default(""),
  posterId: varchar("poster_id", { length: 50 }).notNull(),
  posterName: text("poster_name").notNull(),
  seekerEmail: text("seeker_email").notNull(),
  seekerName: text("seeker_name").notNull(),
  status: varchar("status", { length: 20 }).notNull().default("active"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// Chat Messages Table
export const messagesTable = pgTable("messages", {
  id: varchar("id", { length: 36 }).primaryKey().default(sql`gen_random_uuid()`),
  conversationId: varchar("conversation_id", { length: 36 }).notNull(),
  senderType: varchar("sender_type", { length: 10 }).notNull(), // 'poster' or 'seeker'
  senderId: text("sender_id").notNull(),
  senderName: text("sender_name").notNull(),
  content: text("content").notNull(),
  fileUrl: text("file_url"),
  fileName: text("file_name"),
  fileType: text("file_type"),
  readAt: timestamp("read_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  flagged: varchar("flagged", { length: 20 }),
  flagCategory: varchar("flag_category", { length: 30 }),
  censored: varchar("censored", { length: 5 }).default("false"),
});

// Flagged Messages Table - for admin review
export const flaggedMessagesTable = pgTable("flagged_messages", {
  id: varchar("id", { length: 36 }).primaryKey().default(sql`gen_random_uuid()`),
  messageId: varchar("message_id", { length: 36 }).notNull(),
  conversationId: varchar("conversation_id", { length: 36 }).notNull(),
  senderId: text("sender_id").notNull(),
  senderName: text("sender_name").notNull(),
  senderType: varchar("sender_type", { length: 10 }).notNull(),
  content: text("content").notNull(),
  flagReason: varchar("flag_reason", { length: 30 }).notNull(),
  flagSeverity: varchar("flag_severity", { length: 10 }).notNull(),
  matchedTerms: jsonb("matched_terms").$type<string[]>().default([]),
  reportedBy: text("reported_by"),
  status: varchar("status", { length: 20 }).notNull().default("pending"),
  reviewedBy: text("reviewed_by"),
  reviewedAt: timestamp("reviewed_at"),
  actionTaken: varchar("action_taken", { length: 30 }),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// =============================================
// Zod Validation Schemas
// =============================================

// Gig Poster Profile Schema
export const gigPosterProfileSchema = z.object({
  id: z.string(),
  userId: z.string(),
  businessName: z.string(),
  businessDescription: z.string().optional(),
  contactEmail: z.string().email(),
  contactPhone: z.string().optional(),
  location: z.string().optional(),
  website: z.string().optional(),
  ghCardImage: z.string().optional(),
  ghCardNumber: z.string().optional(),
  verificationStatus: z.enum(["unverified", "pending", "verified", "rejected"]).default("unverified"),
  rejectionReason: z.string().optional(),
  rejectionResolution: z.string().optional(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export const insertGigPosterProfileSchema = z.object({
  userId: z.string(),
  businessName: z.string().min(2, "Business name is required"),
  businessDescription: z.string().optional(),
  contactEmail: z.string().email("Valid email is required"),
  contactPhone: z.string().optional(),
  location: z.string().optional(),
  website: z.string().optional(),
  ghCardImage: z.string().optional(),
  ghCardNumber: z.string().regex(/^\d{10}$/, "GH Card number must be exactly 10 digits").optional(),
  verificationStatus: z.enum(["unverified", "pending", "verified", "rejected"]).optional(),
});

export type GigPosterProfile = z.infer<typeof gigPosterProfileSchema>;
export type InsertGigPosterProfile = z.infer<typeof insertGigPosterProfileSchema>;

// Job Status Types
export const jobStatusEnum = z.enum(["active", "pending_service", "completed", "inactive", "closed", "draft"]);
export type JobStatus = z.infer<typeof jobStatusEnum>;

// Location Range Options (in km)
export const locationRangeEnum = z.enum(["5", "10", "15", "25", "50", "100", "any"]);
export type LocationRange = z.infer<typeof locationRangeEnum>;

// Job Listing Schema
export const gigCategoryEnum = z.enum([
  "home-services",
  "transportation", 
  "events",
  "beauty-wellness",
  "tech-digital",
  "education",
  "construction",
  "agriculture",
  "business",
  "security",
  "health",
  "other"
]);

export const jobSchema = z.object({
  id: z.string(),
  title: z.string(),
  company: z.string(),
  description: z.string(),
  location: z.string(),
  locationRange: locationRangeEnum.optional(),
  salary: z.string(),
  offerAmount: z.number().optional(),
  employmentType: z.enum(["full-time", "part-time", "contract", "remote"]),
  category: gigCategoryEnum.optional(),
  requirements: z.array(z.string()),
  gigImages: z.array(z.string()).max(5).optional(),
  postedBy: z.string(),
  posterId: z.string().optional(),
  postedDate: z.string(),
  status: jobStatusEnum,
});

export const insertJobSchema = jobSchema.omit({ id: true, postedDate: true });

export type Job = z.infer<typeof jobSchema>;
export type InsertJob = z.infer<typeof insertJobSchema>;

// Application Schema
export const applicationSchema = z.object({
  id: z.string(),
  jobId: z.string(),
  fullName: z.string(),
  email: z.string().email(),
  phone: z.string(),
  position: z.string(),
  idDocumentName: z.string(),
  idDocumentType: z.string(),
  resumeName: z.string(),
  applicationDate: z.string(),
  status: z.enum(["pending_verification", "approved", "rejected"]),
  verificationResult: z.object({
    extractedName: z.string().optional(),
    extractedDOB: z.string().optional(),
    extractedIDNumber: z.string().optional(),
    nameMatch: z.boolean().optional(),
    documentType: z.string().optional(),
    confidenceScore: z.number().optional(),
    reasoning: z.string().optional(),
  }).optional(),
  verifiedDate: z.string().optional(),
  rejectionReason: z.string().optional(),
  rejectionResolution: z.string().optional(),
});

export const insertApplicationSchema = z.object({
  jobId: z.string(),
  fullName: z.string().min(2, "Full name is required"),
  email: z.string().email("Valid email is required"),
  phone: z.string().min(5, "Phone number is required"),
  position: z.string(),
  idDocumentName: z.string(),
  idDocumentType: z.string(),
  resumeName: z.string(),
});

export type Application = z.infer<typeof applicationSchema>;
export type InsertApplication = z.infer<typeof insertApplicationSchema>;

// Media File Schema
export const mediaFileSchema = z.object({
  id: z.string(),
  fileName: z.string(),
  mimeType: z.string(),
  fileSize: z.number(),
  uploadedBy: z.string(),
  recipientId: z.string().optional(),
  uploadDate: z.string(),
  valid: z.boolean(),
  error: z.string().optional(),
});

export const insertMediaSchema = z.object({
  fileName: z.string(),
  mimeType: z.string(),
  fileSize: z.number(),
  uploadedBy: z.string(),
  recipientId: z.string().optional(),
});

export type MediaFile = z.infer<typeof mediaFileSchema>;
export type InsertMedia = z.infer<typeof insertMediaSchema>;

// User Schema (for admin/employers)
export const userSchema = z.object({
  id: z.string(),
  username: z.string(),
  password: z.string(),
  role: z.enum(["admin", "employer", "applicant"]),
  verified: z.boolean(),
});

export const insertUserSchema = z.object({
  username: z.string().min(3),
  password: z.string().min(6),
  role: z.enum(["admin", "employer", "applicant"]).default("applicant"),
});

export type User = z.infer<typeof userSchema>;
export type InsertUser = z.infer<typeof insertUserSchema>;

// Rating Schema - Gig poster rates gig seeker after service completion
export const ratingSchema = z.object({
  id: z.string(),
  jobId: z.string(),
  applicationId: z.string(),
  gigSeekerId: z.string(), // Email of the gig seeker
  gigSeekerName: z.string(),
  posterId: z.string(), // User ID of the gig poster
  posterName: z.string(),
  rating: z.number().min(1).max(5), // 1-5 star rating
  review: z.string().optional(),
  createdAt: z.string(),
});

export const insertRatingSchema = z.object({
  jobId: z.string(),
  applicationId: z.string(),
  gigSeekerId: z.string(),
  gigSeekerName: z.string(),
  posterId: z.string(),
  posterName: z.string(),
  rating: z.number().min(1, "Rating must be at least 1 star").max(5, "Rating cannot exceed 5 stars"),
  review: z.string().optional(),
});

export type Rating = z.infer<typeof ratingSchema>;
export type InsertRating = z.infer<typeof insertRatingSchema>;

// Gig Seeker Profile Schema
export const gigSeekerProfileSchema = z.object({
  id: z.string(),
  email: z.string().email(),
  fullName: z.string(),
  phone: z.string().optional(),
  location: z.string().optional(),
  idDocumentUrl: z.string().optional(),
  idDocumentType: z.string().optional(),
  verificationStatus: z.enum(["unverified", "pending", "verified", "rejected"]).default("unverified"),
  verificationNotes: z.string().optional(),
  rejectionReason: z.string().optional(),
  rejectionResolution: z.string().optional(),
  canChat: z.enum(["true", "false"]).default("false"),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export const insertGigSeekerProfileSchema = z.object({
  email: z.string().email("Valid email is required"),
  fullName: z.string().min(2, "Full name is required"),
  phone: z.string().optional(),
  location: z.string().optional(),
  idDocumentUrl: z.string().optional(),
  idDocumentType: z.string().optional(),
  verificationStatus: z.enum(["unverified", "pending", "verified", "rejected"]).optional(),
  verificationNotes: z.string().optional(),
  canChat: z.enum(["true", "false"]).optional(),
});

export type GigSeekerProfile = z.infer<typeof gigSeekerProfileSchema>;
export type InsertGigSeekerProfile = z.infer<typeof insertGigSeekerProfileSchema>;

// Conversation Schema
export const conversationSchema = z.object({
  id: z.string(),
  jobId: z.string().optional(),
  jobTitle: z.string().optional(),
  posterId: z.string(),
  posterName: z.string(),
  seekerEmail: z.string(),
  seekerName: z.string(),
  status: z.enum(["active", "closed"]).default("active"),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export const insertConversationSchema = z.object({
  jobId: z.string(),
  jobTitle: z.string(),
  posterId: z.string(),
  posterName: z.string(),
  seekerEmail: z.string().email(),
  seekerName: z.string(),
  status: z.enum(["active", "closed"]).optional(),
});

export type Conversation = z.infer<typeof conversationSchema>;
export type InsertConversation = z.infer<typeof insertConversationSchema>;

// Chat Message Schema
export const messageSchema = z.object({
  id: z.string(),
  conversationId: z.string(),
  senderType: z.enum(["poster", "seeker"]),
  senderId: z.string(),
  senderName: z.string(),
  content: z.string(),
  fileUrl: z.string().optional(),
  fileName: z.string().optional(),
  fileType: z.string().optional(),
  readAt: z.string().optional(),
  createdAt: z.string(),
  flagged: z.string().optional(),
  flagCategory: z.string().optional(),
  censored: z.string().optional(),
});

export const insertMessageSchema = z.object({
  conversationId: z.string(),
  senderType: z.enum(["poster", "seeker"]),
  senderId: z.string(),
  senderName: z.string(),
  content: z.string(),
  fileUrl: z.string().optional(),
  fileName: z.string().optional(),
  fileType: z.string().optional(),
});

export type Message = z.infer<typeof messageSchema>;
export type InsertMessage = z.infer<typeof insertMessageSchema>;

// Flagged Message Schema
export const flaggedMessageSchema = z.object({
  id: z.string(),
  messageId: z.string(),
  conversationId: z.string(),
  senderId: z.string(),
  senderName: z.string(),
  senderType: z.enum(["poster", "seeker"]),
  content: z.string(),
  flagReason: z.string(),
  flagSeverity: z.string(),
  matchedTerms: z.array(z.string()).optional(),
  reportedBy: z.string().optional(),
  status: z.string(),
  reviewedBy: z.string().optional(),
  reviewedAt: z.string().optional(),
  actionTaken: z.string().optional(),
  createdAt: z.string(),
});

export const insertFlaggedMessageSchema = z.object({
  messageId: z.string(),
  conversationId: z.string(),
  senderId: z.string(),
  senderName: z.string(),
  senderType: z.enum(["poster", "seeker"]),
  content: z.string(),
  flagReason: z.string(),
  flagSeverity: z.string(),
  matchedTerms: z.array(z.string()).optional(),
  reportedBy: z.string().optional(),
});

export type FlaggedMessage = z.infer<typeof flaggedMessageSchema>;
export type InsertFlaggedMessage = z.infer<typeof insertFlaggedMessageSchema>;

// WebSocket message types
export const wsMessageSchema = z.object({
  type: z.enum(["application_update", "new_application", "job_update", "notification"]),
  payload: z.any(),
  timestamp: z.string(),
});

export type WSMessage = z.infer<typeof wsMessageSchema>;

// Re-export auth schema for database migrations
export * from "./models/auth";