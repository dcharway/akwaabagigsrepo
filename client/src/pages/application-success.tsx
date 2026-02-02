import { Link } from "wouter";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { 
  CheckCircle, 
  Mail, 
  Clock, 
  Shield, 
  Home,
  FileSearch,
  MessageSquare
} from "lucide-react";

export default function ApplicationSuccessPage() {
  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <div className="max-w-lg w-full space-y-6">
        {/* Success Card */}
        <Card className="text-center" data-testid="card-application-success">
          <CardContent className="pt-8 pb-6 px-6 space-y-6">
            {/* Success Icon */}
            <div className="mx-auto w-20 h-20 rounded-full bg-primary/10 flex items-center justify-center">
              <CheckCircle className="h-10 w-10 text-primary" />
            </div>

            {/* Title */}
            <div className="space-y-2">
              <h1 className="text-2xl font-bold" data-testid="text-success-title">
                Application Submitted!
              </h1>
              <p className="text-muted-foreground">
                Thank you for your application. Your documents are now being verified.
              </p>
            </div>

            {/* Status Timeline */}
            <div className="text-left space-y-4 py-4">
              <div className="flex items-start gap-4">
                <div className="flex-shrink-0 w-8 h-8 rounded-full bg-primary flex items-center justify-center">
                  <CheckCircle className="h-4 w-4 text-primary-foreground" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-sm">Application Received</p>
                  <p className="text-xs text-muted-foreground">Your information has been securely submitted</p>
                </div>
              </div>

              <div className="flex items-start gap-4">
                <div className="flex-shrink-0 w-8 h-8 rounded-full bg-primary/20 flex items-center justify-center animate-pulse">
                  <Shield className="h-4 w-4 text-primary" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-sm">ID Verification In Progress</p>
                  <p className="text-xs text-muted-foreground">AI-powered verification is analyzing your documents</p>
                </div>
              </div>

              <div className="flex items-start gap-4 opacity-50">
                <div className="flex-shrink-0 w-8 h-8 rounded-full bg-muted flex items-center justify-center">
                  <FileSearch className="h-4 w-4 text-muted-foreground" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-sm">Review & Decision</p>
                  <p className="text-xs text-muted-foreground">Your application will be reviewed by the employer</p>
                </div>
              </div>
            </div>

            {/* Info Boxes */}
            <div className="grid gap-3">
              <div className="flex items-center gap-3 p-3 rounded-lg bg-muted/50 text-left">
                <Mail className="h-5 w-5 text-primary flex-shrink-0" />
                <div className="min-w-0">
                  <p className="text-sm font-medium">Check Your Email</p>
                  <p className="text-xs text-muted-foreground">We'll send verification updates to your email</p>
                </div>
              </div>

              <div className="flex items-center gap-3 p-3 rounded-lg bg-muted/50 text-left">
                <Clock className="h-5 w-5 text-primary flex-shrink-0" />
                <div className="min-w-0">
                  <p className="text-sm font-medium">Response Time</p>
                  <p className="text-xs text-muted-foreground">Expect a response within 24 hours</p>
                </div>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex flex-col gap-3 pt-2">
              <Link href="/">
                <Button className="w-full" data-testid="button-back-home">
                  <Home className="mr-2 h-4 w-4" />
                  Back to Home
                </Button>
              </Link>
              <Link href="/track">
                <Button variant="outline" className="w-full" data-testid="button-track-application">
                  <FileSearch className="mr-2 h-4 w-4" />
                  Track Application Status
                </Button>
              </Link>
              <Link href="/chat">
                <Button variant="outline" className="w-full" data-testid="button-open-chat">
                  <MessageSquare className="mr-2 h-4 w-4" />
                  Chat with Gig Poster
                </Button>
              </Link>
            </div>
          </CardContent>
        </Card>

        {/* Security Note */}
        <p className="text-center text-xs text-muted-foreground">
          Your data is protected with enterprise-grade encryption. 
          We never share your information without consent.
        </p>
      </div>
    </div>
  );
}