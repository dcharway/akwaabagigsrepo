import { useState, useEffect, useRef } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Link } from "wouter";
import { ArrowLeft, User, Building2, Briefcase, MapPin, Mail, Phone, Calendar, CheckCircle, Clock, XCircle, Star, Edit, Shield, MessageSquare, Settings, ChevronDown, Camera, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/use-auth";
import { apiRequest, queryClient } from "@/lib/queryClient";
import type { GigPosterProfile, GigSeekerProfile, Job, Application } from "@shared/schema";

function getImageUrl(url: string): string {
  if (!url) return url;
  if (url.startsWith('/api/s3-proxy/')) return url;
  const s3Match = url.match(/https:\/\/[^\/]+\.s3\.[^\/]+\.amazonaws\.com\/(.+)/);
  if (s3Match) {
    return `/api/s3-proxy/${s3Match[1]}`;
  }
  return url;
}

function getVerificationBadge(status: string | null | undefined) {
  switch (status) {
    case "verified":
      return <Badge variant="default" className="bg-green-500"><CheckCircle className="h-3 w-3 mr-1" /> Verified</Badge>;
    case "pending":
      return <Badge variant="secondary"><Clock className="h-3 w-3 mr-1" /> Pending</Badge>;
    case "rejected":
      return <Badge variant="destructive"><XCircle className="h-3 w-3 mr-1" /> Rejected</Badge>;
    default:
      return <Badge variant="outline">Unverified</Badge>;
  }
}

function getJobStatusBadge(status: string) {
  switch (status) {
    case "active":
      return <Badge variant="default" className="bg-green-500">Active</Badge>;
    case "completed":
      return <Badge variant="default" className="bg-blue-500">Completed</Badge>;
    case "pending_service":
      return <Badge variant="secondary">In Progress</Badge>;
    case "closed":
      return <Badge variant="outline">Closed</Badge>;
    default:
      return <Badge variant="outline">{status}</Badge>;
  }
}

export default function AccountProfilePage() {
  const { toast } = useToast();
  const { user, isLoading: authLoading, isAuthenticated } = useAuth();
  const [activeTab, setActiveTab] = useState("profile");
  const [isUploadingPicture, setIsUploadingPicture] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const userEmail = user?.email || "";

  const { data: posterProfile, isLoading: posterLoading } = useQuery<GigPosterProfile | null>({
    queryKey: ["/api/gig-poster/profile"],
    enabled: isAuthenticated,
  });

  const { data: seekerProfile, isLoading: seekerLoading } = useQuery<GigSeekerProfile | null>({
    queryKey: ["/api/gig-seeker-profile", userEmail],
    queryFn: async () => {
      if (!userEmail) return null;
      const res = await fetch(`/api/gig-seeker-profile/${encodeURIComponent(userEmail)}`);
      if (!res.ok) return null;
      return res.json();
    },
    enabled: isAuthenticated && !!userEmail,
  });

  const { data: postedJobs = [], isLoading: jobsLoading } = useQuery<Job[]>({
    queryKey: ["/api/gig-poster/jobs"],
    enabled: isAuthenticated && !!posterProfile,
  });

  const { data: applications = [], isLoading: applicationsLoading } = useQuery<Application[]>({
    queryKey: ["/api/my-applications"],
    queryFn: async () => {
      if (!userEmail) return [];
      const res = await fetch(`/api/applications?email=${encodeURIComponent(userEmail)}`);
      if (!res.ok) return [];
      return res.json();
    },
    enabled: isAuthenticated && !!userEmail,
  });

  const { data: ratings = [] } = useQuery<any[]>({
    queryKey: ["/api/ratings/gig-seeker", userEmail],
    queryFn: async () => {
      if (!userEmail) return [];
      const res = await fetch(`/api/ratings/gig-seeker/${encodeURIComponent(userEmail)}`);
      if (!res.ok) return [];
      return res.json();
    },
    enabled: isAuthenticated && !!userEmail && !!seekerProfile,
  });

  const handleProfilePictureUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const validTypes = ["image/jpeg", "image/png", "image/gif", "image/webp"];
    if (!validTypes.includes(file.type)) {
      toast({
        title: "Invalid file type",
        description: "Please upload a JPEG, PNG, GIF, or WebP image",
        variant: "destructive",
      });
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      toast({
        title: "File too large",
        description: "Please upload an image smaller than 5MB",
        variant: "destructive",
      });
      return;
    }

    setIsUploadingPicture(true);

    try {
      const formData = new FormData();
      formData.append("profilePicture", file);

      const endpoint = posterProfile 
        ? "/api/upload/poster-profile-picture" 
        : "/api/upload/seeker-profile-picture";

      const res = await fetch(endpoint, {
        method: "POST",
        body: formData,
      });

      if (!res.ok) {
        throw new Error("Upload failed");
      }

      toast({
        title: "Profile picture updated",
        description: "Your new profile picture has been saved",
      });

      queryClient.invalidateQueries({ queryKey: ["/api/gig-poster/profile"] });
      queryClient.invalidateQueries({ queryKey: ["/api/gig-seeker-profile", userEmail] });
    } catch (error) {
      toast({
        title: "Upload failed",
        description: "Failed to upload profile picture. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsUploadingPicture(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  const getProfilePictureUrl = () => {
    if (posterProfile?.profilePictureUrl) {
      return getImageUrl(posterProfile.profilePictureUrl);
    }
    if (seekerProfile?.profilePictureUrl) {
      return getImageUrl(seekerProfile.profilePictureUrl);
    }
    return user?.profileImageUrl || undefined;
  };

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <Card className="max-w-md w-full">
          <CardHeader className="text-center">
            <User className="h-12 w-12 mx-auto text-muted-foreground mb-2" />
            <CardTitle>Sign In Required</CardTitle>
            <CardDescription>Please sign in to view your account profile</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            <Button asChild>
              <a href="/api/login">Sign In</a>
            </Button>
            <Button variant="outline" asChild>
              <Link href="/">Back to Home</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const isGigPoster = !!posterProfile;
  const isGigSeeker = !!seekerProfile;
  const isDualRole = isGigPoster && isGigSeeker;

  const completedGigsAsSeeker = applications.filter(app => app.status === "approved");
  const completedGigsAsPoster = postedJobs.filter(job => job.status === "completed");
  const activeGigsAsPoster = postedJobs.filter(job => job.status === "active");

  const averageRating = ratings.length > 0 
    ? (ratings.reduce((sum, r) => sum + r.rating, 0) / ratings.length).toFixed(1)
    : null;

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-50 bg-background/95 backdrop-blur border-b">
        <div className="container mx-auto px-4 py-3 flex items-center justify-between">
          <Link href="/">
            <Button variant="ghost" size="sm" data-testid="button-back">
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back
            </Button>
          </Link>
          <h1 className="font-semibold">My Account</h1>
          <Button variant="ghost" size="icon" asChild data-testid="button-logout">
            <a href="/api/logout">
              <Settings className="h-4 w-4" />
            </a>
          </Button>
        </div>
      </header>

      <main className="container mx-auto px-4 py-6 max-w-4xl">
        <Card className="mb-6">
          <CardContent className="pt-6">
            <div className="flex flex-col sm:flex-row items-center gap-4">
              <div className="relative">
                <Avatar className="h-20 w-20">
                  <AvatarImage src={getProfilePictureUrl()} />
                  <AvatarFallback className="text-2xl">
                    {user?.firstName?.[0] || user?.email?.[0]?.toUpperCase() || "U"}
                  </AvatarFallback>
                </Avatar>
                <input
                  type="file"
                  ref={fileInputRef}
                  onChange={handleProfilePictureUpload}
                  accept="image/jpeg,image/png,image/gif,image/webp"
                  className="hidden"
                  data-testid="input-profile-picture"
                />
                <Button
                  size="icon"
                  variant="secondary"
                  className="absolute -bottom-1 -right-1 h-8 w-8 rounded-full shadow-md"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isUploadingPicture}
                  data-testid="button-upload-profile-picture"
                >
                  {isUploadingPicture ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Camera className="h-4 w-4" />
                  )}
                </Button>
              </div>
              <div className="text-center sm:text-left flex-1">
                <h2 className="text-2xl font-bold" data-testid="text-user-name">
                  {[user?.firstName, user?.lastName].filter(Boolean).join(" ") || "User"}
                </h2>
                <p className="text-muted-foreground flex items-center justify-center sm:justify-start gap-1">
                  <Mail className="h-4 w-4" />
                  {user?.email}
                </p>
                <div className="flex flex-wrap gap-2 mt-2 justify-center sm:justify-start">
                  {isGigSeeker && (
                    <Badge variant="outline" className="gap-1">
                      <User className="h-3 w-3" /> Gig Seeker
                    </Badge>
                  )}
                  {isGigPoster && (
                    <Badge variant="outline" className="gap-1">
                      <Building2 className="h-3 w-3" /> Gig Poster
                    </Badge>
                  )}
                  {isDualRole && (
                    <Badge variant="default" className="gap-1 bg-purple-500">
                      <Star className="h-3 w-3" /> Dual Role
                    </Badge>
                  )}
                </div>
              </div>
              {averageRating && (
                <div className="text-center">
                  <div className="flex items-center gap-1 text-yellow-500">
                    <Star className="h-6 w-6 fill-current" />
                    <span className="text-2xl font-bold">{averageRating}</span>
                  </div>
                  <p className="text-xs text-muted-foreground">{ratings.length} rating{ratings.length !== 1 ? 's' : ''}</p>
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="profile" data-testid="tab-profile">
              <User className="h-4 w-4 mr-2" />
              Profile
            </TabsTrigger>
            <TabsTrigger value="activities" data-testid="tab-activities">
              <Briefcase className="h-4 w-4 mr-2" />
              Activities
            </TabsTrigger>
            <TabsTrigger value="settings" data-testid="tab-settings">
              <Settings className="h-4 w-4 mr-2" />
              Settings
            </TabsTrigger>
          </TabsList>

          <TabsContent value="profile" className="space-y-4">
            {isGigSeeker && (
              <Card>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <CardTitle className="flex items-center gap-2">
                      <User className="h-5 w-5" />
                      Gig Seeker Profile
                    </CardTitle>
                    {getVerificationBadge(seekerProfile?.verificationStatus)}
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="flex items-center gap-2 text-sm">
                      <User className="h-4 w-4 text-muted-foreground" />
                      <span className="text-muted-foreground">Name:</span>
                      <span className="font-medium">{seekerProfile?.fullName || "Not set"}</span>
                    </div>
                    <div className="flex items-center gap-2 text-sm">
                      <Mail className="h-4 w-4 text-muted-foreground" />
                      <span className="text-muted-foreground">Email:</span>
                      <span className="font-medium">{seekerProfile?.email}</span>
                    </div>
                    <div className="flex items-center gap-2 text-sm">
                      <Phone className="h-4 w-4 text-muted-foreground" />
                      <span className="text-muted-foreground">Phone:</span>
                      <span className="font-medium">{seekerProfile?.phone || "Not set"}</span>
                    </div>
                    <div className="flex items-center gap-2 text-sm">
                      <MapPin className="h-4 w-4 text-muted-foreground" />
                      <span className="text-muted-foreground">Location:</span>
                      <span className="font-medium">{seekerProfile?.location || "Not set"}</span>
                    </div>
                  </div>
                  {seekerProfile?.canChat === "true" && (
                    <div className="flex items-center gap-2 text-sm text-green-600">
                      <MessageSquare className="h-4 w-4" />
                      <span>Chat enabled</span>
                    </div>
                  )}
                </CardContent>
              </Card>
            )}

            {isGigPoster && (
              <Card>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <CardTitle className="flex items-center gap-2">
                      <Building2 className="h-5 w-5" />
                      Gig Poster Profile
                    </CardTitle>
                    {getVerificationBadge(posterProfile?.verificationStatus)}
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="flex items-center gap-2 text-sm">
                      <Building2 className="h-4 w-4 text-muted-foreground" />
                      <span className="text-muted-foreground">Business:</span>
                      <span className="font-medium">{posterProfile?.businessName || "Not set"}</span>
                    </div>
                    <div className="flex items-center gap-2 text-sm">
                      <Mail className="h-4 w-4 text-muted-foreground" />
                      <span className="text-muted-foreground">Email:</span>
                      <span className="font-medium">{posterProfile?.contactEmail}</span>
                    </div>
                    <div className="flex items-center gap-2 text-sm">
                      <Phone className="h-4 w-4 text-muted-foreground" />
                      <span className="text-muted-foreground">Phone:</span>
                      <span className="font-medium">{posterProfile?.contactPhone || "Not set"}</span>
                    </div>
                    <div className="flex items-center gap-2 text-sm">
                      <MapPin className="h-4 w-4 text-muted-foreground" />
                      <span className="text-muted-foreground">Location:</span>
                      <span className="font-medium">{posterProfile?.location || "Not set"}</span>
                    </div>
                  </div>
                  {posterProfile?.businessDescription && (
                    <div className="pt-2 border-t">
                      <p className="text-sm text-muted-foreground">{posterProfile.businessDescription}</p>
                    </div>
                  )}
                </CardContent>
              </Card>
            )}

            {!isGigSeeker && !isGigPoster && (
              <Card>
                <CardContent className="py-8 text-center">
                  <User className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                  <h3 className="text-lg font-semibold mb-2">No Profile Yet</h3>
                  <p className="text-muted-foreground mb-4">
                    Create a profile to start using Akwaaba Gigs
                  </p>
                  <div className="flex flex-col sm:flex-row gap-2 justify-center">
                    <Button asChild>
                      <Link href="/gig-seeker-signup">Sign Up as Gig Seeker</Link>
                    </Button>
                    <Button variant="outline" asChild>
                      <Link href="/post-gig">Post a Gig</Link>
                    </Button>
                  </div>
                </CardContent>
              </Card>
            )}
          </TabsContent>

          <TabsContent value="activities" className="space-y-4">
            {isGigPoster && postedJobs.length > 0 && (
              <div className="flex flex-col items-center justify-center py-4 text-muted-foreground animate-bounce">
                <span className="text-sm font-medium mb-1">Scroll down to see your posted gigs</span>
                <ChevronDown className="h-6 w-6" />
              </div>
            )}
            {isGigPoster && (
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Briefcase className="h-5 w-5" />
                    My Posted Gigs
                  </CardTitle>
                  <CardDescription>
                    {postedJobs.length} gig{postedJobs.length !== 1 ? 's' : ''} posted
                    {completedGigsAsPoster.length > 0 && ` • ${completedGigsAsPoster.length} completed`}
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {jobsLoading ? (
                    <div className="flex justify-center py-4">
                      <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary" />
                    </div>
                  ) : postedJobs.length === 0 ? (
                    <div className="text-center py-6">
                      <Briefcase className="h-10 w-10 mx-auto text-muted-foreground mb-2" />
                      <p className="text-muted-foreground">No gigs posted yet</p>
                      <Button className="mt-3" asChild>
                        <Link href="/post-gig">Post Your First Gig</Link>
                      </Button>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {postedJobs.slice(0, 5).map((job) => (
                        <div key={job.id} className="flex items-center justify-between p-3 rounded-lg border bg-card hover-elevate">
                          <div className="flex-1 min-w-0">
                            <Link href={`/jobs/${job.id}`}>
                              <h4 className="font-medium truncate hover:text-primary" data-testid={`text-job-title-${job.id}`}>
                                {job.title}
                              </h4>
                            </Link>
                            <div className="flex items-center gap-2 text-xs text-muted-foreground mt-1">
                              <MapPin className="h-3 w-3" />
                              {job.location}
                              <span>•</span>
                              <Calendar className="h-3 w-3" />
                              {new Date(job.postedDate || '').toLocaleDateString()}
                            </div>
                          </div>
                          {getJobStatusBadge(job.status || 'active')}
                        </div>
                      ))}
                      {postedJobs.length > 5 && (
                        <p className="text-center text-sm text-muted-foreground pt-2">
                          +{postedJobs.length - 5} more gigs
                        </p>
                      )}
                    </div>
                  )}
                </CardContent>
              </Card>
            )}

            {isGigSeeker && (
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <CheckCircle className="h-5 w-5" />
                    Gigs Applied / Completed
                  </CardTitle>
                  <CardDescription>
                    {applications.length} application{applications.length !== 1 ? 's' : ''}
                    {completedGigsAsSeeker.length > 0 && ` • ${completedGigsAsSeeker.length} approved`}
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {applicationsLoading ? (
                    <div className="flex justify-center py-4">
                      <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary" />
                    </div>
                  ) : applications.length === 0 ? (
                    <div className="text-center py-6">
                      <Briefcase className="h-10 w-10 mx-auto text-muted-foreground mb-2" />
                      <p className="text-muted-foreground">No applications yet</p>
                      <Button className="mt-3" asChild>
                        <Link href="/">Browse Gigs</Link>
                      </Button>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {applications.slice(0, 5).map((app) => (
                        <div key={app.id} className="flex items-center justify-between p-3 rounded-lg border bg-card">
                          <div className="flex-1 min-w-0">
                            <h4 className="font-medium truncate" data-testid={`text-application-${app.id}`}>
                              {app.fullName}
                            </h4>
                            <div className="flex items-center gap-2 text-xs text-muted-foreground mt-1">
                              <Calendar className="h-3 w-3" />
                              Applied {new Date(app.applicationDate || '').toLocaleDateString()}
                            </div>
                          </div>
                          <Badge variant={
                            app.status === "approved" ? "default" : 
                            app.status === "rejected" ? "destructive" : "secondary"
                          }>
                            {app.status === "pending_verification" ? "Pending" : app.status}
                          </Badge>
                        </div>
                      ))}
                      {applications.length > 5 && (
                        <p className="text-center text-sm text-muted-foreground pt-2">
                          +{applications.length - 5} more applications
                        </p>
                      )}
                    </div>
                  )}
                </CardContent>
              </Card>
            )}

            {ratings.length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Star className="h-5 w-5" />
                    My Ratings
                  </CardTitle>
                  <CardDescription>
                    {ratings.length} rating{ratings.length !== 1 ? 's' : ''} received
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    {ratings.slice(0, 5).map((rating, index) => (
                      <div key={index} className="p-3 rounded-lg border bg-card">
                        <div className="flex items-center gap-1 text-yellow-500 mb-1">
                          {[...Array(5)].map((_, i) => (
                            <Star key={i} className={`h-4 w-4 ${i < rating.rating ? 'fill-current' : ''}`} />
                          ))}
                        </div>
                        {rating.review && (
                          <p className="text-sm text-muted-foreground">{rating.review}</p>
                        )}
                        <p className="text-xs text-muted-foreground mt-1">
                          {new Date(rating.createdAt).toLocaleDateString()}
                        </p>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}

            {!isGigSeeker && !isGigPoster && (
              <Card>
                <CardContent className="py-8 text-center">
                  <Briefcase className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                  <h3 className="text-lg font-semibold mb-2">No Activities Yet</h3>
                  <p className="text-muted-foreground">
                    Create a profile to start tracking your gig activities
                  </p>
                </CardContent>
              </Card>
            )}
          </TabsContent>

          <TabsContent value="settings" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Settings className="h-5 w-5" />
                  Account Settings
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between p-3 rounded-lg border">
                  <div>
                    <h4 className="font-medium">Email</h4>
                    <p className="text-sm text-muted-foreground">{user?.email}</p>
                  </div>
                  <Badge variant="outline">
                    <Shield className="h-3 w-3 mr-1" />
                    Verified
                  </Badge>
                </div>

                <div className="flex items-center justify-between p-3 rounded-lg border">
                  <div>
                    <h4 className="font-medium">Messages</h4>
                    <p className="text-sm text-muted-foreground">View your conversations</p>
                  </div>
                  <Button variant="outline" size="sm" asChild>
                    <Link href="/chat">
                      <MessageSquare className="h-4 w-4 mr-2" />
                      Open Chat
                    </Link>
                  </Button>
                </div>

                <div className="flex items-center justify-between p-3 rounded-lg border">
                  <div>
                    <h4 className="font-medium">Track Applications</h4>
                    <p className="text-sm text-muted-foreground">Check your application status</p>
                  </div>
                  <Button variant="outline" size="sm" asChild>
                    <Link href="/track">
                      <Clock className="h-4 w-4 mr-2" />
                      Track
                    </Link>
                  </Button>
                </div>

                <div className="pt-4 border-t">
                  <Button variant="outline" className="w-full" asChild>
                    <a href="/api/logout">Sign Out</a>
                  </Button>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
}
