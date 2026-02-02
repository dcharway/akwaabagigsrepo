import express, { type Express } from "express";
import { createServer, type Server } from "http";
import { WebSocketServer, WebSocket } from "ws";
import multer from "multer";
import path from "path";
import fs from "fs";
import { storage } from "./storage";
import { uploadToS3, uploadGigPosterFile, uploadGigSeekerFile, uploadChatFile, getObjectFromS3, extractKeyFromUrl, BUCKET_NAME, saveJobPostToS3, updateJobPostInS3 } from "./s3";
import { insertApplicationSchema, insertJobSchema, insertMediaSchema, insertGigPosterProfileSchema, insertRatingSchema } from "@shared/schema";
import { z } from "zod";
import { setupAuth, registerAuthRoutes, isAuthenticated } from "./replit_integrations/auth";
import { sendRejectionEmail, sendApprovalEmail } from "./email";
import { moderateContent, censorContent } from "./moderation";

// Configure multer for memory storage (files go to S3)
// Accept any image format by checking if mimetype starts with "image/"
const imageFileFilter = (req: any, file: Express.Multer.File, cb: multer.FileFilterCallback) => {
  if (file.mimetype.startsWith("image/")) {
    cb(null, true);
  } else {
    cb(new Error("Only image files are allowed"));
  }
};

// Media filter that accepts any image format and videos
const mediaFileFilter = (req: any, file: Express.Multer.File, cb: multer.FileFilterCallback) => {
  const allowedVideoTypes = ["video/mp4", "video/webm", "video/quicktime", "video/x-msvideo"];
  if (file.mimetype.startsWith("image/") || allowedVideoTypes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error("Only image files and video files (MP4, WEBM, MOV, AVI) are allowed"));
  }
};

// Document filter that accepts any image format and PDFs for ID verification
const documentFileFilter = (req: any, file: Express.Multer.File, cb: multer.FileFilterCallback) => {
  if (file.mimetype.startsWith("image/") || file.mimetype === "application/pdf") {
    cb(null, true);
  } else {
    cb(new Error("Only image files and PDF documents are allowed"));
  }
};

const upload = multer({
  storage: multer.memoryStorage(),
  fileFilter: imageFileFilter,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB limit
});

// Larger limit for media uploads (videos can be bigger)
const mediaUpload = multer({
  storage: multer.memoryStorage(),
  fileFilter: mediaFileFilter,
  limits: { fileSize: 50 * 1024 * 1024 }, // 50MB limit for videos
});

// Document upload for ID verification (images + PDFs)
const documentUpload = multer({
  storage: multer.memoryStorage(),
  fileFilter: documentFileFilter,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB limit for documents
});

// Chat file filter - accepts any image format, documents, and common file types
const chatFileFilter = (req: any, file: Express.Multer.File, cb: multer.FileFilterCallback) => {
  const allowedDocTypes = [
    "application/pdf",
    "application/msword", "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "application/vnd.ms-excel", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "text/plain", "text/csv"
  ];
  if (file.mimetype.startsWith("image/") || allowedDocTypes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error("Unsupported file type. Allowed: images, PDF, Word, Excel, text files"));
  }
};

const chatUpload = multer({
  storage: multer.memoryStorage(),
  fileFilter: chatFileFilter,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB limit for chat files
});

// Keep local uploads directory for fallback/legacy
const uploadDir = path.join(process.cwd(), "uploads");
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

// Store connected WebSocket clients
const clients = new Set<WebSocket>();

// Broadcast message to all connected clients
function broadcast(message: object) {
  const data = JSON.stringify(message);
  clients.forEach(client => {
    if (client.readyState === WebSocket.OPEN) {
      client.send(data);
    }
  });
}

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  
  // Setup authentication (must be before other routes)
  await setupAuth(app);
  registerAuthRoutes(app);

  // Serve Flutter mobile web app at /mobile
  const flutterBuildPath = path.resolve(process.cwd(), "flutter_app/build/web");
  if (fs.existsSync(flutterBuildPath)) {
    app.use("/mobile", express.static(flutterBuildPath));
    // SPA fallback - serve index.html for any unmatched mobile routes
    app.use("/mobile", (_req: any, res: any, next: any) => {
      const requestPath = _req.path;
      const filePath = path.join(flutterBuildPath, requestPath);
      // Check if file exists, if not serve index.html
      if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
        next();
      } else {
        res.sendFile(path.join(flutterBuildPath, "index.html"));
      }
    });
    console.log("[Flutter] Serving mobile web app at /mobile");
  } else {
    console.log("[Flutter] No build found at", flutterBuildPath);
  }

  // Setup WebSocket server
  const wss = new WebSocketServer({ server: httpServer, path: "/ws" });

  wss.on("connection", (ws) => {
    clients.add(ws);
    console.log("WebSocket client connected");

    ws.on("close", () => {
      clients.delete(ws);
      console.log("WebSocket client disconnected");
    });

    ws.on("error", (error) => {
      console.error("WebSocket error:", error);
      clients.delete(ws);
    });
  });

  // ============ JOB ROUTES ============

  // Get all jobs
  app.get("/api/jobs", async (req, res) => {
    try {
      const jobs = await storage.getJobs();
      res.json(jobs);
    } catch (error) {
      console.error("Error fetching jobs:", error);
      res.status(500).json({ error: "Failed to fetch jobs" });
    }
  });

  // Get single job
  app.get("/api/jobs/:id", async (req, res) => {
    try {
      const job = await storage.getJob(req.params.id);
      if (!job) {
        return res.status(404).json({ error: "Job not found" });
      }
      res.json(job);
    } catch (error) {
      console.error("Error fetching job:", error);
      res.status(500).json({ error: "Failed to fetch job" });
    }
  });

  // Create job - requires verified gig poster account
  app.post("/api/jobs", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const userEmail = req.user.claims.email || "user@example.com";
      const userName = req.user.claims.name || req.user.claims.firstName || "Unknown";
      
      // Get or auto-create the poster's profile to link the job
      let posterProfile = await storage.getGigPosterProfileByUserId(userId);
      
      // Check if user is a verified gig seeker (dual-role support)
      const seekerProfile = await storage.getGigSeekerProfileByEmail(userEmail);
      const isVerifiedSeeker = seekerProfile && seekerProfile.verificationStatus === "verified";
      
      if (!posterProfile) {
        // Check if user is a verified gig seeker - they can post gigs too
        if (isVerifiedSeeker) {
          // Auto-create a verified poster profile for verified seekers
          const companyName = req.body.company || seekerProfile.fullName + "'s Services";
          posterProfile = await storage.createGigPosterProfile({
            userId,
            businessName: companyName,
            contactEmail: userEmail,
            contactPhone: seekerProfile.phone,
            location: seekerProfile.location,
            verificationStatus: "verified", // Auto-verified since seeker is already verified
          });
        } else {
          // Regular user - create pending profile
          const companyName = req.body.company || userName + "'s Business";
          posterProfile = await storage.createGigPosterProfile({
            userId,
            businessName: companyName,
            contactEmail: userEmail,
            verificationStatus: "pending",
          });
          
          return res.status(403).json({ 
            error: "Account pending verification", 
            message: "Your business account has been created and is pending admin verification. You will be able to post gigs once your account is verified." 
          });
        }
      }
      
      // Check if poster is verified - only verified posters can post jobs
      // Exception: verified gig seekers get auto-verified poster profiles
      if (posterProfile.verificationStatus !== "verified") {
        // If user is a verified seeker but poster profile isn't verified, upgrade it
        if (isVerifiedSeeker) {
          const updatedProfile = await storage.updateGigPosterProfile(posterProfile.id, {
            verificationStatus: "verified"
          });
          if (updatedProfile) {
            posterProfile = updatedProfile;
          }
        } else {
          const statusMessages: Record<string, string> = {
            pending: "Your account is pending admin verification. Please wait for approval before posting gigs.",
            rejected: "Your account verification was rejected. Please contact support for assistance.",
            unverified: "Your account needs verification before you can post gigs. Please complete your profile and upload your GH Card for verification.",
          };
          return res.status(403).json({ 
            error: "Account not verified",
            message: statusMessages[posterProfile.verificationStatus] || "Your account must be verified to post gigs."
          });
        }
      }
      
      // Strip posterId from client request (must be set server-side)
      const { posterId: _ignoredPosterId, ...clientData } = req.body;
      
      const validatedData = insertJobSchema.parse({
        ...clientData,
        posterId: posterProfile.id,
      });
      
      const job = await storage.createJob(validatedData);
      
      // Save job data to S3 as permanent backup
      try {
        await saveJobPostToS3(job);
      } catch (s3Error) {
        console.error("Failed to save job to S3 (non-blocking):", s3Error);
      }
      
      // Broadcast new job notification
      broadcast({
        type: "job_update",
        payload: { action: "created", job },
        timestamp: new Date().toISOString(),
      });
      
      res.status(201).json(job);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Validation failed", details: error.errors });
      }
      console.error("Error creating job:", error);
      res.status(500).json({ error: "Failed to create job" });
    }
  });

  // Update job (requires authentication)
  app.patch("/api/jobs/:id", isAuthenticated, async (req: any, res) => {
    try {
      const job = await storage.updateJob(req.params.id, req.body);
      if (!job) {
        return res.status(404).json({ error: "Job not found" });
      }
      
      // Update job data in S3 backup
      try {
        await updateJobPostInS3(job.id, job);
      } catch (s3Error) {
        console.error("Failed to update job in S3 (non-blocking):", s3Error);
      }
      
      // Broadcast job update notification
      broadcast({
        type: "job_update",
        payload: { action: "updated", job },
        timestamp: new Date().toISOString(),
      });
      
      res.json(job);
    } catch (error) {
      console.error("Error updating job:", error);
      res.status(500).json({ error: "Failed to update job" });
    }
  });

  // Delete job (requires authentication)
  app.delete("/api/jobs/:id", isAuthenticated, async (req: any, res) => {
    try {
      const deleted = await storage.deleteJob(req.params.id);
      if (!deleted) {
        return res.status(404).json({ error: "Job not found" });
      }
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting job:", error);
      res.status(500).json({ error: "Failed to delete job" });
    }
  });

  // ============ APPLICATION ROUTES ============

  // Get all applications
  app.get("/api/applications", async (req, res) => {
    try {
      const { email, jobId } = req.query;
      
      if (email && typeof email === "string") {
        const applications = await storage.getApplicationsByEmail(email);
        return res.json(applications);
      }
      
      let applications = await storage.getApplications();
      
      // Filter by jobId if provided
      if (jobId && typeof jobId === "string") {
        applications = applications.filter(app => app.jobId === jobId);
      }
      
      res.json(applications);
    } catch (error) {
      console.error("Error fetching applications:", error);
      res.status(500).json({ error: "Failed to fetch applications" });
    }
  });

  // Get single application
  app.get("/api/applications/:id", async (req, res) => {
    try {
      const application = await storage.getApplication(req.params.id);
      if (!application) {
        return res.status(404).json({ error: "Application not found" });
      }
      res.json(application);
    } catch (error) {
      console.error("Error fetching application:", error);
      res.status(500).json({ error: "Failed to fetch application" });
    }
  });

  // Create application
  app.post("/api/applications", async (req, res) => {
    try {
      const validatedData = insertApplicationSchema.parse(req.body);
      const application = await storage.createApplication(validatedData);
      
      // Create gig seeker profile if it doesn't exist (server-side creation)
      // This ensures profiles are only created during legitimate application submissions
      const existingProfile = await storage.getGigSeekerProfileByEmail(validatedData.email);
      if (!existingProfile) {
        await storage.createGigSeekerProfile({
          email: validatedData.email,
          fullName: validatedData.fullName,
          phone: validatedData.phone || "",
          idDocumentType: validatedData.idDocumentType || "",
          verificationStatus: "pending",
        });
      }
      
      // Auto-create conversation between applicant and job poster
      try {
        const job = await storage.getJob(validatedData.jobId);
        if (job && job.posterId) {
          // Check if conversation already exists for THIS SPECIFIC JOB and applicant
          const existingConversation = await storage.getConversationByJobAndSeeker(validatedData.jobId, validatedData.email);
          if (!existingConversation) {
            // Get poster profile for the name
            const posterProfile = await storage.getGigPosterProfileByUserId(job.posterId);
            const posterName = posterProfile?.businessName || job.company || "Gig Poster";
            
            await storage.createConversation({
              jobId: validatedData.jobId,
              posterId: job.posterId,
              posterName: posterName,
              seekerEmail: validatedData.email,
              seekerName: validatedData.fullName,
            });
            console.log(`[Chat] Auto-created conversation for job ${job.id} between ${posterName} and ${validatedData.email}`);
          }
        }
      } catch (convError) {
        console.error("[Chat] Error auto-creating conversation:", convError);
        // Don't fail the application if conversation creation fails
      }
      
      // Broadcast new application notification
      broadcast({
        type: "new_application",
        payload: {
          id: application.id,
          fullName: application.fullName,
          position: application.position,
          status: application.status,
        },
        timestamp: new Date().toISOString(),
      });
      
      res.status(201).json(application);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Validation failed", details: error.errors });
      }
      console.error("Error creating application:", error);
      res.status(500).json({ error: "Failed to create application" });
    }
  });

  // Update application - restricted to admin routes only for security
  // Public updates are disabled - all application modifications must go through admin portal
  app.patch("/api/applications/:id", async (req, res) => {
    return res.status(403).json({ 
      error: "Application updates require admin authorization. Please use the verification portal." 
    });
  });

  // ============ MEDIA ROUTES ============

  // Upload media
  app.post("/api/media", async (req, res) => {
    try {
      const validatedData = insertMediaSchema.parse(req.body);
      const mediaFile = await storage.createMediaFile(validatedData);
      
      if (!mediaFile.valid) {
        return res.status(400).json({ error: mediaFile.error });
      }
      
      // Notify recipient if specified
      if (mediaFile.recipientId) {
        broadcast({
          type: "notification",
          payload: {
            recipientId: mediaFile.recipientId,
            message: "You have received a new media file",
            mediaId: mediaFile.id,
            fileName: mediaFile.fileName,
          },
          timestamp: new Date().toISOString(),
        });
      }
      
      res.status(201).json(mediaFile);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Validation failed", details: error.errors });
      }
      console.error("Error uploading media:", error);
      res.status(500).json({ error: "Failed to upload media" });
    }
  });

  // Get media files
  app.get("/api/media", async (req, res) => {
    try {
      const mediaFiles = await storage.getMediaFiles();
      res.json(mediaFiles);
    } catch (error) {
      console.error("Error fetching media files:", error);
      res.status(500).json({ error: "Failed to fetch media files" });
    }
  });

  // Get single media file
  app.get("/api/media/:id", async (req, res) => {
    try {
      const mediaFile = await storage.getMediaFile(req.params.id);
      if (!mediaFile) {
        return res.status(404).json({ error: "Media file not found" });
      }
      res.json(mediaFile);
    } catch (error) {
      console.error("Error fetching media file:", error);
      res.status(500).json({ error: "Failed to fetch media file" });
    }
  });

  // ============ FILE UPLOAD ROUTES ============

  // S3 Image proxy - serves images from S3 through the server
  app.use("/api/s3-proxy", async (req, res, next) => {
    if (req.method !== "GET") {
      return next();
    }
    try {
      // Extract the S3 key from the URL path after /api/s3-proxy/
      const key = req.path.slice(1); // Remove leading slash
      if (!key) {
        return res.status(400).json({ error: "No file key provided" });
      }
      
      const result = await getObjectFromS3(key);
      if (!result) {
        return res.status(404).json({ error: "File not found" });
      }
      
      res.setHeader("Content-Type", result.contentType);
      res.setHeader("Cache-Control", "public, max-age=31536000"); // Cache for 1 year
      result.body.pipe(res);
    } catch (error) {
      console.error("[S3 Proxy] Error:", error);
      res.status(500).json({ error: "Failed to fetch file" });
    }
  });

  // Serve uploaded files statically
  app.use("/uploads", (req, res, next) => {
    const filePath = path.join(uploadDir, req.path);
    if (fs.existsSync(filePath)) {
      res.sendFile(filePath);
    } else {
      res.status(404).json({ error: "File not found" });
    }
  });

  // Upload GH Card image for verification
  app.post("/api/upload/gh-card", isAuthenticated, documentUpload.single("ghCardImage"), async (req: any, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ error: "No file uploaded" });
      }

      const userId = req.user.claims.sub;
      const profile = await storage.getGigPosterProfileByUserId(userId);
      
      if (!profile) {
        return res.status(404).json({ error: "Profile not found. Create a profile first." });
      }

      // Upload to S3 in user-specific folder: gig-posters/{userId}/gh-cards/
      const s3Url = await uploadGigPosterFile(
        req.file.buffer,
        req.file.originalname,
        req.file.mimetype,
        userId,
        "gh-cards"
      );
      
      // Update profile with GH Card image URL
      const updatedProfile = await storage.updateGigPosterProfile(profile.id, {
        ghCardImage: s3Url,
      });

      res.json({ 
        success: true, 
        filePath: s3Url,
        profile: updatedProfile 
      });
    } catch (error) {
      console.error("Error uploading GH Card:", error);
      res.status(500).json({ error: "Failed to upload GH Card image" });
    }
  });

  // Upload gig images (max 5)
  app.post("/api/upload/gig-images", isAuthenticated, mediaUpload.array("gigImages", 5), async (req: any, res) => {
    try {
      if (!req.files || req.files.length === 0) {
        return res.status(400).json({ error: "No files uploaded" });
      }

      const userId = req.user.claims.sub;

      // Upload all files to S3 in user-specific folder: gig-posters/{userId}/gig-images/
      const uploadPromises = (req.files as Express.Multer.File[]).map((file) =>
        uploadGigPosterFile(file.buffer, file.originalname, file.mimetype, userId, "gig-images")
      );
      
      const filePaths = await Promise.all(uploadPromises);

      res.json({ 
        success: true, 
        filePaths,
        count: filePaths.length 
      });
    } catch (error) {
      console.error("Error uploading gig images:", error);
      res.status(500).json({ error: "Failed to upload gig images" });
    }
  });

  // Upload ID document for gig seekers (no auth required)
  app.post("/api/upload/id-document", documentUpload.single("idDocument"), async (req: any, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ error: "No file uploaded" });
      }

      const { email } = req.body;
      if (!email) {
        return res.status(400).json({ error: "Email is required" });
      }

      // Create a safe folder ID from email (sanitized)
      const visitorId = email.toLowerCase().replace(/[^a-z0-9]/g, "_");

      // Upload to S3 in user-specific folder: gig-seekers/{visitorId}/id-documents/
      const s3Url = await uploadGigSeekerFile(
        req.file.buffer,
        req.file.originalname,
        req.file.mimetype,
        visitorId,
        "id-documents"
      );

      res.json({ 
        success: true, 
        filePath: s3Url
      });
    } catch (error) {
      console.error("Error uploading ID document:", error);
      res.status(500).json({ error: "Failed to upload ID document" });
    }
  });

  // Upload profile picture for gig posters
  app.post("/api/upload/poster-profile-picture", isAuthenticated, documentUpload.single("profilePicture"), async (req: any, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ error: "No file uploaded" });
      }

      const userId = req.user.claims.sub;
      const profile = await storage.getGigPosterProfileByUserId(userId);
      
      if (!profile) {
        return res.status(404).json({ error: "Profile not found. Create a profile first." });
      }

      // Upload to S3 in user-specific folder: gig-posters/{userId}/profile-pictures/
      const s3Url = await uploadGigPosterFile(
        req.file.buffer,
        req.file.originalname,
        req.file.mimetype,
        userId,
        "profile-pictures"
      );
      
      // Update profile with profile picture URL
      const updatedProfile = await storage.updateGigPosterProfile(profile.id, {
        profilePictureUrl: s3Url,
      });

      res.json({ 
        success: true, 
        filePath: s3Url,
        profile: updatedProfile 
      });
    } catch (error) {
      console.error("Error uploading poster profile picture:", error);
      res.status(500).json({ error: "Failed to upload profile picture" });
    }
  });

  // Upload profile picture for gig seekers (authenticated users)
  app.post("/api/upload/seeker-profile-picture", isAuthenticated, documentUpload.single("profilePicture"), async (req: any, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ error: "No file uploaded" });
      }

      const userEmail = req.user.claims.email;
      if (!userEmail) {
        return res.status(401).json({ error: "Authentication required" });
      }

      const profile = await storage.getGigSeekerProfileByEmail(userEmail);
      
      if (!profile) {
        return res.status(404).json({ error: "Profile not found" });
      }

      // Create a safe folder ID from email
      const visitorId = userEmail.toLowerCase().replace(/[^a-z0-9]/g, "_");

      // Upload to S3 in user-specific folder: gig-seekers/{visitorId}/profile-pictures/
      const s3Url = await uploadGigSeekerFile(
        req.file.buffer,
        req.file.originalname,
        req.file.mimetype,
        visitorId,
        "profile-pictures"
      );
      
      // Update profile with profile picture URL
      const updatedProfile = await storage.updateGigSeekerProfile(profile.id, {
        profilePictureUrl: s3Url,
      });

      res.json({ 
        success: true, 
        filePath: s3Url,
        profile: updatedProfile 
      });
    } catch (error) {
      console.error("Error uploading seeker profile picture:", error);
      res.status(500).json({ error: "Failed to upload profile picture" });
    }
  });

  // Submit verification (GH Card number + phone)
  app.post("/api/gig-poster/submit-verification", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const profile = await storage.getGigPosterProfileByUserId(userId);
      
      if (!profile) {
        return res.status(404).json({ error: "Profile not found" });
      }

      const { ghCardNumber, contactPhone } = req.body;

      // Validate GH Card number (exactly 10 digits)
      if (!ghCardNumber || !/^\d{10}$/.test(ghCardNumber)) {
        return res.status(400).json({ error: "GH Card number must be exactly 10 digits" });
      }

      // Validate phone number
      if (!contactPhone || contactPhone.length < 10) {
        return res.status(400).json({ error: "Valid phone number is required" });
      }

      // Check if GH Card image is uploaded
      if (!profile.ghCardImage) {
        return res.status(400).json({ error: "Please upload your GH Card image first" });
      }

      // Update profile with verification details and set status to pending
      const updatedProfile = await storage.updateGigPosterProfile(profile.id, {
        ghCardNumber,
        contactPhone,
        verificationStatus: "pending",
      });

      res.json({ 
        success: true, 
        message: "Verification submitted successfully. Your account is now pending review.",
        profile: updatedProfile 
      });
    } catch (error) {
      console.error("Error submitting verification:", error);
      res.status(500).json({ error: "Failed to submit verification" });
    }
  });

  // ============ GIG POSTER PROFILE ROUTES ============

  // Get current user's gig poster profile
  app.get("/api/gig-poster/profile", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const profile = await storage.getGigPosterProfileByUserId(userId);
      if (!profile) {
        return res.status(404).json({ error: "Profile not found" });
      }
      res.json(profile);
    } catch (error) {
      console.error("Error fetching gig poster profile:", error);
      res.status(500).json({ error: "Failed to fetch profile" });
    }
  });

  // Get gig poster profile by userId (public - for chat profile pictures)
  app.get("/api/gig-poster-profile/:userId", async (req, res) => {
    try {
      const { userId } = req.params;
      const profile = await storage.getGigPosterProfileByUserId(userId);
      if (!profile) {
        return res.status(404).json({ error: "Profile not found" });
      }
      // Return only public info needed for chat display
      res.json({
        id: profile.id,
        businessName: profile.businessName,
        businessDescription: profile.businessDescription,
        location: profile.location,
        profilePictureUrl: profile.profilePictureUrl,
        userId: profile.userId,
      });
    } catch (error) {
      console.error("Error fetching gig poster profile:", error);
      res.status(500).json({ error: "Failed to fetch profile" });
    }
  });

  // Create gig poster profile
  app.post("/api/gig-poster/profile", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      
      // Check if profile already exists
      const existingProfile = await storage.getGigPosterProfileByUserId(userId);
      if (existingProfile) {
        return res.status(400).json({ error: "Profile already exists" });
      }
      
      const validatedData = insertGigPosterProfileSchema.parse({
        ...req.body,
        userId,
      });
      const profile = await storage.createGigPosterProfile(validatedData);
      res.status(201).json(profile);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Validation failed", details: error.errors });
      }
      console.error("Error creating gig poster profile:", error);
      res.status(500).json({ error: "Failed to create profile" });
    }
  });

  // Update gig poster profile
  app.patch("/api/gig-poster/profile", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const profile = await storage.getGigPosterProfileByUserId(userId);
      
      if (!profile) {
        return res.status(404).json({ error: "Profile not found" });
      }
      
      // Define update schema (partial, excludes userId)
      const updateSchema = insertGigPosterProfileSchema.omit({ userId: true }).partial();
      
      // Validate and extract only allowed fields
      const parseResult = updateSchema.safeParse(req.body);
      if (!parseResult.success) {
        return res.status(400).json({ error: "Validation failed", details: parseResult.error.errors });
      }
      
      const updates = parseResult.data;
      
      // Ensure required fields are not set to empty strings
      if (updates.businessName !== undefined && updates.businessName.trim().length < 2) {
        return res.status(400).json({ error: "Business name must be at least 2 characters" });
      }
      if (updates.contactEmail !== undefined && updates.contactEmail.trim().length === 0) {
        return res.status(400).json({ error: "Contact email cannot be empty" });
      }
      
      const updatedProfile = await storage.updateGigPosterProfile(profile.id, updates);
      res.json(updatedProfile);
    } catch (error) {
      console.error("Error updating gig poster profile:", error);
      res.status(500).json({ error: "Failed to update profile" });
    }
  });

  // Get jobs posted by current user
  app.get("/api/gig-poster/jobs", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const profile = await storage.getGigPosterProfileByUserId(userId);
      
      if (!profile) {
        return res.json([]);
      }
      
      const jobs = await storage.getJobsByPosterId(profile.id);
      res.json(jobs);
    } catch (error) {
      console.error("Error fetching gig poster jobs:", error);
      res.status(500).json({ error: "Failed to fetch jobs" });
    }
  });

  // ===== Rating Routes =====
  
  // Submit a rating for a gig seeker (only for completed jobs)
  app.post("/api/ratings", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const profile = await storage.getGigPosterProfileByUserId(userId);
      
      if (!profile) {
        return res.status(403).json({ error: "Only gig posters can submit ratings" });
      }
      
      // Validate the request body
      const ratingData = insertRatingSchema.parse({
        ...req.body,
        posterId: profile.id,
        posterName: profile.businessName,
      });
      
      // Check if job exists and belongs to this poster
      const job = await storage.getJob(ratingData.jobId);
      if (!job) {
        return res.status(404).json({ error: "Job not found" });
      }
      if (job.posterId !== profile.id) {
        return res.status(403).json({ error: "You can only rate applicants for your own jobs" });
      }
      
      // Check if job is completed
      if (job.status !== "completed") {
        return res.status(400).json({ error: "You can only rate applicants after the job is completed" });
      }
      
      // Check if application exists and belongs to this job
      const application = await storage.getApplication(ratingData.applicationId);
      if (!application) {
        return res.status(404).json({ error: "Application not found" });
      }
      if (application.jobId !== ratingData.jobId) {
        return res.status(400).json({ error: "Application does not belong to this job" });
      }
      
      // Verify gigSeekerId matches the application email
      if (application.email.toLowerCase() !== ratingData.gigSeekerId.toLowerCase()) {
        return res.status(400).json({ error: "Gig seeker ID does not match application" });
      }
      
      // Check if already rated
      const existingRating = await storage.getRatingByJobAndApplication(ratingData.jobId, ratingData.applicationId);
      if (existingRating) {
        return res.status(400).json({ error: "You have already rated this applicant for this job" });
      }
      
      const rating = await storage.createRating(ratingData);
      
      // Broadcast rating update
      broadcast({
        type: "new_rating",
        payload: rating,
        timestamp: new Date().toISOString(),
      });
      
      res.status(201).json(rating);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Validation failed", details: error.errors });
      }
      console.error("Error creating rating:", error);
      res.status(500).json({ error: "Failed to create rating" });
    }
  });
  
  // Get ratings for a specific gig seeker (by email)
  app.get("/api/ratings/gig-seeker/:email", async (req, res) => {
    try {
      const email = decodeURIComponent(req.params.email);
      const ratings = await storage.getRatingsByGigSeeker(email);
      
      // Calculate average rating
      const averageRating = ratings.length > 0
        ? ratings.reduce((sum, r) => sum + r.rating, 0) / ratings.length
        : 0;
      
      res.json({
        ratings,
        averageRating: Math.round(averageRating * 10) / 10,
        totalRatings: ratings.length,
      });
    } catch (error) {
      console.error("Error fetching gig seeker ratings:", error);
      res.status(500).json({ error: "Failed to fetch ratings" });
    }
  });
  
  // Check if a rating exists for a specific job and application
  app.get("/api/ratings/check/:jobId/:applicationId", isAuthenticated, async (req: any, res) => {
    try {
      const { jobId, applicationId } = req.params;
      const existingRating = await storage.getRatingByJobAndApplication(jobId, applicationId);
      res.json({ hasRating: !!existingRating, rating: existingRating || null });
    } catch (error) {
      console.error("Error checking rating:", error);
      res.status(500).json({ error: "Failed to check rating" });
    }
  });

  // =============================================
  // Admin Verification Endpoints
  // =============================================

  // Admin check - verify if user is admin (for now, check against known admin emails)
  const ADMIN_EMAILS = ["d.twumgyamrah1@gmail.com", "admin@akwaabagigs.com", "hans.step.13@gmail.com"];
  
  const isAdmin = (req: any, res: any, next: any) => {
    const userEmail = req.user?.claims?.email || req.user?.email;
    if (!req.user || !ADMIN_EMAILS.includes(userEmail)) {
      return res.status(403).json({ error: "Admin access required" });
    }
    next();
  };

  // Check if current user is admin
  app.get("/api/admin/check", isAuthenticated, (req: any, res) => {
    const userEmail = req.user?.claims?.email || req.user?.email;
    const isUserAdmin = ADMIN_EMAILS.includes(userEmail);
    res.json({ isAdmin: isUserAdmin });
  });

  // Get admin dashboard statistics
  app.get("/api/admin/stats", isAuthenticated, isAdmin, async (req: any, res) => {
    try {
      const gigPosters = await storage.getGigPosterProfiles();
      const gigSeekers = await storage.getGigSeekerProfiles();
      const applications = await storage.getApplications();
      const jobs = await storage.getJobs();

      const stats = {
        posters: {
          total: gigPosters.length,
          pending: gigPosters.filter(p => p.verificationStatus === "pending").length,
          verified: gigPosters.filter(p => p.verificationStatus === "verified").length,
          rejected: gigPosters.filter(p => p.verificationStatus === "rejected").length,
          unverified: gigPosters.filter(p => p.verificationStatus === "unverified").length,
        },
        seekers: {
          total: gigSeekers.length,
          pending: gigSeekers.filter(s => s.verificationStatus === "pending").length,
          verified: gigSeekers.filter(s => s.verificationStatus === "verified").length,
          rejected: gigSeekers.filter(s => s.verificationStatus === "rejected").length,
          unverified: gigSeekers.filter(s => s.verificationStatus === "unverified").length,
          chatEnabled: gigSeekers.filter(s => s.canChat === "true").length,
        },
        applications: {
          total: applications.length,
          pending: applications.filter(a => a.status === "pending_verification").length,
          approved: applications.filter(a => a.status === "approved").length,
          rejected: applications.filter(a => a.status === "rejected").length,
        },
        jobs: {
          total: jobs.length,
          active: jobs.filter(j => j.status === "active").length,
          completed: jobs.filter(j => j.status === "completed").length,
          closed: jobs.filter(j => j.status === "closed").length,
        },
      };

      res.json(stats);
    } catch (error) {
      console.error("Error fetching admin stats:", error);
      res.status(500).json({ error: "Failed to fetch statistics" });
    }
  });

  // Get all applications for admin review
  app.get("/api/admin/applications", isAuthenticated, isAdmin, async (req: any, res) => {
    try {
      const applications = await storage.getApplications();
      // Get job details for each application
      const enrichedApplications = await Promise.all(
        applications.map(async (app) => {
          const job = await storage.getJob(app.jobId);
          return {
            ...app,
            jobTitle: job?.title || "Unknown Job",
            jobCompany: job?.company || "Unknown Company",
          };
        })
      );
      res.json(enrichedApplications);
    } catch (error) {
      console.error("Error fetching applications:", error);
      res.status(500).json({ error: "Failed to fetch applications" });
    }
  });

  // Update application status (admin verification)
  app.patch("/api/admin/applications/:id/verify", isAuthenticated, isAdmin, async (req: any, res) => {
    try {
      const { id } = req.params;
      const { status, rejectionReason, rejectionResolution } = req.body;
      
      if (!["pending_verification", "approved", "rejected"].includes(status)) {
        return res.status(400).json({ error: "Invalid application status" });
      }

      const updates: any = { status };
      if (status === "rejected") {
        if (rejectionReason) updates.rejectionReason = rejectionReason;
        if (rejectionResolution) updates.rejectionResolution = rejectionResolution;
      } else {
        updates.rejectionReason = null;
        updates.rejectionResolution = null;
      }

      const application = await storage.updateApplication(id, updates);
      
      if (!application) {
        return res.status(404).json({ error: "Application not found" });
      }

      // Send email notification for status changes
      if (status === "rejected" && rejectionReason) {
        // Get job title for the email
        let jobTitle: string | undefined;
        if (application.jobId) {
          const job = await storage.getJob(application.jobId);
          jobTitle = job?.title;
        }
        
        sendRejectionEmail({
          recipientEmail: application.email,
          recipientName: application.fullName,
          type: 'application',
          rejectionReason: rejectionReason,
          rejectionResolution: rejectionResolution,
          jobTitle: jobTitle,
        }).catch(err => console.error('[Email] Failed to send rejection email:', err));
      } else if (status === "approved") {
        let jobTitle: string | undefined;
        if (application.jobId) {
          const job = await storage.getJob(application.jobId);
          jobTitle = job?.title;
        }
        
        sendApprovalEmail({
          recipientEmail: application.email,
          recipientName: application.fullName,
          type: 'application',
          jobTitle: jobTitle,
        }).catch(err => console.error('[Email] Failed to send approval email:', err));
      }

      // Broadcast update via WebSocket
      broadcast({
        type: "application_update",
        payload: application,
        timestamp: new Date().toISOString(),
      });

      res.json(application);
    } catch (error) {
      console.error("Error updating application:", error);
      res.status(500).json({ error: "Failed to update application" });
    }
  });

  // Get all gig poster profiles for admin verification
  app.get("/api/admin/gig-posters", isAuthenticated, isAdmin, async (req: any, res) => {
    try {
      const profiles = await storage.getGigPosterProfiles();
      res.json(profiles);
    } catch (error) {
      console.error("Error fetching gig poster profiles:", error);
      res.status(500).json({ error: "Failed to fetch profiles" });
    }
  });

  // Get all gig seeker profiles for admin verification
  app.get("/api/admin/gig-seekers", isAuthenticated, isAdmin, async (req: any, res) => {
    try {
      const profiles = await storage.getGigSeekerProfiles();
      res.json(profiles);
    } catch (error) {
      console.error("Error fetching gig seeker profiles:", error);
      res.status(500).json({ error: "Failed to fetch profiles" });
    }
  });

  // Verify gig poster (approve or reject)
  app.patch("/api/admin/gig-posters/:id/verify", isAuthenticated, isAdmin, async (req: any, res) => {
    try {
      const { id } = req.params;
      const { verificationStatus, rejectionReason, rejectionResolution } = req.body;
      
      if (!["verified", "rejected", "pending"].includes(verificationStatus)) {
        return res.status(400).json({ error: "Invalid verification status" });
      }

      const updates: any = { verificationStatus };
      if (verificationStatus === "rejected") {
        if (rejectionReason) updates.rejectionReason = rejectionReason;
        if (rejectionResolution) updates.rejectionResolution = rejectionResolution;
      } else {
        updates.rejectionReason = null;
        updates.rejectionResolution = null;
      }

      const profile = await storage.updateGigPosterProfile(id, updates);
      
      if (!profile) {
        return res.status(404).json({ error: "Profile not found" });
      }

      // Send email notification for status changes
      if (verificationStatus === "rejected" && rejectionReason) {
        sendRejectionEmail({
          recipientEmail: profile.contactEmail,
          recipientName: profile.businessName,
          type: 'gig_poster',
          rejectionReason: rejectionReason,
          rejectionResolution: rejectionResolution,
        }).catch(err => console.error('[Email] Failed to send rejection email:', err));
      } else if (verificationStatus === "verified") {
        sendApprovalEmail({
          recipientEmail: profile.contactEmail,
          recipientName: profile.businessName,
          type: 'gig_poster',
        }).catch(err => console.error('[Email] Failed to send approval email:', err));
      }

      res.json(profile);
    } catch (error) {
      console.error("Error verifying gig poster:", error);
      res.status(500).json({ error: "Failed to verify gig poster" });
    }
  });

  // Verify gig seeker (approve or reject and enable/disable chat)
  app.patch("/api/admin/gig-seekers/:id/verify", isAuthenticated, isAdmin, async (req: any, res) => {
    try {
      const { id } = req.params;
      const { verificationStatus, verificationNotes, canChat, rejectionReason, rejectionResolution } = req.body;
      
      if (verificationStatus && !["verified", "rejected", "pending", "unverified"].includes(verificationStatus)) {
        return res.status(400).json({ error: "Invalid verification status" });
      }

      const updates: any = {};
      if (verificationStatus) updates.verificationStatus = verificationStatus;
      if (verificationNotes !== undefined) updates.verificationNotes = verificationNotes;
      
      // Auto-enable chat when verified, or respect explicit canChat setting
      if (verificationStatus === "verified") {
        updates.canChat = "true"; // Automatically enable chat on verification
      } else if (canChat !== undefined) {
        updates.canChat = canChat ? "true" : "false";
      }
      
      if (verificationStatus === "rejected") {
        if (rejectionReason) updates.rejectionReason = rejectionReason;
        if (rejectionResolution) updates.rejectionResolution = rejectionResolution;
      } else if (verificationStatus) {
        updates.rejectionReason = null;
        updates.rejectionResolution = null;
      }

      const profile = await storage.updateGigSeekerProfile(id, updates);
      
      if (!profile) {
        return res.status(404).json({ error: "Profile not found" });
      }

      // Send email notification for status changes
      if (verificationStatus === "rejected" && rejectionReason) {
        sendRejectionEmail({
          recipientEmail: profile.email,
          recipientName: profile.fullName,
          type: 'gig_seeker',
          rejectionReason: rejectionReason,
          rejectionResolution: rejectionResolution,
        }).catch(err => console.error('[Email] Failed to send rejection email:', err));
      } else if (verificationStatus === "verified") {
        sendApprovalEmail({
          recipientEmail: profile.email,
          recipientName: profile.fullName,
          type: 'gig_seeker',
        }).catch(err => console.error('[Email] Failed to send approval email:', err));
      }

      res.json(profile);
    } catch (error) {
      console.error("Error verifying gig seeker:", error);
      res.status(500).json({ error: "Failed to verify gig seeker" });
    }
  });

  // =============================================
  // Admin Loopback API - Direct Profile Management
  // For backend developers/admins to manage production data
  // =============================================

  // Create a verified gig seeker profile directly (admin only)
  app.post("/api/admin/create-seeker", isAuthenticated, isAdmin, async (req: any, res) => {
    try {
      const { email, fullName, phone, location, idDocumentType, idDocumentUrl, canChat } = req.body;
      
      if (!email || !fullName) {
        return res.status(400).json({ error: "Email and fullName are required" });
      }

      // Check if profile already exists
      const existingProfile = await storage.getGigSeekerProfileByEmail(email);
      if (existingProfile) {
        // Update existing profile to verified
        const updated = await storage.updateGigSeekerProfile(existingProfile.id, {
          verificationStatus: "verified",
          canChat: canChat !== false ? "true" : "false",
          fullName,
          phone: phone || existingProfile.phone,
          location: location || existingProfile.location,
        });
        console.log(`[Admin Loopback] Updated and verified gig seeker: ${email}`);
        return res.json({ message: "Profile updated and verified", profile: updated });
      }

      // Create new verified profile
      const profile = await storage.createGigSeekerProfile({
        email,
        fullName,
        phone: phone || "",
        location: location || "Greater Accra",
        idDocumentUrl: idDocumentUrl || "",
        idDocumentType: idDocumentType || "ghana_card",
        verificationStatus: "verified",
        canChat: canChat !== false ? "true" : "false",
      });

      console.log(`[Admin Loopback] Created verified gig seeker: ${email}`);
      res.status(201).json({ message: "Verified gig seeker created", profile });
    } catch (error) {
      console.error("[Admin Loopback] Error creating gig seeker:", error);
      res.status(500).json({ error: "Failed to create gig seeker" });
    }
  });

  // Create a verified gig poster profile directly (admin only)
  app.post("/api/admin/create-poster", isAuthenticated, isAdmin, async (req: any, res) => {
    try {
      const { userId, businessName, contactEmail, contactPhone, location, ghCardImageUrl, ghCardNumber } = req.body;
      
      if (!userId || !businessName) {
        return res.status(400).json({ error: "userId and businessName are required" });
      }

      // Check if profile already exists
      const existingProfile = await storage.getGigPosterProfileByUserId(userId);
      if (existingProfile) {
        // Update existing profile to verified
        const updated = await storage.updateGigPosterProfile(existingProfile.id, {
          verificationStatus: "verified",
          businessName,
          contactEmail: contactEmail || existingProfile.contactEmail,
          contactPhone: contactPhone || existingProfile.contactPhone,
          location: location || existingProfile.location,
        });
        console.log(`[Admin Loopback] Updated and verified gig poster: ${userId}`);
        return res.json({ message: "Profile updated and verified", profile: updated });
      }

      // Create new verified profile
      const profile = await storage.createGigPosterProfile({
        userId,
        businessName,
        contactEmail: contactEmail || "",
        contactPhone: contactPhone || "",
        location: location || "Greater Accra",
        ghCardImage: ghCardImageUrl || "",
        ghCardNumber: ghCardNumber || "",
        verificationStatus: "verified",
      });

      console.log(`[Admin Loopback] Created verified gig poster: ${userId}`);
      res.status(201).json({ message: "Verified gig poster created", profile });
    } catch (error) {
      console.error("[Admin Loopback] Error creating gig poster:", error);
      res.status(500).json({ error: "Failed to create gig poster" });
    }
  });

  // Seed multiple profiles at once (admin only) - useful for initial setup
  app.post("/api/admin/seed-profiles", isAuthenticated, isAdmin, async (req: any, res) => {
    try {
      const { seekers, posters } = req.body;
      const results = { seekers: [] as any[], posters: [] as any[], errors: [] as string[] };

      // Create gig seekers
      if (Array.isArray(seekers)) {
        for (const seeker of seekers) {
          try {
            const existing = await storage.getGigSeekerProfileByEmail(seeker.email);
            if (existing) {
              const updated = await storage.updateGigSeekerProfile(existing.id, {
                verificationStatus: "verified",
                canChat: seeker.canChat !== false ? "true" : "false",
              });
              results.seekers.push({ email: seeker.email, action: "updated", profile: updated });
            } else {
              const profile = await storage.createGigSeekerProfile({
                email: seeker.email,
                fullName: seeker.fullName || seeker.email,
                phone: seeker.phone || "",
                location: seeker.location || "Greater Accra",
                idDocumentUrl: seeker.idDocumentUrl || "",
                idDocumentType: seeker.idDocumentType || "ghana_card",
                verificationStatus: "verified",
                canChat: seeker.canChat !== false ? "true" : "false",
              });
              results.seekers.push({ email: seeker.email, action: "created", profile });
            }
          } catch (err: any) {
            results.errors.push(`Seeker ${seeker.email}: ${err.message}`);
          }
        }
      }

      // Create gig posters
      if (Array.isArray(posters)) {
        for (const poster of posters) {
          try {
            const existing = await storage.getGigPosterProfileByUserId(poster.userId);
            if (existing) {
              const updated = await storage.updateGigPosterProfile(existing.id, {
                verificationStatus: "verified",
              });
              results.posters.push({ userId: poster.userId, action: "updated", profile: updated });
            } else {
              const profile = await storage.createGigPosterProfile({
                userId: poster.userId,
                businessName: poster.businessName || "Business",
                contactEmail: poster.contactEmail || "",
                contactPhone: poster.contactPhone || "",
                location: poster.location || "Greater Accra",
                ghCardImage: poster.ghCardImage || "",
                ghCardNumber: poster.ghCardNumber || "",
                verificationStatus: "verified",
              });
              results.posters.push({ userId: poster.userId, action: "created", profile });
            }
          } catch (err: any) {
            results.errors.push(`Poster ${poster.userId}: ${err.message}`);
          }
        }
      }

      console.log(`[Admin Loopback] Seeded ${results.seekers.length} seekers, ${results.posters.length} posters`);
      res.json({
        message: "Profiles seeded successfully",
        results,
      });
    } catch (error) {
      console.error("[Admin Loopback] Error seeding profiles:", error);
      res.status(500).json({ error: "Failed to seed profiles" });
    }
  });

  // List all profiles for admin review (admin only)
  app.get("/api/admin/all-profiles", isAuthenticated, isAdmin, async (req: any, res) => {
    try {
      const [seekers, posters] = await Promise.all([
        storage.getGigSeekerProfiles(),
        storage.getGigPosterProfiles(),
      ]);
      res.json({ seekers, posters });
    } catch (error) {
      console.error("[Admin Loopback] Error fetching profiles:", error);
      res.status(500).json({ error: "Failed to fetch profiles" });
    }
  });

  // Quick verify - verify a user by email or userId (admin only)
  app.post("/api/admin/quick-verify", isAuthenticated, isAdmin, async (req: any, res) => {
    try {
      const { email, userId, type, canChat } = req.body;
      
      if (type === "seeker" && email) {
        const profile = await storage.getGigSeekerProfileByEmail(email);
        if (!profile) {
          return res.status(404).json({ error: "Gig seeker profile not found" });
        }
        const updated = await storage.updateGigSeekerProfile(profile.id, {
          verificationStatus: "verified",
          canChat: canChat !== false ? "true" : "false",
        });
        console.log(`[Admin Loopback] Quick-verified gig seeker: ${email}`);
        return res.json({ message: "Gig seeker verified", profile: updated });
      }
      
      if (type === "poster" && userId) {
        const profile = await storage.getGigPosterProfileByUserId(userId);
        if (!profile) {
          return res.status(404).json({ error: "Gig poster profile not found" });
        }
        const updated = await storage.updateGigPosterProfile(profile.id, {
          verificationStatus: "verified",
        });
        console.log(`[Admin Loopback] Quick-verified gig poster: ${userId}`);
        return res.json({ message: "Gig poster verified", profile: updated });
      }

      return res.status(400).json({ error: "Provide email for seeker or userId for poster, and type" });
    } catch (error) {
      console.error("[Admin Loopback] Error quick-verifying:", error);
      res.status(500).json({ error: "Failed to verify profile" });
    }
  });

  // Admin API: Auto-categorize all existing jobs that don't have a category
  app.post("/api/admin/auto-categorize-jobs", isAuthenticated, isAdmin, async (req: any, res) => {
    try {
      const jobs = await storage.getJobs();
      let updated = 0;
      const results: Array<{ id: string; title: string; category: string }> = [];

      for (const job of jobs) {
        if (!job.category) {
          // Import the matchJobCategory helper
          const { matchJobCategory } = await import("@shared/schema");
          const category = matchJobCategory(job.title, job.description);
          
          // Update the job with the matched category
          await storage.updateJob(job.id, { category });
          updated++;
          results.push({ id: job.id, title: job.title, category });
        }
      }

      res.json({
        success: true,
        message: `Auto-categorized ${updated} jobs`,
        updated,
        total: jobs.length,
        results
      });
    } catch (error) {
      console.error("[Admin] Error auto-categorizing jobs:", error);
      res.status(500).json({ error: "Failed to auto-categorize jobs" });
    }
  });

  // =============================================
  // Gig Seeker Profile Endpoints
  // =============================================

  // Get gig seeker profile scoped to a specific conversation - only the poster of that conversation can view
  app.get("/api/conversations/:conversationId/seeker-profile", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const conversationId = req.params.conversationId;
      
      // Get the specific conversation
      const conversation = await storage.getConversation(conversationId);
      if (!conversation) {
        return res.status(404).json({ error: "Conversation not found" });
      }
      
      // Check conversation is active
      if (conversation.status !== "active") {
        return res.status(403).json({ error: "Profile only available for active conversations" });
      }
      
      // Verify the requester is the poster of this specific conversation
      if (conversation.posterId !== userId) {
        return res.status(403).json({ error: "Only the gig poster can view seeker profiles" });
      }
      
      // Check if the poster is verified
      const posterProfile = await storage.getGigPosterProfileByUserId(userId);
      if (!posterProfile || posterProfile.verificationStatus !== "verified") {
        return res.status(403).json({ error: "Only verified gig posters can view seeker profiles" });
      }
      
      // Get the seeker profile using the seeker email from this conversation
      const profile = await storage.getGigSeekerProfileByEmail(conversation.seekerEmail);
      if (!profile) {
        return res.status(404).json({ error: "Seeker profile not found" });
      }
      
      // Return minimal necessary data - only include ID document for verified seekers
      const safeProfile = {
        id: profile.id,
        email: profile.email,
        fullName: profile.fullName,
        phone: profile.phone,
        location: profile.location,
        verificationStatus: profile.verificationStatus,
        createdAt: profile.createdAt,
        // Only include ID document if seeker is verified or pending verification
        ...(profile.verificationStatus === "verified" || profile.verificationStatus === "pending" ? {
          idDocumentUrl: profile.idDocumentUrl,
          idDocumentType: profile.idDocumentType,
        } : {}),
      };
      
      res.json(safeProfile);
    } catch (error) {
      console.error("Error fetching seeker profile:", error);
      res.status(500).json({ error: "Failed to fetch seeker profile" });
    }
  });

  // Register new gig seeker (public - creates account with pending status)
  app.post("/api/gig-seeker/register", async (req, res) => {
    try {
      const { fullName, email, phone, location, idDocumentType, idDocumentUrl } = req.body;
      
      // Validate required fields
      if (!fullName || !email || !phone || !location || !idDocumentType || !idDocumentUrl) {
        return res.status(400).json({ error: "All fields are required including ID document" });
      }

      // Check if account already exists
      const existingProfile = await storage.getGigSeekerProfileByEmail(email);
      if (existingProfile) {
        let message = "An account with this email already exists.";
        if (existingProfile.verificationStatus === "verified") {
          message = "Already registered and verified with this email. Please log in instead.";
        } else if (existingProfile.verificationStatus === "pending") {
          message = "Already registered with this email. Your account is pending verification.";
        } else if (existingProfile.verificationStatus === "rejected") {
          message = "An account with this email was previously rejected. Please contact support.";
        }
        return res.status(409).json({ 
          error: message,
          status: existingProfile.verificationStatus,
          alreadyRegistered: true
        });
      }

      // Create new gig seeker profile with pending status
      const profile = await storage.createGigSeekerProfile({
        email,
        fullName,
        phone,
        location,
        idDocumentUrl,
        idDocumentType,
        verificationStatus: "pending",
      });

      console.log(`[Gig Seeker] New registration: ${email} - pending verification`);

      res.status(201).json({
        message: "Registration successful. Your account is pending admin verification.",
        profile,
      });
    } catch (error) {
      console.error("Error registering gig seeker:", error);
      res.status(500).json({ error: "Failed to register. Please try again." });
    }
  });

  // Get gig seeker profile by email (for login lookup)
  app.get("/api/gig-seeker-profile/:email", async (req, res) => {
    try {
      const email = decodeURIComponent(req.params.email);
      const profile = await storage.getGigSeekerProfileByEmail(email);
      
      if (!profile) {
        return res.status(404).json({ error: "Profile not found" });
      }
      
      res.json(profile);
    } catch (error) {
      console.error("Error fetching gig seeker profile:", error);
      res.status(500).json({ error: "Failed to fetch profile" });
    }
  });

  // Update gig seeker profile (authenticated users only)
  // Profile creation now happens server-side during application submission
  app.patch("/api/gig-seeker-profile", isAuthenticated, async (req: any, res) => {
    try {
      const { fullName, phone, location, idDocumentUrl, idDocumentType } = req.body;
      const userEmail = req.user.claims.email;
      
      if (!userEmail) {
        return res.status(401).json({ error: "Authentication required" });
      }
      
      // Find profile by authenticated user's email
      let profile = await storage.getGigSeekerProfileByEmail(userEmail);
      
      if (!profile) {
        return res.status(404).json({ error: "Profile not found. Apply for a job to create a profile." });
      }
      
      // Update profile
      profile = await storage.updateGigSeekerProfile(profile.id, {
        fullName,
        phone,
        location,
        idDocumentUrl,
        idDocumentType,
        verificationStatus: "pending",
      });
      
      res.json(profile);
    } catch (error) {
      console.error("Error updating gig seeker profile:", error);
      res.status(500).json({ error: "Failed to save profile" });
    }
  });

  // =============================================
  // Chat/Messaging Endpoints
  // =============================================

  // Get conversations for a user (poster or seeker)
  app.get("/api/conversations", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const userEmail = req.user.claims.email || "";
      
      // Get conversations where user is either poster or seeker
      const posterConversations = await storage.getConversationsByPoster(userId);
      const seekerConversations = await storage.getConversationsBySeeker(userEmail);
      
      // Combine and deduplicate
      const allConversations = [...posterConversations];
      for (const conv of seekerConversations) {
        if (!allConversations.find(c => c.id === conv.id)) {
          allConversations.push(conv);
        }
      }
      
      // Sort by updatedAt
      allConversations.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
      
      res.json(allConversations);
    } catch (error) {
      console.error("Error fetching conversations:", error);
      res.status(500).json({ error: "Failed to fetch conversations" });
    }
  });

  // Debug endpoint to check user auth info and profiles
  app.get("/api/debug/auth-info", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const userEmail = req.user.claims.email || "";
      const userName = req.user.claims.name || req.user.claims.firstName || "";
      
      const posterProfile = await storage.getGigPosterProfileByUserId(userId);
      const seekerProfile = await storage.getGigSeekerProfileByEmail(userEmail);
      
      res.json({
        authClaims: {
          sub: userId,
          email: userEmail,
          name: userName,
        },
        posterProfile: posterProfile ? {
          id: posterProfile.id,
          userId: posterProfile.userId,
          businessName: posterProfile.businessName,
          contactEmail: posterProfile.contactEmail,
          verificationStatus: posterProfile.verificationStatus,
        } : null,
        seekerProfile: seekerProfile ? {
          id: seekerProfile.id,
          email: seekerProfile.email,
          fullName: seekerProfile.fullName,
          verificationStatus: seekerProfile.verificationStatus,
          canChat: seekerProfile.canChat,
        } : null,
      });
    } catch (error) {
      console.error("Error fetching debug info:", error);
      res.status(500).json({ error: "Failed to fetch debug info" });
    }
  });

  // Get list of verified gig posters (for gig seekers to browse and start conversations)
  app.get("/api/verified-gig-posters", async (req: any, res) => {
    try {
      const allPosters = await storage.getGigPosterProfiles();
      // Only return verified posters with basic info (no sensitive data)
      const verifiedPosters = allPosters
        .filter(p => p.verificationStatus === "verified")
        .map(p => ({
          id: p.id,
          businessName: p.businessName,
          businessDescription: p.businessDescription,
          location: p.location,
          userId: p.userId,
        }));
      res.json(verifiedPosters);
    } catch (error) {
      console.error("Error fetching verified gig posters:", error);
      res.status(500).json({ error: "Failed to fetch gig posters" });
    }
  });

  // Get or create a conversation between poster and seeker (can be initiated by either party)
  // Conversations are unique per job - each gig post gets its own conversation
  app.post("/api/conversations", isAuthenticated, async (req: any, res) => {
    try {
      const { seekerEmail, seekerName, posterId: targetPosterId, posterName: targetPosterName, jobId } = req.body;
      const userId = req.user.claims.sub;
      const userEmail = req.user.claims.email || "";
      const userName = req.user.claims.name || req.user.claims.firstName || req.user.claims.email || "Unknown";
      
      console.log("[Chat Debug] === CONVERSATION REQUEST ===");
      console.log("[Chat Debug] User claims:", { sub: userId, email: userEmail, name: userName });
      console.log("[Chat Debug] Request body:", { seekerEmail, seekerName, posterId: targetPosterId, posterName: targetPosterName, jobId });
      
      // jobId is required - each conversation must be tied to a specific gig
      if (!jobId) {
        return res.status(400).json({ error: "Job ID is required to start a conversation" });
      }
      
      // Get the job to verify it exists and get the title
      const job = await storage.getJob(jobId);
      if (!job) {
        return res.status(404).json({ error: "Job not found" });
      }
      const jobTitle = job.title;
      
      let posterId: string;
      let posterName: string;
      let finalSeekerEmail: string;
      let finalSeekerName: string;
      
      // Check if current user is a gig poster or gig seeker
      const posterProfile = await storage.getGigPosterProfileByUserId(userId);
      const seekerProfile = await storage.getGigSeekerProfileByEmail(userEmail);
      
      // Determine user intent based on request parameters:
      // - If targetPosterId is provided, user wants to chat AS a seeker (with a poster)
      // - If seekerEmail is provided, user wants to chat AS a poster (with a seeker)
      const wantsToChatAsSeeker = !!targetPosterId;
      const wantsToChatAsPoster = !!seekerEmail;
      
      if (wantsToChatAsSeeker) {
        // User wants to chat with a poster - verify they are a valid seeker
        console.log("[Chat Debug] User attempting chat as seeker:", { userEmail, userId, targetPosterId });
        console.log("[Chat Debug] Seeker profile found:", seekerProfile ? { id: seekerProfile.id, email: seekerProfile.email, status: seekerProfile.verificationStatus, canChat: seekerProfile.canChat } : null);
        
        if (!seekerProfile || seekerProfile.verificationStatus !== "verified" || seekerProfile.canChat !== "true") {
          console.log("[Chat Debug] Seeker not authorized - status:", seekerProfile?.verificationStatus, "canChat:", seekerProfile?.canChat);
          return res.status(403).json({ error: "Your account must be verified and chat-enabled to start conversations" });
        }
        
        // Verify target poster is verified - try looking up by user_id first, then by profile id
        let targetPoster = await storage.getGigPosterProfileByUserId(targetPosterId);
        console.log("[Chat Debug] Poster lookup by userId:", targetPoster ? { id: targetPoster.id, userId: targetPoster.userId, status: targetPoster.verificationStatus } : null);
        if (!targetPoster) {
          // targetPosterId might be the profile ID, not the user_id
          targetPoster = await storage.getGigPosterProfile(targetPosterId);
          console.log("[Chat Debug] Poster lookup by profile id:", targetPoster ? { id: targetPoster.id, userId: targetPoster.userId, status: targetPoster.verificationStatus } : null);
        }
        if (!targetPoster) {
          // Last resort: search all verified posters for a match
          const allPosters = await storage.getGigPosterProfiles();
          targetPoster = allPosters.find(p => 
            p.id === targetPosterId || 
            p.userId === targetPosterId ||
            p.id.toLowerCase() === targetPosterId.toLowerCase() ||
            p.userId.toLowerCase() === targetPosterId.toLowerCase()
          );
          console.log("[Chat Debug] Poster lookup by search:", targetPoster ? { id: targetPoster.id, userId: targetPoster.userId, status: targetPoster.verificationStatus } : null);
        }
        if (!targetPoster || targetPoster.verificationStatus !== "verified") {
          console.log("[Chat Debug] Poster not found or not verified. targetPosterId:", targetPosterId);
          return res.status(403).json({ error: "This gig poster is not available for chat" });
        }
        
        // Use the poster's userId (user sub) for consistent conversation tracking
        posterId = targetPoster.userId;
        posterName = targetPosterName || targetPoster.businessName || "Gig Poster";
        finalSeekerEmail = userEmail;
        finalSeekerName = seekerProfile.fullName || userName;
        
      } else if (wantsToChatAsPoster) {
        // User wants to chat with a seeker - verify they are a valid poster
        if (!posterProfile || posterProfile.verificationStatus !== "verified") {
          return res.status(403).json({ error: "Your account must be verified to start conversations" });
        }
        
        // Verify target seeker can chat
        const targetSeeker = await storage.getGigSeekerProfileByEmail(seekerEmail);
        if (!targetSeeker || targetSeeker.canChat !== "true") {
          return res.status(403).json({ error: "This gig seeker is not enabled for chat" });
        }
        
        posterId = userId;
        posterName = posterProfile.businessName || userName;
        finalSeekerEmail = seekerEmail;
        finalSeekerName = seekerName || targetSeeker.fullName;
        
      } else {
        return res.status(400).json({ error: "Either posterId (to chat with a poster) or seekerEmail (to chat with a seeker) is required" });
      }
      
      // Check if conversation already exists for this specific job
      // Each job gets its own unique conversation between the poster and seeker
      let conversation = await storage.getConversationByJobAndParticipants(jobId, posterId, finalSeekerEmail);
      
      if (!conversation) {
        // Create new conversation for this job
        conversation = await storage.createConversation({
          jobId,
          jobTitle,
          posterId,
          posterName,
          seekerEmail: finalSeekerEmail,
          seekerName: finalSeekerName,
        });
      }
      
      res.json(conversation);
    } catch (error) {
      console.error("Error creating conversation:", error);
      res.status(500).json({ error: "Failed to create conversation" });
    }
  });

  // Get messages for a conversation
  app.get("/api/conversations/:id/messages", isAuthenticated, async (req: any, res) => {
    try {
      const { id } = req.params;
      
      // Verify user has access to this conversation
      const conversation = await storage.getConversation(id);
      if (!conversation) {
        return res.status(404).json({ error: "Conversation not found" });
      }
      
      const userId = req.user.claims.sub;
      const userEmail = req.user.claims.email || "";
      
      if (conversation.posterId !== userId && conversation.seekerEmail.toLowerCase() !== userEmail.toLowerCase()) {
        return res.status(403).json({ error: "Access denied" });
      }
      
      const messages = await storage.getMessages(id);
      res.json(messages);
    } catch (error) {
      console.error("Error fetching messages:", error);
      res.status(500).json({ error: "Failed to fetch messages" });
    }
  });

  // Send a message
  app.post("/api/conversations/:id/messages", isAuthenticated, async (req: any, res) => {
    try {
      const { id } = req.params;
      const { content } = req.body;
      
      if (!content || content.trim().length === 0) {
        return res.status(400).json({ error: "Message content is required" });
      }
      
      // Verify user has access to this conversation
      const conversation = await storage.getConversation(id);
      if (!conversation) {
        return res.status(404).json({ error: "Conversation not found" });
      }
      
      const userId = req.user.claims.sub;
      const userEmail = req.user.claims.email || "";
      const userName = req.user.claims.name || req.user.claims.firstName || req.user.claims.email || "Unknown";
      
      let senderType: "poster" | "seeker";
      let senderId: string;
      
      if (conversation.posterId === userId) {
        // Verify poster is still verified
        const posterProfile = await storage.getGigPosterProfileByUserId(userId);
        if (!posterProfile || posterProfile.verificationStatus !== "verified") {
          return res.status(403).json({ error: "Your account must be verified to send messages" });
        }
        senderType = "poster";
        senderId = userId;
      } else if (conversation.seekerEmail.toLowerCase() === userEmail.toLowerCase()) {
        // Verify seeker can still chat
        const seekerProfile = await storage.getGigSeekerProfileByEmail(userEmail);
        if (!seekerProfile || seekerProfile.canChat !== "true") {
          return res.status(403).json({ error: "Your chat access has been disabled" });
        }
        senderType = "seeker";
        senderId = userEmail;
      } else {
        return res.status(403).json({ error: "Access denied" });
      }
      
      // Moderate the message content
      const moderationResult = moderateContent(content.trim());
      
      // Block high-severity messages (threats, hate speech, harassment)
      if (moderationResult.blocked) {
        // Create a flagged message record for admin review
        const blockedMessageId = `blocked-${Date.now()}`;
        await storage.createFlaggedMessage({
          messageId: blockedMessageId,
          conversationId: id,
          senderId,
          senderName: userName,
          senderType,
          content: content.trim(),
          flagReason: moderationResult.category || "inappropriate",
          flagSeverity: moderationResult.severity,
          matchedTerms: moderationResult.matchedTerms,
        });
        
        return res.status(400).json({ 
          error: "Your message contains content that violates our community guidelines and cannot be sent. Please revise your message.",
          blocked: true,
        });
      }
      
      // For medium severity, censor the content but allow sending
      let finalContent = content.trim();
      let censored = "false";
      let flagged: string | undefined;
      let flagCategory: string | undefined;
      
      if (moderationResult.flagged && moderationResult.severity === "medium") {
        finalContent = censorContent(content.trim());
        censored = "true";
        flagged = "auto";
        flagCategory = moderationResult.category;
      }
      
      const message = await storage.createMessage({
        conversationId: id,
        senderType,
        senderId,
        senderName: userName,
        content: finalContent,
        flagged,
        flagCategory,
        censored,
      });
      
      // If message was flagged (medium severity), also create flagged record for review
      if (moderationResult.flagged && moderationResult.severity === "medium") {
        await storage.createFlaggedMessage({
          messageId: message.id,
          conversationId: id,
          senderId,
          senderName: userName,
          senderType,
          content: content.trim(), // Store original content
          flagReason: moderationResult.category || "inappropriate",
          flagSeverity: moderationResult.severity,
          matchedTerms: moderationResult.matchedTerms,
        });
      }
      
      // Broadcast new message notification
      broadcast({
        type: "notification",
        payload: { 
          action: "new_message",
          conversationId: id,
          message,
        },
        timestamp: new Date().toISOString(),
      });
      
      res.json(message);
    } catch (error) {
      console.error("Error sending message:", error);
      res.status(500).json({ error: "Failed to send message" });
    }
  });

  // Upload file for chat message
  app.post("/api/conversations/:id/upload", isAuthenticated, chatUpload.single("file"), async (req: any, res) => {
    try {
      const { id } = req.params;
      const file = req.file;
      
      if (!file) {
        return res.status(400).json({ error: "No file uploaded" });
      }
      
      // Verify user has access to this conversation
      const conversation = await storage.getConversation(id);
      if (!conversation) {
        return res.status(404).json({ error: "Conversation not found" });
      }
      
      const userId = req.user.claims.sub;
      const userEmail = req.user.claims.email || "";
      
      // Check if user is part of the conversation
      if (conversation.posterId !== userId && conversation.seekerEmail.toLowerCase() !== userEmail.toLowerCase()) {
        return res.status(403).json({ error: "Access denied" });
      }
      
      // Upload file to S3
      const fileUrl = await uploadChatFile(
        file.buffer,
        file.originalname,
        file.mimetype,
        id
      );
      
      res.json({ 
        fileUrl, 
        fileName: file.originalname,
        fileType: file.mimetype 
      });
    } catch (error) {
      console.error("Error uploading chat file:", error);
      res.status(500).json({ error: "Failed to upload file" });
    }
  });

  // Send message with optional file attachment
  app.post("/api/conversations/:id/messages/with-file", isAuthenticated, chatUpload.single("file"), async (req: any, res) => {
    try {
      const { id } = req.params;
      const { content } = req.body;
      const file = req.file;
      
      // Either content or file is required
      if ((!content || content.trim().length === 0) && !file) {
        return res.status(400).json({ error: "Message content or file is required" });
      }
      
      // Verify user has access to this conversation
      const conversation = await storage.getConversation(id);
      if (!conversation) {
        return res.status(404).json({ error: "Conversation not found" });
      }
      
      const userId = req.user.claims.sub;
      const userEmail = req.user.claims.email || "";
      const userName = req.user.claims.name || req.user.claims.firstName || req.user.claims.email || "Unknown";
      
      let senderType: "poster" | "seeker";
      let senderId: string;
      
      if (conversation.posterId === userId) {
        const posterProfile = await storage.getGigPosterProfileByUserId(userId);
        if (!posterProfile || posterProfile.verificationStatus !== "verified") {
          return res.status(403).json({ error: "Your account must be verified to send messages" });
        }
        senderType = "poster";
        senderId = userId;
      } else if (conversation.seekerEmail.toLowerCase() === userEmail.toLowerCase()) {
        const seekerProfile = await storage.getGigSeekerProfileByEmail(userEmail);
        if (!seekerProfile || seekerProfile.canChat !== "true") {
          return res.status(403).json({ error: "Your chat access has been disabled" });
        }
        senderType = "seeker";
        senderId = userEmail;
      } else {
        return res.status(403).json({ error: "Access denied" });
      }
      
      // Moderate the message content if provided
      const textContent = content?.trim() || "";
      let finalContent = textContent || (file ? `Shared a file: ${file.originalname}` : "");
      let censored = "false";
      let flagged: string | undefined;
      let flagCategory: string | undefined;
      
      if (textContent) {
        const moderationResult = moderateContent(textContent);
        
        // Block high-severity messages
        if (moderationResult.blocked) {
          const blockedMessageId = `blocked-${Date.now()}`;
          await storage.createFlaggedMessage({
            messageId: blockedMessageId,
            conversationId: id,
            senderId,
            senderName: userName,
            senderType,
            content: textContent,
            flagReason: moderationResult.category || "inappropriate",
            flagSeverity: moderationResult.severity,
            matchedTerms: moderationResult.matchedTerms,
          });
          
          return res.status(400).json({ 
            error: "Your message contains content that violates our community guidelines and cannot be sent. Please revise your message.",
            blocked: true,
          });
        }
        
        // Censor medium severity content
        if (moderationResult.flagged && moderationResult.severity === "medium") {
          finalContent = censorContent(textContent);
          censored = "true";
          flagged = "auto";
          flagCategory = moderationResult.category;
        }
      }
      
      // Upload file if provided
      let fileUrl: string | undefined;
      let fileName: string | undefined;
      let fileType: string | undefined;
      
      if (file) {
        fileUrl = await uploadChatFile(
          file.buffer,
          file.originalname,
          file.mimetype,
          id
        );
        fileName = file.originalname;
        fileType = file.mimetype;
      }
      
      const message = await storage.createMessage({
        conversationId: id,
        senderType,
        senderId,
        senderName: userName,
        content: finalContent,
        fileUrl,
        fileName,
        fileType,
        flagged,
        flagCategory,
        censored,
      });
      
      // If message was flagged, create record for admin review
      if (flagged && textContent) {
        await storage.createFlaggedMessage({
          messageId: message.id,
          conversationId: id,
          senderId,
          senderName: userName,
          senderType,
          content: textContent,
          flagReason: flagCategory || "inappropriate",
          flagSeverity: "medium",
          matchedTerms: [],
        });
      }
      
      // Broadcast new message notification
      broadcast({
        type: "notification",
        payload: { 
          action: "new_message",
          conversationId: id,
          message,
        },
        timestamp: new Date().toISOString(),
      });
      
      res.json(message);
    } catch (error) {
      console.error("Error sending message with file:", error);
      res.status(500).json({ error: "Failed to send message" });
    }
  });

  // Report a message
  app.post("/api/messages/:messageId/report", isAuthenticated, async (req: any, res) => {
    try {
      const { messageId } = req.params;
      const { reason } = req.body;
      const userId = req.user.claims.sub;
      const userEmail = req.user.claims.email || userId;
      
      // Get the message
      const message = await storage.getMessage(messageId);
      if (!message) {
        return res.status(404).json({ error: "Message not found" });
      }
      
      // Verify user has access to this conversation
      const conversation = await storage.getConversation(message.conversationId);
      if (!conversation) {
        return res.status(404).json({ error: "Conversation not found" });
      }
      
      if (conversation.posterId !== userId && conversation.seekerEmail.toLowerCase() !== userEmail.toLowerCase()) {
        return res.status(403).json({ error: "Access denied" });
      }
      
      // Can't report your own message
      if (message.senderId === userId || message.senderId.toLowerCase() === userEmail.toLowerCase()) {
        return res.status(400).json({ error: "You cannot report your own message" });
      }
      
      // Create flagged message record
      await storage.createFlaggedMessage({
        messageId,
        conversationId: message.conversationId,
        senderId: message.senderId,
        senderName: message.senderName,
        senderType: message.senderType as "poster" | "seeker",
        content: message.content,
        flagReason: reason || "user_report",
        flagSeverity: "medium",
        matchedTerms: [],
        reportedBy: userEmail,
      });
      
      res.json({ success: true, message: "Message reported successfully" });
    } catch (error) {
      console.error("Error reporting message:", error);
      res.status(500).json({ error: "Failed to report message" });
    }
  });

  // Admin: Get flagged messages
  app.get("/api/admin/flagged-messages", isAuthenticated, async (req: any, res) => {
    try {
      const userEmail = req.user.claims.email?.toLowerCase() || "";
      if (!ADMIN_EMAILS.includes(userEmail)) {
        return res.status(403).json({ error: "Admin access required" });
      }
      
      const flaggedMessages = await storage.getFlaggedMessages();
      res.json(flaggedMessages);
    } catch (error) {
      console.error("Error fetching flagged messages:", error);
      res.status(500).json({ error: "Failed to fetch flagged messages" });
    }
  });

  // Admin: Review flagged message
  app.patch("/api/admin/flagged-messages/:id/review", isAuthenticated, async (req: any, res) => {
    try {
      const { id } = req.params;
      const { action } = req.body;
      const userEmail = req.user.claims.email?.toLowerCase() || "";
      
      if (!ADMIN_EMAILS.includes(userEmail)) {
        return res.status(403).json({ error: "Admin access required" });
      }
      
      if (!["dismiss", "warn", "ban_user", "delete_message"].includes(action)) {
        return res.status(400).json({ error: "Invalid action" });
      }
      
      const flaggedMessage = await storage.getFlaggedMessage(id);
      if (!flaggedMessage) {
        return res.status(404).json({ error: "Flagged message not found" });
      }
      
      // Update the flagged message status
      const updated = await storage.updateFlaggedMessage(id, {
        status: "reviewed",
        reviewedBy: userEmail,
        reviewedAt: new Date().toISOString(),
        actionTaken: action,
      });
      
      // If banning user, disable their chat access
      if (action === "ban_user") {
        if (flaggedMessage.senderType === "seeker") {
          const seekerProfile = await storage.getGigSeekerProfileByEmail(flaggedMessage.senderId);
          if (seekerProfile) {
            await storage.updateGigSeekerProfile(seekerProfile.id, { canChat: "false" });
          }
        }
      }
      
      res.json(updated);
    } catch (error) {
      console.error("Error reviewing flagged message:", error);
      res.status(500).json({ error: "Failed to review flagged message" });
    }
  });

  return httpServer;
}