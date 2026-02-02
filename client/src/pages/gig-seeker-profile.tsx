import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useLocation, useSearch, Link } from "wouter";
import { ArrowLeft, Star, Search, User, Mail, Calendar, Briefcase } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import type { Rating, Job } from "@shared/schema";

interface RatingsResponse {
  ratings: Rating[];
  averageRating: number;
  totalRatings: number;
}

function StarRating({ rating }: { rating: number }) {
  return (
    <div className="flex gap-0.5">
      {[1, 2, 3, 4, 5].map((star) => (
        <Star
          key={star}
          className={`h-4 w-4 ${
            star <= rating
              ? "fill-yellow-400 text-yellow-400"
              : "text-muted-foreground"
          }`}
        />
      ))}
    </div>
  );
}

export default function GigSeekerProfile() {
  const search = useSearch();
  const params = new URLSearchParams(search);
  const emailFromUrl = params.get("email") || "";
  
  const [searchEmail, setSearchEmail] = useState(emailFromUrl);
  const [activeEmail, setActiveEmail] = useState(emailFromUrl);

  const { data: ratingsData, isLoading: ratingsLoading, isError } = useQuery<RatingsResponse>({
    queryKey: ["/api/ratings/gig-seeker", activeEmail],
    queryFn: async () => {
      if (!activeEmail) throw new Error("No email provided");
      const res = await fetch(`/api/ratings/gig-seeker/${encodeURIComponent(activeEmail)}`);
      if (!res.ok) throw new Error("Failed to fetch ratings");
      return res.json();
    },
    enabled: !!activeEmail,
  });

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchEmail.trim()) {
      setActiveEmail(searchEmail.trim().toLowerCase());
    }
  };

  const getRatingLabel = (rating: number) => {
    if (rating >= 4.5) return "Excellent";
    if (rating >= 3.5) return "Very Good";
    if (rating >= 2.5) return "Good";
    if (rating >= 1.5) return "Fair";
    return "Needs Improvement";
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b">
        <div className="container mx-auto px-4 py-4 flex items-center justify-between gap-4">
          <Button variant="ghost" asChild>
            <Link href="/">
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back to Gigs
            </Link>
          </Button>
          <h1 className="text-lg font-semibold">Gig Seeker Profile</h1>
          <div className="w-20" />
        </div>
      </header>

      <main className="container mx-auto px-4 py-8 max-w-3xl">
        <Card className="mb-8">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Search className="h-5 w-5" />
              Find Gig Seeker
            </CardTitle>
            <CardDescription>
              Search for a gig seeker by their email address to view their ratings and reviews
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSearch} className="flex gap-3">
              <Input
                type="email"
                placeholder="Enter gig seeker's email address"
                value={searchEmail}
                onChange={(e) => setSearchEmail(e.target.value)}
                className="flex-1"
                data-testid="input-search-email"
              />
              <Button type="submit" data-testid="button-search-profile">
                <Search className="h-4 w-4 mr-2" />
                Search
              </Button>
            </form>
          </CardContent>
        </Card>

        {activeEmail && (
          <>
            {ratingsLoading ? (
              <Card>
                <CardContent className="py-8 text-center">
                  <p className="text-muted-foreground">Loading profile...</p>
                </CardContent>
              </Card>
            ) : isError ? (
              <Card>
                <CardContent className="py-8 text-center">
                  <p className="text-muted-foreground">Could not load profile. Please try again.</p>
                </CardContent>
              </Card>
            ) : (
              <>
                <Card className="mb-6">
                  <CardContent className="pt-6">
                    <div className="flex flex-col sm:flex-row items-center sm:items-start gap-4">
                      <Avatar className="h-20 w-20">
                        <AvatarFallback className="text-2xl">
                          {activeEmail[0].toUpperCase()}
                        </AvatarFallback>
                      </Avatar>
                      <div className="flex-1 text-center sm:text-left">
                        <div className="flex items-center justify-center sm:justify-start gap-2 mb-1">
                          <Mail className="h-4 w-4 text-muted-foreground" />
                          <span className="text-sm text-muted-foreground">{activeEmail}</span>
                        </div>
                        
                        {ratingsData && ratingsData.totalRatings > 0 ? (
                          <div className="flex flex-col sm:flex-row items-center gap-4 mt-4">
                            <div className="flex items-center gap-2">
                              <div className="text-3xl font-bold">{ratingsData.averageRating}</div>
                              <div className="flex flex-col">
                                <StarRating rating={Math.round(ratingsData.averageRating)} />
                                <span className="text-xs text-muted-foreground">
                                  {ratingsData.totalRatings} review{ratingsData.totalRatings !== 1 ? "s" : ""}
                                </span>
                              </div>
                            </div>
                            <Badge variant="secondary" className="text-sm">
                              {getRatingLabel(ratingsData.averageRating)}
                            </Badge>
                          </div>
                        ) : (
                          <div className="mt-4">
                            <p className="text-muted-foreground">No ratings yet</p>
                          </div>
                        )}
                      </div>
                    </div>
                  </CardContent>
                </Card>

                {ratingsData && ratingsData.ratings.length > 0 && (
                  <div className="space-y-4">
                    <h2 className="text-lg font-semibold">Reviews</h2>
                    {ratingsData.ratings.map((rating) => (
                      <Card key={rating.id} data-testid={`card-rating-${rating.id}`}>
                        <CardContent className="pt-6">
                          <div className="flex items-start justify-between gap-4 flex-wrap mb-3">
                            <div className="flex items-center gap-3">
                              <Avatar className="h-10 w-10">
                                <AvatarFallback className="text-sm">
                                  {rating.posterName.split(" ").map(n => n[0]).join("").toUpperCase().slice(0, 2)}
                                </AvatarFallback>
                              </Avatar>
                              <div>
                                <p className="font-medium">{rating.posterName}</p>
                                <p className="text-xs text-muted-foreground flex items-center gap-1">
                                  <Calendar className="h-3 w-3" />
                                  {new Date(rating.createdAt).toLocaleDateString()}
                                </p>
                              </div>
                            </div>
                            <div className="flex items-center gap-1">
                              <StarRating rating={rating.rating} />
                              <span className="ml-1 font-medium">{rating.rating}/5</span>
                            </div>
                          </div>
                          {rating.review && (
                            <p className="text-sm text-muted-foreground mt-3 pt-3 border-t">
                              "{rating.review}"
                            </p>
                          )}
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                )}

                {ratingsData && ratingsData.ratings.length === 0 && (
                  <Card>
                    <CardContent className="py-8 text-center">
                      <User className="h-12 w-12 mx-auto text-muted-foreground mb-3" />
                      <h3 className="text-lg font-medium mb-1">No Reviews Yet</h3>
                      <p className="text-muted-foreground">
                        This gig seeker hasn't received any ratings yet.
                      </p>
                    </CardContent>
                  </Card>
                )}
              </>
            )}
          </>
        )}

        {!activeEmail && (
          <Card>
            <CardContent className="py-8 text-center">
              <User className="h-12 w-12 mx-auto text-muted-foreground mb-3" />
              <h3 className="text-lg font-medium mb-1">Search for a Gig Seeker</h3>
              <p className="text-muted-foreground">
                Enter an email address above to view their profile and ratings
              </p>
            </CardContent>
          </Card>
        )}
      </main>
    </div>
  );
}
