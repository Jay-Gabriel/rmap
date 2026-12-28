export type AmenityState = 'yes' | 'no' | 'unknown';
export type SaveKind = 'liked' | 'interested';
export type FoodCategory = 'all' | 'cafe' | 'food' | 'dessert' | 'late_night';
export type CollectionIconKey = 'coffee' | 'iced-coffee' | 'noodles' | 'cake' | 'pho';

export interface ReviewerCollection {
  id: string;
  title: string;
  coverImageUrl: string;
  description: string;
  slug: string;
  iconKey: CollectionIconKey;
  placeIds: string[];
}

export interface ReviewerProfile {
  slug: string;
  name: string;
  handle: string;
  city: string;
  id: string;
  verified: boolean;
  bio: string;
  cover: string | null;
  avatarUrl: string;
  featuredPlaceId: string;
  collections: ReviewerCollection[];
  legacyLinks: Pick<ReviewerCollection,'slug'|'title'|'placeIds'>[];
}

export interface VideoCard {
  id: string;
  reviewerSlug: string;
  reviewerName: string;
  reviewerHandle: string;
  tiktokUrl: string;
  thumbnailUrl?: string;
  reviewer_id: string;
  video_key: string;
  note: string;
  postedAt: string;
}

export interface Place {
  id: string;
  name: string;
  brandName: string;
  branchLabel: string;
  shortStreet: string;
  category: 'cafe' | 'restaurant' | 'fast_food';
  foodCategory: Exclude<FoodCategory, 'all'>;
  area: string;
  address: string;
  lat: number;
  lng: number;
  distanceMeters: number | null;
  mapsQuery: string;
  directionsEnabled: boolean;
  openingHoursText: string | null;
  isOpenNow: boolean | null;
  priceMinVnd: number | null;
  priceMaxVnd: number | null;
  priceUnit: string | null;
  summaryText: string;
  purposeTags: string[];
  amenities: {
    carParking: AmenityState;
    airConditioning: AmenityState;
    kidsPlayArea: AmenityState;
    petFriendly: AmenityState;
  };
  menuUrl: string | null;
  googlePhotosUrl: string | null;
  shopeefoodUrl: string | null;
  coverImageUrl: string;
  verifiedAt: string;
  reasonHint: string;
  videoCards: VideoCard[];
}

export function normalizeVietnamese(input: string): string {
  return input
    .toLowerCase()
    .replace(/đ/g, 'd')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

export function getReviewerCount(place: Place): number {
  return new Set(place.videoCards.map((c) => c.reviewerSlug)).size;
}

export function formatDistance(meters: number | null): string {
  if (meters == null) return "";
  return meters >= 1000 ? `${(meters / 1000).toFixed(1).replace('.', ',')} km` : `${meters} m`;
}

export function formatPriceRange(place: Place): string {
  if (place.priceMinVnd === null) return 'Chưa rõ giá';
  const minK = Math.round(place.priceMinVnd / 1000);
  const maxK = Math.round((place.priceMaxVnd ?? place.priceMinVnd) / 1000);
  return `${minK}–${maxK}k`;
}
