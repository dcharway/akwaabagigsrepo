import { useQuery, useMutation } from "@tanstack/react-query";
import { useParams, Link, useLocation } from "wouter";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { 
  ArrowLeft, 
  Building2, 
  Upload,
  Shield,
  FileText,
  CheckCircle,
  Loader2,
  User,
  Mail,
  Phone,
  Briefcase
} from "lucide-react";
import { z } from "zod";
import type { Job } from "@shared/schema";
import { useState, useRef } from "react";

const applicationFormSchema = z.object({
  fullName: z.string().min(2, "Full name must be at least 2 characters"),
  email: z.string().email("Please enter a valid email address"),
  phone: z.string().min(5, "Please enter a valid phone number"),
});

type ApplicationFormData = z.infer<typeof applicationFormSchema>;

function FormSkeleton() {
  return (
    <div className="container mx-auto px-4 py-8 max-w-2xl">
      <Skeleton className="h-8 w-32 mb-6" />
      <Card>
        <CardHeader>
          <Skeleton className="h-6 w-3/4 mb-2" />
          <Skeleton className="h-4 w-1/2" />
        </CardHeader>
        <CardContent className="space-y-6">
          {[1, 2, 3, 4, 5].map(i => (
            <div key={i} className="space-y-2">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-10 w-full" />
            </div>
          ))}
          <Skeleton className="h-12 w-full" />
        </CardContent>
      </Card>
    </div>
  );
}

export default function ApplyPage() {
  const params = useParams<{ id: string }>();
  const jobId = params.id;
  const [, navigate] = useLocation();
  const { toast } = useToast();
  
  const [idDocument, setIdDocument] = useState<File | null>(null);
  const [resume, setResume] = useState<File | null>(null);
  const idInputRef = useRef<HTMLInputElement>(null);
  const resumeInputRef = useRef<HTMLInputElement>(null);

  const { data: job, isLoading: jobLoading } = useQuery<Job>({
    queryKey: ["/api/jobs", jobId],
    enabled: !!jobId,
  });

  const form = useForm<ApplicationFormData>({
    resolver: zodResolver(applicationFormSchema),
    defaultValues: {
      fullName: "",
      email: "",
      phone: "",
    },
  });

  const submitMutation = useMutation({
    mutationFn: async (data: ApplicationFormData) => {
      if (!idDocument || !resume) {
        throw new Error("Please upload both ID document and resume");
      }

      const applicationData = {
        jobId: jobId!,
        fullName: data.fullName,
        email: data.email,
        phone: data.phone,
        position: job?.title || "",
        idDocumentName: idDocument.name,
        idDocumentType: idDocument.type,
        resumeName: resume.name,
      };

      return apiRequest("POST", "/api/applications", applicationData);
    },
    onSuccess: () => {
      toast({
        title: "Application Submitted!",
        description: "Your application is being verified. You'll receive an email notification within 24 hours.",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/applications"] });
      navigate("/application-success");
    },
    onError: (error: Error) => {
      toast({
        title: "Submission Failed",
        description: error.message || "Please try again later.",
        variant: "destructive",
      });
    },
  });

  const handleIdDocumentChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const allowedTypes = ["application/pdf", "image/jpeg", "image/jpg", "image/png"];
      if (!allowedTypes.includes(file.type)) {
        toast({
          title: "Invalid File Type",
          description: "Please upload a PDF or image file (JPG, PNG)",
          variant: "destructive",
        });
        return;
      }
      if (file.size > 10 * 1024 * 1024) {
        toast({
          title: "File Too Large",
          description: "ID document must be less than 10MB",
          variant: "destructive",
        });
        return;
      }
      setIdDocument(file);
    }
  };

  const handleResumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.type !== "application/pdf") {
        toast({
          title: "Invalid File Type",
          description: "Please upload a PDF file for your resume",
          variant: "destructive",
        });
        return;
      }
      if (file.size > 10 * 1024 * 1024) {
        toast({
          title: "File Too Large",
          description: "Resume must be less than 10MB",
          variant: "destructive",
        });
        return;
      }
      setResume(file);
    }
  };

  const onSubmit = (data: ApplicationFormData) => {
    if (!idDocument) {
      toast({
        title: "ID Document Required",
        description: "Please upload your ID document for verification",
        variant: "destructive",
      });
      return;
    }
    if (!resume) {
      toast({
        title: "Resume Required",
        description: "Please upload your resume",
        variant: "destructive",
      });
      return;
    }
    submitMutation.mutate(data);
  };

  if (jobLoading) {
    return <FormSkeleton />;
  }

  if (!job) {
    return (
      <div className="container mx-auto px-4 py-8 max-w-2xl">
        <Link href="/">
          <Button variant="ghost" className="mb-6 gap-2">
            <ArrowLeft className="h-4 w-4" />
            Back to Jobs
          </Button>
        </Link>
        <Card className="p-12 text-center">
          <Briefcase className="h-12 w-12 mx-auto text-muted-foreground/50 mb-4" />
          <h3 className="text-lg font-semibold mb-2">Job Not Found</h3>
          <p className="text-muted-foreground mb-4">
            This job posting may have been removed.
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
          <Link href={`/jobs/${jobId}`}>
            <Button variant="ghost" className="gap-2" data-testid="button-back-job">
              <ArrowLeft className="h-4 w-4" />
              Back to Job Details
            </Button>
          </Link>
        </div>
      </div>

      <div className="container mx-auto px-4 py-8 max-w-2xl">
        {/* Job Summary */}
        <Card className="mb-6 bg-gradient-to-r from-primary/5 to-transparent border-primary/20">
          <CardContent className="py-4">
            <div className="flex items-center gap-4">
              <div className="h-12 w-12 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
                <Building2 className="h-6 w-6 text-primary" />
              </div>
              <div className="min-w-0">
                <h3 className="font-semibold truncate" data-testid="text-applying-for">
                  Applying for: {job.title}
                </h3>
                <p className="text-sm text-muted-foreground truncate">{job.company} • {job.location}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Application Form */}
        <Card data-testid="card-application-form">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5" />
              Job Application
            </CardTitle>
            <CardDescription>
              Complete the form below. All fields are required for verification.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
                {/* Personal Information */}
                <div className="space-y-4">
                  <h4 className="text-sm font-medium text-muted-foreground uppercase tracking-wide">
                    Personal Information
                  </h4>
                  
                  <FormField
                    control={form.control}
                    name="fullName"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="flex items-center gap-2">
                          <User className="h-4 w-4" />
                          Full Name
                        </FormLabel>
                        <FormControl>
                          <Input 
                            placeholder="Enter your full name as it appears on your ID" 
                            {...field} 
                            data-testid="input-full-name"
                          />
                        </FormControl>
                        <FormDescription>
                          This must match the name on your ID document
                        </FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="email"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="flex items-center gap-2">
                          <Mail className="h-4 w-4" />
                          Email Address
                        </FormLabel>
                        <FormControl>
                          <Input 
                            type="email" 
                            placeholder="your@email.com" 
                            {...field} 
                            data-testid="input-email"
                          />
                        </FormControl>
                        <FormDescription>
                          We'll send verification updates to this email
                        </FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="phone"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="flex items-center gap-2">
                          <Phone className="h-4 w-4" />
                          Phone Number
                        </FormLabel>
                        <FormControl>
                          <Input 
                            type="tel" 
                            placeholder="+1 (555) 000-0000" 
                            {...field} 
                            data-testid="input-phone"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                {/* Document Uploads */}
                <div className="space-y-4 pt-4 border-t">
                  <h4 className="text-sm font-medium text-muted-foreground uppercase tracking-wide flex items-center gap-2">
                    <Shield className="h-4 w-4" />
                    ID Verification Documents
                  </h4>

                  {/* ID Document Upload */}
                  <div className="space-y-2">
                    <label className="text-sm font-medium flex items-center gap-2">
                      <FileText className="h-4 w-4" />
                      ID Document (PDF or Image)
                      <span className="text-destructive">*</span>
                    </label>
                    <div 
                      className={`relative border-2 border-dashed rounded-lg p-6 text-center cursor-pointer transition-colors hover-elevate ${
                        idDocument ? "border-primary bg-primary/5" : "border-muted-foreground/25 hover:border-primary/50"
                      }`}
                      onClick={() => idInputRef.current?.click()}
                      data-testid="upload-id-document"
                    >
                      <input
                        ref={idInputRef}
                        type="file"
                        accept=".pdf,.jpg,.jpeg,.png"
                        className="hidden"
                        onChange={handleIdDocumentChange}
                      />
                      {idDocument ? (
                        <div className="flex items-center justify-center gap-3">
                          <CheckCircle className="h-5 w-5 text-primary" />
                          <span className="text-sm font-medium">{idDocument.name}</span>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={(e) => {
                              e.stopPropagation();
                              setIdDocument(null);
                            }}
                          >
                            Remove
                          </Button>
                        </div>
                      ) : (
                        <>
                          <Upload className="h-8 w-8 mx-auto text-muted-foreground mb-2" />
                          <p className="text-sm text-muted-foreground">
                            Click to upload your ID document
                          </p>
                          <p className="text-xs text-muted-foreground mt-1">
                            Passport, Driver's License, or National ID (PDF, JPG, PNG)
                          </p>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Resume Upload */}
                  <div className="space-y-2">
                    <label className="text-sm font-medium flex items-center gap-2">
                      <FileText className="h-4 w-4" />
                      Resume/CV (PDF)
                      <span className="text-destructive">*</span>
                    </label>
                    <div 
                      className={`relative border-2 border-dashed rounded-lg p-6 text-center cursor-pointer transition-colors hover-elevate ${
                        resume ? "border-primary bg-primary/5" : "border-muted-foreground/25 hover:border-primary/50"
                      }`}
                      onClick={() => resumeInputRef.current?.click()}
                      data-testid="upload-resume"
                    >
                      <input
                        ref={resumeInputRef}
                        type="file"
                        accept=".pdf"
                        className="hidden"
                        onChange={handleResumeChange}
                      />
                      {resume ? (
                        <div className="flex items-center justify-center gap-3">
                          <CheckCircle className="h-5 w-5 text-primary" />
                          <span className="text-sm font-medium">{resume.name}</span>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={(e) => {
                              e.stopPropagation();
                              setResume(null);
                            }}
                          >
                            Remove
                          </Button>
                        </div>
                      ) : (
                        <>
                          <Upload className="h-8 w-8 mx-auto text-muted-foreground mb-2" />
                          <p className="text-sm text-muted-foreground">
                            Click to upload your resume
                          </p>
                          <p className="text-xs text-muted-foreground mt-1">
                            PDF format only, max 10MB
                          </p>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                {/* Verification Notice */}
                <div className="p-4 rounded-lg bg-muted/50 border">
                  <div className="flex items-start gap-3">
                    <Shield className="h-5 w-5 text-primary flex-shrink-0 mt-0.5" />
                    <div className="text-sm">
                      <p className="font-medium">Secure ID Verification</p>
                      <p className="text-muted-foreground mt-1">
                        Your documents will be securely processed using AI-powered verification. 
                        We extract and verify your identity information to ensure authenticity. 
                        All data is encrypted and handled according to privacy regulations.
                      </p>
                    </div>
                  </div>
                </div>

                {/* Submit Button */}
                <Button 
                  type="submit" 
                  size="lg" 
                  className="w-full" 
                  disabled={submitMutation.isPending}
                  data-testid="button-submit-application"
                >
                  {submitMutation.isPending ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Submitting Application...
                    </>
                  ) : (
                    <>
                      <CheckCircle className="mr-2 h-4 w-4" />
                      Submit Application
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