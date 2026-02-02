import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "wouter";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { StatusBadge } from "@/components/status-badge";
import { 
  Search, 
  ArrowLeft, 
  Mail, 
  Phone, 
  Calendar, 
  FileText,
  Shield,
  Building2,
  CheckCircle,
  Clock,
  XCircle,
  AlertCircle
} from "lucide-react";
import type { Application } from "@shared/schema";

function ApplicationResult({ application }: { application: Application }) {
  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString("en-US", {
      year: "numeric",
      month: "long",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const getStatusDetails = () => {
    switch (application.status) {
      case "approved":
        return {
          icon: CheckCircle,
          title: "Verified & Approved",
          description: "Your ID has been verified and your application has been approved.",
          color: "text-green-600 dark:text-green-400",
          bgColor: "bg-green-500/10",
        };
      case "rejected":
        return {
          icon: XCircle,
          title: "Verification Failed",
          description: application.verificationResult?.reasoning || "Unfortunately, we were unable to verify your ID document.",
          color: "text-destructive",
          bgColor: "bg-destructive/10",
        };
      default:
        return {
          icon: Clock,
          title: "Verification In Progress",
          description: "Your documents are being reviewed. You'll receive an email notification within 24 hours.",
          color: "text-yellow-600 dark:text-yellow-400",
          bgColor: "bg-yellow-500/10",
        };
    }
  };

  const statusDetails = getStatusDetails();
  const StatusIcon = statusDetails.icon;

  return (
    <Card data-testid="card-track-result">
      <CardHeader className="pb-4">
        <div className="flex items-start justify-between gap-3 flex-wrap">
          <div className="space-y-1">
            <CardTitle className="text-lg">{application.fullName}</CardTitle>
            <CardDescription className="flex items-center gap-2">
              <Building2 className="h-3.5 w-3.5" />
              {application.position}
            </CardDescription>
          </div>
          <StatusBadge status={application.status} />
        </div>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Status Banner */}
        <div className={`p-4 rounded-lg ${statusDetails.bgColor}`}>
          <div className="flex items-start gap-3">
            <StatusIcon className={`h-5 w-5 flex-shrink-0 mt-0.5 ${statusDetails.color}`} />
            <div>
              <h4 className={`font-medium ${statusDetails.color}`}>{statusDetails.title}</h4>
              <p className="text-sm text-muted-foreground mt-1">{statusDetails.description}</p>
            </div>
          </div>
        </div>

        {/* Application Details */}
        <div className="grid sm:grid-cols-2 gap-4 text-sm">
          <div className="flex items-center gap-3 p-3 rounded-lg bg-muted/50">
            <Mail className="h-4 w-4 text-muted-foreground" />
            <div>
              <p className="text-muted-foreground text-xs">Email</p>
              <p className="font-medium">{application.email}</p>
            </div>
          </div>
          <div className="flex items-center gap-3 p-3 rounded-lg bg-muted/50">
            <Phone className="h-4 w-4 text-muted-foreground" />
            <div>
              <p className="text-muted-foreground text-xs">Phone</p>
              <p className="font-medium">{application.phone}</p>
            </div>
          </div>
          <div className="flex items-center gap-3 p-3 rounded-lg bg-muted/50">
            <Calendar className="h-4 w-4 text-muted-foreground" />
            <div>
              <p className="text-muted-foreground text-xs">Submitted</p>
              <p className="font-medium">{formatDate(application.applicationDate)}</p>
            </div>
          </div>
          <div className="flex items-center gap-3 p-3 rounded-lg bg-muted/50">
            <FileText className="h-4 w-4 text-muted-foreground" />
            <div>
              <p className="text-muted-foreground text-xs">Documents</p>
              <p className="font-medium">2 files uploaded</p>
            </div>
          </div>
        </div>

        {/* Verification Details */}
        {application.verificationResult && application.status !== "pending_verification" && (
          <div className="space-y-3 pt-4 border-t">
            <h4 className="text-sm font-medium flex items-center gap-2">
              <Shield className="h-4 w-4" />
              Verification Details
            </h4>
            <div className="grid sm:grid-cols-2 gap-3 text-sm">
              {application.verificationResult.documentType && (
                <div>
                  <p className="text-muted-foreground text-xs">Document Type</p>
                  <p className="font-medium">{application.verificationResult.documentType}</p>
                </div>
              )}
              {application.verificationResult.extractedName && (
                <div>
                  <p className="text-muted-foreground text-xs">Name on Document</p>
                  <p className="font-medium">{application.verificationResult.extractedName}</p>
                </div>
              )}
              {application.verificationResult.nameMatch !== undefined && (
                <div>
                  <p className="text-muted-foreground text-xs">Name Match</p>
                  <p className={`font-medium ${application.verificationResult.nameMatch ? 'text-green-600' : 'text-destructive'}`}>
                    {application.verificationResult.nameMatch ? 'Matched' : 'Did not match'}
                  </p>
                </div>
              )}
              {application.verificationResult.confidenceScore !== undefined && (
                <div>
                  <p className="text-muted-foreground text-xs">Confidence Score</p>
                  <p className="font-medium">{application.verificationResult.confidenceScore}%</p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Next Steps */}
        {application.status === "approved" && (
          <div className="p-4 rounded-lg border border-primary/20 bg-primary/5">
            <h4 className="font-medium flex items-center gap-2 mb-2">
              <CheckCircle className="h-4 w-4 text-primary" />
              Next Steps
            </h4>
            <ul className="text-sm text-muted-foreground space-y-1">
              <li>• Check your email for further instructions</li>
              <li>• The employer will contact you soon</li>
              <li>• Complete your profile to stand out</li>
            </ul>
          </div>
        )}

        {application.status === "rejected" && (
          <div className="p-4 rounded-lg border border-destructive/20 bg-destructive/5">
            <h4 className="font-medium flex items-center gap-2 mb-2">
              <AlertCircle className="h-4 w-4 text-destructive" />
              Application Rejected
            </h4>
            {application.rejectionReason && (
              <div className="mb-3">
                <p className="text-sm font-medium">Reason:</p>
                <p className="text-sm text-muted-foreground">{application.rejectionReason}</p>
              </div>
            )}
            {application.rejectionResolution && (
              <div className="mb-3">
                <p className="text-sm font-medium">How to Resolve:</p>
                <p className="text-sm text-muted-foreground">{application.rejectionResolution}</p>
              </div>
            )}
            {!application.rejectionReason && !application.rejectionResolution && (
              <p className="text-sm text-muted-foreground">
                If you believe this is an error, please contact support with a clearer 
                copy of your ID document. Make sure the document is not expired and 
                all information is clearly visible.
              </p>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export default function TrackPage() {
  const [email, setEmail] = useState("");
  const [searchedEmail, setSearchedEmail] = useState("");

  const { data: applications, isLoading, error } = useQuery<Application[]>({
    queryKey: ["/api/applications", searchedEmail],
    queryFn: async () => {
      const res = await fetch(`/api/applications?email=${encodeURIComponent(searchedEmail)}`);
      if (!res.ok) throw new Error("Failed to fetch applications");
      return res.json();
    },
    enabled: !!searchedEmail,
  });

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (email.trim()) {
      setSearchedEmail(email.trim());
    }
  };

  // Backend already filters by email, so just use the results directly
  const matchingApplications = applications || [];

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

      <div className="container mx-auto px-4 py-8 max-w-2xl">
        {/* Search Card */}
        <Card className="mb-8">
          <CardHeader className="text-center pb-4">
            <div className="mx-auto w-14 h-14 rounded-full bg-primary/10 flex items-center justify-center mb-4">
              <Search className="h-6 w-6 text-primary" />
            </div>
            <CardTitle>Track Your Application</CardTitle>
            <CardDescription>
              Enter your email address to check the status of your application
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSearch} className="flex gap-3">
              <Input
                type="email"
                placeholder="Enter your email address"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="flex-1"
                data-testid="input-track-email"
              />
              <Button type="submit" disabled={!email.trim()} data-testid="button-track-search">
                <Search className="h-4 w-4 mr-2" />
                Search
              </Button>
            </form>
          </CardContent>
        </Card>

        {/* Results */}
        {searchedEmail && (
          <div className="space-y-4">
            {isLoading ? (
              <Card>
                <CardContent className="p-6">
                  <div className="space-y-4">
                    <Skeleton className="h-6 w-1/2" />
                    <Skeleton className="h-4 w-3/4" />
                    <Skeleton className="h-24 w-full" />
                  </div>
                </CardContent>
              </Card>
            ) : error ? (
              <Card className="p-8 text-center">
                <AlertCircle className="h-10 w-10 mx-auto text-destructive mb-4" />
                <h3 className="font-semibold mb-2">Error Loading Results</h3>
                <p className="text-sm text-muted-foreground">
                  Please try again later or contact support.
                </p>
              </Card>
            ) : matchingApplications.length === 0 ? (
              <Card className="p-8 text-center">
                <Mail className="h-10 w-10 mx-auto text-muted-foreground/50 mb-4" />
                <h3 className="font-semibold mb-2">No Applications Found</h3>
                <p className="text-sm text-muted-foreground mb-4">
                  We couldn't find any applications with this email address.
                </p>
                <Link href="/">
                  <Button variant="outline">Browse Job Listings</Button>
                </Link>
              </Card>
            ) : (
              <div className="space-y-4">
                <p className="text-sm text-muted-foreground">
                  Found {matchingApplications.length} application{matchingApplications.length !== 1 ? 's' : ''}
                </p>
                {matchingApplications.map(application => (
                  <ApplicationResult key={application.id} application={application} />
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}