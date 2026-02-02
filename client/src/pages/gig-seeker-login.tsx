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
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { LogIn, ArrowLeft, Loader2, Mail, CheckCircle, XCircle, Clock, AlertCircle } from "lucide-react";
import { Link } from "wouter";
import type { GigSeekerProfile } from "@shared/schema";

const loginSchema = z.object({
  email: z.string().email("Valid email is required"),
});

type LoginFormData = z.infer<typeof loginSchema>;

export default function GigSeekerLogin() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const [profile, setProfile] = useState<GigSeekerProfile | null>(null);
  const [notFound, setNotFound] = useState(false);

  const form = useForm<LoginFormData>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: "",
    },
  });

  const loginMutation = useMutation({
    mutationFn: async (data: LoginFormData) => {
      const response = await fetch(`/api/gig-seeker-profile/${encodeURIComponent(data.email)}`);
      if (response.status === 404) {
        throw new Error("NOT_FOUND");
      }
      if (!response.ok) {
        throw new Error("Failed to look up account");
      }
      return response.json() as Promise<GigSeekerProfile>;
    },
    onSuccess: (data) => {
      setNotFound(false);
      setProfile(data);
      
      if (data.verificationStatus === "verified") {
        localStorage.setItem("gigSeekerEmail", data.email);
        localStorage.setItem("gigSeekerName", data.fullName);
        toast({
          title: "Welcome back!",
          description: "You are now logged in.",
        });
      }
    },
    onError: (error: Error) => {
      if (error.message === "NOT_FOUND") {
        setNotFound(true);
        setProfile(null);
      } else {
        toast({
          title: "Login failed",
          description: error.message,
          variant: "destructive",
        });
      }
    },
  });

  const onSubmit = async (data: LoginFormData) => {
    loginMutation.mutate(data);
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case "verified":
        return <CheckCircle className="w-6 h-6 text-green-500" />;
      case "pending":
        return <Clock className="w-6 h-6 text-yellow-500" />;
      case "rejected":
        return <XCircle className="w-6 h-6 text-red-500" />;
      default:
        return <AlertCircle className="w-6 h-6 text-muted-foreground" />;
    }
  };

  const getStatusMessage = (status: string) => {
    switch (status) {
      case "verified":
        return {
          title: "Account Verified",
          description: "Your account is verified. You can now browse and apply for gigs.",
          color: "bg-green-50 dark:bg-green-900/20 border-green-200 dark:border-green-800",
        };
      case "pending":
        return {
          title: "Pending Verification",
          description: "Your account is being reviewed by our admin team. You'll receive an email once approved.",
          color: "bg-yellow-50 dark:bg-yellow-900/20 border-yellow-200 dark:border-yellow-800",
        };
      case "rejected":
        return {
          title: "Verification Rejected",
          description: "Unfortunately, your account verification was not approved.",
          color: "bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-800",
        };
      default:
        return {
          title: "Not Verified",
          description: "Your account hasn't been submitted for verification yet.",
          color: "bg-muted border-muted-foreground/20",
        };
    }
  };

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
                <LogIn className="w-6 h-6 text-primary" />
              </div>
              <div>
                <CardTitle>Gig Seeker Login</CardTitle>
                <CardDescription>Enter your email to access your account</CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-6">
            {!profile && !notFound && (
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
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

                <Button
                  type="submit"
                  className="w-full"
                  disabled={loginMutation.isPending}
                  data-testid="button-login"
                >
                  {loginMutation.isPending ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      Checking...
                    </>
                  ) : (
                    <>
                      <LogIn className="w-4 h-4 mr-2" />
                      Log In
                    </>
                  )}
                </Button>

                <p className="text-center text-sm text-muted-foreground">
                  Don't have an account?{" "}
                  <Link href="/gig-seeker-signup" className="text-primary hover:underline" data-testid="link-signup">
                    Sign up here
                  </Link>
                </p>
              </form>
            )}

            {notFound && (
              <div className="text-center space-y-4">
                <div className="w-16 h-16 mx-auto bg-muted rounded-full flex items-center justify-center">
                  <AlertCircle className="w-8 h-8 text-muted-foreground" />
                </div>
                <div>
                  <h3 className="font-semibold text-lg">Account Not Found</h3>
                  <p className="text-muted-foreground text-sm mt-1">
                    We couldn't find an account with that email address.
                  </p>
                </div>
                <div className="flex flex-col gap-2">
                  <Button asChild data-testid="button-create-account">
                    <Link href="/gig-seeker-signup">Create an Account</Link>
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => {
                      setNotFound(false);
                      form.reset();
                    }}
                    data-testid="button-try-again"
                  >
                    Try Another Email
                  </Button>
                </div>
              </div>
            )}

            {profile && (
              <div className="space-y-4">
                <div className="text-center">
                  <div className="w-16 h-16 mx-auto bg-muted rounded-full flex items-center justify-center mb-3">
                    {getStatusIcon(profile.verificationStatus)}
                  </div>
                  <h3 className="font-semibold text-lg">{profile.fullName}</h3>
                  <p className="text-muted-foreground text-sm">{profile.email}</p>
                </div>

                <div className={`p-4 rounded-lg border ${getStatusMessage(profile.verificationStatus).color}`}>
                  <h4 className="font-medium">{getStatusMessage(profile.verificationStatus).title}</h4>
                  <p className="text-sm mt-1 opacity-80">
                    {getStatusMessage(profile.verificationStatus).description}
                  </p>
                </div>

                {profile.verificationStatus === "rejected" && profile.rejectionReason && (
                  <div className="bg-muted p-4 rounded-lg">
                    <h4 className="font-medium text-sm">Rejection Reason:</h4>
                    <p className="text-sm text-muted-foreground mt-1">{profile.rejectionReason}</p>
                    {profile.rejectionResolution && (
                      <>
                        <h4 className="font-medium text-sm mt-3">How to Resolve:</h4>
                        <p className="text-sm text-muted-foreground mt-1">{profile.rejectionResolution}</p>
                      </>
                    )}
                  </div>
                )}

                {profile.verificationStatus === "verified" && (
                  <div className="flex flex-col gap-2">
                    <Button 
                      onClick={() => window.location.href = "/api/login"}
                      data-testid="button-sign-in-full"
                    >
                      Sign In for Full Access
                    </Button>
                    <p className="text-xs text-muted-foreground text-center mb-2">
                      Sign in to access chat, apply for gigs, and post your own gigs
                    </p>
                    <Button variant="outline" asChild data-testid="button-browse-gigs">
                      <Link href="/">Browse Available Gigs</Link>
                    </Button>
                    <Button variant="outline" asChild data-testid="button-post-gig">
                      <Link href="/post-gig">Post a Gig</Link>
                    </Button>
                    <Button variant="outline" asChild data-testid="button-view-profile">
                      <Link href={`/gig-seeker?email=${encodeURIComponent(profile.email)}`}>
                        View My Profile
                      </Link>
                    </Button>
                    {profile.canChat === "true" && (
                      <Button variant="outline" asChild data-testid="button-messages">
                        <Link href="/chat">My Messages</Link>
                      </Button>
                    )}
                  </div>
                )}

                {profile.verificationStatus !== "verified" && (
                  <div className="flex flex-col gap-2">
                    <Button variant="outline" asChild data-testid="button-track-status">
                      <Link href="/track">Track Application Status</Link>
                    </Button>
                    <Button
                      variant="ghost"
                      onClick={() => {
                        setProfile(null);
                        form.reset();
                      }}
                      data-testid="button-try-different-email"
                    >
                      Try Different Email
                    </Button>
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
