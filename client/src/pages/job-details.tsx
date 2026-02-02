import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useParams, Link, useLocation } from "wouter";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Separator } from "@/components/ui/separator";
import { StatusBadge } from "@/components/status-badge";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { 
  ArrowLeft, 
  Building2, 
  MapPin, 
  Clock, 
  Briefcase,
  CheckCircle,
  Shield,
  FileText,
  Share2,
  Heart,
  Image,
  MessageSquare
} from "lucide-react";
import type { Job, GigSeekerProfile } from "@shared/schema";

// Convert S3 URLs to proxy URLs for images with Block Public Access enabled
function getImageUrl(url: string): string {
  if (!url) return url;
  // If already a proxy URL, return as-is
  if (url.startsWith('/api/s3-proxy/')) return url;
  // Convert old S3 URLs to proxy URLs
  const s3Match = url.match(/https:\/\/[^\/]+\.s3\.[^\/]+\.amazonaws\.com\/(.+)/);
  if (s3Match) {
    return `/api/s3-proxy/${s3Match[1]}`;
  }
  return url;
}

function JobDetailsSkeleton() {
  return (
    <div className="container mx-auto px-4 py-8 max-w-4xl">
      <Skeleton className="h-8 w-32 mb-6" />
      <Card>
        <CardHeader>
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-2 flex-1">
              <Skeleton className="h-8 w-3/4" />
              <Skeleton className="h-5 w-1/2" />
            </div>
            <Skeleton className="h-6 w-24" />
          </div>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="flex flex-wrap gap-4">
            {[1, 2, 3, 4].map(i => (
              <Skeleton key={i} className="h-5 w-28" />
            ))}
          </div>
          <Skeleton className="h-32 w-full" />
          <div className="space-y-2">
            <Skeleton className="h-5 w-32" />
            {[1, 2, 3, 4].map(i => (
              <Skeleton key={i} className="h-4 w-full max-w-md" />
            ))}
          </div>
          <Skeleton className="h-12 w-full" />
        </CardContent>
      </Card>
    </div>
  );
}

export default function JobDetailsPage() {
  const params = useParams<{ id: string }>();
  const jobId = params.id;
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  
  // Get gig seeker email from localStorage (for gig seekers who logged in via email)
  const [gigSeekerEmail, setGigSeekerEmail] = useState<string | null>(null);
  
  useEffect(() => {
    const storedEmail = localStorage.getItem("gigSeekerEmail");
    if (storedEmail) {
      setGigSeekerEmail(storedEmail);
    }
  }, []);

  const { data: job, isLoading, error } = useQuery<Job>({
    queryKey: ["/api/jobs", jobId],
    enabled: !!jobId,
  });

  const { data: user } = useQuery<{ id: string; email: string }>({
    queryKey: ["/api/auth/user"],
  });

  // Use either Replit Auth email or localStorage gig seeker email
  const effectiveEmail = user?.email || gigSeekerEmail;

  // Check if user is a verified gig seeker with chat enabled
  const { data: seekerProfile } = useQuery<GigSeekerProfile>({
    queryKey: ["/api/gig-seeker-profile", effectiveEmail],
    queryFn: async () => {
      const response = await fetch(`/api/gig-seeker-profile/${encodeURIComponent(effectiveEmail!)}`);
      if (!response.ok) {
        if (response.status === 404) return null;
        throw new Error("Failed to fetch profile");
      }
      return response.json();
    },
    enabled: !!effectiveEmail,
  });

  const isVerifiedSeeker = seekerProfile?.verificationStatus === "verified" && seekerProfile?.canChat === "true";

  // Mutation to start a conversation with the job poster
  const startChatMutation = useMutation({
    mutationFn: async () => {
      if (!job?.posterId) throw new Error("Job poster not found");
      const response = await apiRequest("POST", "/api/conversations", {
        posterId: job.posterId,
        posterName: job.company,
        jobId: job.id,
      });
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Chat started",
        description: `You can now message ${job?.company}`,
      });
      setLocation("/chat");
    },
    onError: (error: Error) => {
      toast({
        title: "Could not start chat",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString("en-US", {
      year: "numeric",
      month: "long",
      day: "numeric",
    });
  };

  const employmentTypeLabels: Record<string, string> = {
    "full-time": "Full-time",
    "part-time": "Part-time",
    "contract": "Contract",
    "remote": "Remote",
  };

  if (isLoading) {
    return <JobDetailsSkeleton />;
  }

  if (error || !job) {
    return (
      <div className="container mx-auto px-4 py-8 max-w-4xl">
        <Link href="/">
          <Button variant="ghost" className="mb-6 gap-2" data-testid="button-back-home">
            <ArrowLeft className="h-4 w-4" />
            Back to Jobs
          </Button>
        </Link>
        <Card className="p-12 text-center">
          <Briefcase className="h-12 w-12 mx-auto text-muted-foreground/50 mb-4" />
          <h3 className="text-lg font-semibold mb-2">Job Not Found</h3>
          <p className="text-muted-foreground mb-4">
            This job posting may have been removed or is no longer available.
          </p>
          <Link href="/">
            <Button variant="outline">Browse All Jobs</Button>
          </Link>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <div className="border-b bg-card/50">
        <div className="container mx-auto px-4 py-4">
          <Link href="/">
            <Button variant="ghost" className="gap-2" data-testid="button-back-home">
              <ArrowLeft className="h-4 w-4" />
              Back to Jobs
            </Button>
          </Link>
        </div>
      </div>

      <div className="container mx-auto px-4 py-8 max-w-4xl">
        {/* Main Job Card */}
        <Card className="mb-6" data-testid="card-job-details">
          <CardHeader className="pb-4">
            <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
              <div className="space-y-2">
                <div className="flex items-center gap-3 flex-wrap">
                  <CardTitle className="text-2xl md:text-3xl font-bold" data-testid="text-job-title">
                    {job.title}
                  </CardTitle>
                  <StatusBadge status={job.status} />
                </div>
                <CardDescription className="flex items-center gap-2 text-base">
                  <Building2 className="h-4 w-4" />
                  <span className="font-medium">{job.company}</span>
                </CardDescription>
              </div>
              <div className="flex gap-2">
                <Button variant="ghost" size="icon" data-testid="button-save-job">
                  <Heart className="h-4 w-4" />
                </Button>
                <Button variant="ghost" size="icon" data-testid="button-share-job">
                  <Share2 className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </CardHeader>

          <CardContent className="space-y-6">
            {/* Job Meta */}
            <div className="flex flex-wrap gap-4 text-sm">
              <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-muted">
                <MapPin className="h-4 w-4 text-muted-foreground" />
                <span>
                  {job.location}
                  {job.locationRange && job.locationRange !== "any" && (
                    <span className="text-xs ml-1 text-muted-foreground">(within {job.locationRange} km)</span>
                  )}
                </span>
              </div>
              <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-muted">
                <span className="text-sm font-semibold text-muted-foreground">GHS</span>
                <span>{job.salary}</span>
              </div>
              <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-muted">
                <Briefcase className="h-4 w-4 text-muted-foreground" />
                <span>{employmentTypeLabels[job.employmentType] || job.employmentType}</span>
              </div>
              <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-muted">
                <Clock className="h-4 w-4 text-muted-foreground" />
                <span>Posted {formatDate(job.postedDate)}</span>
              </div>
            </div>

            {job.offerAmount && (
              <div className="p-4 rounded-lg bg-green-50 dark:bg-green-950/30 border border-green-200 dark:border-green-900">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-bold text-green-600">GHS</span>
                  <span className="font-semibold text-green-700 dark:text-green-400">
                    Offer Amount: GHS {job.offerAmount.toLocaleString()}
                  </span>
                </div>
                <p className="text-sm text-green-600 dark:text-green-500 mt-1">
                  This is the amount the employer is offering for this gig
                </p>
              </div>
            )}

            <Separator />

            {/* Description */}
            <div className="space-y-3">
              <h3 className="text-lg font-semibold flex items-center gap-2">
                <FileText className="h-5 w-5" />
                Job Description
              </h3>
              <p className="text-muted-foreground leading-relaxed whitespace-pre-line" data-testid="text-job-description">
                {job.description}
              </p>
            </div>

            {/* Gig Images */}
            {job.gigImages && job.gigImages.length > 0 && (
              <>
                <Separator />
                <div className="space-y-3">
                  <h3 className="text-lg font-semibold flex items-center gap-2">
                    <Image className="h-5 w-5" />
                    Gig Photos
                  </h3>
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                    {job.gigImages.map((img, index) => (
                      <div key={index} className="overflow-hidden rounded-lg border">
                        <img 
                          src={getImageUrl(img)} 
                          alt={`Gig image ${index + 1}`}
                          className="w-full aspect-square object-cover hover:scale-105 transition-transform cursor-pointer"
                          data-testid={`img-gig-details-${index}`}
                          onClick={() => window.open(getImageUrl(img), '_blank')}
                        />
                      </div>
                    ))}
                  </div>
                </div>
              </>
            )}

            <Separator />

            {/* Requirements */}
            <div className="space-y-3">
              <h3 className="text-lg font-semibold flex items-center gap-2">
                <CheckCircle className="h-5 w-5" />
                Requirements
              </h3>
              <ul className="space-y-2">
                {job.requirements.map((req, index) => (
                  <li key={index} className="flex items-start gap-3 text-muted-foreground">
                    <span className="flex-shrink-0 w-1.5 h-1.5 rounded-full bg-primary mt-2" />
                    <span>{req}</span>
                  </li>
                ))}
              </ul>
            </div>

            <Separator />

            {/* Verification Notice - only show for non-verified users */}
            {!isVerifiedSeeker && (
              <div className="p-4 rounded-lg bg-primary/5 border border-primary/20">
                <div className="flex items-start gap-3">
                  <Shield className="h-5 w-5 text-primary flex-shrink-0 mt-0.5" />
                  <div>
                    <h4 className="font-medium text-sm">ID Verification Required</h4>
                    <p className="text-sm text-muted-foreground mt-1">
                      This position requires ID verification as part of the application process. 
                      Your documents will be securely processed using AI-powered verification.
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* Verified Seeker Badge */}
            {isVerifiedSeeker && (
              <div className="p-4 rounded-lg bg-green-500/10 border border-green-500/20">
                <div className="flex items-start gap-3">
                  <CheckCircle className="h-5 w-5 text-green-600 flex-shrink-0 mt-0.5" />
                  <div>
                    <h4 className="font-medium text-sm text-green-700 dark:text-green-400">Verified Gig Seeker</h4>
                    <p className="text-sm text-muted-foreground mt-1">
                      You're verified! Chat directly with the employer - no application needed.
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* Action Buttons */}
            {job.status === "active" ? (
              isVerifiedSeeker ? (
                user ? (
                  // User is signed in via Replit Auth - can chat directly
                  <Button 
                    size="lg" 
                    className="w-full" 
                    onClick={() => startChatMutation.mutate()}
                    disabled={startChatMutation.isPending}
                    data-testid="button-chat-now"
                  >
                    {startChatMutation.isPending ? (
                      <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-primary-foreground mr-2" />
                    ) : (
                      <MessageSquare className="mr-2 h-4 w-4" />
                    )}
                    Chat Now
                  </Button>
                ) : (
                  // Verified seeker but not signed in - prompt to sign in
                  <div className="space-y-2">
                    <Button 
                      size="lg" 
                      className="w-full" 
                      onClick={() => window.location.href = "/api/login"}
                      data-testid="button-sign-in-to-chat"
                    >
                      <MessageSquare className="mr-2 h-4 w-4" />
                      Sign In to Chat
                    </Button>
                    <p className="text-xs text-muted-foreground text-center">
                      Sign in to start chatting with {job.company}
                    </p>
                  </div>
                )
              ) : (
                <Link href={`/apply/${job.id}`}>
                  <Button size="lg" className="w-full" data-testid="button-apply-now">
                    <FileText className="mr-2 h-4 w-4" />
                    Apply Now
                  </Button>
                </Link>
              )
            ) : (
              <Button size="lg" className="w-full" disabled>
                Position Closed
              </Button>
            )}
          </CardContent>
        </Card>

        {/* Company Info Card */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-lg">About {job.company}</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-4">
              <div className="h-16 w-16 rounded-lg bg-gradient-to-br from-primary/20 to-primary/5 flex items-center justify-center">
                <Building2 className="h-8 w-8 text-primary" />
              </div>
              <div className="flex-1">
                <h4 className="font-semibold">{job.company}</h4>
                <p className="text-sm text-muted-foreground mt-1">
                  Trusted employer on Akwaaba Gigs marketplace
                </p>
                <div className="flex items-center gap-2 mt-2">
                  <Badge variant="secondary" className="text-xs">
                    <Shield className="h-3 w-3 mr-1" />
                    Verified Employer
                  </Badge>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}