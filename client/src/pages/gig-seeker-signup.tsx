import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useMutation } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { Upload, UserPlus, ArrowLeft, CheckCircle, Loader2, MapPin, Phone, Mail, User } from "lucide-react";
import { Link } from "wouter";

const GHANA_REGIONS = [
  "Greater Accra",
  "Ashanti",
  "Western",
  "Central",
  "Eastern",
  "Volta",
  "Northern",
  "Upper East",
  "Upper West",
  "Brong-Ahafo",
  "Bono East",
  "Ahafo",
  "Western North",
  "Oti",
  "North East",
  "Savannah"
];

const ID_DOCUMENT_TYPES = [
  { value: "ghana_card", label: "Ghana Card" },
  { value: "passport", label: "Passport" },
  { value: "voter_id", label: "Voter ID" },
  { value: "drivers_license", label: "Driver's License" }
];

const signupSchema = z.object({
  fullName: z.string().min(2, "Full name is required"),
  email: z.string().email("Valid email is required"),
  phone: z.string().min(10, "Phone number must be at least 10 digits"),
  location: z.string().min(1, "Please select your region"),
  idDocumentType: z.string().min(1, "Please select an ID document type"),
});

type SignupFormData = z.infer<typeof signupSchema>;

export default function GigSeekerSignup() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const [idFile, setIdFile] = useState<File | null>(null);
  const [uploadingId, setUploadingId] = useState(false);
  const [idDocumentUrl, setIdDocumentUrl] = useState<string | null>(null);
  const [registrationComplete, setRegistrationComplete] = useState(false);

  const form = useForm<SignupFormData>({
    resolver: zodResolver(signupSchema),
    defaultValues: {
      fullName: "",
      email: "",
      phone: "",
      location: "",
      idDocumentType: "",
    },
  });

  const [alreadyRegisteredError, setAlreadyRegisteredError] = useState<{ message: string; status: string } | null>(null);

  const registerMutation = useMutation({
    mutationFn: async (data: SignupFormData & { idDocumentUrl: string }) => {
      const response = await fetch("/api/gig-seeker/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      const result = await response.json();
      if (!response.ok) {
        if (result.alreadyRegistered) {
          throw { alreadyRegistered: true, message: result.error, status: result.status };
        }
        throw new Error(result.error || "Registration failed");
      }
      return result;
    },
    onSuccess: () => {
      setRegistrationComplete(true);
      toast({
        title: "Registration submitted!",
        description: "Your account is pending admin verification. You'll receive an email once approved.",
      });
    },
    onError: (error: any) => {
      if (error.alreadyRegistered) {
        setAlreadyRegisteredError({ message: error.message, status: error.status });
      } else {
        toast({
          title: "Registration failed",
          description: error.message || "Something went wrong",
          variant: "destructive",
        });
      }
    },
  });

  const handleIdUpload = async (file: File) => {
    const email = form.getValues("email");
    if (!email) {
      toast({
        title: "Email required",
        description: "Please enter your email first before uploading ID document",
        variant: "destructive",
      });
      return;
    }

    setUploadingId(true);
    try {
      const formData = new FormData();
      formData.append("idDocument", file);
      formData.append("email", email);

      const response = await fetch("/api/upload/id-document", {
        method: "POST",
        body: formData,
      });

      if (!response.ok) {
        throw new Error("Failed to upload ID document");
      }

      const result = await response.json();
      setIdDocumentUrl(result.filePath || result.url);
      setIdFile(file);
      toast({
        title: "ID uploaded successfully",
        description: "Your ID document has been uploaded",
      });
    } catch (error) {
      toast({
        title: "Upload failed",
        description: "Failed to upload ID document. Please try again.",
        variant: "destructive",
      });
    } finally {
      setUploadingId(false);
    }
  };

  const onSubmit = async (data: SignupFormData) => {
    if (!idDocumentUrl) {
      toast({
        title: "ID document required",
        description: "Please upload your ID document before submitting",
        variant: "destructive",
      });
      return;
    }

    registerMutation.mutate({
      ...data,
      idDocumentUrl,
    });
  };

  if (alreadyRegisteredError) {
    const isVerified = alreadyRegisteredError.status === "verified";
    const isPending = alreadyRegisteredError.status === "pending";
    
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <Card className="w-full max-w-md">
          <CardHeader className="text-center">
            <div className={`mx-auto w-16 h-16 rounded-full flex items-center justify-center mb-4 ${
              isVerified ? "bg-green-100 dark:bg-green-900" : isPending ? "bg-yellow-100 dark:bg-yellow-900" : "bg-red-100 dark:bg-red-900"
            }`}>
              {isVerified ? (
                <CheckCircle className="w-8 h-8 text-green-600 dark:text-green-400" />
              ) : isPending ? (
                <Loader2 className="w-8 h-8 text-yellow-600 dark:text-yellow-400" />
              ) : (
                <Mail className="w-8 h-8 text-red-600 dark:text-red-400" />
              )}
            </div>
            <CardTitle className="text-2xl">
              {isVerified ? "Already Verified!" : isPending ? "Registration Pending" : "Account Issue"}
            </CardTitle>
            <CardDescription>
              {alreadyRegisteredError.message}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-col gap-2">
              {isVerified && (
                <Button asChild data-testid="button-go-login">
                  <Link href="/gig-seeker-login">Go to Login</Link>
                </Button>
              )}
              {isPending && (
                <Button asChild data-testid="button-check-status">
                  <Link href="/gig-seeker-login">Check Account Status</Link>
                </Button>
              )}
              <Button variant="outline" onClick={() => setAlreadyRegisteredError(null)} data-testid="button-try-different-email">
                Try Different Email
              </Button>
              <Button variant="ghost" asChild data-testid="button-back-home">
                <Link href="/">Back to Home</Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (registrationComplete) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <Card className="w-full max-w-md">
          <CardHeader className="text-center">
            <div className="mx-auto w-16 h-16 bg-green-100 dark:bg-green-900 rounded-full flex items-center justify-center mb-4">
              <CheckCircle className="w-8 h-8 text-green-600 dark:text-green-400" />
            </div>
            <CardTitle className="text-2xl">Registration Submitted!</CardTitle>
            <CardDescription>
              Your gig seeker account is now pending verification by our admin team.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="bg-muted p-4 rounded-lg text-sm">
              <p className="font-medium mb-2">What happens next?</p>
              <ul className="list-disc list-inside space-y-1 text-muted-foreground">
                <li>Our team will review your ID document</li>
                <li>You'll receive an email once your account is approved</li>
                <li>After approval, you can log in and apply for gigs</li>
              </ul>
            </div>
            <div className="flex flex-col gap-2">
              <Button asChild data-testid="button-track-status">
                <Link href="/track">Track Application Status</Link>
              </Button>
              <Button variant="outline" asChild data-testid="button-back-home">
                <Link href="/">Back to Home</Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background py-8 px-4">
      <div className="max-w-lg mx-auto">
        <Button variant="ghost" asChild className="mb-6" data-testid="button-back">
          <Link href="/">
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back to Jobs
          </Link>
        </Button>

        <Card>
          <CardHeader>
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 bg-primary/10 rounded-full flex items-center justify-center">
                <UserPlus className="w-6 h-6 text-primary" />
              </div>
              <div>
                <CardTitle>Gig Seeker Sign Up</CardTitle>
                <CardDescription>Create your account to start applying for gigs</CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="fullName" className="flex items-center gap-2">
                    <User className="w-4 h-4" />
                    Full Name
                  </Label>
                  <Input
                    id="fullName"
                    placeholder="Enter your full name"
                    {...form.register("fullName")}
                    data-testid="input-full-name"
                  />
                  {form.formState.errors.fullName && (
                    <p className="text-sm text-destructive">{form.formState.errors.fullName.message}</p>
                  )}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="email" className="flex items-center gap-2">
                    <Mail className="w-4 h-4" />
                    Email Address
                  </Label>
                  <Input
                    id="email"
                    type="email"
                    placeholder="your.email@example.com"
                    {...form.register("email")}
                    data-testid="input-email"
                  />
                  {form.formState.errors.email && (
                    <p className="text-sm text-destructive">{form.formState.errors.email.message}</p>
                  )}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="phone" className="flex items-center gap-2">
                    <Phone className="w-4 h-4" />
                    Phone Number
                  </Label>
                  <Input
                    id="phone"
                    type="tel"
                    placeholder="0XX XXX XXXX"
                    {...form.register("phone")}
                    data-testid="input-phone"
                  />
                  {form.formState.errors.phone && (
                    <p className="text-sm text-destructive">{form.formState.errors.phone.message}</p>
                  )}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="location" className="flex items-center gap-2">
                    <MapPin className="w-4 h-4" />
                    Region
                  </Label>
                  <Select
                    value={form.watch("location")}
                    onValueChange={(value) => form.setValue("location", value, { shouldValidate: true })}
                  >
                    <SelectTrigger data-testid="select-location">
                      <SelectValue placeholder="Select your region" />
                    </SelectTrigger>
                    <SelectContent>
                      {GHANA_REGIONS.map((region) => (
                        <SelectItem key={region} value={region}>
                          {region}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {form.formState.errors.location && (
                    <p className="text-sm text-destructive">{form.formState.errors.location.message}</p>
                  )}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="idDocumentType">ID Document Type</Label>
                  <Select
                    value={form.watch("idDocumentType")}
                    onValueChange={(value) => form.setValue("idDocumentType", value, { shouldValidate: true })}
                  >
                    <SelectTrigger data-testid="select-id-type">
                      <SelectValue placeholder="Select ID document type" />
                    </SelectTrigger>
                    <SelectContent>
                      {ID_DOCUMENT_TYPES.map((type) => (
                        <SelectItem key={type.value} value={type.value}>
                          {type.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {form.formState.errors.idDocumentType && (
                    <p className="text-sm text-destructive">{form.formState.errors.idDocumentType.message}</p>
                  )}
                </div>

                <div className="space-y-2">
                  <Label className="flex items-center gap-2">
                    <Upload className="w-4 h-4" />
                    Upload ID Document
                  </Label>
                  <div className="border-2 border-dashed border-muted-foreground/25 rounded-lg p-6 text-center">
                    {idFile ? (
                      <div className="space-y-2">
                        <CheckCircle className="w-8 h-8 mx-auto text-green-500" />
                        <p className="text-sm font-medium">{idFile.name}</p>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setIdFile(null);
                            setIdDocumentUrl(null);
                          }}
                          data-testid="button-remove-id"
                        >
                          Remove
                        </Button>
                      </div>
                    ) : uploadingId ? (
                      <div className="space-y-2">
                        <Loader2 className="w-8 h-8 mx-auto animate-spin text-muted-foreground" />
                        <p className="text-sm text-muted-foreground">Uploading...</p>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        <Upload className="w-8 h-8 mx-auto text-muted-foreground" />
                        <p className="text-sm text-muted-foreground">
                          Click or drag to upload your ID document
                        </p>
                        <p className="text-xs text-muted-foreground">Any image format up to 5MB</p>
                        <Input
                          type="file"
                          accept="image/*"
                          className="cursor-pointer"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (file) handleIdUpload(file);
                          }}
                          data-testid="input-id-upload"
                        />
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <div className="bg-muted/50 p-4 rounded-lg text-sm text-muted-foreground">
                <p className="font-medium text-foreground mb-1">Account Verification</p>
                <p>Your account will need to be verified by an admin before you can apply for gigs. This usually takes 1-2 business days.</p>
              </div>

              <Button
                type="submit"
                className="w-full"
                disabled={registerMutation.isPending || !idDocumentUrl}
                data-testid="button-submit-signup"
              >
                {registerMutation.isPending ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Submitting...
                  </>
                ) : (
                  <>
                    <UserPlus className="w-4 h-4 mr-2" />
                    Create Account
                  </>
                )}
              </Button>

              <p className="text-center text-sm text-muted-foreground">
                Already have an account?{" "}
                <Link href="/gig-seeker-login" className="text-primary hover:underline" data-testid="link-login">
                  Log in here
                </Link>
              </p>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
