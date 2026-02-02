import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ThemeProvider } from "@/components/theme-provider";
import NotFound from "@/pages/not-found";
import HomePage from "@/pages/home";
import JobDetailsPage from "@/pages/job-details";
import ApplyPage from "@/pages/apply";
import ApplicationSuccessPage from "@/pages/application-success";
import AdminDashboard from "@/pages/admin";
import TrackPage from "@/pages/track";
import PostGigPage from "@/pages/post-gig";
import EmployerLoginPage from "@/pages/employer-login";
import CorporateAdsSettings from "@/pages/corporate-ads-settings";
import GigSeekerProfile from "@/pages/gig-seeker-profile";
import GigSeekerSignup from "@/pages/gig-seeker-signup";
import GigSeekerLogin from "@/pages/gig-seeker-login";
import Hardtanh from "@/pages/hardtanh";
import ChatPage from "@/pages/chat";
import AccountProfile from "@/pages/account-profile";

function Router() {
  return (
    <Switch>
      <Route path="/" component={HomePage} />
      <Route path="/jobs/:id" component={JobDetailsPage} />
      <Route path="/apply/:id" component={ApplyPage} />
      <Route path="/application-success" component={ApplicationSuccessPage} />
      <Route path="/admin" component={AdminDashboard} />
      <Route path="/hardtanh" component={Hardtanh} />
      <Route path="/track" component={TrackPage} />
      <Route path="/post-gig" component={PostGigPage} />
      <Route path="/account" component={AccountProfile} />
      <Route path="/account-profile" component={AccountProfile} />
      <Route path="/employer-login" component={EmployerLoginPage} />
      <Route path="/corporate-ads-settings" component={CorporateAdsSettings} />
      <Route path="/gig-seeker" component={GigSeekerProfile} />
      <Route path="/gig-seeker-signup" component={GigSeekerSignup} />
      <Route path="/gig-seeker-login" component={GigSeekerLogin} />
      <Route path="/chat" component={ChatPage} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider defaultTheme="light" storageKey="securehire-theme">
        <TooltipProvider>
          <Toaster />
          <Router />
        </TooltipProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}

export default App;