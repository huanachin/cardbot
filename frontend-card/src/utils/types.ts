export interface DebitCard {
  id: string;
  name: string;
  type: string;
  cardCategory?: string;
  network: string;
  annualFee: number;
  benefits: string[];
  features: string[];
  tags?: string[];
  description: string;
  selling_pitch?: string;
  imageUrl: string;
  cashback?: string;
  currency: string;
  isNew?: boolean;
  recommendedFor: string;
}

export interface CardFilters {
  type?: string;
  cardCategory?: string;
  network?: string;
  currency?: string;
  maxFee?: number;
}

export interface ProjectLocation {
  address: string;
  lat: number;
  lng: number;
  nearbyPlaces?: string[];
}

export interface FloorPlan {
  name: string;
  bedrooms: number;
  bathrooms: number;
  area: number;
  priceFrom: number;
  imageUrl: string;
}

export interface ProjectItem {
  id: string;
  name: string;
  developer: string;
  district: string;
  city: string;
  type: string;
  status: string;
  priceFrom: number;
  priceTo?: number;
  currency: string;
  bedrooms: number[];
  bathrooms: number[];
  areaFrom: number;
  areaTo?: number;
  floors?: number;
  deliveryDate?: string;
  features: string[];
  amenities: string[];
  description: string;
  selling_pitch: string;
  imageUrl: string;
  gallery?: string[];
  location?: ProjectLocation;
  floorPlans?: FloorPlan[];
  tags: string[];
  isNew?: boolean;
}

export interface ProjectFilters {
  district?: string;
  type?: string;
  status?: string;
  maxPrice?: number;
  minBedrooms?: number;
  minBathrooms?: number;
  minArea?: number;
}

export interface MortgageItem {
  id: string;
  name: string;
  type: string;
  currency: string;
  rateFrom: number;
  rateTo?: number;
  rateType: string;
  minAmount: number;
  maxAmount: number;
  minTermYears: number;
  maxTermYears: number;
  financingPct: number;
  propertyType: string;
  benefits: string[];
  requirements: string[];
  features: string[];
  description: string;
  selling_pitch: string;
  imageUrl: string;
  tags: string[];
  isNew?: boolean;
}

export interface MortgageFilters {
  type?: string;
  maxRate?: number;
  currency?: string;
}
