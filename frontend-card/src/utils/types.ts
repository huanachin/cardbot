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
