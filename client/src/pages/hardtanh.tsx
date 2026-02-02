import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/use-auth";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { 
  Shield, CheckCircle, XCircle, Clock, Search, MessageSquare, User, Building, 
  ExternalLink, LogIn, FileText, Briefcase, BarChart3, Users, AlertCircle,
  Eye, UserCheck, UserX, Flag, Ban, Trash2, MessageCircleWarning
} from "lucide-react";
import type { GigPosterProfile, GigSeekerProfile, Application, FlaggedMessage } from "@shared/schema";

interface RejectionData {
  id: string;
  type: "application" | "poster" | "seeker";
  name: string;
}

interface AdminStats {
  posters: {
    total: number;
    pending: number;
    verified: number;
    rejected: number;
    unverified: number;
  };
  seekers: {
    total: number;
    pending: number;
    verified: number;
    rejected: number;
    unverified: number;
    chatEnabled: number;
  };
  applications: {
    total: number;
    pending: number;
    approved: number;
    rejected: number;
  };
  jobs: {
    total: number;
    active: number;
    completed: number;
    closed: number;
  };
}

interface EnrichedApplication extends Application {
  jobTitle: string;
  jobCompany: string;
  rejectionReason?: string;
  rejectionResolution?: string;
}

function StatCard({ title, value, icon: Icon, description, variant = "default" }: { 
  title: string; 
  value: number; 
  icon: any; 
  description?: string;
  variant?: "default" | "pending" | "success" | "error";
}) {
  const variantClasses = {
    default: "bg-card",
    pending: "bg-amber-50 dark:bg-amber-950 border-amber-200 dark:border-amber-800",
    success: "bg-green-50 dark:bg-green-950 border-green-200 dark:border-green-800",
    error: "bg-red-50 dark:bg-red-950 border-red-200 dark:border-red-800",
  };

  return (
    <Card className={variantClasses[variant]}>
      <CardContent className="pt-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <p className="text-sm text-muted-foreground">{title}</p>
            <p className="text-2xl font-bold">{value}</p>
            {description && <p className="text-xs text-muted-foreground mt-1">{description}</p>}
          </div>
          <Icon className="h-8 w-8 text-muted-foreground/50" />
        </div>
      </CardContent>
    </Card>
  );
}

function VerificationBadge({ status }: { status: string }) {
  switch (status) {
    case "verified":
      return <Badge className="bg-green-600"><CheckCircle className="w-3 h-3 mr-1" />Verified</Badge>;
    case "rejected":
      return <Badge variant="destructive"><XCircle className="w-3 h-3 mr-1" />Rejected</Badge>;
    case "pending":
    case "pending_verification":
      return <Badge variant="secondary" className="bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-200"><Clock className="w-3 h-3 mr-1" />Pending</Badge>;
    case "approved":
      return <Badge className="bg-green-600"><CheckCircle className="w-3 h-3 mr-1" />Approved</Badge>;
    default:
      return <Badge variant="outline"><AlertCircle className="w-3 h-3 mr-1" />Unverified</Badge>;
  }
}

function ApplicationCard({ 
  application, 
  onVerify,
  onReject
}: { 
  application: EnrichedApplication; 
  onVerify: (id: string, status: string) => void;
  onReject: (id: string, name: string) => void;
}) {
  return (
    <Card className="mb-4" data-testid={`application-card-${application.id}`}>
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2">
            <FileText className="w-5 h-5 text-primary" />
            <div>
              <CardTitle className="text-lg">{application.fullName}</CardTitle>
              <CardDescription>{application.email}</CardDescription>
            </div>
          </div>
          <VerificationBadge status={application.status} />
        </div>
      </CardHeader>
      <CardContent>
        <div className="space-y-2 text-sm">
          <div className="p-2 bg-muted rounded">
            <p className="font-medium">{application.jobTitle}</p>
            <p className="text-muted-foreground">{application.jobCompany}</p>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div><span className="font-medium">Phone:</span> {application.phone}</div>
            <div><span className="font-medium">Position:</span> {application.position}</div>
            <div><span className="font-medium">ID Type:</span> {application.idDocumentType}</div>
            <div><span className="font-medium">Applied:</span> {new Date(application.applicationDate).toLocaleDateString()}</div>
          </div>
          {application.verificationResult && (
            <div className="mt-2 p-2 bg-muted rounded">
              <span className="font-medium">Verification Result:</span>
              <pre className="text-xs mt-1 overflow-auto">{JSON.stringify(application.verificationResult, null, 2)}</pre>
            </div>
          )}
          {application.status === "rejected" && (application.rejectionReason || application.rejectionResolution) && (
            <div className="mt-2 p-3 bg-red-50 dark:bg-red-950 border border-red-200 dark:border-red-800 rounded">
              <p className="font-medium text-red-700 dark:text-red-300 flex items-center gap-1">
                <XCircle className="w-4 h-4" /> Rejection Details
              </p>
              {application.rejectionReason && (
                <div className="mt-2">
                  <span className="font-medium">Reason:</span>
                  <p className="text-muted-foreground">{application.rejectionReason}</p>
                </div>
              )}
              {application.rejectionResolution && (
                <div className="mt-2">
                  <span className="font-medium">How to Resolve:</span>
                  <p className="text-muted-foreground">{application.rejectionResolution}</p>
                </div>
              )}
            </div>
          )}
        </div>
        
        <div className="flex gap-2 mt-4 flex-wrap">
          <Button
            size="sm"
            variant="default"
            onClick={() => onVerify(application.id, "approved")}
            disabled={application.status === "approved"}
            data-testid={`approve-application-${application.id}`}
          >
            <CheckCircle className="w-4 h-4 mr-1" /> 
            {application.status === "rejected" ? "Re-approve" : "Approve"}
          </Button>
          <Button
            size="sm"
            variant="destructive"
            onClick={() => onReject(application.id, application.fullName)}
            disabled={application.status === "rejected"}
            data-testid={`reject-application-${application.id}`}
          >
            <XCircle className="w-4 h-4 mr-1" /> Reject
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => onVerify(application.id, "pending_verification")}
            disabled={application.status === "pending_verification"}
            data-testid={`pending-application-${application.id}`}
          >
            <Clock className="w-4 h-4 mr-1" /> Set Pending
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

function GigPosterCard({ 
  profile, 
  onVerify, 
  onReject 
}: { 
  profile: GigPosterProfile; 
  onVerify: (id: string, status: string) => void;
  onReject: (id: string, name: string) => void;
}) {
  return (
    <Card className="mb-4" data-testid={`poster-card-${profile.id}`}>
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2">
            <Building className="w-5 h-5 text-primary" />
            <CardTitle className="text-lg">{profile.businessName}</CardTitle>
          </div>
          <VerificationBadge status={profile.verificationStatus} />
        </div>
        <CardDescription>{profile.contactEmail}</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="space-y-2 text-sm">
          {profile.businessDescription && (
            <p className="text-muted-foreground">{profile.businessDescription}</p>
          )}
          <div className="grid grid-cols-2 gap-2">
            <div><span className="font-medium">Phone:</span> {profile.contactPhone || "N/A"}</div>
            <div><span className="font-medium">Location:</span> {profile.location || "N/A"}</div>
          </div>
          {profile.ghCardNumber && (
            <div className="p-2 bg-muted rounded">
              <span className="font-medium">GH Card Number:</span> {profile.ghCardNumber}
            </div>
          )}
          {profile.ghCardImage && (
            <div className="mt-2">
              <span className="font-medium">GH Card Image:</span>
              <a href={profile.ghCardImage} target="_blank" rel="noopener noreferrer" className="ml-2 text-primary hover:underline inline-flex items-center gap-1">
                <Eye className="w-3 h-3" /> View Image <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          )}
          {profile.verificationStatus === "rejected" && (profile.rejectionReason || profile.rejectionResolution) && (
            <div className="mt-2 p-3 bg-red-50 dark:bg-red-950 border border-red-200 dark:border-red-800 rounded">
              <p className="font-medium text-red-700 dark:text-red-300 flex items-center gap-1">
                <XCircle className="w-4 h-4" /> Rejection Details
              </p>
              {profile.rejectionReason && (
                <div className="mt-2">
                  <span className="font-medium">Reason:</span>
                  <p className="text-muted-foreground">{profile.rejectionReason}</p>
                </div>
              )}
              {profile.rejectionResolution && (
                <div className="mt-2">
                  <span className="font-medium">How to Resolve:</span>
                  <p className="text-muted-foreground">{profile.rejectionResolution}</p>
                </div>
              )}
            </div>
          )}
          <div className="text-xs text-muted-foreground">
            Created: {new Date(profile.createdAt).toLocaleDateString()}
          </div>
        </div>
        
        <div className="flex gap-2 mt-4 flex-wrap">
          <Button
            size="sm"
            variant="default"
            onClick={() => onVerify(profile.id, "verified")}
            disabled={profile.verificationStatus === "verified"}
            data-testid={`approve-poster-${profile.id}`}
          >
            <UserCheck className="w-4 h-4 mr-1" /> 
            {profile.verificationStatus === "rejected" ? "Re-verify Account" : "Verify Account"}
          </Button>
          <Button
            size="sm"
            variant="destructive"
            onClick={() => onReject(profile.id, profile.businessName)}
            disabled={profile.verificationStatus === "rejected"}
            data-testid={`reject-poster-${profile.id}`}
          >
            <UserX className="w-4 h-4 mr-1" /> Reject
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => onVerify(profile.id, "pending")}
            disabled={profile.verificationStatus === "pending"}
            data-testid={`pending-poster-${profile.id}`}
          >
            <Clock className="w-4 h-4 mr-1" /> Set Pending
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

function GigSeekerCard({ 
  profile, 
  onVerify,
  onReject
}: { 
  profile: GigSeekerProfile; 
  onVerify: (id: string, status: string, canChat?: boolean) => void;
  onReject: (id: string, name: string) => void;
}) {
  return (
    <Card className="mb-4" data-testid={`seeker-card-${profile.id}`}>
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2">
            <User className="w-5 h-5 text-primary" />
            <CardTitle className="text-lg">{profile.fullName}</CardTitle>
          </div>
          <div className="flex gap-2 flex-wrap">
            <VerificationBadge status={profile.verificationStatus} />
            {profile.canChat === "true" && (
              <Badge className="bg-blue-600"><MessageSquare className="w-3 h-3 mr-1" />Chat Enabled</Badge>
            )}
          </div>
        </div>
        <CardDescription>{profile.email}</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="space-y-2 text-sm">
          <div className="grid grid-cols-2 gap-2">
            <div><span className="font-medium">Phone:</span> {profile.phone || "N/A"}</div>
            <div><span className="font-medium">Location:</span> {profile.location || "N/A"}</div>
          </div>
          {profile.idDocumentUrl && (
            <div className="mt-2">
              <span className="font-medium">ID Document ({profile.idDocumentType || "Unknown"}):</span>
              <a href={profile.idDocumentUrl} target="_blank" rel="noopener noreferrer" className="ml-2 text-primary hover:underline inline-flex items-center gap-1">
                <Eye className="w-3 h-3" /> View Document <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          )}
          {profile.verificationNotes && (
            <div className="mt-2 p-2 bg-muted rounded">
              <span className="font-medium">Notes:</span> {profile.verificationNotes}
            </div>
          )}
          {profile.verificationStatus === "rejected" && (profile.rejectionReason || profile.rejectionResolution) && (
            <div className="mt-2 p-3 bg-red-50 dark:bg-red-950 border border-red-200 dark:border-red-800 rounded">
              <p className="font-medium text-red-700 dark:text-red-300 flex items-center gap-1">
                <XCircle className="w-4 h-4" /> Rejection Details
              </p>
              {profile.rejectionReason && (
                <div className="mt-2">
                  <span className="font-medium">Reason:</span>
                  <p className="text-muted-foreground">{profile.rejectionReason}</p>
                </div>
              )}
              {profile.rejectionResolution && (
                <div className="mt-2">
                  <span className="font-medium">How to Resolve:</span>
                  <p className="text-muted-foreground">{profile.rejectionResolution}</p>
                </div>
              )}
            </div>
          )}
          <div className="text-xs text-muted-foreground">
            Created: {new Date(profile.createdAt).toLocaleDateString()}
          </div>
        </div>
        
        <div className="flex gap-2 mt-4 flex-wrap">
          <Button
            size="sm"
            variant="default"
            onClick={() => onVerify(profile.id, "verified", true)}
            disabled={profile.verificationStatus === "verified" && profile.canChat === "true"}
            data-testid={`approve-seeker-${profile.id}`}
          >
            <UserCheck className="w-4 h-4 mr-1" /> 
            {profile.verificationStatus === "rejected" ? "Re-verify + Enable Chat" : "Verify + Enable Chat"}
          </Button>
          <Button
            size="sm"
            variant="destructive"
            onClick={() => onReject(profile.id, profile.fullName)}
            disabled={profile.verificationStatus === "rejected"}
            data-testid={`reject-seeker-${profile.id}`}
          >
            <UserX className="w-4 h-4 mr-1" /> Reject
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => onVerify(profile.id, profile.verificationStatus === "rejected" ? "verified" : profile.verificationStatus, profile.canChat !== "true")}
            disabled={profile.verificationStatus === "rejected" && profile.canChat !== "true"}
            data-testid={`toggle-chat-${profile.id}`}
          >
            <MessageSquare className="w-4 h-4 mr-1" /> 
            {profile.canChat === "true" ? "Disable Chat" : "Enable Chat"}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

// Access code for second verification layer
const HARDTANH_ACCESS_CODE = "akwaaba2024";

export default function Hardtanh() {
  const { toast } = useToast();
  const { user, isLoading: authLoading, isAuthenticated } = useAuth();
  const [posterSearch, setPosterSearch] = useState("");
  const [seekerSearch, setSeekerSearch] = useState("");
  const [applicationSearch, setApplicationSearch] = useState("");
  const [posterStatusFilter, setPosterStatusFilter] = useState<string>("all");
  const [seekerStatusFilter, setSeekerStatusFilter] = useState<string>("all");
  const [applicationStatusFilter, setApplicationStatusFilter] = useState<string>("all");
  const [accessCode, setAccessCode] = useState("");
  const [isSecondVerified, setIsSecondVerified] = useState(false);
  const [codeError, setCodeError] = useState("");
  
  const [rejectionDialogOpen, setRejectionDialogOpen] = useState(false);
  const [rejectionTarget, setRejectionTarget] = useState<RejectionData | null>(null);
  const [rejectionReason, setRejectionReason] = useState("");
  const [rejectionResolution, setRejectionResolution] = useState("");
  const [flaggedSearch, setFlaggedSearch] = useState("");
  const [flaggedStatusFilter, setFlaggedStatusFilter] = useState<string>("all");

  const { data: isAdmin, isLoading: checkingAdmin } = useQuery<{ isAdmin: boolean }>({
    queryKey: ["/api/admin/check"],
    enabled: isAuthenticated,
  });

  const handleSecondVerification = () => {
    if (accessCode === HARDTANH_ACCESS_CODE) {
      setIsSecondVerified(true);
      setCodeError("");
      toast({ title: "Access Granted", description: "Welcome to Hardtanh Verification Portal" });
    } else {
      setCodeError("Invalid access code");
    }
  };

  const { data: stats, isLoading: loadingStats } = useQuery<AdminStats>({
    queryKey: ["/api/admin/stats"],
    enabled: isAdmin?.isAdmin === true && isSecondVerified,
  });

  const { data: gigPosters = [], isLoading: loadingPosters } = useQuery<GigPosterProfile[]>({
    queryKey: ["/api/admin/gig-posters"],
    enabled: isAdmin?.isAdmin === true && isSecondVerified,
  });

  const { data: gigSeekers = [], isLoading: loadingSeekers } = useQuery<GigSeekerProfile[]>({
    queryKey: ["/api/admin/gig-seekers"],
    enabled: isAdmin?.isAdmin === true && isSecondVerified,
  });

  const { data: applications = [], isLoading: loadingApplications } = useQuery<EnrichedApplication[]>({
    queryKey: ["/api/admin/applications"],
    enabled: isAdmin?.isAdmin === true && isSecondVerified,
  });

  const { data: flaggedMessages = [], isLoading: loadingFlagged } = useQuery<FlaggedMessage[]>({
    queryKey: ["/api/admin/flagged-messages"],
    enabled: isAdmin?.isAdmin === true && isSecondVerified,
  });

  const verifyPosterMutation = useMutation({
    mutationFn: async ({ id, verificationStatus, rejectionReason, rejectionResolution }: { 
      id: string; 
      verificationStatus: string;
      rejectionReason?: string;
      rejectionResolution?: string;
    }) => {
      return apiRequest("PATCH", `/api/admin/gig-posters/${id}/verify`, { 
        verificationStatus, 
        rejectionReason, 
        rejectionResolution 
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/gig-posters"] });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/stats"] });
      toast({ title: "Success", description: "Gig poster verification updated" });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to update verification", variant: "destructive" });
    },
  });

  const verifySeekerMutation = useMutation({
    mutationFn: async ({ id, verificationStatus, canChat, rejectionReason, rejectionResolution }: { 
      id: string; 
      verificationStatus: string; 
      canChat?: boolean;
      rejectionReason?: string;
      rejectionResolution?: string;
    }) => {
      return apiRequest("PATCH", `/api/admin/gig-seekers/${id}/verify`, { 
        verificationStatus, 
        canChat, 
        rejectionReason, 
        rejectionResolution 
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/gig-seekers"] });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/stats"] });
      toast({ title: "Success", description: "Gig seeker verification updated" });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to update verification", variant: "destructive" });
    },
  });

  const verifyApplicationMutation = useMutation({
    mutationFn: async ({ id, status, rejectionReason, rejectionResolution }: { 
      id: string; 
      status: string;
      rejectionReason?: string;
      rejectionResolution?: string;
    }) => {
      return apiRequest("PATCH", `/api/admin/applications/${id}/verify`, { 
        status, 
        rejectionReason, 
        rejectionResolution 
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/applications"] });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/stats"] });
      toast({ title: "Success", description: "Application status updated" });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to update application", variant: "destructive" });
    },
  });

  const reviewFlaggedMutation = useMutation({
    mutationFn: async ({ id, action }: { id: string; action: string }) => {
      return apiRequest("PATCH", `/api/admin/flagged-messages/${id}/review`, { action });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/flagged-messages"] });
      toast({ title: "Success", description: "Flagged message reviewed" });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to review flagged message", variant: "destructive" });
    },
  });

  const openRejectionDialog = (id: string, type: "application" | "poster" | "seeker", name: string) => {
    setRejectionTarget({ id, type, name });
    setRejectionReason("");
    setRejectionResolution("");
    setRejectionDialogOpen(true);
  };

  const handleConfirmRejection = () => {
    if (!rejectionTarget) return;
    
    if (rejectionTarget.type === "application") {
      verifyApplicationMutation.mutate({ 
        id: rejectionTarget.id, 
        status: "rejected",
        rejectionReason,
        rejectionResolution
      });
    } else if (rejectionTarget.type === "poster") {
      verifyPosterMutation.mutate({ 
        id: rejectionTarget.id, 
        verificationStatus: "rejected",
        rejectionReason,
        rejectionResolution
      });
    } else if (rejectionTarget.type === "seeker") {
      verifySeekerMutation.mutate({ 
        id: rejectionTarget.id, 
        verificationStatus: "rejected",
        rejectionReason,
        rejectionResolution
      });
    }
    
    setRejectionDialogOpen(false);
    setRejectionTarget(null);
    setRejectionReason("");
    setRejectionResolution("");
  };

  const handleVerifyPoster = (id: string, status: string) => {
    verifyPosterMutation.mutate({ id, verificationStatus: status });
  };

  const handleVerifySeeker = (id: string, status: string, canChat?: boolean) => {
    verifySeekerMutation.mutate({ id, verificationStatus: status, canChat });
  };

  const handleVerifyApplication = (id: string, status: string) => {
    verifyApplicationMutation.mutate({ id, status });
  };

  if (authLoading || checkingAdmin) {
    return (
      <div className="flex items-center justify-center min-h-[50vh]">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="container mx-auto px-4 py-8">
        <Card className="max-w-md mx-auto">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Shield className="w-6 h-6 text-primary" />
              Admin Login Required
            </CardTitle>
            <CardDescription>
              Hardtanh Verification Portal
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-muted-foreground">
              Please sign in with an authorized admin account to access the verification portal.
            </p>
            <Button 
              onClick={() => window.location.href = "/api/login"}
              className="w-full"
              data-testid="admin-login-button"
            >
              <LogIn className="w-4 h-4 mr-2" />
              Sign in as Admin
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (!isAdmin?.isAdmin) {
    return (
      <div className="container mx-auto px-4 py-8">
        <Card className="max-w-md mx-auto">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-destructive">
              <Shield className="w-6 h-6" />
              Access Denied
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-muted-foreground">
              You are signed in as <strong>{user?.email}</strong>, but this account does not have admin privileges.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Second verification layer - require access code
  if (!isSecondVerified) {
    return (
      <div className="container mx-auto px-4 py-8">
        <Card className="max-w-md mx-auto">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Shield className="w-6 h-6 text-primary" />
              Hardtanh Portal
            </CardTitle>
            <CardDescription>
              Secondary verification required for access
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Signed in as: <strong>{user?.email}</strong>
            </p>
            <div className="space-y-2">
              <Input
                type="password"
                placeholder="Enter access code"
                value={accessCode}
                onChange={(e) => {
                  setAccessCode(e.target.value);
                  setCodeError("");
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") handleSecondVerification();
                }}
                data-testid="input-access-code"
              />
              {codeError && (
                <p className="text-sm text-destructive">{codeError}</p>
              )}
            </div>
            <Button 
              onClick={handleSecondVerification}
              className="w-full"
              data-testid="button-verify-access"
            >
              Access Portal
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Filter functions
  const filteredPosters = gigPosters.filter(p => {
    const matchesSearch = p.businessName.toLowerCase().includes(posterSearch.toLowerCase()) ||
      p.contactEmail.toLowerCase().includes(posterSearch.toLowerCase());
    const matchesStatus = posterStatusFilter === "all" || p.verificationStatus === posterStatusFilter;
    return matchesSearch && matchesStatus;
  });

  const filteredSeekers = gigSeekers.filter(s => {
    const matchesSearch = s.fullName.toLowerCase().includes(seekerSearch.toLowerCase()) ||
      s.email.toLowerCase().includes(seekerSearch.toLowerCase());
    const matchesStatus = seekerStatusFilter === "all" || s.verificationStatus === seekerStatusFilter;
    return matchesSearch && matchesStatus;
  });

  const filteredApplications = applications.filter(a => {
    const matchesSearch = a.fullName.toLowerCase().includes(applicationSearch.toLowerCase()) ||
      a.email.toLowerCase().includes(applicationSearch.toLowerCase()) ||
      a.jobTitle.toLowerCase().includes(applicationSearch.toLowerCase());
    const matchesStatus = applicationStatusFilter === "all" || a.status === applicationStatusFilter;
    return matchesSearch && matchesStatus;
  });

  const filteredFlagged = flaggedMessages.filter(f => {
    const matchesSearch = f.senderName.toLowerCase().includes(flaggedSearch.toLowerCase()) ||
      f.content.toLowerCase().includes(flaggedSearch.toLowerCase()) ||
      f.flagReason.toLowerCase().includes(flaggedSearch.toLowerCase());
    const matchesStatus = flaggedStatusFilter === "all" || f.status === flaggedStatusFilter;
    return matchesSearch && matchesStatus;
  });

  const pendingFlaggedCount = flaggedMessages.filter(f => f.status === "pending").length;

  return (
    <div className="container mx-auto px-4 py-8">
      {/* Header */}
      <div className="flex items-center gap-3 mb-6">
        <Shield className="w-10 h-10 text-primary" />
        <div>
          <h1 className="text-2xl font-bold">Hardtanh Verification Portal</h1>
          <p className="text-muted-foreground">Manage account verifications and authorize user access</p>
        </div>
      </div>

      {/* Stats Overview */}
      {!loadingStats && stats && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
          <StatCard 
            title="Pending Posters" 
            value={stats.posters.pending} 
            icon={Building} 
            variant={stats.posters.pending > 0 ? "pending" : "default"}
          />
          <StatCard 
            title="Pending Seekers" 
            value={stats.seekers.pending} 
            icon={User}
            variant={stats.seekers.pending > 0 ? "pending" : "default"}
          />
          <StatCard 
            title="Pending Applications" 
            value={stats.applications.pending} 
            icon={FileText}
            variant={stats.applications.pending > 0 ? "pending" : "default"}
          />
          <StatCard 
            title="Active Jobs" 
            value={stats.jobs.active} 
            icon={Briefcase}
          />
        </div>
      )}

      {/* Detailed Stats */}
      {!loadingStats && stats && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm flex items-center gap-2">
                <Building className="w-4 h-4" /> Gig Posters
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-1 text-sm">
              <div className="flex justify-between"><span>Total:</span> <span className="font-medium">{stats.posters.total}</span></div>
              <div className="flex justify-between"><span>Verified:</span> <span className="font-medium text-green-600">{stats.posters.verified}</span></div>
              <div className="flex justify-between"><span>Pending:</span> <span className="font-medium text-amber-600">{stats.posters.pending}</span></div>
              <div className="flex justify-between"><span>Rejected:</span> <span className="font-medium text-red-600">{stats.posters.rejected}</span></div>
            </CardContent>
          </Card>
          
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm flex items-center gap-2">
                <User className="w-4 h-4" /> Gig Seekers
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-1 text-sm">
              <div className="flex justify-between"><span>Total:</span> <span className="font-medium">{stats.seekers.total}</span></div>
              <div className="flex justify-between"><span>Verified:</span> <span className="font-medium text-green-600">{stats.seekers.verified}</span></div>
              <div className="flex justify-between"><span>Chat Enabled:</span> <span className="font-medium text-blue-600">{stats.seekers.chatEnabled}</span></div>
              <div className="flex justify-between"><span>Pending:</span> <span className="font-medium text-amber-600">{stats.seekers.pending}</span></div>
            </CardContent>
          </Card>
          
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm flex items-center gap-2">
                <BarChart3 className="w-4 h-4" /> Applications
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-1 text-sm">
              <div className="flex justify-between"><span>Total:</span> <span className="font-medium">{stats.applications.total}</span></div>
              <div className="flex justify-between"><span>Approved:</span> <span className="font-medium text-green-600">{stats.applications.approved}</span></div>
              <div className="flex justify-between"><span>Pending:</span> <span className="font-medium text-amber-600">{stats.applications.pending}</span></div>
              <div className="flex justify-between"><span>Rejected:</span> <span className="font-medium text-red-600">{stats.applications.rejected}</span></div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Main Tabs */}
      <Tabs defaultValue="applications" className="w-full">
        <TabsList className="mb-4 flex flex-wrap gap-1" data-testid="admin-tabs">
          <TabsTrigger value="applications" data-testid="tab-applications" className="gap-2">
            <FileText className="w-4 h-4" />
            Applications ({applications.length})
          </TabsTrigger>
          <TabsTrigger value="posters" data-testid="tab-posters" className="gap-2">
            <Building className="w-4 h-4" />
            Gig Posters ({gigPosters.length})
          </TabsTrigger>
          <TabsTrigger value="seekers" data-testid="tab-seekers" className="gap-2">
            <User className="w-4 h-4" />
            Gig Seekers ({gigSeekers.length})
          </TabsTrigger>
          <TabsTrigger value="flagged" data-testid="tab-flagged" className="gap-2">
            <Flag className="w-4 h-4" />
            Flagged Messages
            {pendingFlaggedCount > 0 && (
              <Badge variant="destructive" className="ml-1">{pendingFlaggedCount}</Badge>
            )}
          </TabsTrigger>
        </TabsList>

        {/* Applications Tab */}
        <TabsContent value="applications">
          <div className="flex flex-col sm:flex-row gap-2 mb-4">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                placeholder="Search by name, email, or job title..."
                value={applicationSearch}
                onChange={(e) => setApplicationSearch(e.target.value)}
                className="pl-10"
                data-testid="search-applications"
              />
            </div>
            <Select value={applicationStatusFilter} onValueChange={setApplicationStatusFilter}>
              <SelectTrigger className="w-full sm:w-48" data-testid="filter-applications">
                <SelectValue placeholder="Filter by status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="pending_verification">Pending</SelectItem>
                <SelectItem value="approved">Approved</SelectItem>
                <SelectItem value="rejected">Rejected</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {loadingApplications ? (
            <div className="flex items-center justify-center py-8">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
            </div>
          ) : filteredApplications.length === 0 ? (
            <Card>
              <CardContent className="py-8 text-center text-muted-foreground">
                No applications found
              </CardContent>
            </Card>
          ) : (
            filteredApplications.map(application => (
              <ApplicationCard 
                key={application.id} 
                application={application} 
                onVerify={handleVerifyApplication}
                onReject={(id, name) => openRejectionDialog(id, "application", name)}
              />
            ))
          )}
        </TabsContent>

        {/* Gig Posters Tab */}
        <TabsContent value="posters">
          <div className="flex flex-col sm:flex-row gap-2 mb-4">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                placeholder="Search by business name or email..."
                value={posterSearch}
                onChange={(e) => setPosterSearch(e.target.value)}
                className="pl-10"
                data-testid="search-posters"
              />
            </div>
            <Select value={posterStatusFilter} onValueChange={setPosterStatusFilter}>
              <SelectTrigger className="w-full sm:w-48" data-testid="filter-posters">
                <SelectValue placeholder="Filter by status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="unverified">Unverified</SelectItem>
                <SelectItem value="pending">Pending</SelectItem>
                <SelectItem value="verified">Verified</SelectItem>
                <SelectItem value="rejected">Rejected</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {loadingPosters ? (
            <div className="flex items-center justify-center py-8">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
            </div>
          ) : filteredPosters.length === 0 ? (
            <Card>
              <CardContent className="py-8 text-center text-muted-foreground">
                No gig poster profiles found
              </CardContent>
            </Card>
          ) : (
            filteredPosters.map(profile => (
              <GigPosterCard 
                key={profile.id} 
                profile={profile} 
                onVerify={handleVerifyPoster}
                onReject={(id, name) => openRejectionDialog(id, "poster", name)}
              />
            ))
          )}
        </TabsContent>

        {/* Gig Seekers Tab */}
        <TabsContent value="seekers">
          <div className="flex flex-col sm:flex-row gap-2 mb-4">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                placeholder="Search by name or email..."
                value={seekerSearch}
                onChange={(e) => setSeekerSearch(e.target.value)}
                className="pl-10"
                data-testid="search-seekers"
              />
            </div>
            <Select value={seekerStatusFilter} onValueChange={setSeekerStatusFilter}>
              <SelectTrigger className="w-full sm:w-48" data-testid="filter-seekers">
                <SelectValue placeholder="Filter by status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="unverified">Unverified</SelectItem>
                <SelectItem value="pending">Pending</SelectItem>
                <SelectItem value="verified">Verified</SelectItem>
                <SelectItem value="rejected">Rejected</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {loadingSeekers ? (
            <div className="flex items-center justify-center py-8">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
            </div>
          ) : filteredSeekers.length === 0 ? (
            <Card>
              <CardContent className="py-8 text-center text-muted-foreground">
                No gig seeker profiles found
              </CardContent>
            </Card>
          ) : (
            filteredSeekers.map(profile => (
              <GigSeekerCard 
                key={profile.id} 
                profile={profile} 
                onVerify={handleVerifySeeker}
                onReject={(id, name) => openRejectionDialog(id, "seeker", name)}
              />
            ))
          )}
        </TabsContent>

        {/* Flagged Messages Tab */}
        <TabsContent value="flagged">
          <div className="flex flex-col sm:flex-row gap-2 mb-4">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                placeholder="Search by sender name, content, or reason..."
                value={flaggedSearch}
                onChange={(e) => setFlaggedSearch(e.target.value)}
                className="pl-10"
                data-testid="search-flagged"
              />
            </div>
            <Select value={flaggedStatusFilter} onValueChange={setFlaggedStatusFilter}>
              <SelectTrigger className="w-full sm:w-48" data-testid="filter-flagged">
                <SelectValue placeholder="Filter by status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="pending">Pending Review</SelectItem>
                <SelectItem value="reviewed">Reviewed</SelectItem>
                <SelectItem value="dismissed">Dismissed</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {loadingFlagged ? (
            <div className="flex items-center justify-center py-8">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
            </div>
          ) : filteredFlagged.length === 0 ? (
            <Card>
              <CardContent className="py-8 text-center text-muted-foreground">
                <Flag className="w-12 h-12 mx-auto mb-2 opacity-50" />
                <p>No flagged messages found</p>
                <p className="text-sm mt-1">Messages reported by users or detected by moderation will appear here</p>
              </CardContent>
            </Card>
          ) : (
            filteredFlagged.map(flagged => (
              <Card key={flagged.id} className="mb-3" data-testid={`flagged-message-${flagged.id}`}>
                <CardContent className="pt-4">
                  <div className="flex flex-col sm:flex-row justify-between gap-4">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-2">
                        <Badge 
                          variant={flagged.flagSeverity === "high" ? "destructive" : flagged.flagSeverity === "medium" ? "secondary" : "outline"}
                          className="capitalize"
                        >
                          {flagged.flagSeverity} severity
                        </Badge>
                        <Badge variant="outline" className="capitalize">
                          {flagged.flagReason.replace("_", " ")}
                        </Badge>
                        {flagged.status !== "pending" && (
                          <Badge variant={flagged.status === "dismissed" ? "secondary" : "default"}>
                            {flagged.status}
                          </Badge>
                        )}
                      </div>
                      <div className="flex items-center gap-2 text-sm text-muted-foreground mb-2">
                        {flagged.senderType === "poster" ? (
                          <Building className="w-4 h-4" />
                        ) : (
                          <User className="w-4 h-4" />
                        )}
                        <span className="font-medium">{flagged.senderName}</span>
                        <span>({flagged.senderType})</span>
                        <span className="mx-1">|</span>
                        <Clock className="w-3 h-3" />
                        <span>{flagged.createdAt ? new Date(flagged.createdAt).toLocaleString() : "Unknown date"}</span>
                      </div>
                      <div className="bg-muted p-3 rounded border-l-4 border-destructive mb-2">
                        <p className="text-sm font-medium mb-1">Original Message:</p>
                        <p className="text-sm">{flagged.content}</p>
                      </div>
                      {flagged.matchedTerms && (flagged.matchedTerms as string[]).length > 0 && (
                        <div className="flex flex-wrap gap-1 mb-2">
                          <span className="text-xs text-muted-foreground">Detected:</span>
                          {(flagged.matchedTerms as string[]).map((term: string, i: number) => (
                            <Badge key={i} variant="outline" className="text-xs text-destructive border-destructive/50">
                              {term}
                            </Badge>
                          ))}
                        </div>
                      )}
                      {flagged.reportedBy && (
                        <p className="text-xs text-muted-foreground">
                          Reported by user: {flagged.reportedBy}
                        </p>
                      )}
                      {flagged.actionTaken && (
                        <p className="text-xs text-muted-foreground mt-1">
                          Action taken: <span className="font-medium">{flagged.actionTaken.replace("_", " ")}</span>
                          {flagged.reviewedAt && ` on ${new Date(flagged.reviewedAt).toLocaleString()}`}
                        </p>
                      )}
                    </div>
                    {flagged.status === "pending" && (
                      <div className="flex flex-col gap-2 sm:items-end">
                        <div className="flex flex-wrap gap-2">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => reviewFlaggedMutation.mutate({ id: flagged.id, action: "dismiss" })}
                            disabled={reviewFlaggedMutation.isPending}
                            data-testid={`dismiss-${flagged.id}`}
                          >
                            <Eye className="w-4 h-4 mr-1" />
                            Dismiss
                          </Button>
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => reviewFlaggedMutation.mutate({ id: flagged.id, action: "warn" })}
                            disabled={reviewFlaggedMutation.isPending}
                            data-testid={`warn-${flagged.id}`}
                          >
                            <AlertCircle className="w-4 h-4 mr-1" />
                            Warn User
                          </Button>
                          <Button
                            size="sm"
                            variant="destructive"
                            onClick={() => reviewFlaggedMutation.mutate({ id: flagged.id, action: "ban_user" })}
                            disabled={reviewFlaggedMutation.isPending}
                            data-testid={`ban-${flagged.id}`}
                          >
                            <Ban className="w-4 h-4 mr-1" />
                            Ban Chat
                          </Button>
                          <Button
                            size="sm"
                            variant="destructive"
                            onClick={() => reviewFlaggedMutation.mutate({ id: flagged.id, action: "delete_message" })}
                            disabled={reviewFlaggedMutation.isPending}
                            data-testid={`delete-${flagged.id}`}
                          >
                            <Trash2 className="w-4 h-4 mr-1" />
                            Delete
                          </Button>
                        </div>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </TabsContent>
      </Tabs>

      <Dialog open={rejectionDialogOpen} onOpenChange={setRejectionDialogOpen}>
        <DialogContent className="sm:max-w-[500px]" data-testid="rejection-dialog">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-destructive">
              <XCircle className="w-5 h-5" />
              Reject {rejectionTarget?.type === "application" ? "Application" : rejectionTarget?.type === "poster" ? "Gig Poster" : "Gig Seeker"}
            </DialogTitle>
            <DialogDescription>
              Provide a reason for rejecting <strong>{rejectionTarget?.name}</strong> and how they can resolve the issue.
            </DialogDescription>
          </DialogHeader>
          
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="rejection-reason">Rejection Reason</Label>
              <Textarea
                id="rejection-reason"
                placeholder="Explain why this is being rejected..."
                value={rejectionReason}
                onChange={(e) => setRejectionReason(e.target.value)}
                className="min-h-[100px]"
                data-testid="rejection-reason-input"
              />
            </div>
            
            <div className="space-y-2">
              <Label htmlFor="rejection-resolution">How to Resolve</Label>
              <Textarea
                id="rejection-resolution"
                placeholder="Explain what the user needs to do to get approved..."
                value={rejectionResolution}
                onChange={(e) => setRejectionResolution(e.target.value)}
                className="min-h-[100px]"
                data-testid="rejection-resolution-input"
              />
            </div>

            <div className="p-3 bg-muted rounded">
              <p className="text-sm font-medium mb-2">Quick Templates:</p>
              <div className="flex flex-wrap gap-2">
                <Button 
                  size="sm" 
                  variant="outline"
                  onClick={() => {
                    setRejectionReason("ID document is unclear or unreadable");
                    setRejectionResolution("Please upload a clear, high-quality photo of your Ghana Card where all details are visible.");
                  }}
                  data-testid="template-unclear-id"
                >
                  Unclear ID
                </Button>
                <Button 
                  size="sm" 
                  variant="outline"
                  onClick={() => {
                    setRejectionReason("Ghana Card number does not match the uploaded document");
                    setRejectionResolution("Please ensure the Ghana Card number entered matches the one on your uploaded document.");
                  }}
                  data-testid="template-mismatched-id"
                >
                  Mismatched ID
                </Button>
                <Button 
                  size="sm" 
                  variant="outline"
                  onClick={() => {
                    setRejectionReason("Incomplete or missing information in the profile");
                    setRejectionResolution("Please complete all required fields in your profile including contact details and business description.");
                  }}
                  data-testid="template-incomplete-profile"
                >
                  Incomplete Profile
                </Button>
                <Button 
                  size="sm" 
                  variant="outline"
                  onClick={() => {
                    setRejectionReason("The provided information could not be verified");
                    setRejectionResolution("Please ensure all information is accurate and matches your official documents. Contact support if you need assistance.");
                  }}
                  data-testid="template-unverifiable"
                >
                  Unverifiable Info
                </Button>
              </div>
            </div>
          </div>
          
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setRejectionDialogOpen(false)}
              data-testid="cancel-rejection"
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={handleConfirmRejection}
              disabled={!rejectionReason.trim()}
              data-testid="confirm-rejection"
            >
              <XCircle className="w-4 h-4 mr-1" />
              Confirm Rejection
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
