import { useQuery } from "@tanstack/react-query";
import { Link } from "wouter";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { StatusBadge } from "@/components/status-badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { 
  Briefcase, 
  MapPin, 
  Clock, 
  Search, 
  Shield, 
  Users, 
  CheckCircle,
  ArrowRight,
  Building2,
  Filter,
  Plus,
  LogOut,
  User,
  UserPlus,
  ChevronLeft,
  ChevronRight,
  Play,
  Pause,
  Monitor,
  Mail,
  Phone,
  Settings,
  MessageCircle,
  HelpCircle,
  Command,
  Navigation
} from "lucide-react";
import { useState, useEffect, useCallback, useRef } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import type { Job } from "@shared/schema";
import { GIG_CATEGORIES } from "@shared/schema";
import { useAuth } from "@/hooks/use-auth";

import { getCorporateAds, type CorporateAd } from "./corporate-ads-settings";

function CorporateAdSlider() {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const [isVideoPlaying, setIsVideoPlaying] = useState(false);
  const [corporateAds, setCorporateAds] = useState<CorporateAd[]>([]);
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    setCorporateAds(getCorporateAds());
  }, []);

  // Control video playback with ref
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    
    if (isVideoPlaying) {
      video.play().catch(() => {
        // Autoplay might be blocked, that's ok
      });
    } else {
      video.pause();
    }
  }, [isVideoPlaying, currentIndex]);

  const currentAd = corporateAds[currentIndex] || null;

  const nextSlide = useCallback(() => {
    if (corporateAds.length === 0) return;
    setCurrentIndex((prev) => (prev + 1) % corporateAds.length);
    setIsVideoPlaying(false);
  }, [corporateAds.length]);

  const prevSlide = useCallback(() => {
    if (corporateAds.length === 0) return;
    setCurrentIndex((prev) => (prev - 1 + corporateAds.length) % corporateAds.length);
    setIsVideoPlaying(false);
  }, [corporateAds.length]);

  useEffect(() => {
    if (!isPlaying || isVideoPlaying || corporateAds.length === 0) return;
    const interval = setInterval(nextSlide, 5000);
    return () => clearInterval(interval);
  }, [isPlaying, isVideoPlaying, nextSlide, corporateAds.length]);

  if (corporateAds.length === 0) {
    return (
      <Card className="overflow-hidden bg-gradient-to-br from-card via-card to-primary/5 border-2 border-primary/20">
        <CardHeader className="pb-2">
          <div className="flex items-center gap-2">
            <Monitor className="h-5 w-5 text-primary" />
            <CardTitle className="text-lg">Corporate Ads</CardTitle>
          </div>
        </CardHeader>
        <CardContent className="p-8 text-center">
          <p className="text-muted-foreground mb-4">No advertisements configured</p>
          {import.meta.env.DEV && (
            <Link href="/corporate-ads-settings">
              <Button variant="outline" size="sm">
                <Settings className="h-4 w-4 mr-2" />
                Configure Ads
              </Button>
            </Link>
          )}
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="overflow-hidden bg-gradient-to-br from-card via-card to-primary/5 border-2 border-primary/20">
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2">
            <Monitor className="h-5 w-5 text-primary" />
            <CardTitle className="text-lg">Corporate Ads</CardTitle>
          </div>
          <div className="flex items-center gap-1">
            {import.meta.env.DEV && (
              <Link href="/corporate-ads-settings">
                <Button
                  size="icon"
                  variant="ghost"
                  className="h-8 w-8"
                  data-testid="button-ad-settings-link"
                >
                  <Settings className="h-4 w-4" />
                </Button>
              </Link>
            )}
            <Button
              size="icon"
              variant="ghost"
              className="h-8 w-8"
              onClick={() => setIsPlaying(!isPlaying)}
              data-testid="button-toggle-autoplay"
            >
              {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent className="p-0">
        <div className="relative aspect-video bg-muted overflow-hidden">
          {currentAd?.type === "video" ? (
            <video
              ref={videoRef}
              key={currentAd.id}
              src={currentAd.url}
              className="w-full h-full object-cover cursor-pointer"
              muted
              loop
              playsInline
              autoPlay
              preload="auto"
              onClick={() => setIsVideoPlaying(!isVideoPlaying)}
              onLoadedData={() => {
                // Video loaded successfully
                if (videoRef.current) {
                  videoRef.current.play().catch(() => {});
                }
              }}
              onError={(e) => {
                console.error("Video failed to load:", currentAd.url);
              }}
              data-testid="video-corporate-ad"
            />
          ) : (
            <img
              key={currentAd?.id}
              src={currentAd?.url}
              alt={currentAd?.title}
              className="w-full h-full object-cover transition-opacity duration-500"
              data-testid="img-corporate-ad"
            />
          )}
          
          <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent" />
          
          <div className="absolute bottom-0 left-0 right-0 p-4 text-white">
            <Badge className="mb-2 bg-primary/90 hover:bg-primary">
              {currentAd?.company}
            </Badge>
            <h3 className="font-bold text-lg drop-shadow-lg">{currentAd?.title}</h3>
            <p className="text-sm text-white/80 drop-shadow">{currentAd?.description}</p>
          </div>

          <Button
            size="icon"
            variant="ghost"
            className="absolute left-2 top-1/2 -translate-y-1/2 h-10 w-10 bg-black/30 hover:bg-black/50 text-white rounded-full"
            onClick={prevSlide}
            data-testid="button-prev-slide"
          >
            <ChevronLeft className="h-6 w-6" />
          </Button>
          <Button
            size="icon"
            variant="ghost"
            className="absolute right-2 top-1/2 -translate-y-1/2 h-10 w-10 bg-black/30 hover:bg-black/50 text-white rounded-full"
            onClick={nextSlide}
            data-testid="button-next-slide"
          >
            <ChevronRight className="h-6 w-6" />
          </Button>

          {currentAd?.type === "video" && (
            <Button
              size="icon"
              variant="ghost"
              className="absolute top-2 right-2 h-8 w-8 bg-black/30 hover:bg-black/50 text-white rounded-full"
              onClick={() => setIsVideoPlaying(!isVideoPlaying)}
              data-testid="button-video-play"
            >
              {isVideoPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            </Button>
          )}
        </div>

        <div className="flex justify-center gap-1.5 py-3 px-4">
          {corporateAds.map((_, index) => (
            <button
              key={index}
              onClick={() => {
                setCurrentIndex(index);
                setIsVideoPlaying(false);
              }}
              className={`h-2 rounded-full transition-all duration-300 ${
                index === currentIndex 
                  ? "w-6 bg-primary" 
                  : "w-2 bg-muted-foreground/30 hover:bg-muted-foreground/50"
              }`}
              data-testid={`button-slide-${index}`}
            />
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

function JobCardSkeleton() {
  return (
    <Card className="hover-elevate">
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-2">
          <div className="space-y-2 flex-1">
            <Skeleton className="h-5 w-3/4" />
            <Skeleton className="h-4 w-1/2" />
          </div>
          <Skeleton className="h-6 w-20" />
        </div>
      </CardHeader>
      <CardContent className="pb-3">
        <div className="flex flex-wrap gap-3">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-4 w-28" />
          <Skeleton className="h-4 w-20" />
        </div>
      </CardContent>
      <CardFooter>
        <Skeleton className="h-9 w-full" />
      </CardFooter>
    </Card>
  );
}

function JobCard({ job }: { job: Job }) {
  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffDays = Math.floor((now.getTime() - date.getTime()) / (1000 * 60 * 60 * 24));
    if (diffDays === 0) return "Today";
    if (diffDays === 1) return "Yesterday";
    if (diffDays < 7) return `${diffDays} days ago`;
    return date.toLocaleDateString();
  };

  const employmentTypeLabels: Record<string, string> = {
    "full-time": "Full-time",
    "part-time": "Part-time",
    "contract": "Contract",
    "remote": "Remote",
  };

  return (
    <Card className="hover-elevate transition-all duration-200 group" data-testid={`card-job-${job.id}`}>
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-2 flex-wrap">
          <div className="space-y-1 min-w-0 flex-1">
            <CardTitle className="text-lg font-semibold line-clamp-1" data-testid={`text-job-title-${job.id}`}>
              {job.title}
            </CardTitle>
            <CardDescription className="flex items-center gap-1.5">
              <Building2 className="h-3.5 w-3.5 flex-shrink-0" />
              <span className="truncate">{job.company}</span>
            </CardDescription>
          </div>
          <StatusBadge status={job.status} size="sm" />
        </div>
      </CardHeader>
      <CardContent className="pb-3">
        <div className="flex flex-wrap gap-x-4 gap-y-2 text-sm text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <MapPin className="h-3.5 w-3.5 flex-shrink-0" />
            <span className="truncate">
              {job.location}
              {job.locationRange && job.locationRange !== "any" && (
                <span className="text-xs ml-1">({job.locationRange} km)</span>
              )}
            </span>
          </span>
          <span className="flex items-center gap-1.5">
            <span className="text-xs font-semibold">GHS</span>
            <span>{job.salary}</span>
          </span>
          <span className="flex items-center gap-1.5">
            <Briefcase className="h-3.5 w-3.5 flex-shrink-0" />
            <span>{employmentTypeLabels[job.employmentType] || job.employmentType}</span>
          </span>
          <span className="flex items-center gap-1.5">
            <Clock className="h-3.5 w-3.5 flex-shrink-0" />
            <span>{formatDate(job.postedDate)}</span>
          </span>
        </div>
        {job.offerAmount && (
          <div className="mt-2">
            <Badge variant="outline" className="text-green-600 border-green-300 bg-green-50 dark:bg-green-950/30">
              Offer: GHS {job.offerAmount.toLocaleString()}
            </Badge>
          </div>
        )}
        <p className="mt-3 text-sm text-muted-foreground line-clamp-2">
          {job.description}
        </p>
      </CardContent>
      <CardFooter className="gap-2 flex-wrap">
        <Link href={`/jobs/${job.id}`} className="flex-1">
          <Button variant="outline" className="w-full group-hover:border-primary transition-colors" data-testid={`button-view-job-${job.id}`}>
            View Details
            <ArrowRight className="ml-2 h-4 w-4" />
          </Button>
        </Link>
      </CardFooter>
    </Card>
  );
}

interface AdContactSettings {
  email: string;
  phone: string;
  whatsapp: string;
}

const DEFAULT_AD_SETTINGS: AdContactSettings = {
  email: "advertise@akwaabagigs.com",
  phone: "+233 XX XXX XXXX",
  whatsapp: "+233 XX XXX XXXX",
};

export default function HomePage() {
  const [searchQuery, setSearchQuery] = useState("");
  const [employmentFilter, setEmploymentFilter] = useState<string>("all");
  const [locationFilter, setLocationFilter] = useState<string>("all");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const { user, isLoading: authLoading, isAuthenticated } = useAuth();
  
  const [adSettings, setAdSettings] = useState<AdContactSettings>(DEFAULT_AD_SETTINGS);
  const [adSettingsOpen, setAdSettingsOpen] = useState(false);
  const [tempAdSettings, setTempAdSettings] = useState<AdContactSettings>(DEFAULT_AD_SETTINGS);

  useEffect(() => {
    const saved = localStorage.getItem("akwaaba_ad_settings");
    if (saved) {
      try {
        setAdSettings(JSON.parse(saved));
      } catch (e) {
        console.error("Failed to load ad settings");
      }
    }
  }, []);

  const saveAdSettings = () => {
    localStorage.setItem("akwaaba_ad_settings", JSON.stringify(tempAdSettings));
    setAdSettings(tempAdSettings);
    setAdSettingsOpen(false);
  };

  // Command palette search items
  const searchItems = [
    { id: "home", label: "Home", description: "Go to homepage", icon: Briefcase, href: "/", hidden: false },
    { id: "track", label: "Track Application", description: "Track your job application status", icon: Search, href: "/track", hidden: false },
    { id: "gig-seeker", label: "Gig Seeker Profile", description: "View gig seeker ratings and portfolio", icon: User, href: "/gig-seeker", hidden: false },
    { id: "chat", label: "Messages", description: "Chat with gig posters/seekers", icon: MessageCircle, href: "/chat", hidden: false },
    ...(isAuthenticated ? [
      { id: "account", label: "My Account", description: "View your profile and activities", icon: User, href: "/account", hidden: false },
      { id: "post-gig", label: "Post a Gig", description: "Create a new job listing", icon: Plus, href: "/post-gig", hidden: false },
    ] : []),
    { id: "hardtanh", label: "Hardtanh", description: "Admin verification dashboard", icon: Shield, href: "/hardtanh", hidden: true },
  ];

  const [commandSearchQuery, setCommandSearchQuery] = useState("");
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);

  const filteredSearchItems = searchItems.filter(item =>
    item.label.toLowerCase().includes(commandSearchQuery.toLowerCase()) ||
    item.description.toLowerCase().includes(commandSearchQuery.toLowerCase())
  );

  const { data: jobs, isLoading, error } = useQuery<Job[]>({
    queryKey: ["/api/jobs"],
  });

  const activeJobs = jobs?.filter(job => job.status === "active") || [];
  
  const matchesCategory = (job: Job, category: string): boolean => {
    if (category === "all") return true;
    if ((job as any).category === category) return true;
    const categoryDef = GIG_CATEGORIES.find(c => c.value === category);
    if (!categoryDef || categoryDef.keywords.length === 0) return false;
    const searchText = `${job.title} ${job.description}`.toLowerCase();
    return categoryDef.keywords.some(keyword => searchText.includes(keyword.toLowerCase()));
  };
  
  const filteredJobs = activeJobs.filter(job => {
    const matchesSearch = searchQuery === "" || 
      job.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      job.company.toLowerCase().includes(searchQuery.toLowerCase()) ||
      job.description.toLowerCase().includes(searchQuery.toLowerCase());
    
    const matchesEmployment = employmentFilter === "all" || job.employmentType === employmentFilter;
    const matchesLocation = locationFilter === "all" || job.location.toLowerCase().includes(locationFilter.toLowerCase());
    const matchesCat = matchesCategory(job, categoryFilter);
    
    return matchesSearch && matchesEmployment && matchesLocation && matchesCat;
  });

  const uniqueLocations = Array.from(new Set(activeJobs.map(job => job.location)));

  return (
    <div className="min-h-screen">
      {/* Navigation Header */}
      <header className="sticky top-0 z-50 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="container mx-auto px-4 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <img 
              src="/favicon.png" 
              alt="Akwaaba Gigs" 
              className="h-10 w-10 rounded-full object-cover"
              data-testid="img-app-icon"
            />
            <span className="font-bold text-lg hidden sm:inline">Akwaaba Gigs</span>
          </div>
          
          <nav className="flex items-center gap-2 sm:gap-4">
            {/* Command Palette Search Button */}
            <Dialog open={commandPaletteOpen} onOpenChange={setCommandPaletteOpen}>
              <DialogTrigger asChild>
                <Button variant="outline" size="sm" className="gap-2" data-testid="nav-search">
                  <Search className="h-4 w-4" />
                  <span className="hidden sm:inline">Search</span>
                  <kbd className="hidden md:inline-flex h-5 select-none items-center gap-1 rounded border bg-muted px-1.5 font-mono text-[10px] font-medium text-muted-foreground">
                    <Command className="h-3 w-3" />K
                  </kbd>
                </Button>
              </DialogTrigger>
              <DialogContent className="sm:max-w-md">
                <DialogHeader>
                  <DialogTitle className="flex items-center gap-2">
                    <Navigation className="h-5 w-5" />
                    Quick Navigation
                  </DialogTitle>
                </DialogHeader>
                <div className="space-y-4">
                  <Input
                    placeholder="Search features..."
                    value={commandSearchQuery}
                    onChange={(e) => setCommandSearchQuery(e.target.value)}
                    className="w-full"
                    data-testid="input-command-search"
                    autoFocus
                  />
                  <div className="space-y-1 max-h-64 overflow-y-auto">
                    {filteredSearchItems.map((item) => (
                      <Link key={item.id} href={item.href}>
                        <button
                          onClick={() => {
                            setCommandPaletteOpen(false);
                            setCommandSearchQuery("");
                          }}
                          className="w-full flex items-center gap-3 p-3 rounded-lg hover-elevate text-left"
                          data-testid={`search-item-${item.id}`}
                        >
                          <item.icon className={`h-5 w-5 ${item.hidden ? 'text-muted-foreground/50' : 'text-muted-foreground'}`} />
                          <div className="flex-1">
                            <div className="flex items-center gap-2">
                              <span className={`font-medium ${item.hidden ? 'text-muted-foreground' : ''}`}>{item.label}</span>
                              {item.hidden && (
                                <span className="text-[10px] px-1.5 py-0.5 rounded bg-muted text-muted-foreground uppercase tracking-wider">
                                  hidden
                                </span>
                              )}
                            </div>
                            <div className="text-sm text-muted-foreground">{item.description}</div>
                          </div>
                        </button>
                      </Link>
                    ))}
                    {filteredSearchItems.length === 0 && (
                      <div className="p-4 text-center text-muted-foreground">
                        No results found
                      </div>
                    )}
                  </div>
                  <div className="border-t pt-3 text-xs text-muted-foreground">
                    <div className="flex items-center gap-2">
                      <HelpCircle className="h-4 w-4" />
                      Need help? Contact support at help@akwaabagigs.com
                    </div>
                  </div>
                </div>
              </DialogContent>
            </Dialog>

            <Link href="/track">
              <Button variant="ghost" size="sm" data-testid="nav-track">
                Track Application
              </Button>
            </Link>
            
            {isAuthenticated ? (
              <div className="flex items-center gap-2">
                <Link href="/post-gig">
                  <Button variant="default" size="sm" className="gap-1" data-testid="nav-post-gig">
                    <Plus className="h-4 w-4" />
                    <span className="hidden sm:inline">Post a Gig</span>
                  </Button>
                </Link>
                <div className="flex items-center gap-2 ml-2">
                  <Link href="/account">
                    <Avatar className="h-8 w-8 cursor-pointer hover:ring-2 hover:ring-primary/50 transition-all" data-testid="nav-account-avatar">
                      <AvatarImage src={user?.profileImageUrl || undefined} />
                      <AvatarFallback>
                        <User className="h-4 w-4" />
                      </AvatarFallback>
                    </Avatar>
                  </Link>
                  <Button variant="ghost" size="icon" asChild data-testid="nav-logout">
                    <a href="/api/logout">
                      <LogOut className="h-4 w-4" />
                    </a>
                  </Button>
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <Link href="/gig-seeker-signup">
                  <Button variant="outline" size="sm" data-testid="nav-gig-seeker-signup">
                    <UserPlus className="h-4 w-4 mr-1" />
                    Gig Seeker Sign Up
                  </Button>
                </Link>
                <Link href="/employer-login">
                  <Button variant="default" size="sm" data-testid="nav-login">
                    <Building2 className="h-4 w-4 mr-1" />
                    Employer Login
                  </Button>
                </Link>
              </div>
            )}
          </nav>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden bg-gradient-to-br from-primary/10 via-background to-accent/20 border-b">
        <div className="absolute inset-0 bg-grid-pattern opacity-5" />
        <div className="container mx-auto px-4 py-16 md:py-24 relative">
          <div className="max-w-3xl mx-auto text-center space-y-6">
            <div className="inline-flex items-center gap-2 bg-primary/10 text-primary px-4 py-2 rounded-full text-sm font-medium">
              <Shield className="h-4 w-4" />
              ID Verified Marketplace
            </div>
            <h1 className="text-4xl md:text-5xl lg:text-6xl font-bold tracking-tight" data-testid="text-hero-title">
              Akwaaba Gigs
            </h1>
            <p className="text-lg md:text-xl text-muted-foreground max-w-2xl mx-auto">
              Connecting real people to real gigs. Our secure ID verification ensures a safe and professional hiring experience.
            </p>
            
            {/* Search Bar */}
            <div className="flex flex-col sm:flex-row gap-3 max-w-xl mx-auto mt-8">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  type="search"
                  placeholder="See quick gigs available..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-10 h-12"
                  data-testid="input-search-jobs"
                />
              </div>
              <Button size="lg" className="h-12 px-8" data-testid="button-search">
                <Search className="mr-2 h-4 w-4" />
                Search Jobs
              </Button>
            </div>
          </div>

          {/* Stats */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 md:gap-8 mt-12 max-w-4xl mx-auto">
            <div className="text-center p-4 rounded-lg bg-card/50 backdrop-blur">
              <div className="text-2xl md:text-3xl font-bold text-primary" data-testid="stat-active-jobs">
                {activeJobs.length}+
              </div>
              <div className="text-sm text-muted-foreground">Active Jobs</div>
            </div>
            <div className="text-center p-4 rounded-lg bg-card/50 backdrop-blur">
              <div className="text-2xl md:text-3xl font-bold text-primary">1,200+</div>
              <div className="text-sm text-muted-foreground">Verified Candidates</div>
            </div>
            <div className="text-center p-4 rounded-lg bg-card/50 backdrop-blur">
              <div className="text-2xl md:text-3xl font-bold text-primary">98%</div>
              <div className="text-sm text-muted-foreground">Verification Rate</div>
            </div>
            <div className="text-center p-4 rounded-lg bg-card/50 backdrop-blur">
              <div className="text-2xl md:text-3xl font-bold text-primary">24hr</div>
              <div className="text-sm text-muted-foreground">Avg Response</div>
            </div>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="py-12 border-b bg-card/30">
        <div className="container mx-auto px-4">
          <div className="grid md:grid-cols-3 gap-6">
            <div className="flex items-start gap-4 p-4">
              <div className="p-3 rounded-lg bg-primary/10">
                <Shield className="h-6 w-6 text-primary" />
              </div>
              <div>
                <h3 className="font-semibold mb-1">Secure ID Verification</h3>
                <p className="text-sm text-muted-foreground">AI-powered document verification ensures authentic identities</p>
              </div>
            </div>
            <div className="flex items-start gap-4 p-4">
              <div className="p-3 rounded-lg bg-primary/10">
                <Users className="h-6 w-6 text-primary" />
              </div>
              <div>
                <h3 className="font-semibold mb-1">Real-time Updates</h3>
                <p className="text-sm text-muted-foreground">Track your application status instantly with live notifications</p>
              </div>
            </div>
            <div className="flex items-start gap-4 p-4">
              <div className="p-3 rounded-lg bg-primary/10">
                <CheckCircle className="h-6 w-6 text-primary" />
              </div>
              <div>
                <h3 className="font-semibold mb-1">Trusted Employers</h3>
                <p className="text-sm text-muted-foreground">All employers are verified for a safe hiring experience</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Job Listings Section */}
      <section className="py-12">
        <div className="container mx-auto px-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
            <div>
              <h2 className="text-2xl font-bold" data-testid="text-jobs-heading">Latest Job Openings</h2>
              <p className="text-muted-foreground mt-1">
                {filteredJobs.length} {filteredJobs.length === 1 ? 'position' : 'positions'} available
              </p>
            </div>
            
            {/* Filters */}
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2">
                <Filter className="h-4 w-4 text-muted-foreground" />
                <span className="text-sm text-muted-foreground">Filter:</span>
              </div>
              <Select value={employmentFilter} onValueChange={setEmploymentFilter}>
                <SelectTrigger className="w-[140px]" data-testid="select-employment-filter">
                  <SelectValue placeholder="Job Type" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Types</SelectItem>
                  <SelectItem value="full-time">Full-time</SelectItem>
                  <SelectItem value="part-time">Part-time</SelectItem>
                  <SelectItem value="contract">Contract</SelectItem>
                  <SelectItem value="remote">Remote</SelectItem>
                </SelectContent>
              </Select>
              <Select value={locationFilter} onValueChange={setLocationFilter}>
                <SelectTrigger className="w-[160px]" data-testid="select-location-filter">
                  <SelectValue placeholder="Location" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Locations</SelectItem>
                  {uniqueLocations.map(location => (
                    <SelectItem key={location} value={location.toLowerCase()}>
                      {location}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Category Filter Pills */}
          <div className="flex flex-wrap gap-2 pb-4">
            <Button
              variant={categoryFilter === "all" ? "default" : "outline"}
              size="sm"
              onClick={() => setCategoryFilter("all")}
              data-testid="category-all"
            >
              All Categories
            </Button>
            {GIG_CATEGORIES.map((cat) => (
              <Button
                key={cat.value}
                variant={categoryFilter === cat.value ? "default" : "outline"}
                size="sm"
                onClick={() => setCategoryFilter(cat.value)}
                data-testid={`category-${cat.value}`}
              >
                {cat.label}
              </Button>
            ))}
          </div>

          <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
            <div>
              {error ? (
                <Card className="p-8 text-center">
                  <p className="text-muted-foreground">Failed to load jobs. Please try again later.</p>
                  <Button variant="outline" className="mt-4" onClick={() => window.location.reload()}>
                    Retry
                  </Button>
                </Card>
              ) : isLoading ? (
                <div className="grid md:grid-cols-2 gap-6">
                  {[1, 2, 3, 4, 5, 6].map(i => (
                    <JobCardSkeleton key={i} />
                  ))}
                </div>
              ) : filteredJobs.length === 0 ? (
                <Card className="p-12 text-center">
                  <Briefcase className="h-12 w-12 mx-auto text-muted-foreground/50 mb-4" />
                  <h3 className="text-lg font-semibold mb-2">No jobs found</h3>
                  <p className="text-muted-foreground mb-4">
                    {searchQuery || employmentFilter !== "all" || locationFilter !== "all" || categoryFilter !== "all"
                      ? "Try adjusting your filters or search terms"
                      : "Check back later for new opportunities"}
                  </p>
                  {(searchQuery || employmentFilter !== "all" || locationFilter !== "all" || categoryFilter !== "all") && (
                    <Button 
                      variant="outline" 
                      onClick={() => {
                        setSearchQuery("");
                        setEmploymentFilter("all");
                        setLocationFilter("all");
                        setCategoryFilter("all");
                      }}
                    >
                      Clear Filters
                    </Button>
                  )}
                </Card>
              ) : (
                <div className="grid md:grid-cols-2 gap-6">
                  {filteredJobs.map(job => (
                    <JobCard key={job.id} job={job} />
                  ))}
                </div>
              )}
            </div>

            {/* Corporate Advertisement Column */}
            <aside className="lg:sticky lg:top-20 lg:self-start space-y-4" data-testid="corporate-ads-column">
                <CorporateAdSlider />
                <Card className="p-4 bg-gradient-to-br from-amber-50 to-orange-50 dark:from-amber-950/20 dark:to-orange-950/20 border-amber-200 dark:border-amber-800">
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <Building2 className="h-4 w-4 text-amber-600" />
                      <span className="text-sm font-medium text-amber-700 dark:text-amber-400">Advertise Here</span>
                    </div>
                    {import.meta.env.DEV && (
                      <Dialog open={adSettingsOpen} onOpenChange={(open) => {
                        setAdSettingsOpen(open);
                        if (open) setTempAdSettings(adSettings);
                      }}>
                        <DialogTrigger asChild>
                          <Button variant="ghost" size="icon" className="h-6 w-6" data-testid="button-ad-settings">
                            <Settings className="h-3 w-3 text-amber-600" />
                          </Button>
                        </DialogTrigger>
                        <DialogContent>
                          <DialogHeader>
                            <DialogTitle>Advertisement Contact Settings</DialogTitle>
                          </DialogHeader>
                          <div className="space-y-4 py-4">
                            <div className="space-y-2">
                              <Label htmlFor="ad-email">Contact Email</Label>
                              <Input 
                                id="ad-email"
                                value={tempAdSettings.email}
                                onChange={(e) => setTempAdSettings(prev => ({ ...prev, email: e.target.value }))}
                                placeholder="advertise@example.com"
                                data-testid="input-ad-email"
                              />
                            </div>
                            <div className="space-y-2">
                              <Label htmlFor="ad-phone">Phone Number</Label>
                              <Input 
                                id="ad-phone"
                                value={tempAdSettings.phone}
                                onChange={(e) => setTempAdSettings(prev => ({ ...prev, phone: e.target.value }))}
                                placeholder="+233 XX XXX XXXX"
                                data-testid="input-ad-phone"
                              />
                            </div>
                            <div className="space-y-2">
                              <Label htmlFor="ad-whatsapp">WhatsApp Number</Label>
                              <Input 
                                id="ad-whatsapp"
                                value={tempAdSettings.whatsapp}
                                onChange={(e) => setTempAdSettings(prev => ({ ...prev, whatsapp: e.target.value }))}
                                placeholder="+233 XX XXX XXXX"
                                data-testid="input-ad-whatsapp"
                              />
                            </div>
                            <Button onClick={saveAdSettings} className="w-full" data-testid="button-save-ad-settings">
                              Save Settings
                            </Button>
                          </div>
                        </DialogContent>
                      </Dialog>
                    )}
                  </div>
                  <p className="text-xs text-amber-600/80 dark:text-amber-400/80 mb-3">
                    Premium ad placement for corporate institutions. Contact us for rates.
                  </p>
                  <div className="space-y-2">
                    <a 
                      href={`mailto:${adSettings.email}?subject=Advertising Inquiry - Akwaaba Gigs`}
                      className="flex items-center gap-2 text-xs text-amber-700 dark:text-amber-400 hover:underline"
                      data-testid="link-ad-email"
                    >
                      <Mail className="h-3 w-3" />
                      {adSettings.email}
                    </a>
                    <a 
                      href={`tel:${adSettings.phone.replace(/\s/g, '')}`}
                      className="flex items-center gap-2 text-xs text-amber-700 dark:text-amber-400 hover:underline"
                      data-testid="link-ad-phone"
                    >
                      <Phone className="h-3 w-3" />
                      {adSettings.phone}
                    </a>
                    <a 
                      href={`https://wa.me/${adSettings.whatsapp.replace(/[^0-9]/g, '')}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-2 text-xs text-amber-700 dark:text-amber-400 hover:underline"
                      data-testid="link-ad-whatsapp"
                    >
                      <svg className="h-3 w-3" viewBox="0 0 24 24" fill="currentColor">
                        <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
                      </svg>
                      WhatsApp
                    </a>
                  </div>
                </Card>
            </aside>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-16 bg-gradient-to-r from-primary/10 via-primary/5 to-accent/10 border-t">
        <div className="container mx-auto px-4 text-center">
          <h2 className="text-2xl md:text-3xl font-bold mb-4">Ready to Get Started?</h2>
          <p className="text-muted-foreground mb-8 max-w-2xl mx-auto">
            Join thousands of verified professionals and employers. Start your verified career journey today.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Link href="/admin">
              <Button size="lg" variant="outline" data-testid="button-employer-portal">
                <Building2 className="mr-2 h-4 w-4" />
                Employer Portal
              </Button>
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}