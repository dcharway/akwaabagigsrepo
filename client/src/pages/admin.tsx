import { useQuery, useMutation } from "@tanstack/react-query";
import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScrollArea } from "@/components/ui/scroll-area";
import { StatusBadge } from "@/components/status-badge";
import { ThemeToggle } from "@/components/theme-toggle";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { 
  Briefcase, 
  Users, 
  FileCheck, 
  FileX, 
  Clock, 
  Search,
  RefreshCw,
  Eye,
  CheckCircle,
  XCircle,
  Mail,
  Phone,
  FileText,
  Shield,
  Building2,
  Plus,
  Bell,
  TrendingUp,
  ArrowUpRight,
  Calendar
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { Job, Application } from "@shared/schema";
import { Link } from "wouter";

function StatCard({ 
  title, 
  value, 
  icon: Icon, 
  trend, 
  color = "primary" 
}: { 
  title: string; 
  value: number | string; 
  icon: typeof Briefcase; 
  trend?: string;
  color?: "primary" | "success" | "warning" | "destructive";
}) {
  const colorClasses = {
    primary: "bg-primary/10 text-primary",
    success: "bg-green-500/10 text-green-600 dark:text-green-400",
    warning: "bg-yellow-500/10 text-yellow-600 dark:text-yellow-400",
    destructive: "bg-destructive/10 text-destructive",
  };

  return (
    <Card className="hover-elevate">
      <CardContent className="p-6">
        <div className="flex items-start justify-between">
          <div className="space-y-1">
            <p className="text-sm text-muted-foreground">{title}</p>
            <p className="text-2xl font-bold">{value}</p>
            {trend && (
              <p className="text-xs text-muted-foreground flex items-center gap-1">
                <TrendingUp className="h-3 w-3" />
                {trend}
              </p>
            )}
          </div>
          <div className={`p-3 rounded-lg ${colorClasses[color]}`}>
            <Icon className="h-5 w-5" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function ApplicationCard({ 
  application, 
  onVerify 
}: { 
  application: Application;
  onVerify: (id: string, status: "approved" | "rejected") => void;
}) {
  const [isOpen, setIsOpen] = useState(false);

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  return (
    <Card className="hover-elevate" data-testid={`card-application-${application.id}`}>
      <CardContent className="p-4">
        <div className="flex items-start justify-between gap-3 flex-wrap">
          <div className="space-y-1 min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <h4 className="font-semibold truncate">{application.fullName}</h4>
              <StatusBadge status={application.status} size="sm" />
            </div>
            <p className="text-sm text-muted-foreground truncate">
              {application.position}
            </p>
            <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground mt-2">
              <span className="flex items-center gap-1">
                <Mail className="h-3 w-3" />
                {application.email}
              </span>
              <span className="flex items-center gap-1">
                <Calendar className="h-3 w-3" />
                {formatDate(application.applicationDate)}
              </span>
            </div>
          </div>
          
          <div className="flex items-center gap-2">
            <Dialog open={isOpen} onOpenChange={setIsOpen}>
              <DialogTrigger asChild>
                <Button variant="outline" size="sm" data-testid={`button-view-application-${application.id}`}>
                  <Eye className="h-3.5 w-3.5 mr-1" />
                  View
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-lg">
                <DialogHeader>
                  <DialogTitle>Application Details</DialogTitle>
                  <DialogDescription>
                    Review application and verification details
                  </DialogDescription>
                </DialogHeader>
                
                <div className="space-y-6 py-4">
                  {/* Applicant Info */}
                  <div className="space-y-3">
                    <h4 className="text-sm font-medium text-muted-foreground uppercase tracking-wide">
                      Applicant Information
                    </h4>
                    <div className="grid grid-cols-2 gap-4 text-sm">
                      <div>
                        <p className="text-muted-foreground">Full Name</p>
                        <p className="font-medium">{application.fullName}</p>
                      </div>
                      <div>
                        <p className="text-muted-foreground">Position</p>
                        <p className="font-medium">{application.position}</p>
                      </div>
                      <div>
                        <p className="text-muted-foreground">Email</p>
                        <p className="font-medium">{application.email}</p>
                      </div>
                      <div>
                        <p className="text-muted-foreground">Phone</p>
                        <p className="font-medium">{application.phone}</p>
                      </div>
                    </div>
                  </div>

                  <Separator />

                  {/* Documents */}
                  <div className="space-y-3">
                    <h4 className="text-sm font-medium text-muted-foreground uppercase tracking-wide">
                      Submitted Documents
                    </h4>
                    <div className="space-y-2">
                      <div className="flex items-center justify-between p-3 rounded-lg bg-muted/50">
                        <div className="flex items-center gap-2">
                          <Shield className="h-4 w-4 text-primary" />
                          <span className="text-sm">{application.idDocumentName}</span>
                        </div>
                        <Badge variant="secondary" className="text-xs">
                          {application.idDocumentType}
                        </Badge>
                      </div>
                      <div className="flex items-center justify-between p-3 rounded-lg bg-muted/50">
                        <div className="flex items-center gap-2">
                          <FileText className="h-4 w-4 text-primary" />
                          <span className="text-sm">{application.resumeName}</span>
                        </div>
                        <Badge variant="secondary" className="text-xs">PDF</Badge>
                      </div>
                    </div>
                  </div>

                  {/* Verification Result */}
                  {application.verificationResult && (
                    <>
                      <Separator />
                      <div className="space-y-3">
                        <h4 className="text-sm font-medium text-muted-foreground uppercase tracking-wide">
                          Verification Result
                        </h4>
                        <div className="p-4 rounded-lg bg-muted/50 space-y-2 text-sm">
                          {application.verificationResult.extractedName && (
                            <div className="flex justify-between">
                              <span className="text-muted-foreground">Extracted Name:</span>
                              <span className="font-medium">{application.verificationResult.extractedName}</span>
                            </div>
                          )}
                          {application.verificationResult.documentType && (
                            <div className="flex justify-between">
                              <span className="text-muted-foreground">Document Type:</span>
                              <span className="font-medium">{application.verificationResult.documentType}</span>
                            </div>
                          )}
                          {application.verificationResult.nameMatch !== undefined && (
                            <div className="flex justify-between">
                              <span className="text-muted-foreground">Name Match:</span>
                              <span className={`font-medium ${application.verificationResult.nameMatch ? 'text-green-600' : 'text-destructive'}`}>
                                {application.verificationResult.nameMatch ? 'Yes' : 'No'}
                              </span>
                            </div>
                          )}
                          {application.verificationResult.confidenceScore !== undefined && (
                            <div className="flex justify-between">
                              <span className="text-muted-foreground">Confidence Score:</span>
                              <span className="font-medium">{application.verificationResult.confidenceScore}%</span>
                            </div>
                          )}
                          {application.verificationResult.reasoning && (
                            <div className="pt-2 border-t mt-2">
                              <p className="text-muted-foreground mb-1">Reasoning:</p>
                              <p className="text-xs">{application.verificationResult.reasoning}</p>
                            </div>
                          )}
                        </div>
                      </div>
                    </>
                  )}

                  {/* Actions */}
                  {application.status === "pending_verification" && (
                    <div className="flex gap-3 pt-2">
                      <Button 
                        className="flex-1" 
                        onClick={() => {
                          onVerify(application.id, "approved");
                          setIsOpen(false);
                        }}
                        data-testid={`button-approve-${application.id}`}
                      >
                        <CheckCircle className="h-4 w-4 mr-2" />
                        Approve
                      </Button>
                      <Button 
                        variant="destructive" 
                        className="flex-1"
                        onClick={() => {
                          onVerify(application.id, "rejected");
                          setIsOpen(false);
                        }}
                        data-testid={`button-reject-${application.id}`}
                      >
                        <XCircle className="h-4 w-4 mr-2" />
                        Reject
                      </Button>
                    </div>
                  )}
                </div>
              </DialogContent>
            </Dialog>
            
            {application.status === "pending_verification" && (
              <>
                <Button 
                  size="sm" 
                  variant="default"
                  onClick={() => onVerify(application.id, "approved")}
                  data-testid={`button-quick-approve-${application.id}`}
                >
                  <CheckCircle className="h-3.5 w-3.5" />
                </Button>
                <Button 
                  size="sm" 
                  variant="destructive"
                  onClick={() => onVerify(application.id, "rejected")}
                  data-testid={`button-quick-reject-${application.id}`}
                >
                  <XCircle className="h-3.5 w-3.5" />
                </Button>
              </>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function JobListItem({ job }: { job: Job }) {
  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
    });
  };

  return (
    <div className="flex items-center justify-between p-3 rounded-lg hover-elevate bg-card border" data-testid={`list-job-${job.id}`}>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2 flex-wrap">
          <p className="font-medium truncate">{job.title}</p>
          <StatusBadge status={job.status} size="sm" />
        </div>
        <p className="text-sm text-muted-foreground truncate">{job.company} • {job.location}</p>
      </div>
      <div className="text-xs text-muted-foreground flex-shrink-0 ml-2">
        {formatDate(job.postedDate)}
      </div>
    </div>
  );
}

export default function AdminDashboard() {
  const { toast } = useToast();
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [notifications, setNotifications] = useState<string[]>([]);

  const { data: jobs, isLoading: jobsLoading } = useQuery<Job[]>({
    queryKey: ["/api/jobs"],
  });

  const { data: applications, isLoading: applicationsLoading, refetch: refetchApplications } = useQuery<Application[]>({
    queryKey: ["/api/applications"],
  });

  const verifyMutation = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: "approved" | "rejected" }) => {
      return apiRequest("PATCH", `/api/applications/${id}`, { status });
    },
    onSuccess: (_, variables) => {
      toast({
        title: variables.status === "approved" ? "Application Approved" : "Application Rejected",
        description: `The application has been ${variables.status}.`,
      });
      queryClient.invalidateQueries({ queryKey: ["/api/applications"] });
    },
    onError: (error: Error) => {
      toast({
        title: "Update Failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  // WebSocket for real-time updates
  useEffect(() => {
    const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
    const ws = new WebSocket(`${protocol}//${window.location.host}/ws`);

    ws.onmessage = (event) => {
      try {
        const message = JSON.parse(event.data);
        if (message.type === "new_application") {
          setNotifications(prev => [...prev, `New application from ${message.payload.fullName}`]);
          refetchApplications();
          toast({
            title: "New Application",
            description: `${message.payload.fullName} applied for ${message.payload.position}`,
          });
        } else if (message.type === "application_update") {
          refetchApplications();
        }
      } catch (e) {
        console.error("WebSocket message error:", e);
      }
    };

    ws.onerror = (error) => {
      console.error("WebSocket error:", error);
    };

    return () => {
      ws.close();
    };
  }, [refetchApplications, toast]);

  const handleVerify = (id: string, status: "approved" | "rejected") => {
    verifyMutation.mutate({ id, status });
  };

  // Stats calculation
  const totalJobs = jobs?.length || 0;
  const activeJobs = jobs?.filter(j => j.status === "active").length || 0;
  const totalApplications = applications?.length || 0;
  const pendingApplications = applications?.filter(a => a.status === "pending_verification").length || 0;
  const approvedApplications = applications?.filter(a => a.status === "approved").length || 0;
  const rejectedApplications = applications?.filter(a => a.status === "rejected").length || 0;

  // Filtered applications
  const filteredApplications = applications?.filter(app => {
    const matchesSearch = searchQuery === "" ||
      app.fullName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      app.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
      app.position.toLowerCase().includes(searchQuery.toLowerCase());
    
    const matchesStatus = statusFilter === "all" || app.status === statusFilter;
    
    return matchesSearch && matchesStatus;
  }) || [];

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="sticky top-0 z-50 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="container mx-auto px-4 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Link href="/">
              <div className="flex items-center gap-2 cursor-pointer">
                <div className="h-8 w-8 rounded-lg bg-primary flex items-center justify-center">
                  <Shield className="h-4 w-4 text-primary-foreground" />
                </div>
                <span className="font-bold text-lg hidden sm:inline">Akwaaba Gigs</span>
              </div>
            </Link>
            <Badge variant="secondary" className="hidden sm:flex">Admin</Badge>
          </div>
          
          <div className="flex items-center gap-2">
            <Button 
              variant="ghost" 
              size="icon" 
              className="relative"
              data-testid="button-notifications"
            >
              <Bell className="h-4 w-4" />
              {notifications.length > 0 && (
                <span className="absolute -top-1 -right-1 h-4 w-4 rounded-full bg-destructive text-[10px] text-destructive-foreground flex items-center justify-center">
                  {notifications.length}
                </span>
              )}
            </Button>
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 py-8">
        {/* Stats Grid */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          <StatCard 
            title="Active Jobs" 
            value={activeJobs} 
            icon={Briefcase} 
            color="primary"
          />
          <StatCard 
            title="Total Applications" 
            value={totalApplications} 
            icon={Users} 
            color="primary"
          />
          <StatCard 
            title="Pending Review" 
            value={pendingApplications} 
            icon={Clock} 
            color="warning"
          />
          <StatCard 
            title="Verified" 
            value={approvedApplications} 
            icon={FileCheck} 
            color="success"
          />
        </div>

        <div className="grid lg:grid-cols-3 gap-6">
          {/* Applications Section - 2 columns */}
          <div className="lg:col-span-2 space-y-4">
            <Card>
              <CardHeader className="pb-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <CardTitle className="text-lg flex items-center gap-2">
                      <Users className="h-5 w-5" />
                      Applications
                    </CardTitle>
                    <CardDescription>
                      Review and verify applicant submissions
                    </CardDescription>
                  </div>
                  <Button 
                    variant="outline" 
                    size="sm"
                    onClick={() => refetchApplications()}
                    data-testid="button-refresh-applications"
                  >
                    <RefreshCw className="h-3.5 w-3.5 mr-1" />
                    Refresh
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                {/* Filters */}
                <div className="flex flex-col sm:flex-row gap-3">
                  <div className="relative flex-1">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      placeholder="Search applications..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="pl-9"
                      data-testid="input-search-applications"
                    />
                  </div>
                  <Select value={statusFilter} onValueChange={setStatusFilter}>
                    <SelectTrigger className="w-full sm:w-[160px]" data-testid="select-status-filter">
                      <SelectValue placeholder="All Status" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Status</SelectItem>
                      <SelectItem value="pending_verification">Pending</SelectItem>
                      <SelectItem value="approved">Approved</SelectItem>
                      <SelectItem value="rejected">Rejected</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {/* Application List */}
                {applicationsLoading ? (
                  <div className="space-y-3">
                    {[1, 2, 3].map(i => (
                      <Card key={i}>
                        <CardContent className="p-4">
                          <Skeleton className="h-16 w-full" />
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                ) : filteredApplications.length === 0 ? (
                  <div className="text-center py-12">
                    <Users className="h-12 w-12 mx-auto text-muted-foreground/50 mb-4" />
                    <h3 className="font-semibold mb-1">No applications found</h3>
                    <p className="text-sm text-muted-foreground">
                      {searchQuery || statusFilter !== "all" 
                        ? "Try adjusting your filters"
                        : "Applications will appear here when submitted"}
                    </p>
                  </div>
                ) : (
                  <ScrollArea className="h-[500px] custom-scrollbar pr-4">
                    <div className="space-y-3">
                      {filteredApplications.map(application => (
                        <ApplicationCard 
                          key={application.id} 
                          application={application}
                          onVerify={handleVerify}
                        />
                      ))}
                    </div>
                  </ScrollArea>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Jobs Sidebar */}
          <div className="space-y-4">
            <Card>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-lg flex items-center gap-2">
                    <Briefcase className="h-5 w-5" />
                    Job Listings
                  </CardTitle>
                  <Link href="/">
                    <Button variant="ghost" size="sm">
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </Button>
                  </Link>
                </div>
                <CardDescription>
                  {totalJobs} total, {activeJobs} active
                </CardDescription>
              </CardHeader>
              <CardContent>
                {jobsLoading ? (
                  <div className="space-y-2">
                    {[1, 2, 3].map(i => (
                      <Skeleton key={i} className="h-16 w-full" />
                    ))}
                  </div>
                ) : jobs?.length === 0 ? (
                  <div className="text-center py-8">
                    <Briefcase className="h-8 w-8 mx-auto text-muted-foreground/50 mb-2" />
                    <p className="text-sm text-muted-foreground">No jobs posted yet</p>
                  </div>
                ) : (
                  <ScrollArea className="h-[300px] custom-scrollbar pr-2">
                    <div className="space-y-2">
                      {jobs?.map(job => (
                        <JobListItem key={job.id} job={job} />
                      ))}
                    </div>
                  </ScrollArea>
                )}
              </CardContent>
            </Card>

            {/* Quick Stats */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-lg">Verification Stats</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="h-2 w-2 rounded-full bg-yellow-500" />
                      <span className="text-sm">Pending</span>
                    </div>
                    <span className="font-semibold">{pendingApplications}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="h-2 w-2 rounded-full bg-green-500" />
                      <span className="text-sm">Approved</span>
                    </div>
                    <span className="font-semibold">{approvedApplications}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="h-2 w-2 rounded-full bg-red-500" />
                      <span className="text-sm">Rejected</span>
                    </div>
                    <span className="font-semibold">{rejectedApplications}</span>
                  </div>
                </div>

                {totalApplications > 0 && (
                  <>
                    <Separator />
                    <div className="text-center">
                      <p className="text-2xl font-bold text-primary">
                        {Math.round((approvedApplications / totalApplications) * 100)}%
                      </p>
                      <p className="text-xs text-muted-foreground">Approval Rate</p>
                    </div>
                  </>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </main>
    </div>
  );
}