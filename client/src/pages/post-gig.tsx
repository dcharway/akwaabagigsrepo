import { useState, useEffect, useRef } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Link, useLocation } from "wouter";
import { z } from "zod";
import { ArrowLeft, Briefcase, Plus, X, LogOut, User, Upload, Image, CheckCircle, Clock, XCircle, FileText, Shield, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/use-auth";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { insertJobSchema, type InsertJob, locationRangeEnum, type GigPosterProfile, GIG_CATEGORIES, gigCategoryEnum } from "@shared/schema";
import { ghanaRegions, ghanaCities, type GhanaRegion } from "@shared/ghana-locations";
import { Separator } from "@/components/ui/separator";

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

const postGigSchema = insertJobSchema.extend({
  title: z.string().min(5, "Title must be at least 5 characters"),
  company: z.string().min(2, "Company name is required"),
  description: z.string().min(20, "Description must be at least 20 characters"),
  location: z.string().min(2, "Location is required"),
  salary: z.string().min(1, "Salary range is required"),
  offerAmount: z.number().min(1, "Offer amount must be at least 1").optional(),
  requirements: z.array(z.string()).min(1, "At least one requirement is needed"),
  postedBy: z.string().min(2, "Your name or title is required"),
  category: gigCategoryEnum,
});

type PostGigForm = z.infer<typeof postGigSchema>;

export default function PostGigPage() {
  const { toast } = useToast();
  const [, navigate] = useLocation();
  const { user, isLoading, isAuthenticated } = useAuth();
  const [newRequirement, setNewRequirement] = useState("");
  const [gigImages, setGigImages] = useState<string[]>([]);
  const [isUploadingImages, setIsUploadingImages] = useState(false);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const [selectedRegion, setSelectedRegion] = useState<GhanaRegion | "">("");
  const [selectedCity, setSelectedCity] = useState("");
  const [customCity, setCustomCity] = useState("");

  // Fetch gig poster profile to check verification status
  const { data: posterProfile, isLoading: profileLoading } = useQuery<GigPosterProfile>({
    queryKey: ["/api/gig-poster/profile"],
    enabled: isAuthenticated,
  });

  // Also check if user has a verified gig seeker profile (dual-role)
  const userEmail = user?.email;
  const { data: seekerProfile } = useQuery<{ verificationStatus: string }>({
    queryKey: ["/api/gig-seeker-profile", userEmail],
    queryFn: async () => {
      if (!userEmail) return null;
      const res = await fetch(`/api/gig-seeker-profile/${encodeURIComponent(userEmail)}`);
      if (!res.ok) return null;
      return res.json();
    },
    enabled: isAuthenticated && !!userEmail,
  });

  // User can post if they have a verified poster profile OR a verified seeker profile
  const isVerifiedPoster = posterProfile?.verificationStatus === "verified";
  const isVerifiedSeeker = seekerProfile?.verificationStatus === "verified";
  const canPostGig = isVerifiedPoster || isVerifiedSeeker;

  const form = useForm<PostGigForm>({
    resolver: zodResolver(postGigSchema),
    defaultValues: {
      title: "",
      company: "",
      description: "",
      location: "",
      locationRange: "25",
      salary: "",
      offerAmount: undefined,
      employmentType: "full-time",
      requirements: [],
      postedBy: "",
      status: "active",
      category: undefined,
    },
  });

  useEffect(() => {
    if (user) {
      const userName = [user.firstName, user.lastName].filter(Boolean).join(" ") || "Anonymous";
      form.setValue("postedBy", userName);
    }
  }, [user, form]);

  const createGigMutation = useMutation({
    mutationFn: async (data: PostGigForm) => {
      const jobData = { ...data, gigImages };
      return apiRequest("POST", "/api/jobs", jobData);
    },
    onSuccess: () => {
      toast({
        title: "Gig Posted!",
        description: "Your gig listing has been published successfully.",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/jobs"] });
      navigate("/");
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to post gig",
        variant: "destructive",
      });
    },
  });

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const remainingSlots = 5 - gigImages.length;
    if (remainingSlots <= 0) {
      toast({ title: "Limit Reached", description: "Maximum 5 images allowed", variant: "destructive" });
      return;
    }

    const filesToUpload = Array.from(files).slice(0, remainingSlots);
    
    for (const file of filesToUpload) {
      if (!file.type.startsWith("image/")) {
        toast({ title: "Invalid File", description: `${file.name} is not an image`, variant: "destructive" });
        continue;
      }
    }

    setIsUploadingImages(true);
    try {
      const formData = new FormData();
      filesToUpload.forEach((file) => {
        formData.append("gigImages", file);
      });

      const response = await fetch("/api/upload/gig-images", {
        method: "POST",
        body: formData,
        credentials: "include",
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || "Upload failed");
      }

      const result = await response.json();
      setGigImages((prev) => [...prev, ...result.filePaths]);
      toast({ title: "Images Uploaded", description: `${result.count} image(s) uploaded successfully` });
    } catch (error) {
      toast({ title: "Upload Failed", description: error instanceof Error ? error.message : "Failed to upload images", variant: "destructive" });
    } finally {
      setIsUploadingImages(false);
      if (imageInputRef.current) {
        imageInputRef.current.value = "";
      }
    }
  };

  const removeImage = (index: number) => {
    setGigImages((prev) => prev.filter((_, i) => i !== index));
  };

  const addRequirement = () => {
    if (newRequirement.trim()) {
      const current = form.getValues("requirements");
      form.setValue("requirements", [...current, newRequirement.trim()]);
      setNewRequirement("");
    }
  };

  const removeRequirement = (index: number) => {
    const current = form.getValues("requirements");
    form.setValue("requirements", current.filter((_, i) => i !== index));
  };

  const onSubmit = (data: PostGigForm) => {
    createGigMutation.mutate(data);
  };

  if (isLoading) {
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
      <div className="min-h-screen bg-background">
        {/* Header */}
        <header className="sticky top-0 z-50 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
          <div className="container mx-auto px-4 h-16 flex items-center justify-between">
            <Link href="/">
              <div className="flex items-center gap-2 cursor-pointer">
                <Briefcase className="h-6 w-6 text-primary" />
                <span className="font-bold text-lg">Akwaaba Gigs</span>
              </div>
            </Link>
          </div>
        </header>

        {/* Hero Section */}
        <div className="container mx-auto px-4 py-12">
          <div className="max-w-4xl mx-auto">
            <div className="text-center mb-12">
              <h1 className="text-4xl font-bold mb-4">Post Your Gig</h1>
              <p className="text-xl text-muted-foreground">
                Find reliable professionals for your tasks. Sign up or log in to get started.
              </p>
            </div>

            {/* Features */}
            <div className="grid md:grid-cols-3 gap-6 mb-12">
              <Card className="text-center p-6">
                <Shield className="h-12 w-12 mx-auto mb-4 text-primary" />
                <h3 className="font-semibold mb-2">Verified Workers</h3>
                <p className="text-sm text-muted-foreground">
                  All gig seekers are verified with Ghana Card ID for your peace of mind
                </p>
              </Card>
              <Card className="text-center p-6">
                <Users className="h-12 w-12 mx-auto mb-4 text-primary" />
                <h3 className="font-semibold mb-2">Local Talent</h3>
                <p className="text-sm text-muted-foreground">
                  Connect with skilled professionals in all 16 regions of Ghana
                </p>
              </Card>
              <Card className="text-center p-6">
                <FileText className="h-12 w-12 mx-auto mb-4 text-primary" />
                <h3 className="font-semibold mb-2">Easy Process</h3>
                <p className="text-sm text-muted-foreground">
                  Post your gig in minutes and receive applications quickly
                </p>
              </Card>
            </div>

            {/* Sign Up / Sign In Card */}
            <Card className="max-w-md mx-auto">
              <CardHeader className="text-center">
                <CardTitle className="text-2xl">Get Started</CardTitle>
                <CardDescription>
                  Create an account or sign in to post your gig
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <Button className="w-full" size="lg" asChild data-testid="button-signup">
                  <a href="/api/login">
                    <User className="h-5 w-5 mr-2" />
                    Sign Up / Sign In
                  </a>
                </Button>
                <Separator className="my-4" />
                <p className="text-sm text-center text-muted-foreground">
                  After signing in, you'll need to verify your identity with your Ghana Card to post gigs.
                </p>
              </CardContent>
            </Card>

            {/* Already a gig seeker? */}
            <div className="text-center mt-8">
              <p className="text-muted-foreground">
                Already a verified gig seeker?{" "}
                <Link href="/gig-seeker-login" className="text-primary hover:underline">
                  Log in here
                </Link>
                {" "}to post gigs too!
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Loading profile status
  if (profileLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center space-y-4">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto" />
          <p className="text-muted-foreground">Checking your profile...</p>
        </div>
      </div>
    );
  }

  // Not verified - show verification options
  if (!canPostGig) {
    const hasPendingPoster = posterProfile?.verificationStatus === "pending";
    const hasPendingSeeker = seekerProfile?.verificationStatus === "pending";
    const hasRejectedPoster = posterProfile?.verificationStatus === "rejected";
    const hasRejectedSeeker = seekerProfile?.verificationStatus === "rejected";
    
    return (
      <div className="min-h-screen bg-background">
        {/* Header */}
        <header className="sticky top-0 z-50 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
          <div className="container mx-auto px-4 h-16 flex items-center justify-between">
            <Link href="/">
              <div className="flex items-center gap-2 cursor-pointer">
                <Briefcase className="h-6 w-6 text-primary" />
                <span className="font-bold text-lg">Akwaaba Gigs</span>
              </div>
            </Link>
            <div className="flex items-center gap-3">
              <Avatar className="h-8 w-8">
                <AvatarImage src={user?.profileImageUrl || undefined} />
                <AvatarFallback>
                  <User className="h-4 w-4" />
                </AvatarFallback>
              </Avatar>
              <span className="text-sm font-medium hidden sm:inline">
                {user?.firstName || user?.email || "User"}
              </span>
              <Button variant="ghost" size="sm" asChild>
                <a href="/api/logout">
                  <LogOut className="h-4 w-4" />
                </a>
              </Button>
            </div>
          </div>
        </header>

        <div className="container mx-auto px-4 py-12">
          <div className="max-w-2xl mx-auto">
            {/* Pending Verification */}
            {(hasPendingPoster || hasPendingSeeker) && (
              <Card className="text-center">
                <CardHeader>
                  <div className="mx-auto mb-4">
                    <Clock className="h-16 w-16 text-yellow-500" />
                  </div>
                  <CardTitle className="text-2xl">Verification Pending</CardTitle>
                  <CardDescription className="text-base">
                    Your account is being reviewed by our team. This usually takes 1-2 business days.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="bg-muted p-4 rounded-lg">
                    <p className="text-sm">
                      We'll notify you once your verification is complete. In the meantime, you can browse available gigs.
                    </p>
                  </div>
                  <Button asChild variant="outline">
                    <Link href="/">Browse Gigs</Link>
                  </Button>
                </CardContent>
              </Card>
            )}

            {/* Rejected - can retry */}
            {(hasRejectedPoster || hasRejectedSeeker) && !hasPendingPoster && !hasPendingSeeker && (
              <Card className="text-center">
                <CardHeader>
                  <div className="mx-auto mb-4">
                    <XCircle className="h-16 w-16 text-red-500" />
                  </div>
                  <CardTitle className="text-2xl">Verification Unsuccessful</CardTitle>
                  <CardDescription className="text-base">
                    Unfortunately, your previous verification was not approved. Please review the feedback and try again.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  {posterProfile?.rejectionReason && (
                    <div className="bg-red-50 dark:bg-red-950 border border-red-200 dark:border-red-800 p-4 rounded-lg text-left">
                      <p className="text-sm font-medium text-red-800 dark:text-red-200 mb-1">Reason:</p>
                      <p className="text-sm text-red-700 dark:text-red-300">{posterProfile.rejectionReason}</p>
                      {posterProfile.rejectionResolution && (
                        <>
                          <p className="text-sm font-medium text-red-800 dark:text-red-200 mt-2 mb-1">What to do:</p>
                          <p className="text-sm text-red-700 dark:text-red-300">{posterProfile.rejectionResolution}</p>
                        </>
                      )}
                    </div>
                  )}
                  <div className="flex gap-3 justify-center">
                    <Button asChild>
                      <Link href="/account">Update Profile</Link>
                    </Button>
                    <Button asChild variant="outline">
                      <Link href="/">Browse Gigs</Link>
                    </Button>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* No profile yet - need to create one */}
            {!posterProfile && !isVerifiedSeeker && (
              <div className="space-y-8">
                <div className="text-center">
                  <h1 className="text-3xl font-bold mb-4">Almost There!</h1>
                  <p className="text-lg text-muted-foreground">
                    To post gigs, you need to verify your identity with your Ghana Card.
                  </p>
                </div>

                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Shield className="h-5 w-5 text-primary" />
                      Create Gig Poster Profile
                    </CardTitle>
                    <CardDescription>
                      Set up your business profile and upload your Ghana Card for verification
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <ul className="space-y-2 text-sm text-muted-foreground">
                      <li className="flex items-center gap-2">
                        <CheckCircle className="h-4 w-4 text-green-500" />
                        Provide your business name and contact details
                      </li>
                      <li className="flex items-center gap-2">
                        <CheckCircle className="h-4 w-4 text-green-500" />
                        Upload a photo of your Ghana Card
                      </li>
                      <li className="flex items-center gap-2">
                        <CheckCircle className="h-4 w-4 text-green-500" />
                        Get verified within 1-2 business days
                      </li>
                    </ul>
                    <Button className="w-full" size="lg" asChild data-testid="button-create-profile">
                      <Link href="/account">Create Profile</Link>
                    </Button>
                  </CardContent>
                </Card>

                <div className="text-center">
                  <p className="text-muted-foreground">
                    Already a verified gig seeker?{" "}
                    <Link href="/gig-seeker-login" className="text-primary hover:underline">
                      Log in with your email
                    </Link>
                    {" "}to start posting gigs immediately!
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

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

      <div className="container mx-auto px-4 py-8 max-w-2xl">
        <Card>
          <CardHeader className="text-center pb-4">
            <div className="mx-auto w-14 h-14 rounded-full bg-primary/10 flex items-center justify-center mb-4">
              <Briefcase className="h-6 w-6 text-primary" />
            </div>
            <CardTitle className="text-2xl">Post a New Gig</CardTitle>
            <CardDescription>
              Fill in the details below to create your job listing
            </CardDescription>
          </CardHeader>

          <CardContent>
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
                <FormField
                  control={form.control}
                  name="title"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Job Title</FormLabel>
                      <FormControl>
                        <Input 
                          placeholder="e.g., Senior Frontend Developer" 
                          {...field} 
                          data-testid="input-job-title"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="category"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Gig Category *</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl>
                          <SelectTrigger data-testid="select-category">
                            <SelectValue placeholder="Select a category for your gig" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {GIG_CATEGORIES.map((cat) => (
                            <SelectItem key={cat.value} value={cat.value}>
                              {cat.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                      <p className="text-xs text-muted-foreground">
                        Helps gig seekers find your posting easily
                      </p>
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="company"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Company Name</FormLabel>
                      <FormControl>
                        <Input 
                          placeholder="e.g., TechCorp Inc." 
                          {...field} 
                          data-testid="input-company"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="description"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Job Description</FormLabel>
                      <FormControl>
                        <Textarea 
                          placeholder="Describe the role, responsibilities, and what makes this opportunity exciting..." 
                          className="min-h-32"
                          {...field} 
                          data-testid="input-description"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <FormItem>
                      <FormLabel>Region</FormLabel>
                      <Select 
                        value={selectedRegion} 
                        onValueChange={(value) => {
                          setSelectedRegion(value as GhanaRegion);
                          setSelectedCity("");
                          setCustomCity("");
                          if (value) {
                            form.setValue("location", value);
                          }
                        }}
                      >
                        <SelectTrigger data-testid="select-region">
                          <SelectValue placeholder="Select region" />
                        </SelectTrigger>
                        <SelectContent>
                          {ghanaRegions.map((region) => (
                            <SelectItem key={region} value={region}>
                              {region}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </FormItem>

                    <FormItem>
                      <FormLabel>City/Town</FormLabel>
                      <Select 
                        value={selectedCity} 
                        onValueChange={(value) => {
                          setSelectedCity(value);
                          if (value === "__custom__") {
                            setCustomCity("");
                          } else if (selectedRegion) {
                            form.setValue("location", `${value}, ${selectedRegion}`);
                          }
                        }}
                        disabled={!selectedRegion}
                      >
                        <SelectTrigger data-testid="select-city">
                          <SelectValue placeholder={selectedRegion ? "Select city" : "Select region first"} />
                        </SelectTrigger>
                        <SelectContent>
                          {selectedRegion && ghanaCities[selectedRegion]?.map((city) => (
                            <SelectItem key={city} value={city}>
                              {city}
                            </SelectItem>
                          ))}
                          <SelectItem value="__custom__">
                            + Add custom city/area
                          </SelectItem>
                        </SelectContent>
                      </Select>
                    </FormItem>
                  </div>

                  {selectedCity === "__custom__" && (
                    <FormItem>
                      <FormLabel>Custom City/Area Name</FormLabel>
                      <Input 
                        placeholder="Enter city or area name"
                        value={customCity}
                        onChange={(e) => {
                          setCustomCity(e.target.value);
                          if (selectedRegion && e.target.value) {
                            form.setValue("location", `${e.target.value}, ${selectedRegion}`);
                          }
                        }}
                        data-testid="input-custom-city"
                      />
                      <p className="text-xs text-muted-foreground">
                        Enter a specific neighborhood, suburb, or area not in the list
                      </p>
                    </FormItem>
                  )}

                  <FormField
                    control={form.control}
                    name="location"
                    render={({ field }) => (
                      <FormItem className="hidden">
                        <FormControl>
                          <Input {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <FormField
                      control={form.control}
                      name="locationRange"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Service Area Range</FormLabel>
                          <Select onValueChange={field.onChange} defaultValue={field.value}>
                            <FormControl>
                              <SelectTrigger data-testid="select-location-range">
                                <SelectValue placeholder="Select range" />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              <SelectItem value="5">Within 5 km</SelectItem>
                              <SelectItem value="10">Within 10 km</SelectItem>
                              <SelectItem value="15">Within 15 km</SelectItem>
                              <SelectItem value="25">Within 25 km</SelectItem>
                              <SelectItem value="50">Within 50 km</SelectItem>
                              <SelectItem value="100">Within 100 km</SelectItem>
                              <SelectItem value="any">Any distance</SelectItem>
                            </SelectContent>
                          </Select>
                          <FormMessage />
                          <p className="text-xs text-muted-foreground">
                            How far from {form.watch("location") || "the location"} can applicants be
                          </p>
                        </FormItem>
                      )}
                    />
                  </div>
                </div>

                <FormField
                  control={form.control}
                  name="salary"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Salary Range</FormLabel>
                      <FormControl>
                        <Input 
                          placeholder="e.g., GHS 500 - GHS 1,000" 
                          {...field} 
                          data-testid="input-salary"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="offerAmount"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Offer Amount (GHS)</FormLabel>
                      <FormControl>
                        <Input 
                          type="number"
                          placeholder="e.g., 5000" 
                          {...field}
                          onChange={(e) => field.onChange(e.target.value ? parseFloat(e.target.value) : undefined)}
                          value={field.value || ""}
                          data-testid="input-offer-amount"
                        />
                      </FormControl>
                      <FormMessage />
                      <p className="text-xs text-muted-foreground">
                        Enter the amount you're willing to pay for this gig
                      </p>
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="employmentType"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Employment Type</FormLabel>
                      <Select onValueChange={field.onChange} defaultValue={field.value}>
                        <FormControl>
                          <SelectTrigger data-testid="select-employment-type">
                            <SelectValue placeholder="Select employment type" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="full-time">Full-Time</SelectItem>
                          <SelectItem value="part-time">Part-Time</SelectItem>
                          <SelectItem value="contract">Contract</SelectItem>
                          <SelectItem value="remote">Remote</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="requirements"
                  render={() => (
                    <FormItem>
                      <FormLabel>Requirements</FormLabel>
                      <div className="space-y-3">
                        <div className="flex gap-2">
                          <Input
                            placeholder="Add a requirement..."
                            value={newRequirement}
                            onChange={(e) => setNewRequirement(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") {
                                e.preventDefault();
                                addRequirement();
                              }
                            }}
                            data-testid="input-requirement"
                          />
                          <Button 
                            type="button" 
                            variant="secondary" 
                            size="icon"
                            onClick={addRequirement}
                            data-testid="button-add-requirement"
                          >
                            <Plus className="h-4 w-4" />
                          </Button>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {form.watch("requirements").map((req, index) => (
                            <Badge 
                              key={index} 
                              variant="secondary" 
                              className="gap-1 pr-1"
                              data-testid={`badge-requirement-${index}`}
                            >
                              {req}
                              <button
                                type="button"
                                onClick={() => removeRequirement(index)}
                                className="ml-1 rounded-full hover:bg-foreground/10 p-0.5"
                              >
                                <X className="h-3 w-3" />
                              </button>
                            </Badge>
                          ))}
                        </div>
                      </div>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="postedBy"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Your Name / Title</FormLabel>
                      <FormControl>
                        <Input 
                          placeholder="e.g., HR Manager" 
                          {...field} 
                          data-testid="input-posted-by"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <label className="text-sm font-medium">Gig Photos</label>
                      <p className="text-xs text-muted-foreground">Upload up to 5 images to showcase your gig</p>
                    </div>
                    <span className="text-sm text-muted-foreground">{gigImages.length}/5</span>
                  </div>
                  
                  {gigImages.length > 0 && (
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
                      {gigImages.map((img, index) => (
                        <div key={index} className="relative group">
                          <img 
                            src={getImageUrl(img)} 
                            alt={`Gig image ${index + 1}`}
                            className="w-full aspect-square object-cover rounded-lg border"
                            data-testid={`img-gig-${index}`}
                          />
                          <button
                            type="button"
                            onClick={() => removeImage(index)}
                            className="absolute top-1 right-1 p-1 bg-red-500 text-white rounded-full opacity-0 group-hover:opacity-100 transition-opacity"
                            data-testid={`button-remove-image-${index}`}
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                  
                  {gigImages.length < 5 && (
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => imageInputRef.current?.click()}
                      disabled={isUploadingImages}
                      data-testid="button-upload-gig-images"
                    >
                      {isUploadingImages ? (
                        <>
                          <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-current mr-2" />
                          Uploading...
                        </>
                      ) : (
                        <>
                          <Image className="h-4 w-4 mr-2" />
                          Add Photos
                        </>
                      )}
                    </Button>
                  )}
                  
                  <input
                    ref={imageInputRef}
                    type="file"
                    accept="image/*"
                    multiple
                    className="hidden"
                    onChange={handleImageUpload}
                    data-testid="input-gig-images"
                  />
                </div>

                <Button 
                  type="submit" 
                  className="w-full" 
                  size="lg"
                  disabled={createGigMutation.isPending}
                  data-testid="button-post-gig"
                >
                  {createGigMutation.isPending ? (
                    <>
                      <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2" />
                      Posting...
                    </>
                  ) : (
                    <>
                      <Briefcase className="mr-2 h-4 w-4" />
                      Post Gig
                    </>
                  )}
                </Button>
              </form>
            </Form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
