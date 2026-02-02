import { useState, useEffect, useRef } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Link } from "wouter";
import { z } from "zod";
import { ArrowLeft, Building2, Briefcase, MapPin, Calendar, Edit, User, LogOut, Plus, Shield, Upload, CheckCircle, Clock, XCircle, Phone, PlayCircle, PauseCircle, CheckCheck, Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/use-auth";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { insertGigPosterProfileSchema, type GigPosterProfile, type Job, type JobStatus, type Application } from "@shared/schema";
import { RatingDialog } from "@/components/rating-dialog";

// Convert S3 URLs to proxy URLs for images with Block Public Access enabled
function getImageUrl(url: string): string {
  if (!url) return url;
  if (url.startsWith('/api/s3-proxy/')) return url;
  const s3Match = url.match(/https:\/\/[^\/]+\.s3\.[^\/]+\.amazonaws\.com\/(.+)/);
  if (s3Match) {
    return `/api/s3-proxy/${s3Match[1]}`;
  }
  return url;
}

const profileFormSchema = insertGigPosterProfileSchema.omit({ userId: true }).extend({
  businessName: z.string().min(2, "Business name is required"),
  contactEmail: z.string().email("Valid email is required"),
});

const verificationFormSchema = z.object({
  ghCardNumber: z.string().regex(/^\d{10}$/, "GH Card number must be exactly 10 digits"),
  contactPhone: z.string().min(10, "Phone number must be at least 10 digits"),
});

type ProfileForm = z.infer<typeof profileFormSchema>;
type VerificationForm = z.infer<typeof verificationFormSchema>;

interface JobApplicantsListProps {
  jobId: string;
  jobTitle: string;
  onRateApplicant: (application: Application) => void;
}

function JobApplicantsList({ jobId, jobTitle, onRateApplicant }: JobApplicantsListProps) {
  const { data: applications = [], isLoading } = useQuery<Application[]>({
    queryKey: ["/api/applications", { jobId }],
    queryFn: async () => {
      const res = await fetch(`/api/applications?jobId=${jobId}`);
      if (!res.ok) throw new Error("Failed to fetch applications");
      return res.json();
    },
  });

  if (isLoading) {
    return (
      <div className="pt-4 border-t mt-4">
        <p className="text-sm text-muted-foreground">Loading applicants...</p>
      </div>
    );
  }

  if (applications.length === 0) {
    return (
      <div className="pt-4 border-t mt-4">
        <p className="text-sm text-muted-foreground">No applicants for this gig</p>
      </div>
    );
  }

  return (
    <div className="pt-4 border-t mt-4 space-y-3">
      <h4 className="text-sm font-medium">Applicants</h4>
      {applications.map((application) => (
        <ApplicantRatingCard 
          key={application.id} 
          application={application} 
          jobId={jobId}
          onRate={() => onRateApplicant(application)}
        />
      ))}
    </div>
  );
}

interface ApplicantRatingCardProps {
  application: Application;
  jobId: string;
  onRate: () => void;
}

function ApplicantRatingCard({ application, jobId, onRate }: ApplicantRatingCardProps) {
  const { data: ratingData } = useQuery<{ hasRating: boolean; rating: any }>({
    queryKey: ["/api/ratings/check", jobId, application.id],
    queryFn: async () => {
      const res = await fetch(`/api/ratings/check/${jobId}/${application.id}`);
      if (!res.ok) throw new Error("Failed to check rating");
      return res.json();
    },
  });

  return (
    <div className="flex items-center justify-between gap-3 p-3 rounded-md bg-muted/50 flex-wrap">
      <div className="flex items-center gap-3">
        <Avatar className="h-8 w-8">
          <AvatarFallback className="text-xs">
            {application.fullName.split(" ").map(n => n[0]).join("").toUpperCase()}
          </AvatarFallback>
        </Avatar>
        <div>
          <p className="text-sm font-medium">{application.fullName}</p>
          <p className="text-xs text-muted-foreground">{application.email}</p>
        </div>
      </div>
      <div className="flex items-center gap-2">
        {ratingData?.hasRating ? (
          <div className="flex items-center gap-1">
            <Star className="h-4 w-4 fill-yellow-400 text-yellow-400" />
            <span className="text-sm font-medium">{ratingData.rating.rating}/5</span>
            <span className="text-xs text-muted-foreground">Rated</span>
          </div>
        ) : (
          <Button
            size="sm"
            variant="outline"
            onClick={onRate}
            data-testid={`button-rate-${application.id}`}
          >
            <Star className="h-4 w-4 mr-1" />
            Rate
          </Button>
        )}
      </div>
    </div>
  );
}

export default function GigPosterDashboard() {
  const { toast } = useToast();
  const { user, isLoading: authLoading, isAuthenticated } = useAuth();
  const [isEditing, setIsEditing] = useState(false);
  const [isUploadingGhCard, setIsUploadingGhCard] = useState(false);
  const ghCardInputRef = useRef<HTMLInputElement>(null);
  const [ratingDialogOpen, setRatingDialogOpen] = useState(false);
  const [selectedJobForRating, setSelectedJobForRating] = useState<Job | null>(null);
  const [selectedApplicationForRating, setSelectedApplicationForRating] = useState<Application | null>(null);
  const [expandedJobId, setExpandedJobId] = useState<string | null>(null);

  const { data: profile, isLoading: profileLoading } = useQuery<GigPosterProfile>({
    queryKey: ["/api/gig-poster/profile"],
    enabled: isAuthenticated,
    retry: false,
  });

  const { data: myJobs = [], isLoading: jobsLoading } = useQuery<Job[]>({
    queryKey: ["/api/gig-poster/jobs"],
    enabled: isAuthenticated,
  });

  const { data: adminCheck } = useQuery<{ isAdmin: boolean }>({
    queryKey: ["/api/admin/check"],
    enabled: isAuthenticated,
  });

  const isAdmin = adminCheck?.isAdmin === true;

  const form = useForm<ProfileForm>({
    resolver: zodResolver(profileFormSchema),
    defaultValues: {
      businessName: "",
      businessDescription: "",
      contactEmail: "",
      contactPhone: "",
      location: "",
      website: "",
    },
  });

  useEffect(() => {
    if (profile) {
      form.reset({
        businessName: profile.businessName,
        businessDescription: profile.businessDescription || "",
        contactEmail: profile.contactEmail,
        contactPhone: profile.contactPhone || "",
        location: profile.location || "",
        website: profile.website || "",
      });
    } else if (user) {
      form.setValue("contactEmail", user.email || "");
    }
  }, [profile, user, form]);

  const createProfileMutation = useMutation({
    mutationFn: async (data: ProfileForm) => {
      return apiRequest("POST", "/api/gig-poster/profile", data);
    },
    onSuccess: () => {
      toast({ title: "Profile Created", description: "Your gig poster profile has been set up." });
      queryClient.invalidateQueries({ queryKey: ["/api/gig-poster/profile"] });
      setIsEditing(false);
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const updateProfileMutation = useMutation({
    mutationFn: async (data: ProfileForm) => {
      return apiRequest("PATCH", "/api/gig-poster/profile", data);
    },
    onSuccess: () => {
      toast({ title: "Profile Updated", description: "Your profile has been updated successfully." });
      queryClient.invalidateQueries({ queryKey: ["/api/gig-poster/profile"] });
      setIsEditing(false);
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const verificationForm = useForm<VerificationForm>({
    resolver: zodResolver(verificationFormSchema),
    defaultValues: {
      ghCardNumber: "",
      contactPhone: "",
    },
  });

  useEffect(() => {
    if (profile) {
      verificationForm.reset({
        ghCardNumber: profile.ghCardNumber || "",
        contactPhone: profile.contactPhone || "",
      });
    }
  }, [profile, verificationForm]);

  const uploadGhCardMutation = useMutation({
    mutationFn: async (file: File) => {
      const formData = new FormData();
      formData.append("ghCardImage", file);
      const response = await fetch("/api/upload/gh-card", {
        method: "POST",
        body: formData,
        credentials: "include",
      });
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || "Upload failed");
      }
      return response.json();
    },
    onSuccess: () => {
      toast({ title: "GH Card Uploaded", description: "Your GH Card image has been uploaded successfully." });
      queryClient.invalidateQueries({ queryKey: ["/api/gig-poster/profile"] });
    },
    onError: (error: Error) => {
      toast({ title: "Upload Failed", description: error.message, variant: "destructive" });
    },
  });

  const submitVerificationMutation = useMutation({
    mutationFn: async (data: VerificationForm) => {
      return apiRequest("POST", "/api/gig-poster/submit-verification", data);
    },
    onSuccess: () => {
      toast({ title: "Verification Submitted", description: "Your account verification is now pending review." });
      queryClient.invalidateQueries({ queryKey: ["/api/gig-poster/profile"] });
    },
    onError: (error: Error) => {
      toast({ title: "Verification Failed", description: error.message, variant: "destructive" });
    },
  });

  const updateJobStatusMutation = useMutation({
    mutationFn: async ({ jobId, status }: { jobId: string; status: JobStatus }) => {
      return apiRequest("PATCH", `/api/jobs/${jobId}`, { status });
    },
    onSuccess: () => {
      toast({ title: "Status Updated", description: "Gig status has been updated successfully." });
      queryClient.invalidateQueries({ queryKey: ["/api/gig-poster/jobs"] });
      queryClient.invalidateQueries({ queryKey: ["/api/jobs"] });
    },
    onError: (error: Error) => {
      toast({ title: "Update Failed", description: error.message, variant: "destructive" });
    },
  });

  const handleStatusChange = (jobId: string, newStatus: JobStatus) => {
    updateJobStatusMutation.mutate({ jobId, status: newStatus });
  };

  const getJobStatusBadge = (status: string) => {
    switch (status) {
      case "active":
        return <Badge className="bg-green-500 text-white"><PlayCircle className="h-3 w-3 mr-1" />Active</Badge>;
      case "pending_service":
        return <Badge className="bg-blue-500 text-white"><Clock className="h-3 w-3 mr-1" />Pending Service</Badge>;
      case "completed":
        return <Badge className="bg-purple-500 text-white"><CheckCheck className="h-3 w-3 mr-1" />Completed</Badge>;
      case "inactive":
        return <Badge className="bg-gray-500 text-white"><PauseCircle className="h-3 w-3 mr-1" />Inactive</Badge>;
      case "closed":
        return <Badge className="bg-red-500 text-white"><XCircle className="h-3 w-3 mr-1" />Closed</Badge>;
      case "draft":
        return <Badge variant="secondary"><Edit className="h-3 w-3 mr-1" />Draft</Badge>;
      default:
        return <Badge variant="secondary">{status}</Badge>;
    }
  };

  const handleGhCardUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    
    if (!file.type.startsWith("image/")) {
      toast({ title: "Invalid File", description: "Please upload an image file", variant: "destructive" });
      return;
    }
    
    setIsUploadingGhCard(true);
    try {
      await uploadGhCardMutation.mutateAsync(file);
    } finally {
      setIsUploadingGhCard(false);
    }
  };

  const onSubmitVerification = (data: VerificationForm) => {
    submitVerificationMutation.mutate(data);
  };

  const onSubmit = (data: ProfileForm) => {
    if (profile) {
      updateProfileMutation.mutate(data);
    } else {
      createProfileMutation.mutate(data);
    }
  };

  const getVerificationStatusBadge = (status: string | undefined) => {
    switch (status) {
      case "verified":
        return <Badge className="bg-green-500 text-white"><CheckCircle className="h-3 w-3 mr-1" />Verified</Badge>;
      case "pending":
        return <Badge className="bg-yellow-500 text-white"><Clock className="h-3 w-3 mr-1" />Pending Review</Badge>;
      case "rejected":
        return <Badge className="bg-red-500 text-white"><XCircle className="h-3 w-3 mr-1" />Rejected</Badge>;
      default:
        return <Badge variant="secondary"><Shield className="h-3 w-3 mr-1" />Not Verified</Badge>;
    }
  };

  if (authLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center space-y-4">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto" />
          <p className="text-muted-foreground">Loading...</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Card className="w-full max-w-md">
          <CardHeader className="text-center">
            <CardTitle>Sign In Required</CardTitle>
            <CardDescription>Please sign in to access your gig poster dashboard</CardDescription>
          </CardHeader>
          <CardContent className="flex justify-center">
            <Button asChild>
              <a href="/api/login" data-testid="button-login">Sign In</a>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const hasProfile = !!profile;
  const showProfileForm = !hasProfile || isEditing;

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-50 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="container mx-auto px-4 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Link href="/">
              <Button variant="ghost" className="gap-2" data-testid="button-back-home">
                <ArrowLeft className="h-4 w-4" />
                Back to Gigs
              </Button>
            </Link>
          </div>
          
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2">
              <Avatar className="h-8 w-8">
                <AvatarImage src={user?.profileImageUrl || undefined} />
                <AvatarFallback>
                  <User className="h-4 w-4" />
                </AvatarFallback>
              </Avatar>
              <span className="text-sm font-medium hidden sm:inline">
                {user?.firstName || user?.email || "User"}
              </span>
            </div>
            <Button variant="ghost" size="sm" asChild data-testid="button-logout">
              <a href="/api/logout">
                <LogOut className="h-4 w-4 mr-2" />
                Logout
              </a>
            </Button>
          </div>
        </div>
      </header>

      <div className="container mx-auto px-4 py-8 max-w-4xl">
        <div className="mb-8">
          <h1 className="text-3xl font-bold mb-2">Gig Poster Dashboard</h1>
          <p className="text-muted-foreground">Manage your profile and posted gigs</p>
        </div>

        <Tabs defaultValue={hasProfile ? "gigs" : "profile"} className="space-y-6">
          <TabsList className="grid w-full max-w-lg grid-cols-3">
            <TabsTrigger value="profile" data-testid="tab-profile">
              <Building2 className="h-4 w-4 mr-2" />
              Profile
            </TabsTrigger>
            <TabsTrigger value="verification" data-testid="tab-verification">
              <Shield className="h-4 w-4 mr-2" />
              Verification
            </TabsTrigger>
            <TabsTrigger value="gigs" data-testid="tab-gigs">
              <Briefcase className="h-4 w-4 mr-2" />
              My Gigs
            </TabsTrigger>
          </TabsList>

          <TabsContent value="profile" className="space-y-6">
            {showProfileForm ? (
              <Card>
                <CardHeader>
                  <CardTitle>{hasProfile ? "Edit Profile" : "Create Your Profile"}</CardTitle>
                  <CardDescription>
                    {hasProfile ? "Update your business information" : "Set up your gig poster profile to start posting jobs"}
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <Form {...form}>
                    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
                      <FormField
                        control={form.control}
                        name="businessName"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Business Name</FormLabel>
                            <FormControl>
                              <Input placeholder="Your company or business name" {...field} data-testid="input-business-name" />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <FormField
                        control={form.control}
                        name="businessDescription"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Business Description</FormLabel>
                            <FormControl>
                              <Textarea 
                                placeholder="Tell potential applicants about your business..." 
                                className="min-h-24"
                                {...field} 
                                data-testid="input-business-description"
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <FormField
                          control={form.control}
                          name="contactEmail"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Contact Email</FormLabel>
                              <FormControl>
                                <Input type="email" placeholder="contact@example.com" {...field} data-testid="input-contact-email" />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />

                        <FormField
                          control={form.control}
                          name="contactPhone"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Contact Phone</FormLabel>
                              <FormControl>
                                <Input placeholder="+233 XX XXX XXXX" {...field} data-testid="input-contact-phone" />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <FormField
                          control={form.control}
                          name="location"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Location</FormLabel>
                              <FormControl>
                                <Input placeholder="City, Region" {...field} data-testid="input-profile-location" />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />

                        <FormField
                          control={form.control}
                          name="website"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Website</FormLabel>
                              <FormControl>
                                <Input placeholder="https://example.com" {...field} data-testid="input-website" />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                      </div>

                      <div className="flex gap-3">
                        <Button 
                          type="submit" 
                          disabled={createProfileMutation.isPending || updateProfileMutation.isPending}
                          data-testid="button-save-profile"
                        >
                          {(createProfileMutation.isPending || updateProfileMutation.isPending) ? "Saving..." : (hasProfile ? "Update Profile" : "Create Profile")}
                        </Button>
                        {hasProfile && (
                          <Button type="button" variant="outline" onClick={() => setIsEditing(false)} data-testid="button-cancel-edit">
                            Cancel
                          </Button>
                        )}
                      </div>
                    </form>
                  </Form>
                </CardContent>
              </Card>
            ) : (
              <Card>
                <CardHeader className="flex flex-row items-start justify-between gap-4">
                  <div>
                    <CardTitle className="flex items-center gap-2">
                      <Building2 className="h-5 w-5" />
                      {profile?.businessName}
                    </CardTitle>
                    <CardDescription className="mt-2">{profile?.businessDescription || "No description provided"}</CardDescription>
                  </div>
                  <Button variant="outline" size="sm" onClick={() => setIsEditing(true)} data-testid="button-edit-profile">
                    <Edit className="h-4 w-4 mr-2" />
                    Edit
                  </Button>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <p className="text-sm font-medium text-muted-foreground">Contact Email</p>
                      <p className="mt-1">{profile?.contactEmail}</p>
                    </div>
                    {profile?.contactPhone && (
                      <div>
                        <p className="text-sm font-medium text-muted-foreground">Phone</p>
                        <p className="mt-1">{profile.contactPhone}</p>
                      </div>
                    )}
                    {profile?.location && (
                      <div>
                        <p className="text-sm font-medium text-muted-foreground">Location</p>
                        <p className="mt-1">{profile.location}</p>
                      </div>
                    )}
                    {profile?.website && (
                      <div>
                        <p className="text-sm font-medium text-muted-foreground">Website</p>
                        <a href={profile.website} target="_blank" rel="noopener noreferrer" className="mt-1 text-primary hover:underline">
                          {profile.website}
                        </a>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            )}
          </TabsContent>

          <TabsContent value="verification" className="space-y-6">
            <Card>
              <CardHeader className="flex flex-row items-start justify-between gap-4 flex-wrap">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    <Shield className="h-5 w-5" />
                    Account Verification
                  </CardTitle>
                  <CardDescription className="mt-2">
                    Verify your identity with your Ghana Card to build trust with applicants
                  </CardDescription>
                </div>
                {getVerificationStatusBadge(profile?.verificationStatus)}
              </CardHeader>
              <CardContent className="space-y-6">
                {!hasProfile ? (
                  <div className="text-center py-8">
                    <Shield className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                    <h3 className="text-lg font-medium mb-2">Create Profile First</h3>
                    <p className="text-muted-foreground mb-4">You need to create a profile before you can verify your account</p>
                  </div>
                ) : profile?.verificationStatus === "verified" ? (
                  <div className="text-center py-8">
                    <CheckCircle className="h-12 w-12 mx-auto text-green-500 mb-4" />
                    <h3 className="text-lg font-medium mb-2">Account Verified</h3>
                    <p className="text-muted-foreground">Your account has been verified and your identity has been confirmed.</p>
                  </div>
                ) : profile?.verificationStatus === "pending" ? (
                  <div className="text-center py-8">
                    <Clock className="h-12 w-12 mx-auto text-yellow-500 mb-4" />
                    <h3 className="text-lg font-medium mb-2">Verification Pending</h3>
                    <p className="text-muted-foreground">Your verification is being reviewed. This may take 1-2 business days.</p>
                  </div>
                ) : (
                  <div className="space-y-6">
                    <div className="border rounded-lg p-4 space-y-4">
                      <h4 className="font-medium flex items-center gap-2">
                        <Upload className="h-4 w-4" />
                        Step 1: Upload Ghana Card Photo
                      </h4>
                      <p className="text-sm text-muted-foreground">
                        Upload a clear photo of your Ghana Card. Only image files (JPEG, PNG) are accepted.
                      </p>
                      
                      {profile?.ghCardImage ? (
                        <div className="space-y-3">
                          <div className="relative w-full max-w-xs border rounded-lg overflow-hidden">
                            <img 
                              src={getImageUrl(profile.ghCardImage)} 
                              alt="Ghana Card" 
                              className="w-full h-auto"
                              data-testid="img-gh-card"
                            />
                          </div>
                          <p className="text-sm text-green-600 flex items-center gap-1">
                            <CheckCircle className="h-4 w-4" />
                            Ghana Card uploaded successfully
                          </p>
                          <Button 
                            variant="outline" 
                            size="sm" 
                            onClick={() => ghCardInputRef.current?.click()}
                            disabled={isUploadingGhCard}
                            data-testid="button-replace-gh-card"
                          >
                            Replace Image
                          </Button>
                        </div>
                      ) : (
                        <Button 
                          variant="outline" 
                          onClick={() => ghCardInputRef.current?.click()}
                          disabled={isUploadingGhCard}
                          data-testid="button-upload-gh-card"
                        >
                          {isUploadingGhCard ? (
                            <>
                              <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-current mr-2" />
                              Uploading...
                            </>
                          ) : (
                            <>
                              <Upload className="h-4 w-4 mr-2" />
                              Select Ghana Card Image
                            </>
                          )}
                        </Button>
                      )}
                      
                      <input
                        ref={ghCardInputRef}
                        type="file"
                        accept=".pdf,.jpg,.jpeg,.png,.gif,.webp,image/*,application/pdf"
                        className="hidden"
                        onChange={handleGhCardUpload}
                        data-testid="input-gh-card-file"
                      />
                    </div>

                    <div className="border rounded-lg p-4 space-y-4">
                      <h4 className="font-medium flex items-center gap-2">
                        <Phone className="h-4 w-4" />
                        Step 2: Enter Verification Details
                      </h4>
                      <Form {...verificationForm}>
                        <form onSubmit={verificationForm.handleSubmit(onSubmitVerification)} className="space-y-4">
                          <FormField
                            control={verificationForm.control}
                            name="ghCardNumber"
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel>Ghana Card Number</FormLabel>
                                <FormControl>
                                  <Input 
                                    placeholder="Enter your 10-digit Ghana Card number" 
                                    maxLength={10}
                                    {...field} 
                                    data-testid="input-gh-card-number"
                                  />
                                </FormControl>
                                <FormMessage />
                              </FormItem>
                            )}
                          />

                          <FormField
                            control={verificationForm.control}
                            name="contactPhone"
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel>Phone Number</FormLabel>
                                <FormControl>
                                  <Input 
                                    placeholder="+233 XX XXX XXXX" 
                                    {...field} 
                                    data-testid="input-verification-phone"
                                  />
                                </FormControl>
                                <FormMessage />
                              </FormItem>
                            )}
                          />

                          <Button 
                            type="submit" 
                            disabled={!profile?.ghCardImage || submitVerificationMutation.isPending}
                            data-testid="button-submit-verification"
                          >
                            {submitVerificationMutation.isPending ? "Submitting..." : "Submit for Verification"}
                          </Button>
                          
                          {!profile?.ghCardImage && (
                            <p className="text-sm text-muted-foreground">
                              Please upload your Ghana Card image first
                            </p>
                          )}
                        </form>
                      </Form>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="gigs" className="space-y-6">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-semibold">My Posted Gigs</h2>
              <Button asChild data-testid="button-post-new-gig">
                <Link href="/post-gig">
                  <Plus className="h-4 w-4 mr-2" />
                  Post New Gig
                </Link>
              </Button>
            </div>

            {jobsLoading ? (
              <div className="flex justify-center py-12">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
              </div>
            ) : myJobs.length === 0 ? (
              <Card>
                <CardContent className="py-12 text-center">
                  <Briefcase className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                  <h3 className="text-lg font-medium mb-2">No gigs posted yet</h3>
                  <p className="text-muted-foreground mb-6">Start posting gigs to find talented professionals</p>
                  <Button asChild>
                    <Link href="/post-gig">Post Your First Gig</Link>
                  </Button>
                </CardContent>
              </Card>
            ) : (
              <div className="grid gap-4">
                {myJobs.map((job) => (
                  <Card key={job.id} data-testid={`card-job-${job.id}`}>
                    <CardHeader className="pb-3">
                      <div className="flex items-start justify-between gap-4 flex-wrap">
                        <div>
                          <CardTitle className="text-lg">{job.title}</CardTitle>
                          <CardDescription className="flex items-center gap-2 mt-1">
                            <MapPin className="h-3 w-3" />
                            {job.location}
                          </CardDescription>
                        </div>
                        {getJobStatusBadge(job.status)}
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <div className="flex flex-wrap gap-3 text-sm">
                        <div className="flex items-center gap-1 text-muted-foreground">
                          <span className="text-xs font-semibold">GHS</span>
                          <span>{job.salary}</span>
                        </div>
                        {job.offerAmount && (
                          <Badge variant="outline" className="text-green-600 border-green-200">
                            GHS {job.offerAmount.toLocaleString()}
                          </Badge>
                        )}
                        <div className="flex items-center gap-1 text-muted-foreground">
                          <Calendar className="h-4 w-4" />
                          <span>{new Date(job.postedDate).toLocaleDateString()}</span>
                        </div>
                      </div>
                      <p className="text-sm text-muted-foreground line-clamp-2">{job.description}</p>
                      
                      <div className="flex items-center gap-3 pt-2 border-t flex-wrap">
                        <span className="text-sm font-medium">Change Status:</span>
                        <Select
                          value={job.status}
                          onValueChange={(value) => handleStatusChange(job.id, value as JobStatus)}
                          disabled={updateJobStatusMutation.isPending}
                        >
                          <SelectTrigger className="w-48" data-testid={`select-status-${job.id}`}>
                            <SelectValue placeholder="Select status" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="active">
                              <div className="flex items-center gap-2">
                                <PlayCircle className="h-4 w-4 text-green-500" />
                                Active
                              </div>
                            </SelectItem>
                            <SelectItem value="pending_service">
                              <div className="flex items-center gap-2">
                                <Clock className="h-4 w-4 text-blue-500" />
                                Pending Service
                              </div>
                            </SelectItem>
                            <SelectItem value="completed">
                              <div className="flex items-center gap-2">
                                <CheckCheck className="h-4 w-4 text-purple-500" />
                                Completed
                              </div>
                            </SelectItem>
                            <SelectItem value="inactive">
                              <div className="flex items-center gap-2">
                                <PauseCircle className="h-4 w-4 text-gray-500" />
                                Inactive
                              </div>
                            </SelectItem>
                            <SelectItem value="closed">
                              <div className="flex items-center gap-2">
                                <XCircle className="h-4 w-4 text-red-500" />
                                Closed
                              </div>
                            </SelectItem>
                          </SelectContent>
                        </Select>
                        
                        {job.status === "completed" && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setExpandedJobId(expandedJobId === job.id ? null : job.id)}
                            data-testid={`button-rate-applicants-${job.id}`}
                          >
                            <Star className="h-4 w-4 mr-1" />
                            Rate Applicants
                          </Button>
                        )}
                      </div>
                      
                      {job.status === "completed" && expandedJobId === job.id && (
                        <JobApplicantsList 
                          jobId={job.id} 
                          jobTitle={job.title}
                          onRateApplicant={(application) => {
                            setSelectedJobForRating(job);
                            setSelectedApplicationForRating(application);
                            setRatingDialogOpen(true);
                          }}
                        />
                      )}
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </TabsContent>
        </Tabs>
      </div>
      
      {selectedJobForRating && selectedApplicationForRating && (
        <RatingDialog
          open={ratingDialogOpen}
          onOpenChange={(open) => {
            setRatingDialogOpen(open);
            if (!open) {
              setSelectedJobForRating(null);
              setSelectedApplicationForRating(null);
            }
          }}
          jobId={selectedJobForRating.id}
          jobTitle={selectedJobForRating.title}
          application={selectedApplicationForRating}
        />
      )}
    </div>
  );
}
