import { pgTable, text, varchar, integer, timestamp, jsonb, boolean } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";

export const jobs = pgTable("jobs", {
  id: varchar("id", { length: 36 }).primaryKey().default(sql`gen_random_uuid()`),
  title: text("title").notNull(),
  company: text("company").notNull(),
  description: text("description").notNull(),
  location: text("location").notNull(),
  locationRange: varchar("location_range", { length: 10 }),
  salary: text("salary").notNull(),
  offerAmount: integer("offer_amount"),
  employmentType: varchar("employment_type", { length: 20 }).notNull(),
  requirements: jsonb("requirements").$type<string[]>().default([]),
  gigImages: jsonb("gig_images").$type<string[]>().default([]),
  postedBy: text("posted_by").notNull(),
  posterId: varchar("poster_id", { length: 36 }),
  postedDate: timestamp("posted_date").defaultNow().notNull(),
  status: varchar("status", { length: 20 }).notNull().default("active"),
  expiresAt: timestamp("expires_at"),
});

export const applications = pgTable("applications", {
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
});

export const gigPosterProfiles = pgTable("gig_poster_profiles", {
  id: varchar("id", { length: 36 }).primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id", { length: 50 }).notNull().unique(),
  businessName: text("business_name").notNull(),
  businessDescription: text("business_description"),
  contactEmail: text("contact_email").notNull(),
  contactPhone: text("contact_phone"),
  location: text("location"),
  website: text("website"),
  ghCardImage: text("gh_card_image"),
  ghCardNumber: varchar("gh_card_number", { length: 10 }),
  verificationStatus: varchar("verification_status", { length: 20 }).notNull().default("unverified"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const ratings = pgTable("ratings", {
  id: varchar("id", { length: 36 }).primaryKey().default(sql`gen_random_uuid()`),
  jobId: varchar("job_id", { length: 36 }).notNull(),
  applicationId: varchar("application_id", { length: 36 }).notNull(),
  posterId: varchar("poster_id", { length: 36 }).notNull(),
  gigSeekerId: text("gig_seeker_id").notNull(),
  gigSeekerName: text("gig_seeker_name").notNull(),
  rating: integer("rating").notNull(),
  review: text("review"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});
