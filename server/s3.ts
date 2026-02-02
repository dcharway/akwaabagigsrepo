import { S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

function sanitizeCredential(value: string): string {
  return value.trim().replace(/[\r\n\t\s]/g, '');
}

const rawAccessKeyId = process.env.AWS_API_KEY2 || process.env.AWS_ACCESS_KEY_ID || process.env.AWS_API_KEY || "";
const rawSecretAccessKey = process.env.AWS_SECRET_ACCESS_KEY || process.env.AWS_API_KEY1 || "";

const accessKeyId = sanitizeCredential(rawAccessKeyId);
const secretAccessKey = sanitizeCredential(rawSecretAccessKey);

const region = process.env.AWS_REGION || "us-east-2";

console.log(`[S3] Initializing with region: ${region}, bucket: ${process.env.AWS_S3_BUCKET || "akwaabagigs"}`);
console.log(`[S3] Access Key ID length: ${accessKeyId.length}, starts with: ${accessKeyId.substring(0, 4)}...`);
console.log(`[S3] Secret Key length: ${secretAccessKey.length}`);

const s3Client = new S3Client({
  region: region,
  credentials: {
    accessKeyId: accessKeyId,
    secretAccessKey: secretAccessKey,
  },
});

const BUCKET_NAME = process.env.AWS_S3_BUCKET || "akwaabagigs";

// S3 Folder Structure:
// - gig-posters/{userId}/profile/           - Gig poster profile documents
// - gig-posters/{userId}/profile-pictures/  - Gig poster profile pictures
// - gig-posters/{userId}/gh-cards/          - Ghana Card verification images
// - gig-posters/{userId}/gig-images/        - Gig listing images
// - gig-seekers/{userId}/profile/           - Gig seeker profile documents  
// - gig-seekers/{userId}/profile-pictures/  - Gig seeker profile pictures
// - gig-seekers/{userId}/id-documents/      - ID verification documents
// - gig-seekers/{userId}/resume/            - Resume/CV uploads
// - job-posts/{jobId}.json                  - Job post data backup (persists until manually deleted)

export async function uploadToS3(
  fileBuffer: Buffer,
  fileName: string,
  mimeType: string,
  folder: string = "uploads"
): Promise<string> {
  const key = `${folder}/${Date.now()}-${fileName}`;
  
  const command = new PutObjectCommand({
    Bucket: BUCKET_NAME,
    Key: key,
    Body: fileBuffer,
    ContentType: mimeType,
  });

  await s3Client.send(command);
  
  // Return proxy URL instead of direct S3 URL (works with Block Public Access enabled)
  return `/api/s3-proxy/${key}`;
}

export async function uploadGigPosterFile(
  fileBuffer: Buffer,
  fileName: string,
  mimeType: string,
  userId: string,
  subfolder: "profile" | "profile-pictures" | "gh-cards" | "gig-images"
): Promise<string> {
  const folder = `gig-posters/${userId}/${subfolder}`;
  return uploadToS3(fileBuffer, fileName, mimeType, folder);
}

export async function uploadGigSeekerFile(
  fileBuffer: Buffer,
  fileName: string,
  mimeType: string,
  visitorId: string,
  subfolder: "profile" | "profile-pictures" | "id-documents" | "resume"
): Promise<string> {
  const folder = `gig-seekers/${visitorId}/${subfolder}`;
  return uploadToS3(fileBuffer, fileName, mimeType, folder);
}

export async function uploadChatFile(
  fileBuffer: Buffer,
  fileName: string,
  mimeType: string,
  conversationId: string
): Promise<string> {
  const folder = `chat-files/${conversationId}`;
  return uploadToS3(fileBuffer, fileName, mimeType, folder);
}

export async function getSignedDownloadUrl(key: string, expiresIn: number = 3600): Promise<string> {
  const command = new GetObjectCommand({
    Bucket: BUCKET_NAME,
    Key: key,
  });

  return await getSignedUrl(s3Client, command, { expiresIn });
}

export async function getObjectFromS3(key: string): Promise<{ body: NodeJS.ReadableStream; contentType: string } | null> {
  try {
    const command = new GetObjectCommand({
      Bucket: BUCKET_NAME,
      Key: key,
    });
    
    const response = await s3Client.send(command);
    
    if (response.Body) {
      return {
        body: response.Body as unknown as NodeJS.ReadableStream,
        contentType: response.ContentType || 'application/octet-stream'
      };
    }
    return null;
  } catch (error) {
    console.error('[S3] Error fetching object:', error);
    return null;
  }
}

export async function deleteFromS3(key: string): Promise<void> {
  const command = new DeleteObjectCommand({
    Bucket: BUCKET_NAME,
    Key: key,
  });

  await s3Client.send(command);
}

export function extractKeyFromUrl(url: string): string {
  const urlPattern = new RegExp(`https://${BUCKET_NAME}.s3.[^/]+.amazonaws.com/(.+)`);
  const match = url.match(urlPattern);
  return match ? match[1] : url;
}

// Save job post data to S3 as JSON backup
// Data persists until developers explicitly delete from S3 bucket
export async function saveJobPostToS3(jobData: {
  id: string;
  title: string;
  company: string;
  description: string;
  location: string;
  locationRange?: string;
  salary: string;
  offerAmount?: number;
  employmentType: string;
  requirements?: string[];
  gigImages?: string[];
  postedBy: string;
  posterId?: string;
  postedDate: string;
  status: string;
}): Promise<string> {
  const key = `job-posts/${jobData.id}.json`;
  
  const jsonData = JSON.stringify({
    ...jobData,
    savedToS3At: new Date().toISOString(),
    note: "This job post data is stored permanently until manually deleted by developers"
  }, null, 2);
  
  const command = new PutObjectCommand({
    Bucket: BUCKET_NAME,
    Key: key,
    Body: jsonData,
    ContentType: "application/json",
  });

  await s3Client.send(command);
  console.log(`[S3] Job post saved to S3: ${key}`);
  
  return key;
}

// Update job post data in S3
export async function updateJobPostInS3(jobId: string, jobData: {
  id: string;
  title: string;
  company: string;
  description: string;
  location: string;
  locationRange?: string;
  salary: string;
  offerAmount?: number;
  employmentType: string;
  requirements?: string[];
  gigImages?: string[];
  postedBy: string;
  posterId?: string;
  postedDate: string;
  status: string;
}): Promise<string> {
  return saveJobPostToS3(jobData);
}

// Get job post data from S3
export async function getJobPostFromS3(jobId: string): Promise<any | null> {
  try {
    const key = `job-posts/${jobId}.json`;
    const command = new GetObjectCommand({
      Bucket: BUCKET_NAME,
      Key: key,
    });
    
    const response = await s3Client.send(command);
    
    if (response.Body) {
      const bodyString = await response.Body.transformToString();
      return JSON.parse(bodyString);
    }
    return null;
  } catch (error) {
    console.error('[S3] Error fetching job post:', error);
    return null;
  }
}

// Delete job post from S3 (only when developers explicitly request)
export async function deleteJobPostFromS3(jobId: string): Promise<void> {
  const key = `job-posts/${jobId}.json`;
  await deleteFromS3(key);
  console.log(`[S3] Job post deleted from S3: ${key}`);
}

export { s3Client, BUCKET_NAME };
