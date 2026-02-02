import { useState, useEffect, useRef } from "react";
import { Link } from "wouter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { 
  ArrowLeft, 
  Plus, 
  Trash2, 
  Upload, 
  Image as ImageIcon, 
  Video, 
  GripVertical,
  Save,
  Eye
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";

export interface CorporateAd {
  id: string;
  type: "image" | "video";
  url: string;
  title: string;
  company: string;
  description: string;
}

const DEFAULT_ADS: CorporateAd[] = [
  {
    id: "1",
    type: "video",
    url: "https://cdn.pixabay.com/video/2024/04/17/208374_large.mp4",
    title: "Luxury Homes & Properties",
    company: "Goldkey Real Estate Ghana",
    description: "Your dream home awaits - Premium properties across Accra"
  },
  {
    id: "2",
    type: "video",
    url: "https://cdn.pixabay.com/video/2022/05/04/115979-706323929_large.mp4",
    title: "Smart Banking Solutions",
    company: "Ghana Commercial Bank",
    description: "Digital banking made simple - Open an account today"
  },
  {
    id: "3",
    type: "video",
    url: "https://cdn.pixabay.com/video/2023/04/22/160032-820167242_large.mp4",
    title: "Premium Auto Sales",
    company: "AutoHub Motors Ghana",
    description: "Quality cars at unbeatable prices - Visit our showroom"
  }
];

const ADS_VERSION = "v3"; // Increment to force refresh of cached ads with working video URLs

export function getCorporateAds(): CorporateAd[] {
  const savedVersion = localStorage.getItem("akwaaba_corporate_ads_version");
  const saved = localStorage.getItem("akwaaba_corporate_ads");
  
  // Force reset if version changed (new video URLs)
  if (savedVersion !== ADS_VERSION) {
    localStorage.removeItem("akwaaba_corporate_ads");
    localStorage.setItem("akwaaba_corporate_ads_version", ADS_VERSION);
    return DEFAULT_ADS;
  }
  
  if (saved) {
    try {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
      return DEFAULT_ADS;
    } catch {
      return DEFAULT_ADS;
    }
  }
  return DEFAULT_ADS;
}

export default function CorporateAdsSettings() {
  const [ads, setAds] = useState<CorporateAd[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();

  useEffect(() => {
    setAds(getCorporateAds());
  }, []);

  const saveAds = (newAds: CorporateAd[]) => {
    localStorage.setItem("akwaaba_corporate_ads", JSON.stringify(newAds));
    setAds(newAds);
    toast({
      title: "Saved",
      description: "Corporate ads updated successfully",
    });
  };

  const addNewAd = () => {
    const newAd: CorporateAd = {
      id: Date.now().toString(),
      type: "image",
      url: "",
      title: "New Advertisement",
      company: "Company Name",
      description: "Ad description"
    };
    setAds([...ads, newAd]);
  };

  const updateAd = (id: string, updates: Partial<CorporateAd>) => {
    setAds(ads.map(ad => ad.id === id ? { ...ad, ...updates } : ad));
  };

  const deleteAd = (id: string) => {
    setAds(ads.filter(ad => ad.id !== id));
  };

  const handleFileUpload = async (adId: string, file: File) => {
    setIsUploading(true);
    try {
      const formData = new FormData();
      formData.append("gigImages", file);

      const response = await fetch("/api/upload/gig-images", {
        method: "POST",
        body: formData,
        credentials: "include"
      });

      if (!response.ok) {
        throw new Error("Upload failed");
      }

      const data = await response.json();
      const fileUrl = data.filePaths[0];
      const fileType = file.type.startsWith("video/") ? "video" : "image";

      updateAd(adId, { url: fileUrl, type: fileType });
      toast({
        title: "Uploaded",
        description: `${fileType === "video" ? "Video" : "Image"} uploaded successfully`,
      });
    } catch (error) {
      toast({
        title: "Upload failed",
        description: "Please make sure you are logged in and try again",
        variant: "destructive"
      });
    } finally {
      setIsUploading(false);
    }
  };

  if (!import.meta.env.DEV) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Card className="p-8 text-center">
          <h2 className="text-xl font-bold mb-2">Developer Access Only</h2>
          <p className="text-muted-foreground mb-4">This page is only available in developer mode.</p>
          <Link href="/">
            <Button>Go Home</Button>
          </Link>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-50 border-b bg-background/95 backdrop-blur">
        <div className="container mx-auto px-4 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <Link href="/">
              <Button variant="ghost" size="icon" data-testid="button-back">
                <ArrowLeft className="h-4 w-4" />
              </Button>
            </Link>
            <div>
              <h1 className="text-lg font-bold">Corporate Ads Settings</h1>
              <p className="text-xs text-muted-foreground">Manage advertisement slides</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant="outline" className="bg-amber-100 text-amber-700 border-amber-300">
              DEV MODE
            </Badge>
            <Button onClick={() => saveAds(ads)} data-testid="button-save-all">
              <Save className="h-4 w-4 mr-2" />
              Save All
            </Button>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 py-8">
        <div className="max-w-4xl mx-auto space-y-6">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div>
              <h2 className="text-xl font-semibold">Advertisement Slides</h2>
              <p className="text-sm text-muted-foreground">
                Upload images or videos for the corporate ads slider
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Button 
                variant="outline" 
                onClick={() => {
                  localStorage.removeItem("akwaaba_corporate_ads");
                  setAds(DEFAULT_ADS);
                  toast({ title: "Reset", description: "Restored sample video ads" });
                }} 
                data-testid="button-reset-defaults"
              >
                Reset to Samples
              </Button>
              <Button onClick={addNewAd} data-testid="button-add-ad">
                <Plus className="h-4 w-4 mr-2" />
                Add New Ad
              </Button>
            </div>
          </div>

          {ads.length === 0 ? (
            <Card className="p-12 text-center">
              <ImageIcon className="h-12 w-12 mx-auto text-muted-foreground/50 mb-4" />
              <h3 className="text-lg font-semibold mb-2">No Advertisements</h3>
              <p className="text-muted-foreground mb-4">
                Add your first corporate advertisement
              </p>
              <Button onClick={addNewAd}>
                <Plus className="h-4 w-4 mr-2" />
                Add Advertisement
              </Button>
            </Card>
          ) : (
            <div className="space-y-4">
              {ads.map((ad, index) => (
                <Card key={ad.id} className="overflow-hidden" data-testid={`card-ad-${ad.id}`}>
                  <div className="flex">
                    <div className="w-48 h-32 bg-muted flex-shrink-0 relative overflow-hidden group">
                      {ad.url ? (
                        ad.type === "video" ? (
                          <video
                            src={ad.url}
                            className="w-full h-full object-cover cursor-pointer"
                            muted
                            loop
                            playsInline
                            controls
                            data-testid={`video-preview-${ad.id}`}
                          />
                        ) : (
                          <img
                            src={ad.url}
                            alt={ad.title}
                            className="w-full h-full object-cover"
                          />
                        )
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-muted-foreground">
                          <ImageIcon className="h-8 w-8" />
                        </div>
                      )}
                      <div className="absolute top-2 left-2">
                        <Badge variant="secondary" className="text-xs">
                          #{index + 1}
                        </Badge>
                      </div>
                      {ad.type === "video" && (
                        <Badge className="absolute top-2 right-2 bg-red-500">
                          <Video className="h-3 w-3" />
                        </Badge>
                      )}
                    </div>
                    
                    <div className="flex-1 p-4">
                      <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <Label htmlFor={`title-${ad.id}`}>Title</Label>
                          <Input
                            id={`title-${ad.id}`}
                            value={ad.title}
                            onChange={(e) => updateAd(ad.id, { title: e.target.value })}
                            placeholder="Ad title"
                            data-testid={`input-title-${ad.id}`}
                          />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor={`company-${ad.id}`}>Company</Label>
                          <Input
                            id={`company-${ad.id}`}
                            value={ad.company}
                            onChange={(e) => updateAd(ad.id, { company: e.target.value })}
                            placeholder="Company name"
                            data-testid={`input-company-${ad.id}`}
                          />
                        </div>
                        <div className="space-y-2 col-span-2">
                          <Label htmlFor={`description-${ad.id}`}>Description</Label>
                          <Input
                            id={`description-${ad.id}`}
                            value={ad.description}
                            onChange={(e) => updateAd(ad.id, { description: e.target.value })}
                            placeholder="Short description"
                            data-testid={`input-description-${ad.id}`}
                          />
                        </div>
                        <div className="space-y-2 col-span-2">
                          <Label>Media URL (or upload below)</Label>
                          <Input
                            value={ad.url}
                            onChange={(e) => updateAd(ad.id, { url: e.target.value })}
                            placeholder="https://..."
                            data-testid={`input-url-${ad.id}`}
                          />
                        </div>
                      </div>
                      
                      <div className="flex items-center gap-2 mt-4">
                        <input
                          type="file"
                          accept="image/*,video/*"
                          className="hidden"
                          id={`file-${ad.id}`}
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (file) handleFileUpload(ad.id, file);
                          }}
                        />
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => document.getElementById(`file-${ad.id}`)?.click()}
                          disabled={isUploading}
                          data-testid={`button-upload-${ad.id}`}
                        >
                          <Upload className="h-4 w-4 mr-2" />
                          {isUploading ? "Uploading..." : "Upload Media"}
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => updateAd(ad.id, { type: ad.type === "image" ? "video" : "image" })}
                          data-testid={`button-toggle-type-${ad.id}`}
                        >
                          {ad.type === "image" ? (
                            <>
                              <Video className="h-4 w-4 mr-2" />
                              Set as Video
                            </>
                          ) : (
                            <>
                              <ImageIcon className="h-4 w-4 mr-2" />
                              Set as Image
                            </>
                          )}
                        </Button>
                        <div className="flex-1" />
                        <Button
                          variant="destructive"
                          size="sm"
                          onClick={() => deleteAd(ad.id)}
                          data-testid={`button-delete-${ad.id}`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          )}

          <Card className="p-4 bg-muted/50">
            <div className="flex items-start gap-3">
              <Eye className="h-5 w-5 text-muted-foreground mt-0.5" />
              <div>
                <h3 className="font-medium mb-1">Preview</h3>
                <p className="text-sm text-muted-foreground">
                  Go to the homepage to see how your ads appear in the slider. 
                  Changes are saved to your browser and will persist across sessions.
                </p>
              </div>
            </div>
          </Card>
        </div>
      </main>
    </div>
  );
}
