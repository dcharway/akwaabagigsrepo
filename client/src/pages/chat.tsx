import { useState, useEffect, useRef } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { Link } from "wouter";
import { MessageSquare, Send, ArrowLeft, User, Building, Clock, Paperclip, FileText, Image, X, Download, Flag, AlertTriangle, Plus, MapPin, Users, Phone, Mail, MapPinned, CreditCard, ChevronDown, ChevronUp, CheckCircle, Shield, Briefcase } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";

interface VerifiedGigPoster {
  id: string;
  businessName: string;
  businessDescription?: string;
  location?: string;
  profilePictureUrl?: string;
  userId: string;
}

interface GigSeekerProfile {
  id: string;
  email: string;
  fullName: string;
  phone?: string;
  location?: string;
  profilePictureUrl?: string;
  idDocumentUrl?: string;
  idDocumentType?: string;
  verificationStatus: "unverified" | "pending" | "verified" | "rejected";
  canChat?: string;
  createdAt: string;
}
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { Conversation, Message } from "@shared/schema";

function getImageUrl(url: string | undefined | null): string | undefined {
  if (!url) return undefined;
  if (url.startsWith('/api/s3-proxy/')) return url;
  const s3Match = url.match(/https:\/\/[^\/]+\.s3\.[^\/]+\.amazonaws\.com\/(.+)/);
  if (s3Match) {
    return `/api/s3-proxy/${s3Match[1]}`;
  }
  return url;
}

function ConversationList({ 
  conversations, 
  selectedId, 
  onSelect,
  currentUserId,
}: { 
  conversations: Conversation[]; 
  selectedId: string | null; 
  onSelect: (id: string) => void;
  currentUserId: string;
}) {
  if (conversations.length === 0) {
    return (
      <div className="p-4 text-center text-muted-foreground">
        <MessageSquare className="w-12 h-12 mx-auto mb-2 opacity-50" />
        <p>No conversations yet</p>
        <p className="text-sm mt-1">Find a gig and click "Chat with Poster" to start</p>
        <Link href="/">
          <Button 
            variant="outline" 
            size="sm" 
            className="mt-3"
            data-testid="browse-gigs-btn"
          >
            <Briefcase className="w-4 h-4 mr-2" />
            Browse Gigs
          </Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="divide-y">
      {conversations.map((conv) => {
        const isPoster = conv.posterId === currentUserId;
        const displayName = isPoster ? conv.seekerName : conv.posterName;
        
        return (
          <div
            key={conv.id}
            onClick={() => onSelect(conv.id)}
            className={`p-3 cursor-pointer hover-elevate ${
              selectedId === conv.id ? "bg-accent" : ""
            }`}
            data-testid={`conversation-${conv.id}`}
          >
            <div className="flex items-center gap-2">
              {isPoster ? (
                <Avatar className="h-7 w-7">
                  <AvatarFallback className="bg-primary/10 text-primary text-xs">
                    {conv.seekerName?.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase() || 'GS'}
                  </AvatarFallback>
                </Avatar>
              ) : (
                <Building className="w-5 h-5 text-muted-foreground" />
              )}
              <div className="flex-1 min-w-0">
                <span className="font-medium truncate block">{displayName}</span>
                {conv.jobTitle && (
                  <span className="text-xs text-muted-foreground truncate block" data-testid={`job-title-${conv.id}`}>
                    Re: {conv.jobTitle}
                  </span>
                )}
              </div>
            </div>
            <div className="flex items-center gap-2 mt-1">
              <Clock className="w-3 h-3 text-muted-foreground" />
              <span className="text-xs text-muted-foreground">
                {new Date(conv.updatedAt).toLocaleDateString()}
              </span>
              {conv.status === "active" && (
                <Badge variant="secondary" className="text-xs">Active</Badge>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function FileAttachment({ 
  fileUrl, 
  fileName, 
  fileType, 
  isOwn 
}: { 
  fileUrl: string; 
  fileName: string; 
  fileType: string;
  isOwn: boolean;
}) {
  const isImage = fileType?.startsWith("image/");
  
  return (
    <div className="mt-2">
      {isImage ? (
        <a href={fileUrl} target="_blank" rel="noopener noreferrer" className="block">
          <img 
            src={fileUrl} 
            alt={fileName} 
            className="max-w-full max-h-48 rounded border cursor-pointer hover:opacity-90 transition-opacity"
            data-testid="message-image"
          />
        </a>
      ) : (
        <a 
          href={fileUrl} 
          target="_blank" 
          rel="noopener noreferrer"
          className={`flex items-center gap-2 p-2 rounded border ${
            isOwn ? "bg-primary-foreground/10 border-primary-foreground/20" : "bg-background border-border"
          } hover:opacity-80 transition-opacity`}
          data-testid="message-file"
        >
          <FileText className="w-5 h-5 flex-shrink-0" />
          <span className="text-sm truncate flex-1">{fileName}</span>
          <Download className="w-4 h-4 flex-shrink-0" />
        </a>
      )}
    </div>
  );
}

function MessageBubble({ 
  message, 
  isOwn, 
  onReport 
}: { 
  message: Message; 
  isOwn: boolean;
  onReport?: (messageId: string) => void;
}) {
  const hasFile = message.fileUrl && message.fileName;
  const hasTextContent = message.content && !message.content.startsWith("Shared a file:");
  const isCensored = message.censored === "true";
  
  return (
    <div className={`flex ${isOwn ? "justify-end" : "justify-start"} mb-3 group`}>
      <div className="flex items-start gap-1">
        {!isOwn && onReport && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button 
                variant="ghost" 
                size="icon" 
                className="h-6 w-6 opacity-0 group-hover:opacity-100 transition-opacity"
                data-testid={`report-message-${message.id}`}
              >
                <Flag className="h-3 w-3" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start">
              <DropdownMenuItem onClick={() => onReport(message.id)}>
                <AlertTriangle className="h-4 w-4 mr-2 text-destructive" />
                Report Message
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
        <div 
          className={`max-w-[70%] px-4 py-2 rounded-lg ${
            isOwn 
              ? "bg-primary text-primary-foreground" 
              : "bg-muted"
          }`}
          data-testid={`message-bubble-${message.id}`}
        >
          {isCensored && (
            <p className={`text-xs mb-1 ${isOwn ? "text-primary-foreground/70" : "text-muted-foreground"}`}>
              (Some content was filtered)
            </p>
          )}
          {hasTextContent && (
            <p className="text-sm">{message.content}</p>
          )}
          {hasFile && (
            <FileAttachment 
              fileUrl={message.fileUrl!} 
              fileName={message.fileName!} 
              fileType={message.fileType || ""} 
              isOwn={isOwn}
            />
          )}
          <p className={`text-xs mt-1 ${isOwn ? "text-primary-foreground/70" : "text-muted-foreground"}`}>
            {new Date(message.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </p>
        </div>
      </div>
    </div>
  );
}

function ChatWindow({ 
  conversation, 
  currentUserId,
  currentUserEmail 
}: { 
  conversation: Conversation; 
  currentUserId: string;
  currentUserEmail: string;
}) {
  const { toast } = useToast();
  const [newMessage, setNewMessage] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [reportingMessageId, setReportingMessageId] = useState<string | null>(null);
  const [reportReason, setReportReason] = useState("");
  const [showSeekerProfile, setShowSeekerProfile] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const isPoster = conversation.posterId === currentUserId;

  // Fetch seeker profile when poster is viewing the conversation - scoped to this conversation
  const { data: seekerProfile, isLoading: isLoadingSeekerProfile } = useQuery<GigSeekerProfile>({
    queryKey: [`/api/conversations/${conversation.id}/seeker-profile`],
    enabled: isPoster,
  });

  // Fetch poster profile to get profile picture when seeker is viewing
  const { data: posterProfile } = useQuery<VerifiedGigPoster>({
    queryKey: [`/api/gig-poster-profile/${conversation.posterId}`],
    enabled: !isPoster,
  });

  const posterProfilePicture = posterProfile?.profilePictureUrl;

  const { data: messages = [], isLoading } = useQuery<Message[]>({
    queryKey: ["/api/conversations", conversation.id, "messages"],
    refetchInterval: 3000,
  });

  const sendMessageMutation = useMutation({
    mutationFn: async ({ content, file }: { content: string; file: File | null }) => {
      if (file) {
        // Send message with file
        const formData = new FormData();
        formData.append("content", content);
        formData.append("file", file);
        
        const response = await fetch(`/api/conversations/${conversation.id}/messages/with-file`, {
          method: "POST",
          body: formData,
          credentials: "include",
        });
        
        if (!response.ok) {
          const error = await response.json();
          throw new Error(error.error || "Failed to send message");
        }
        
        return response.json();
      } else {
        // Send text-only message
        const response = await fetch(`/api/conversations/${conversation.id}/messages`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ content }),
          credentials: "include",
        });
        
        if (!response.ok) {
          const error = await response.json();
          throw new Error(error.error || "Failed to send message");
        }
        
        return response.json();
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/conversations", conversation.id, "messages"] });
      setNewMessage("");
      setSelectedFile(null);
      setIsUploading(false);
    },
    onError: (error: Error) => {
      setIsUploading(false);
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const reportMessageMutation = useMutation({
    mutationFn: async ({ messageId, reason }: { messageId: string; reason: string }) => {
      const response = await fetch(`/api/messages/${messageId}/report`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason }),
        credentials: "include",
      });
      
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || "Failed to report message");
      }
      
      return response.json();
    },
    onSuccess: () => {
      toast({ title: "Report Submitted", description: "Thank you for helping keep the community safe." });
      setReportingMessageId(null);
      setReportReason("");
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const handleReportMessage = (messageId: string) => {
    setReportingMessageId(messageId);
    setReportReason("");
  };

  const submitReport = () => {
    if (reportingMessageId) {
      reportMessageMutation.mutate({ messageId: reportingMessageId, reason: reportReason || "Inappropriate content" });
    }
  };

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const handleSend = () => {
    if (newMessage.trim() || selectedFile) {
      setIsUploading(true);
      sendMessageMutation.mutate({ content: newMessage.trim(), file: selectedFile });
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      // Check file size (10MB limit)
      if (file.size > 10 * 1024 * 1024) {
        toast({ title: "Error", description: "File size must be under 10MB", variant: "destructive" });
        return;
      }
      setSelectedFile(file);
    }
  };

  const removeSelectedFile = () => {
    setSelectedFile(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const isOwnMessage = (message: Message) => {
    if (isPoster) {
      return message.senderType === "poster";
    }
    return message.senderType === "seeker";
  };

  const canSend = (newMessage.trim() || selectedFile) && !isUploading && !sendMessageMutation.isPending;

  return (
    <div className="flex flex-col h-full">
      <div className="border-b">
        <div className="p-3 flex items-center gap-2">
          {isPoster ? (
            <Avatar className="h-8 w-8" data-testid="seeker-avatar">
              <AvatarImage src={getImageUrl(seekerProfile?.profilePictureUrl)} />
              <AvatarFallback className="bg-primary/10 text-primary text-sm">
                {conversation.seekerName?.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase() || 'GS'}
              </AvatarFallback>
            </Avatar>
          ) : (
            <Avatar className="h-8 w-8" data-testid="poster-avatar">
              <AvatarImage src={getImageUrl(posterProfilePicture)} />
              <AvatarFallback className="bg-primary/10 text-primary text-sm">
                {conversation.posterName?.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase() || 'GP'}
              </AvatarFallback>
            </Avatar>
          )}
          <div className="flex-1 min-w-0">
            <span className="font-medium block">
              {isPoster ? conversation.seekerName : conversation.posterName}
            </span>
            {conversation.jobTitle && (
              <span className="text-xs text-muted-foreground truncate block" data-testid="chat-job-title">
                Re: {conversation.jobTitle}
              </span>
            )}
          </div>
          {isPoster && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setShowSeekerProfile(!showSeekerProfile)}
              className="ml-auto"
              data-testid="toggle-seeker-profile"
            >
              {showSeekerProfile ? (
                <>
                  <ChevronUp className="w-4 h-4 mr-1" />
                  Hide Profile
                </>
              ) : (
                <>
                  <ChevronDown className="w-4 h-4 mr-1" />
                  View Profile
                </>
              )}
            </Button>
          )}
        </div>

        {/* Seeker Profile Panel - visible only to job posters */}
        {isPoster && showSeekerProfile && (
          <div className="px-3 pb-3 border-t bg-muted/30" data-testid="seeker-profile-panel">
            {isLoadingSeekerProfile ? (
              <div className="py-4 flex justify-center">
                <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-primary"></div>
              </div>
            ) : seekerProfile ? (
              <div className="py-3 space-y-3">
                {/* Profile Header */}
                <div className="flex items-start gap-3">
                  <Avatar className="w-12 h-12">
                    <AvatarImage src={getImageUrl(seekerProfile.profilePictureUrl)} />
                    <AvatarFallback className="bg-primary/10 text-primary">
                      {seekerProfile.fullName?.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase() || 'GS'}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <h3 className="font-semibold" data-testid="seeker-name">{seekerProfile.fullName}</h3>
                      {seekerProfile.verificationStatus === "verified" && (
                        <Badge variant="secondary" className="text-xs" data-testid="seeker-verified-badge">
                          <CheckCircle className="w-3 h-3 mr-1" />
                          Verified
                        </Badge>
                      )}
                    </div>
                    <p className="text-sm text-muted-foreground">Job Seeker</p>
                  </div>
                </div>

                {/* Contact Info */}
                <div className="space-y-2">
                  {seekerProfile.email && (
                    <div className="flex items-center gap-2 text-sm">
                      <Mail className="w-4 h-4 text-muted-foreground" />
                      <span data-testid="seeker-email">{seekerProfile.email}</span>
                    </div>
                  )}
                  {seekerProfile.phone && (
                    <div className="flex items-center gap-2 text-sm">
                      <Phone className="w-4 h-4 text-muted-foreground" />
                      <span data-testid="seeker-phone">{seekerProfile.phone}</span>
                    </div>
                  )}
                  {seekerProfile.location && (
                    <div className="flex items-center gap-2 text-sm">
                      <MapPinned className="w-4 h-4 text-muted-foreground" />
                      <span data-testid="seeker-location">{seekerProfile.location}</span>
                    </div>
                  )}
                </div>

                {/* ID Verification Document */}
                {seekerProfile.idDocumentUrl && (
                  <div className="mt-3 pt-3 border-t">
                    <div className="flex items-center gap-2 mb-2">
                      <Shield className="w-4 h-4 text-primary" />
                      <span className="text-sm font-medium">ID Verification Document</span>
                      {seekerProfile.idDocumentType && (
                        <Badge variant="outline" className="text-xs" data-testid="id-document-type">
                          {seekerProfile.idDocumentType}
                        </Badge>
                      )}
                    </div>
                    <a 
                      href={seekerProfile.idDocumentUrl} 
                      target="_blank" 
                      rel="noopener noreferrer"
                      className="block"
                      data-testid="id-document-link"
                    >
                      <div className="relative rounded-lg overflow-hidden border bg-background hover:opacity-90 transition-opacity cursor-pointer">
                        <img 
                          src={seekerProfile.idDocumentUrl} 
                          alt="ID Verification Document" 
                          className="w-full max-h-48 object-contain"
                          data-testid="id-document-image"
                        />
                        <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/60 to-transparent p-2">
                          <div className="flex items-center gap-1 text-white text-xs">
                            <CreditCard className="w-3 h-3" />
                            <span>Click to view full document</span>
                          </div>
                        </div>
                      </div>
                    </a>
                  </div>
                )}

                {!seekerProfile.idDocumentUrl && (
                  <div className="mt-3 pt-3 border-t">
                    <div className="flex items-center gap-2 text-muted-foreground text-sm">
                      <Shield className="w-4 h-4" />
                      <span>No ID document uploaded yet</span>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="py-4 text-center text-muted-foreground text-sm">
                Could not load seeker profile
              </div>
            )}
          </div>
        )}
      </div>

      <ScrollArea className="flex-1 p-4">
        {isLoading ? (
          <div className="flex items-center justify-center py-8">
            <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary"></div>
          </div>
        ) : messages.length === 0 ? (
          <div className="text-center text-muted-foreground py-8">
            <MessageSquare className="w-8 h-8 mx-auto mb-2 opacity-50" />
            <p>No messages yet</p>
            <p className="text-sm">Start the conversation!</p>
          </div>
        ) : (
          <>
            {messages.map((message) => (
              <MessageBubble 
                key={message.id} 
                message={message} 
                isOwn={isOwnMessage(message)}
                onReport={handleReportMessage}
              />
            ))}
            <div ref={messagesEndRef} />
          </>
        )}
      </ScrollArea>

      <Dialog open={!!reportingMessageId} onOpenChange={(open) => !open && setReportingMessageId(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-destructive" />
              Report Message
            </DialogTitle>
            <DialogDescription>
              Help us keep the community safe by reporting inappropriate content. This message will be reviewed by our team.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="report-reason">Reason for reporting (optional)</Label>
              <Textarea
                id="report-reason"
                placeholder="Describe why you're reporting this message..."
                value={reportReason}
                onChange={(e) => setReportReason(e.target.value)}
                rows={3}
                data-testid="report-reason-input"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setReportingMessageId(null)}>
              Cancel
            </Button>
            <Button 
              variant="destructive" 
              onClick={submitReport}
              disabled={reportMessageMutation.isPending}
              data-testid="submit-report"
            >
              {reportMessageMutation.isPending ? "Submitting..." : "Submit Report"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <div className="border-t p-3">
        {selectedFile && (
          <div className="flex items-center gap-2 mb-2 p-2 bg-muted rounded">
            {selectedFile.type.startsWith("image/") ? (
              <Image className="w-4 h-4 text-muted-foreground" />
            ) : (
              <FileText className="w-4 h-4 text-muted-foreground" />
            )}
            <span className="text-sm truncate flex-1">{selectedFile.name}</span>
            <Button 
              variant="ghost" 
              size="icon" 
              onClick={removeSelectedFile}
              className="h-6 w-6"
              data-testid="remove-file"
            >
              <X className="w-4 h-4" />
            </Button>
          </div>
        )}
        <div className="flex gap-2">
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleFileSelect}
            className="hidden"
            accept="image/*,.pdf,.doc,.docx,.xls,.xlsx,.txt,.csv"
            data-testid="file-input"
          />
          <Button 
            variant="outline" 
            size="icon"
            onClick={() => fileInputRef.current?.click()}
            disabled={isUploading}
            data-testid="attach-file"
          >
            <Paperclip className="w-4 h-4" />
          </Button>
          <Input
            placeholder="Type your message..."
            value={newMessage}
            onChange={(e) => setNewMessage(e.target.value)}
            onKeyPress={handleKeyPress}
            disabled={isUploading || sendMessageMutation.isPending}
            data-testid="message-input"
          />
          <Button 
            onClick={handleSend} 
            disabled={!canSend}
            data-testid="send-message"
          >
            {isUploading ? (
              <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-primary-foreground"></div>
            ) : (
              <Send className="w-4 h-4" />
            )}
          </Button>
        </div>
      </div>
    </div>
  );
}

export default function ChatPage() {
  const [selectedConversationId, setSelectedConversationId] = useState<string | null>(null);
  
  const { data: user } = useQuery<{ id: string; email: string; firstName: string; lastName: string }>({
    queryKey: ["/api/auth/user"],
  });

  const { data: conversations = [], isLoading } = useQuery<Conversation[]>({
    queryKey: ["/api/conversations"],
    enabled: !!user,
  });

  const selectedConversation = conversations.find(c => c.id === selectedConversationId);

  if (!user) {
    return (
      <div className="container mx-auto px-4 py-8">
        <Card className="max-w-md mx-auto">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <MessageSquare className="w-6 h-6" />
              Sign In Required
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-muted-foreground mb-4">
              Please sign in to access your messages and conversations.
            </p>
            <Link href="/">
              <Button data-testid="back-home">
                <ArrowLeft className="w-4 h-4 mr-2" />
                Back to Home
              </Button>
            </Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="flex items-center gap-3 mb-6">
        <Link href="/">
          <Button variant="ghost" size="icon" data-testid="back-button">
            <ArrowLeft className="w-5 h-5" />
          </Button>
        </Link>
        <MessageSquare className="w-8 h-8 text-primary" />
        <div>
          <h1 className="text-2xl font-bold">Messages</h1>
          <p className="text-muted-foreground">Chat with gig posters and seekers</p>
        </div>
      </div>

      <div className="grid md:grid-cols-3 gap-4 h-[calc(100vh-200px)] min-h-[500px]">
        <Card className="md:col-span-1 overflow-hidden">
          <CardHeader className="py-3 border-b flex flex-row items-center justify-between gap-2">
            <CardTitle className="text-lg">Conversations</CardTitle>
          </CardHeader>
          <ScrollArea className="h-[calc(100%-60px)]">
            {isLoading ? (
              <div className="flex items-center justify-center py-8">
                <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary"></div>
              </div>
            ) : (
              <ConversationList
                conversations={conversations}
                selectedId={selectedConversationId}
                onSelect={setSelectedConversationId}
                currentUserId={user.id}
              />
            )}
          </ScrollArea>
        </Card>

        <Card className="md:col-span-2 overflow-hidden">
          {selectedConversation ? (
            <ChatWindow 
              conversation={selectedConversation} 
              currentUserId={user.id}
              currentUserEmail={user.email}
            />
          ) : (
            <div className="flex items-center justify-center h-full text-muted-foreground">
              <div className="text-center">
                <MessageSquare className="w-16 h-16 mx-auto mb-4 opacity-30" />
                <p className="text-lg">Select a conversation</p>
                <p className="text-sm">Choose from the list to start chatting</p>
              </div>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
