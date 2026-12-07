export type ItemType = 'lost' | 'found';

export type ItemStatus = 'active' | 'in_review' | 'matched' | 'claimed' | 'returned';

export type Category = 
  | 'Electronics' 
  | 'Wallets & Bags' 
  | 'Keys & Access Cards' 
  | 'Jewelry & Watches' 
  | 'Documents & IDs' 
  | 'Pets' 
  | 'Apparel & Footwear' 
  | 'Eyewear' 
  | 'Luggage' 
  | 'Musical Instruments' 
  | 'Other';

export interface User {
  id: string;
  name: string;
  email: string;
  avatar: string;
  phone?: string;
  trustScore: number;
  verified: boolean;
  createdAt: string;
}

export interface ItemLocation {
  address: string;
  city: string;
  area: string;
  landmark?: string;
  lat?: number;
  lng?: number;
}

export interface ItemReport {
  id: string;
  type: ItemType;
  title: string;
  category: Category;
  description: string;
  brand?: string;
  color: string;
  location: ItemLocation;
  date: string; // YYYY-MM-DD
  time?: string;
  images: string[];
  distinctiveFeatures: string[];
  secretIdentifiers?: string; // Private verification note (e.g. lock screen code, engraving)
  reward?: string;
  status: ItemStatus;
  holdingStatus?: 'with_finder' | 'with_security' | 'police_station' | 'lost_and_found_office';
  userId: string;
  userContact: {
    name: string;
    email: string;
    phone?: string;
    showPhone: boolean;
  };
  matchCount?: number;
  createdAt: string;
  updatedAt: string;
}

export interface MatchBreakdown {
  itemTypeScore: number;
  colorVisualScore: number;
  brandModelScore: number;
  distinctiveFeaturesScore: number;
  locationProximityScore: number;
  dateTimeScore: number;
}

export interface MatchRecord {
  id: string;
  lostItemId: string;
  foundItemId: string;
  confidenceScore: number; // 0 to 100
  status: 'suggested' | 'reviewing' | 'confirmed' | 'rejected';
  reasoning: string;
  breakdown: MatchBreakdown;
  keyMatches: string[];
  differencesToVerify: string[];
  recommendedVerificationQuestion: string;
  createdAt: string;
  matchedItem?: ItemReport;
}

export interface ClaimRecord {
  id: string;
  itemId: string;
  itemTitle: string;
  itemType: ItemType;
  claimantId: string;
  claimantName: string;
  claimantEmail: string;
  proofDescription: string;
  proofImages?: string[];
  securityAnswers?: string;
  status: 'pending' | 'accepted' | 'declined' | 'completed';
  statusNote?: string;
  createdAt: string;
}

export interface Message {
  id: string;
  conversationId: string;
  itemId: string;
  itemTitle: string;
  senderId: string;
  senderName: string;
  senderAvatar?: string;
  receiverId: string;
  content: string;
  timestamp: string;
  isSystem?: boolean;
}

export interface NotificationItem {
  id: string;
  userId: string;
  title: string;
  message: string;
  type: 'match' | 'claim' | 'message' | 'system';
  relatedItemId?: string;
  relatedMatchId?: string;
  read: boolean;
  createdAt: string;
}

export interface FilterState {
  searchQuery: string;
  type: 'all' | 'lost' | 'found' | 'my_reports';
  category: string;
  city: string;
  dateRange: 'all' | 'today' | 'this_week' | 'this_month';
  status: string;
  sortBy: 'newest' | 'date' | 'highest_match';
}

export interface AIAnalysisResult {
  title?: string;
  category?: Category;
  brand?: string;
  color?: string;
  distinctiveFeatures?: string[];
  suggestedTags?: string[];
  visualDescription?: string;
  confidence?: number;
}
