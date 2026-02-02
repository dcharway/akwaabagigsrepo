import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Link } from "wouter";
import {
  Building2,
  Briefcase,
  Shield,
  CheckCircle,
  ArrowLeft,
  Users,
  FileCheck,
  Sparkles
} from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { useEffect } from "react";
import { useLocation } from "wouter";

export default function EmployerLoginPage() {
  const { isAuthenticated, isLoading } = useAuth();
  const [, setLocation] = useLocation();

  useEffect(() => {
    if (isAuthenticated && !isLoading) {
      setLocation("/dashboard");
    }
  }, [isAuthenticated, isLoading, setLocation]);

  return (
    <div className="min-h-screen bg-gradient-to-br from-primary/5 via-background to-accent/10">
      <header className="border-b bg-background/95 backdrop-blur">
        <div className="container mx-auto px-4 h-16 flex items-center">
          <Link href="/">
            <Button variant="ghost" size="sm" className="gap-2">
              <ArrowLeft className="h-4 w-4" />
              Back to Jobs
            </Button>
          </Link>
        </div>
      </header>

      <div className="container mx-auto px-4 py-12 max-w-4xl">
        <div className="text-center mb-8">
          <div className="inline-flex items-center gap-2 bg-primary/10 text-primary px-4 py-2 rounded-full text-sm font-medium mb-4">
            <Building2 className="h-4 w-4" />
            Employer Portal
          </div>
          <h1 className="text-3xl md:text-4xl font-bold mb-3">
            Post Your Gig on Akwaaba Gigs
          </h1>
          <p className="text-muted-foreground max-w-xl mx-auto">
            Login to post job opportunities and connect with verified professionals across Ghana.
          </p>
        </div>

        <div className="grid md:grid-cols-2 gap-6">
          <Card className="border-2 border-primary/20">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Sparkles className="h-5 w-5 text-primary" />
                Employer Login
              </CardTitle>
              <CardDescription>
                Sign in with your Replit account to access employer features
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-3">
                <div className="flex items-start gap-3 p-3 bg-muted/50 rounded-lg">
                  <CheckCircle className="h-5 w-5 text-green-600 flex-shrink-0 mt-0.5" />
                  <div>
                    <p className="font-medium text-sm">Post Unlimited Gigs</p>
                    <p className="text-xs text-muted-foreground">Create job listings with images and offer amounts</p>
                  </div>
                </div>
                <div className="flex items-start gap-3 p-3 bg-muted/50 rounded-lg">
                  <Shield className="h-5 w-5 text-blue-600 flex-shrink-0 mt-0.5" />
                  <div>
                    <p className="font-medium text-sm">Verified Business Profile</p>
                    <p className="text-xs text-muted-foreground">Upload your Ghana Card for trusted employer badge</p>
                  </div>
                </div>
                <div className="flex items-start gap-3 p-3 bg-muted/50 rounded-lg">
                  <Users className="h-5 w-5 text-purple-600 flex-shrink-0 mt-0.5" />
                  <div>
                    <p className="font-medium text-sm">Access Verified Candidates</p>
                    <p className="text-xs text-muted-foreground">Review applications from ID-verified professionals</p>
                  </div>
                </div>
              </div>

              <Button className="w-full" size="lg" asChild data-testid="button-login">
                <a href="/api/login">
                  <Building2 className="h-4 w-4 mr-2" />
                  Continue to Sign In
                </a>
              </Button>

              <div className="text-center space-y-2">
                <p className="text-xs text-muted-foreground">
                  Sign in with Google, GitHub, Apple, or email
                </p>
                <div className="flex justify-center gap-3 text-muted-foreground">
                  <svg className="h-5 w-5" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                    <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                    <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
                    <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
                  </svg>
                  <svg className="h-5 w-5" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M12 0c-6.626 0-12 5.373-12 12 0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23.957-.266 1.983-.399 3.003-.404 1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576 4.765-1.589 8.199-6.086 8.199-11.386 0-6.627-5.373-12-12-12z"/>
                  </svg>
                  <svg className="h-5 w-5" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M12.152 6.896c-.948 0-2.415-1.078-3.96-1.04-2.04.027-3.91 1.183-4.961 3.014-2.117 3.675-.546 9.103 1.519 12.09 1.013 1.454 2.208 3.09 3.792 3.039 1.52-.065 2.09-.987 3.935-.987 1.831 0 2.35.987 3.96.948 1.637-.026 2.676-1.48 3.676-2.948 1.156-1.688 1.636-3.325 1.662-3.415-.039-.013-3.182-1.221-3.22-4.857-.026-3.04 2.48-4.494 2.597-4.559-1.429-2.09-3.623-2.324-4.39-2.376-2-.156-3.675 1.09-4.61 1.09zM15.53 3.83c.843-1.012 1.4-2.427 1.245-3.83-1.207.052-2.662.805-3.532 1.818-.78.896-1.454 2.338-1.273 3.714 1.338.104 2.715-.688 3.559-1.701"/>
                  </svg>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Briefcase className="h-5 w-5 text-muted-foreground" />
                Looking for a Job?
              </CardTitle>
              <CardDescription>
                You don't need to login to apply for jobs
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="p-4 bg-green-50 dark:bg-green-950/30 rounded-lg border border-green-200 dark:border-green-800">
                <div className="flex items-center gap-2 mb-2">
                  <FileCheck className="h-5 w-5 text-green-600" />
                  <span className="font-medium text-green-700 dark:text-green-400">No Account Required</span>
                </div>
                <p className="text-sm text-green-600/80 dark:text-green-400/80">
                  Job seekers can browse and apply for gigs without creating an account. Simply find a job and submit your application!
                </p>
              </div>

              <div className="space-y-2">
                <h4 className="font-medium text-sm">How to Apply:</h4>
                <ol className="space-y-2 text-sm text-muted-foreground">
                  <li className="flex items-start gap-2">
                    <Badge variant="outline" className="h-5 w-5 flex items-center justify-center p-0 text-xs">1</Badge>
                    <span>Browse available gigs on the homepage</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <Badge variant="outline" className="h-5 w-5 flex items-center justify-center p-0 text-xs">2</Badge>
                    <span>Click on a job to view details</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <Badge variant="outline" className="h-5 w-5 flex items-center justify-center p-0 text-xs">3</Badge>
                    <span>Fill out the application form with your info</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <Badge variant="outline" className="h-5 w-5 flex items-center justify-center p-0 text-xs">4</Badge>
                    <span>Upload your ID and submit</span>
                  </li>
                </ol>
              </div>

              <Link href="/">
                <Button variant="outline" className="w-full" data-testid="button-browse-jobs">
                  <Briefcase className="h-4 w-4 mr-2" />
                  Browse Available Gigs
                </Button>
              </Link>
            </CardContent>
          </Card>
        </div>

        <div className="mt-8 text-center">
          <p className="text-sm text-muted-foreground">
            Need help? <Link href="/track" className="text-primary hover:underline">Track your existing application</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
