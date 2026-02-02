import { randomUUID } from "crypto";
import { eq, desc, and, ilike, or } from "drizzle-orm";
import { db } from "./db";
import { 
  jobsTable, 
  applicationsTable, 
  gigPosterProfilesTable, 
  ratingsTable,
  gigSeekerProfilesTable,
  conversationsTable,
  messagesTable,
  flaggedMessagesTable
} from "@shared/schema";
import type { 
  Job, InsertJob, 
  Application, InsertApplication,
  MediaFile, InsertMedia,
  User, InsertUser,
  GigPosterProfile, InsertGigPosterProfile,
  Rating, InsertRating,
  GigSeekerProfile, InsertGigSeekerProfile,
  Conversation, InsertConversation,
  Message, InsertMessage,
  FlaggedMessage, InsertFlaggedMessage
} from "@shared/schema";

export interface IStorage {
  // Jobs
  getJobs(): Promise<Job[]>;
  getJob(id: string): Promise<Job | undefined>;
  getJobsByPosterId(posterId: string): Promise<Job[]>;
  createJob(job: InsertJob): Promise<Job>;
  updateJob(id: string, updates: Partial<Job>): Promise<Job | undefined>;
  deleteJob(id: string): Promise<boolean>;

  // Applications
  getApplications(): Promise<Application[]>;
  getApplication(id: string): Promise<Application | undefined>;
  getApplicationsByEmail(email: string): Promise<Application[]>;
  getApplicationsByJobId(jobId: string): Promise<Application[]>;
  createApplication(application: InsertApplication): Promise<Application>;
  updateApplication(id: string, updates: Partial<Application>): Promise<Application | undefined>;

  // Media
  getMediaFiles(): Promise<MediaFile[]>;
  getMediaFile(id: string): Promise<MediaFile | undefined>;
  createMediaFile(media: InsertMedia): Promise<MediaFile>;

  // Users
  getUser(id: string): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;

  // Gig Poster Profiles
  getGigPosterProfiles(): Promise<GigPosterProfile[]>;
  getGigPosterProfile(id: string): Promise<GigPosterProfile | undefined>;
  getGigPosterProfileByUserId(userId: string): Promise<GigPosterProfile | undefined>;
  createGigPosterProfile(profile: InsertGigPosterProfile): Promise<GigPosterProfile>;
  updateGigPosterProfile(id: string, updates: Partial<GigPosterProfile>): Promise<GigPosterProfile | undefined>;

  // Ratings
  getRatings(): Promise<Rating[]>;
  getRating(id: string): Promise<Rating | undefined>;
  getRatingsByGigSeeker(gigSeekerId: string): Promise<Rating[]>;
  getRatingsByPoster(posterId: string): Promise<Rating[]>;
  getRatingByJobAndApplication(jobId: string, applicationId: string): Promise<Rating | undefined>;
  createRating(rating: InsertRating): Promise<Rating>;

  // Gig Seeker Profiles
  getGigSeekerProfiles(): Promise<GigSeekerProfile[]>;
  getGigSeekerProfile(id: string): Promise<GigSeekerProfile | undefined>;
  getGigSeekerProfileByEmail(email: string): Promise<GigSeekerProfile | undefined>;
  createGigSeekerProfile(profile: InsertGigSeekerProfile): Promise<GigSeekerProfile>;
  updateGigSeekerProfile(id: string, updates: Partial<GigSeekerProfile>): Promise<GigSeekerProfile | undefined>;

  // Conversations
  getConversations(): Promise<Conversation[]>;
  getConversation(id: string): Promise<Conversation | undefined>;
  getConversationsByPoster(posterId: string): Promise<Conversation[]>;
  getConversationsBySeeker(seekerEmail: string): Promise<Conversation[]>;
  getConversationByParticipants(posterId: string, seekerEmail: string): Promise<Conversation | undefined>;
  getConversationByJobAndSeeker(jobId: string, seekerEmail: string): Promise<Conversation | undefined>;
  getConversationByJobAndParticipants(jobId: string, posterId: string, seekerEmail: string): Promise<Conversation | undefined>;
  createConversation(conversation: InsertConversation): Promise<Conversation>;
  updateConversation(id: string, updates: Partial<Conversation>): Promise<Conversation | undefined>;

  // Messages
  getMessages(conversationId: string): Promise<Message[]>;
  getMessage(id: string): Promise<Message | undefined>;
  createMessage(message: InsertMessage & { flagged?: string; flagCategory?: string; censored?: string }): Promise<Message>;
  markMessageAsRead(id: string): Promise<Message | undefined>;

  // Flagged Messages
  getFlaggedMessages(): Promise<FlaggedMessage[]>;
  getFlaggedMessage(id: string): Promise<FlaggedMessage | undefined>;
  createFlaggedMessage(flaggedMessage: InsertFlaggedMessage): Promise<FlaggedMessage>;
  updateFlaggedMessage(id: string, updates: Partial<FlaggedMessage>): Promise<FlaggedMessage | undefined>;
}

// Helper to convert database row to Job type
function dbRowToJob(row: any): Job {
  return {
    id: row.id,
    title: row.title,
    company: row.company,
    description: row.description,
    location: row.location,
    locationRange: row.locationRange || undefined,
    salary: row.salary,
    offerAmount: row.offerAmount || undefined,
    employmentType: row.employmentType as Job["employmentType"],
    requirements: row.requirements || [],
    gigImages: row.gigImages || [],
    postedBy: row.postedBy,
    posterId: row.posterId || undefined,
    postedDate: row.postedDate.toISOString(),
    status: row.status as Job["status"],
  };
}

// Helper to convert database row to Application type
function dbRowToApplication(row: any): Application {
  return {
    id: row.id,
    jobId: row.jobId,
    fullName: row.fullName,
    email: row.email,
    phone: row.phone,
    position: row.position,
    idDocumentName: row.idDocumentName,
    idDocumentType: row.idDocumentType,
    resumeName: row.resumeName,
    applicationDate: row.applicationDate.toISOString(),
    status: row.status as Application["status"],
    verificationResult: row.verificationResult || undefined,
    verifiedDate: row.verifiedDate?.toISOString() || undefined,
  };
}

// Helper to convert database row to GigPosterProfile type
function dbRowToProfile(row: any): GigPosterProfile {
  return {
    id: row.id,
    userId: row.userId,
    businessName: row.businessName,
    businessDescription: row.businessDescription || undefined,
    contactEmail: row.contactEmail,
    contactPhone: row.contactPhone || undefined,
    location: row.location || undefined,
    website: row.website || undefined,
    ghCardImage: row.ghCardImage || undefined,
    ghCardNumber: row.ghCardNumber || undefined,
    verificationStatus: row.verificationStatus as GigPosterProfile["verificationStatus"],
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

// Helper to convert database row to Rating type
function dbRowToRating(row: any): Rating {
  return {
    id: row.id,
    jobId: row.jobId,
    applicationId: row.applicationId,
    posterId: row.posterId,
    posterName: row.posterName,
    gigSeekerId: row.gigSeekerId,
    gigSeekerName: row.gigSeekerName,
    rating: row.rating,
    review: row.review || undefined,
    createdAt: row.createdAt.toISOString(),
  };
}

// Helper to convert database row to GigSeekerProfile type
function dbRowToSeekerProfile(row: any): GigSeekerProfile {
  return {
    id: row.id,
    email: row.email,
    fullName: row.fullName,
    phone: row.phone || undefined,
    location: row.location || undefined,
    idDocumentUrl: row.idDocumentUrl || undefined,
    idDocumentType: row.idDocumentType || undefined,
    verificationStatus: row.verificationStatus as GigSeekerProfile["verificationStatus"],
    verificationNotes: row.verificationNotes || undefined,
    canChat: row.canChat as GigSeekerProfile["canChat"],
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

// Helper to convert database row to Conversation type
function dbRowToConversation(row: any): Conversation {
  return {
    id: row.id,
    jobId: row.jobId,
    jobTitle: row.jobTitle || "",
    posterId: row.posterId,
    posterName: row.posterName,
    seekerEmail: row.seekerEmail,
    seekerName: row.seekerName,
    status: row.status as Conversation["status"],
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

// Helper to convert database row to Message type
function dbRowToMessage(row: any): Message {
  return {
    id: row.id,
    conversationId: row.conversationId,
    senderType: row.senderType as Message["senderType"],
    senderId: row.senderId,
    senderName: row.senderName,
    content: row.content,
    fileUrl: row.fileUrl || undefined,
    fileName: row.fileName || undefined,
    fileType: row.fileType || undefined,
    readAt: row.readAt?.toISOString() || undefined,
    createdAt: row.createdAt.toISOString(),
    flagged: row.flagged || undefined,
    flagCategory: row.flagCategory || undefined,
    censored: row.censored || undefined,
  };
}

// Helper to convert database row to FlaggedMessage type
function dbRowToFlaggedMessage(row: any): FlaggedMessage {
  return {
    id: row.id,
    messageId: row.messageId,
    conversationId: row.conversationId,
    senderId: row.senderId,
    senderName: row.senderName,
    senderType: row.senderType as FlaggedMessage["senderType"],
    content: row.content,
    flagReason: row.flagReason,
    flagSeverity: row.flagSeverity,
    matchedTerms: row.matchedTerms || [],
    reportedBy: row.reportedBy || undefined,
    status: row.status,
    reviewedBy: row.reviewedBy || undefined,
    reviewedAt: row.reviewedAt?.toISOString() || undefined,
    actionTaken: row.actionTaken || undefined,
    createdAt: row.createdAt.toISOString(),
  };
}

export class DatabaseStorage implements IStorage {
  // In-memory storage for media files and users (not critical for persistence)
  private mediaFiles: Map<string, MediaFile>;
  private users: Map<string, User>;

  constructor() {
    this.mediaFiles = new Map();
    this.users = new Map();
  }

  // Jobs
  async getJobs(): Promise<Job[]> {
    const rows = await db.select().from(jobsTable).orderBy(desc(jobsTable.postedDate));
    return rows.map(dbRowToJob);
  }

  async getJob(id: string): Promise<Job | undefined> {
    const rows = await db.select().from(jobsTable).where(eq(jobsTable.id, id));
    return rows.length > 0 ? dbRowToJob(rows[0]) : undefined;
  }

  async getJobsByPosterId(posterId: string): Promise<Job[]> {
    const rows = await db.select().from(jobsTable)
      .where(eq(jobsTable.posterId, posterId))
      .orderBy(desc(jobsTable.postedDate));
    return rows.map(dbRowToJob);
  }

  async createJob(insertJob: InsertJob): Promise<Job> {
    const id = randomUUID();
    const [row] = await db.insert(jobsTable).values({
      id,
      title: insertJob.title,
      company: insertJob.company,
      description: insertJob.description,
      location: insertJob.location,
      locationRange: insertJob.locationRange || null,
      salary: insertJob.salary,
      offerAmount: insertJob.offerAmount || null,
      employmentType: insertJob.employmentType,
      requirements: insertJob.requirements || [],
      gigImages: insertJob.gigImages || [],
      postedBy: insertJob.postedBy,
      posterId: insertJob.posterId || null,
      status: insertJob.status || "active",
    }).returning();
    return dbRowToJob(row);
  }

  async updateJob(id: string, updates: Partial<Job>): Promise<Job | undefined> {
    const updateData: any = {};
    if (updates.title !== undefined) updateData.title = updates.title;
    if (updates.company !== undefined) updateData.company = updates.company;
    if (updates.description !== undefined) updateData.description = updates.description;
    if (updates.location !== undefined) updateData.location = updates.location;
    if (updates.locationRange !== undefined) updateData.locationRange = updates.locationRange;
    if (updates.salary !== undefined) updateData.salary = updates.salary;
    if (updates.offerAmount !== undefined) updateData.offerAmount = updates.offerAmount;
    if (updates.employmentType !== undefined) updateData.employmentType = updates.employmentType;
    if (updates.requirements !== undefined) updateData.requirements = updates.requirements;
    if (updates.gigImages !== undefined) updateData.gigImages = updates.gigImages;
    if (updates.postedBy !== undefined) updateData.postedBy = updates.postedBy;
    if (updates.posterId !== undefined) updateData.posterId = updates.posterId;
    if (updates.status !== undefined) updateData.status = updates.status;
    if (updates.category !== undefined) updateData.category = updates.category;

    const [row] = await db.update(jobsTable)
      .set(updateData)
      .where(eq(jobsTable.id, id))
      .returning();
    
    return row ? dbRowToJob(row) : undefined;
  }

  async deleteJob(id: string): Promise<boolean> {
    const result = await db.delete(jobsTable).where(eq(jobsTable.id, id)).returning();
    return result.length > 0;
  }

  // Applications
  async getApplications(): Promise<Application[]> {
    const rows = await db.select().from(applicationsTable)
      .orderBy(desc(applicationsTable.applicationDate));
    return rows.map(dbRowToApplication);
  }

  async getApplication(id: string): Promise<Application | undefined> {
    const rows = await db.select().from(applicationsTable).where(eq(applicationsTable.id, id));
    return rows.length > 0 ? dbRowToApplication(rows[0]) : undefined;
  }

  async getApplicationsByEmail(email: string): Promise<Application[]> {
    const rows = await db.select().from(applicationsTable)
      .where(ilike(applicationsTable.email, email))
      .orderBy(desc(applicationsTable.applicationDate));
    return rows.map(dbRowToApplication);
  }

  async getApplicationsByJobId(jobId: string): Promise<Application[]> {
    const rows = await db.select().from(applicationsTable)
      .where(eq(applicationsTable.jobId, jobId))
      .orderBy(desc(applicationsTable.applicationDate));
    return rows.map(dbRowToApplication);
  }

  async createApplication(insertApplication: InsertApplication): Promise<Application> {
    const id = randomUUID();
    const [row] = await db.insert(applicationsTable).values({
      id,
      jobId: insertApplication.jobId,
      fullName: insertApplication.fullName,
      email: insertApplication.email,
      phone: insertApplication.phone,
      position: insertApplication.position,
      idDocumentName: insertApplication.idDocumentName,
      idDocumentType: insertApplication.idDocumentType,
      resumeName: insertApplication.resumeName,
      status: "pending_verification",
    }).returning();
    return dbRowToApplication(row);
  }

  async updateApplication(id: string, updates: Partial<Application>): Promise<Application | undefined> {
    const updateData: any = {};
    if (updates.fullName !== undefined) updateData.fullName = updates.fullName;
    if (updates.email !== undefined) updateData.email = updates.email;
    if (updates.phone !== undefined) updateData.phone = updates.phone;
    if (updates.position !== undefined) updateData.position = updates.position;
    if (updates.idDocumentName !== undefined) updateData.idDocumentName = updates.idDocumentName;
    if (updates.idDocumentType !== undefined) updateData.idDocumentType = updates.idDocumentType;
    if (updates.resumeName !== undefined) updateData.resumeName = updates.resumeName;
    if (updates.status !== undefined) updateData.status = updates.status;
    if (updates.verificationResult !== undefined) updateData.verificationResult = updates.verificationResult;
    if (updates.verifiedDate !== undefined) updateData.verifiedDate = new Date(updates.verifiedDate);

    const [row] = await db.update(applicationsTable)
      .set(updateData)
      .where(eq(applicationsTable.id, id))
      .returning();
    
    return row ? dbRowToApplication(row) : undefined;
  }

  // Media Files (in-memory for now)
  async getMediaFiles(): Promise<MediaFile[]> {
    return Array.from(this.mediaFiles.values());
  }

  async getMediaFile(id: string): Promise<MediaFile | undefined> {
    return this.mediaFiles.get(id);
  }

  async createMediaFile(insertMedia: InsertMedia): Promise<MediaFile> {
    const id = randomUUID();
    const allowedVideoTypes = ['video/mp4', 'video/quicktime', 'video/webm', 'video/x-msvideo'];
    const maxSize = 50 * 1024 * 1024;

    // Accept any image format, plus videos and PDFs
    const isValidType = insertMedia.mimeType.startsWith('image/') || 
                        allowedVideoTypes.includes(insertMedia.mimeType) || 
                        insertMedia.mimeType === 'application/pdf';
    const valid = isValidType && insertMedia.fileSize <= maxSize;
    
    const mediaFile: MediaFile = {
      ...insertMedia,
      id,
      uploadDate: new Date().toISOString(),
      valid,
      error: valid ? undefined : "Invalid file type or file too large",
    };
    
    this.mediaFiles.set(id, mediaFile);
    return mediaFile;
  }

  // Users (in-memory for now - auth handled separately)
  async getUser(id: string): Promise<User | undefined> {
    return this.users.get(id);
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    return Array.from(this.users.values()).find(
      (user) => user.username === username
    );
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const id = randomUUID();
    const user: User = { 
      ...insertUser, 
      id, 
      verified: false,
      role: insertUser.role || "applicant",
    };
    this.users.set(id, user);
    return user;
  }

  // Gig Poster Profiles
  async getGigPosterProfiles(): Promise<GigPosterProfile[]> {
    const rows = await db.select().from(gigPosterProfilesTable).orderBy(desc(gigPosterProfilesTable.createdAt));
    return rows.map(dbRowToProfile);
  }

  async getGigPosterProfile(id: string): Promise<GigPosterProfile | undefined> {
    const rows = await db.select().from(gigPosterProfilesTable).where(eq(gigPosterProfilesTable.id, id));
    return rows.length > 0 ? dbRowToProfile(rows[0]) : undefined;
  }

  async getGigPosterProfileByUserId(userId: string): Promise<GigPosterProfile | undefined> {
    const rows = await db.select().from(gigPosterProfilesTable)
      .where(eq(gigPosterProfilesTable.userId, userId));
    return rows.length > 0 ? dbRowToProfile(rows[0]) : undefined;
  }

  async createGigPosterProfile(insertProfile: InsertGigPosterProfile): Promise<GigPosterProfile> {
    const id = randomUUID();
    const [row] = await db.insert(gigPosterProfilesTable).values({
      id,
      userId: insertProfile.userId,
      businessName: insertProfile.businessName,
      businessDescription: insertProfile.businessDescription || null,
      contactEmail: insertProfile.contactEmail,
      contactPhone: insertProfile.contactPhone || null,
      location: insertProfile.location || null,
      website: insertProfile.website || null,
      ghCardImage: insertProfile.ghCardImage || null,
      ghCardNumber: insertProfile.ghCardNumber || null,
      verificationStatus: insertProfile.verificationStatus || "unverified",
    }).returning();
    return dbRowToProfile(row);
  }

  async updateGigPosterProfile(id: string, updates: Partial<GigPosterProfile>): Promise<GigPosterProfile | undefined> {
    const updateData: any = { updatedAt: new Date() };
    if (updates.businessName !== undefined) updateData.businessName = updates.businessName;
    if (updates.businessDescription !== undefined) updateData.businessDescription = updates.businessDescription;
    if (updates.contactEmail !== undefined) updateData.contactEmail = updates.contactEmail;
    if (updates.contactPhone !== undefined) updateData.contactPhone = updates.contactPhone;
    if (updates.location !== undefined) updateData.location = updates.location;
    if (updates.website !== undefined) updateData.website = updates.website;
    if (updates.ghCardImage !== undefined) updateData.ghCardImage = updates.ghCardImage;
    if (updates.ghCardNumber !== undefined) updateData.ghCardNumber = updates.ghCardNumber;
    if (updates.verificationStatus !== undefined) updateData.verificationStatus = updates.verificationStatus;

    const [row] = await db.update(gigPosterProfilesTable)
      .set(updateData)
      .where(eq(gigPosterProfilesTable.id, id))
      .returning();
    
    return row ? dbRowToProfile(row) : undefined;
  }

  // Ratings
  async getRatings(): Promise<Rating[]> {
    const rows = await db.select().from(ratingsTable).orderBy(desc(ratingsTable.createdAt));
    return rows.map(dbRowToRating);
  }

  async getRating(id: string): Promise<Rating | undefined> {
    const rows = await db.select().from(ratingsTable).where(eq(ratingsTable.id, id));
    return rows.length > 0 ? dbRowToRating(rows[0]) : undefined;
  }

  async getRatingsByGigSeeker(gigSeekerId: string): Promise<Rating[]> {
    const rows = await db.select().from(ratingsTable)
      .where(ilike(ratingsTable.gigSeekerId, gigSeekerId))
      .orderBy(desc(ratingsTable.createdAt));
    return rows.map(dbRowToRating);
  }

  async getRatingsByPoster(posterId: string): Promise<Rating[]> {
    const rows = await db.select().from(ratingsTable)
      .where(eq(ratingsTable.posterId, posterId))
      .orderBy(desc(ratingsTable.createdAt));
    return rows.map(dbRowToRating);
  }

  async getRatingByJobAndApplication(jobId: string, applicationId: string): Promise<Rating | undefined> {
    const rows = await db.select().from(ratingsTable)
      .where(and(
        eq(ratingsTable.jobId, jobId),
        eq(ratingsTable.applicationId, applicationId)
      ));
    return rows.length > 0 ? dbRowToRating(rows[0]) : undefined;
  }

  async createRating(insertRating: InsertRating): Promise<Rating> {
    const id = randomUUID();
    const [row] = await db.insert(ratingsTable).values({
      id,
      jobId: insertRating.jobId,
      applicationId: insertRating.applicationId,
      posterId: insertRating.posterId,
      posterName: insertRating.posterName,
      gigSeekerId: insertRating.gigSeekerId,
      gigSeekerName: insertRating.gigSeekerName,
      rating: insertRating.rating,
      review: insertRating.review || null,
    }).returning();
    return dbRowToRating(row);
  }

  // Gig Seeker Profiles
  async getGigSeekerProfiles(): Promise<GigSeekerProfile[]> {
    const rows = await db.select().from(gigSeekerProfilesTable).orderBy(desc(gigSeekerProfilesTable.createdAt));
    return rows.map(dbRowToSeekerProfile);
  }

  async getGigSeekerProfile(id: string): Promise<GigSeekerProfile | undefined> {
    const rows = await db.select().from(gigSeekerProfilesTable).where(eq(gigSeekerProfilesTable.id, id));
    return rows.length > 0 ? dbRowToSeekerProfile(rows[0]) : undefined;
  }

  async getGigSeekerProfileByEmail(email: string): Promise<GigSeekerProfile | undefined> {
    const rows = await db.select().from(gigSeekerProfilesTable)
      .where(ilike(gigSeekerProfilesTable.email, email));
    return rows.length > 0 ? dbRowToSeekerProfile(rows[0]) : undefined;
  }

  async createGigSeekerProfile(insertProfile: InsertGigSeekerProfile): Promise<GigSeekerProfile> {
    const id = randomUUID();
    const [row] = await db.insert(gigSeekerProfilesTable).values({
      id,
      email: insertProfile.email,
      fullName: insertProfile.fullName,
      phone: insertProfile.phone || null,
      location: insertProfile.location || null,
      idDocumentUrl: insertProfile.idDocumentUrl || null,
      idDocumentType: insertProfile.idDocumentType || null,
      verificationStatus: insertProfile.verificationStatus || "unverified",
      verificationNotes: insertProfile.verificationNotes || null,
      canChat: insertProfile.canChat || "false",
    }).returning();
    return dbRowToSeekerProfile(row);
  }

  async updateGigSeekerProfile(id: string, updates: Partial<GigSeekerProfile>): Promise<GigSeekerProfile | undefined> {
    const updateData: any = { updatedAt: new Date() };
    if (updates.email !== undefined) updateData.email = updates.email;
    if (updates.fullName !== undefined) updateData.fullName = updates.fullName;
    if (updates.phone !== undefined) updateData.phone = updates.phone;
    if (updates.location !== undefined) updateData.location = updates.location;
    if (updates.idDocumentUrl !== undefined) updateData.idDocumentUrl = updates.idDocumentUrl;
    if (updates.idDocumentType !== undefined) updateData.idDocumentType = updates.idDocumentType;
    if (updates.verificationStatus !== undefined) updateData.verificationStatus = updates.verificationStatus;
    if (updates.verificationNotes !== undefined) updateData.verificationNotes = updates.verificationNotes;
    if (updates.canChat !== undefined) updateData.canChat = updates.canChat;

    const [row] = await db.update(gigSeekerProfilesTable)
      .set(updateData)
      .where(eq(gigSeekerProfilesTable.id, id))
      .returning();
    
    return row ? dbRowToSeekerProfile(row) : undefined;
  }

  // Conversations
  async getConversations(): Promise<Conversation[]> {
    const rows = await db.select().from(conversationsTable).orderBy(desc(conversationsTable.updatedAt));
    return rows.map(dbRowToConversation);
  }

  async getConversation(id: string): Promise<Conversation | undefined> {
    const rows = await db.select().from(conversationsTable).where(eq(conversationsTable.id, id));
    return rows.length > 0 ? dbRowToConversation(rows[0]) : undefined;
  }

  async getConversationsByPoster(posterId: string): Promise<Conversation[]> {
    const rows = await db.select().from(conversationsTable)
      .where(eq(conversationsTable.posterId, posterId))
      .orderBy(desc(conversationsTable.updatedAt));
    return rows.map(dbRowToConversation);
  }

  async getConversationsBySeeker(seekerEmail: string): Promise<Conversation[]> {
    const rows = await db.select().from(conversationsTable)
      .where(ilike(conversationsTable.seekerEmail, seekerEmail))
      .orderBy(desc(conversationsTable.updatedAt));
    return rows.map(dbRowToConversation);
  }

  async getConversationByParticipants(posterId: string, seekerEmail: string): Promise<Conversation | undefined> {
    const rows = await db.select().from(conversationsTable)
      .where(and(
        eq(conversationsTable.posterId, posterId),
        ilike(conversationsTable.seekerEmail, seekerEmail)
      ));
    return rows.length > 0 ? dbRowToConversation(rows[0]) : undefined;
  }

  async getConversationByJobAndSeeker(jobId: string, seekerEmail: string): Promise<Conversation | undefined> {
    const rows = await db.select().from(conversationsTable)
      .where(and(
        eq(conversationsTable.jobId, jobId),
        ilike(conversationsTable.seekerEmail, seekerEmail)
      ));
    return rows.length > 0 ? dbRowToConversation(rows[0]) : undefined;
  }

  async getConversationByJobAndParticipants(jobId: string, posterId: string, seekerEmail: string): Promise<Conversation | undefined> {
    const rows = await db.select().from(conversationsTable)
      .where(and(
        eq(conversationsTable.jobId, jobId),
        eq(conversationsTable.posterId, posterId),
        ilike(conversationsTable.seekerEmail, seekerEmail)
      ));
    return rows.length > 0 ? dbRowToConversation(rows[0]) : undefined;
  }

  async createConversation(insertConversation: InsertConversation): Promise<Conversation> {
    const id = randomUUID();
    const [row] = await db.insert(conversationsTable).values({
      id,
      jobId: insertConversation.jobId,
      jobTitle: insertConversation.jobTitle,
      posterId: insertConversation.posterId,
      posterName: insertConversation.posterName,
      seekerEmail: insertConversation.seekerEmail,
      seekerName: insertConversation.seekerName,
      status: insertConversation.status || "active",
    }).returning();
    return dbRowToConversation(row);
  }

  async updateConversation(id: string, updates: Partial<Conversation>): Promise<Conversation | undefined> {
    const updateData: any = { updatedAt: new Date() };
    if (updates.status !== undefined) updateData.status = updates.status;

    const [row] = await db.update(conversationsTable)
      .set(updateData)
      .where(eq(conversationsTable.id, id))
      .returning();
    
    return row ? dbRowToConversation(row) : undefined;
  }

  // Messages
  async getMessages(conversationId: string): Promise<Message[]> {
    const rows = await db.select().from(messagesTable)
      .where(eq(messagesTable.conversationId, conversationId))
      .orderBy(messagesTable.createdAt);
    return rows.map(dbRowToMessage);
  }

  async getMessage(id: string): Promise<Message | undefined> {
    const rows = await db.select().from(messagesTable).where(eq(messagesTable.id, id));
    return rows.length > 0 ? dbRowToMessage(rows[0]) : undefined;
  }

  async createMessage(insertMessage: InsertMessage & { flagged?: string; flagCategory?: string; censored?: string }): Promise<Message> {
    const id = randomUUID();
    const [row] = await db.insert(messagesTable).values({
      id,
      conversationId: insertMessage.conversationId,
      senderType: insertMessage.senderType,
      senderId: insertMessage.senderId,
      senderName: insertMessage.senderName,
      content: insertMessage.content,
      fileUrl: insertMessage.fileUrl || null,
      fileName: insertMessage.fileName || null,
      fileType: insertMessage.fileType || null,
      flagged: insertMessage.flagged || null,
      flagCategory: insertMessage.flagCategory || null,
      censored: insertMessage.censored || "false",
    }).returning();
    
    // Update conversation's updatedAt
    await db.update(conversationsTable)
      .set({ updatedAt: new Date() })
      .where(eq(conversationsTable.id, insertMessage.conversationId));
    
    return dbRowToMessage(row);
  }

  async markMessageAsRead(id: string): Promise<Message | undefined> {
    const [row] = await db.update(messagesTable)
      .set({ readAt: new Date() })
      .where(eq(messagesTable.id, id))
      .returning();
    
    return row ? dbRowToMessage(row) : undefined;
  }

  // Flagged Messages
  async getFlaggedMessages(): Promise<FlaggedMessage[]> {
    const rows = await db.select().from(flaggedMessagesTable)
      .orderBy(desc(flaggedMessagesTable.createdAt));
    return rows.map(dbRowToFlaggedMessage);
  }

  async getFlaggedMessage(id: string): Promise<FlaggedMessage | undefined> {
    const [row] = await db.select().from(flaggedMessagesTable)
      .where(eq(flaggedMessagesTable.id, id));
    return row ? dbRowToFlaggedMessage(row) : undefined;
  }

  async createFlaggedMessage(insertFlaggedMessage: InsertFlaggedMessage): Promise<FlaggedMessage> {
    const id = randomUUID();
    const [row] = await db.insert(flaggedMessagesTable).values({
      id,
      messageId: insertFlaggedMessage.messageId,
      conversationId: insertFlaggedMessage.conversationId,
      senderId: insertFlaggedMessage.senderId,
      senderName: insertFlaggedMessage.senderName,
      senderType: insertFlaggedMessage.senderType,
      content: insertFlaggedMessage.content,
      flagReason: insertFlaggedMessage.flagReason,
      flagSeverity: insertFlaggedMessage.flagSeverity,
      matchedTerms: insertFlaggedMessage.matchedTerms || [],
      reportedBy: insertFlaggedMessage.reportedBy || null,
    }).returning();
    return dbRowToFlaggedMessage(row);
  }

  async updateFlaggedMessage(id: string, updates: Partial<FlaggedMessage>): Promise<FlaggedMessage | undefined> {
    const updateData: any = {};
    if (updates.status !== undefined) updateData.status = updates.status;
    if (updates.reviewedBy !== undefined) updateData.reviewedBy = updates.reviewedBy;
    if (updates.actionTaken !== undefined) updateData.actionTaken = updates.actionTaken;
    if (updates.reviewedAt !== undefined) updateData.reviewedAt = new Date(updates.reviewedAt);

    const [row] = await db.update(flaggedMessagesTable)
      .set(updateData)
      .where(eq(flaggedMessagesTable.id, id))
      .returning();
    
    return row ? dbRowToFlaggedMessage(row) : undefined;
  }
}

// Use database storage instead of in-memory storage
export const storage = new DatabaseStorage();
