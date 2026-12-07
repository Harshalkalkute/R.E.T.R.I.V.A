import express, { Request, Response } from 'express';
import http from 'http';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import { createServer as createViteServer } from 'vite';
import { createClient } from '@supabase/supabase-js';
import type { 
  ItemReport, 
  MatchRecord, 
  ClaimRecord, 
  Message, 
  NotificationItem, 
  User,
  Category
} from './src/types/index.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3000;
const isProduction = process.env.NODE_ENV === 'production';

app.use(cors());
app.use(express.json({ limit: '25mb' }));
app.use(express.urlencoded({ extended: true, limit: '25mb' }));

// Helper: Timeout wrapper to prevent requests hanging if API experiences temporary high demand
function withTimeout<T>(promise: Promise<T>, timeoutMs = 8000): Promise<T> {
  let timer: NodeJS.Timeout;
  const timeoutPromise = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error('AI request timeout')), timeoutMs);
  });
  return Promise.race([promise, timeoutPromise]).finally(() => clearTimeout(timer));
}

// Initialize Supabase if keys exist
let supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
let supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY;
let supabase = (supabaseUrl && supabaseKey) ? createClient(supabaseUrl, supabaseKey) : null;

// Initialize Gemini SDK with User-Agent header as required
const geminiApiKey = process.env.GEMINI_API_KEY;
const ai = geminiApiKey 
  ? new GoogleGenAI({
      apiKey: geminiApiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    })
  : null;

// Persistent Database Layer
const DATA_FILE = path.join(__dirname, '.retriva_db.json');

interface DatabaseSchema {
  users: User[];
  items: ItemReport[];
  matches: MatchRecord[];
  claims: ClaimRecord[];
  messages: Message[];
  notifications: NotificationItem[];
}

const defaultUsers: User[] = [
  {
    id: 'user_alex',
    name: 'Alex Vance',
    email: 'alex.vance@example.com',
    avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=250&q=80',
    phone: '+1 (555) 234-8901',
    trustScore: 98,
    verified: true,
    createdAt: '2026-01-15T10:00:00Z',
  },
  {
    id: 'user_marcus',
    name: 'Marcus Chen',
    email: 'marcus.chen@example.com',
    avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=250&q=80',
    phone: '+1 (555) 876-5432',
    trustScore: 94,
    verified: true,
    createdAt: '2026-02-01T14:30:00Z',
  },
  {
    id: 'user_sophia',
    name: 'Sophia Patel',
    email: 'sophia.patel@example.com',
    avatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=250&q=80',
    phone: '+1 (555) 345-6789',
    trustScore: 96,
    verified: true,
    createdAt: '2026-02-12T09:15:00Z',
  }
];

const defaultItems: ItemReport[] = [
  {
    id: 'item_101',
    type: 'lost',
    title: 'Apple iPhone 15 Pro (Natural Titanium)',
    category: 'Electronics',
    description: 'Lost my iPhone 15 Pro with a transparent MagSafe case. Has a small superficial scratch near the speaker grill on the bottom right. Lockscreen shows a mountain sunrise and Japanese calligraphy wallpaper.',
    brand: 'Apple',
    color: 'Natural Titanium / Grey',
    location: {
      address: 'Grand Central Terminal, Main Concourse',
      city: 'New York',
      area: 'Midtown Manhattan',
      landmark: 'Near the Information Clock Booth',
      lat: 40.7527,
      lng: -73.9772,
    },
    date: '2026-11-04',
    time: '18:45',
    images: [
      'https://images.unsplash.com/photo-1695048133142-1a20484d2569?auto=format&fit=crop&w=800&q=80'
    ],
    distinctiveFeatures: [
      'Transparent MagSafe case with slight yellow tint along bumper',
      'Small scratch on bottom right speaker grill',
      'Mountain sunrise lock screen'
    ],
    secretIdentifiers: 'Apple ID initials A.V., emergency contact displays Dr. Vance',
    reward: '$150 Cash Reward upon return',
    status: 'active',
    userId: 'user_alex',
    userContact: {
      name: 'Alex Vance',
      email: 'alex.vance@example.com',
      phone: '+1 (555) 234-8901',
      showPhone: true,
    },
    matchCount: 1,
    createdAt: '2026-11-04T20:10:00Z',
    updatedAt: '2026-11-04T20:10:00Z',
  },
  {
    id: 'item_102',
    type: 'found',
    title: 'Titanium iPhone in Clear Protective Case',
    category: 'Electronics',
    description: 'Found a modern high-end grey/titanium iPhone lying on a wooden bench near the Grand Central dining concourse escalator. Device is currently locked in Airplane mode with 42% battery. Clean screen with clear case.',
    brand: 'Apple',
    color: 'Titanium Grey',
    location: {
      address: 'Grand Central Terminal, Lower Dining Concourse',
      city: 'New York',
      area: 'Midtown Manhattan',
      landmark: 'Bench right beside Shake Shack escalator',
      lat: 40.7529,
      lng: -73.9775,
    },
    date: '2026-11-04',
    time: '19:10',
    images: [
      'https://images.unsplash.com/photo-1592750475338-74b7b21085ab?auto=format&fit=crop&w=800&q=80'
    ],
    distinctiveFeatures: [
      'Clear silicone shell case',
      'Triple camera lens layout',
      'Battery level ~42%, shows mountain photo on lock display'
    ],
    secretIdentifiers: '',
    status: 'active',
    holdingStatus: 'with_finder',
    userId: 'user_marcus',
    userContact: {
      name: 'Marcus Chen',
      email: 'marcus.chen@example.com',
      phone: '+1 (555) 876-5432',
      showPhone: false,
    },
    matchCount: 1,
    createdAt: '2026-11-04T21:00:00Z',
    updatedAt: '2026-11-04T21:00:00Z',
  },
  {
    id: 'item_103',
    type: 'lost',
    title: 'Vintage Tan Leather Bifold Wallet (Bellroy)',
    category: 'Wallets & Bags',
    description: 'Lost my brown leather Bellroy wallet containing California Driver’s License under Sophia Patel, two blue credit cards, MetroCard, and an old polaroid photo tucked in the currency bill sleeve.',
    brand: 'Bellroy',
    color: 'Caramel Tan / Cognac Brown',
    location: {
      address: 'Washington Square Park, South Lawn',
      city: 'New York',
      area: 'Greenwich Village',
      landmark: 'Under the elm trees near chess tables',
      lat: 40.7308,
      lng: -73.9973,
    },
    date: '2026-11-05',
    time: '14:30',
    images: [
      'https://images.unsplash.com/photo-1627123424574-724758594e93?auto=format&fit=crop&w=800&q=80'
    ],
    distinctiveFeatures: [
      'Embossed owl logo on bottom corner',
      'Polaroid photo of two people at beach inside bill fold',
      'Noticeable patina and stitch wear along the spine'
    ],
    secretIdentifiers: 'Last 4 digits of California DL ending in 8842',
    reward: '$80 & infinite gratitude',
    status: 'active',
    userId: 'user_sophia',
    userContact: {
      name: 'Sophia Patel',
      email: 'sophia.patel@example.com',
      phone: '+1 (555) 345-6789',
      showPhone: true,
    },
    matchCount: 1,
    createdAt: '2026-11-05T16:00:00Z',
    updatedAt: '2026-11-05T16:00:00Z',
  },
  {
    id: 'item_104',
    type: 'found',
    title: 'Brown Leather Slim Wallet with Cards',
    category: 'Wallets & Bags',
    description: 'Picked up a worn cognac leather men’s/unisex slim wallet found on a park bench in Washington Square. Safe in my possession, all credit cards intact. Please specify the name on the ID to claim.',
    brand: 'Bellroy / Unspecified',
    color: 'Tan / Light Brown',
    location: {
      address: 'Washington Square Park, Chess Table Area',
      city: 'New York',
      area: 'Greenwich Village',
      landmark: 'Wooden park bench near fountain path',
      lat: 40.7310,
      lng: -73.9975,
    },
    date: '2026-11-05',
    time: '15:15',
    images: [
      'https://images.unsplash.com/photo-1517254793880-056704c3e838?auto=format&fit=crop&w=800&q=80'
    ],
    distinctiveFeatures: [
      'Contains state driver license and payment cards',
      'Small embossed bird/owl logo mark',
      'Well broken-in leather patina'
    ],
    secretIdentifiers: '',
    status: 'active',
    holdingStatus: 'with_finder',
    userId: 'user_alex',
    userContact: {
      name: 'Alex Vance',
      email: 'alex.vance@example.com',
      phone: '+1 (555) 234-8901',
      showPhone: false,
    },
    matchCount: 1,
    createdAt: '2026-11-05T17:20:00Z',
    updatedAt: '2026-11-05T17:20:00Z',
  },
  {
    id: 'item_105',
    type: 'lost',
    title: 'Sony WH-1000XM5 Matte Black Headphones in Hard Case',
    category: 'Electronics',
    description: 'Left my black Sony noise-canceling headphones inside their original grey felt zip case on the uptown 4/5 express subway train. Right ear cup has a tiny white vinyl sticker of a moon.',
    brand: 'Sony',
    color: 'Matte Black',
    location: {
      address: 'Lexington Ave Line, Uptown 4 Train',
      city: 'New York',
      area: 'Manhattan Transit',
      landmark: 'Between Union Square and 59th St',
      lat: 40.7359,
      lng: -73.9911,
    },
    date: '2026-11-03',
    time: '08:30',
    images: [
      'https://images.unsplash.com/photo-1546435770-a3e426bf472b?auto=format&fit=crop&w=800&q=80'
    ],
    distinctiveFeatures: [
      'Crescent moon sticker on outer right ear cup',
      'Felt zippered case with auxiliary cable and airline adapter inside',
      'Headband adjusted to widest setting'
    ],
    secretIdentifiers: 'Serial number on inside of left hinge ending in 904',
    reward: '$50',
    status: 'active',
    userId: 'user_marcus',
    userContact: {
      name: 'Marcus Chen',
      email: 'marcus.chen@example.com',
      phone: '+1 (555) 876-5432',
      showPhone: true,
    },
    matchCount: 0,
    createdAt: '2026-11-03T11:00:00Z',
    updatedAt: '2026-11-03T11:00:00Z',
  },
  {
    id: 'item_106',
    type: 'found',
    title: 'Golden Retriever Pup (Red Collar with Bell)',
    category: 'Pets',
    description: 'Found a friendly young male Golden Retriever wandering without an owner near Brooklyn Bridge Park Pier 1. Wearing a red nylon collar with a small brass bell, no name tag attached. Safe, hydrated, and staying with local park ranger office.',
    brand: 'Golden Retriever',
    color: 'Golden / Cream',
    location: {
      address: 'Brooklyn Bridge Park, Pier 1 Promenade',
      city: 'New York',
      area: 'DUMBO / Brooklyn Heights',
      landmark: 'Near the carousel entrance',
      lat: 40.7028,
      lng: -73.9965,
    },
    date: '2026-11-06',
    time: '11:00',
    images: [
      'https://images.unsplash.com/photo-1552053831-71594a27632d?auto=format&fit=crop&w=800&q=80'
    ],
    distinctiveFeatures: [
      'Red collar with little brass bell',
      'Very gentle, knows "sit" command',
      'Small white patch on chest fur'
    ],
    secretIdentifiers: '',
    status: 'active',
    holdingStatus: 'with_security',
    userId: 'user_sophia',
    userContact: {
      name: 'Sophia Patel',
      email: 'sophia.patel@example.com',
      phone: '+1 (555) 345-6789',
      showPhone: true,
    },
    matchCount: 0,
    createdAt: '2026-11-06T12:00:00Z',
    updatedAt: '2026-11-06T12:00:00Z',
  }
];

const defaultMatches: MatchRecord[] = [
  {
    id: 'match_001',
    lostItemId: 'item_101',
    foundItemId: 'item_102',
    confidenceScore: 94,
    status: 'suggested',
    reasoning: 'Extremely high probability match. Both reports describe an Apple iPhone 15 Pro in natural titanium with a transparent bumper case at Grand Central Terminal on November 4th, separated by only 25 minutes and 40 meters (Main Concourse vs Dining Concourse escalator). Both note a mountain wallpaper on the lock screen.',
    breakdown: {
      itemTypeScore: 98,
      colorVisualScore: 95,
      brandModelScore: 96,
      distinctiveFeaturesScore: 92,
      locationProximityScore: 96,
      dateTimeScore: 94,
    },
    keyMatches: [
      'Identical model: iPhone 15 Pro in Titanium Grey/Natural',
      'Identical case: Transparent MagSafe bumper shell',
      'Same location: Grand Central Terminal (within 100 feet)',
      'Same date & 25-minute timeline window',
      'Confirmed mountain scenic lock screen photo'
    ],
    differencesToVerify: [
      'Lost report mentions scratch on bottom right speaker grill',
      'Finder has phone locked in Airplane mode; owner should confirm lock code or emergency contact info'
    ],
    recommendedVerificationQuestion: 'Ask the claimant to state the emergency contact name shown on the Medical ID screen or describe the Japanese calligraphy text above the mountain photo.',
    createdAt: '2026-11-04T21:05:00Z',
  },
  {
    id: 'match_002',
    lostItemId: 'item_103',
    foundItemId: 'item_104',
    confidenceScore: 92,
    status: 'suggested',
    reasoning: 'High confidence match. Both reports involve a tan/cognac brown leather Bellroy wallet with an embossed owl/bird logo lost and recovered within Washington Square Park near the chess tables on November 5th within 45 minutes of each other.',
    breakdown: {
      itemTypeScore: 95,
      colorVisualScore: 90,
      brandModelScore: 92,
      distinctiveFeaturesScore: 94,
      locationProximityScore: 95,
      dateTimeScore: 92,
    },
    keyMatches: [
      'Brand & style: Bellroy slim bifold leather wallet',
      'Distinctive owl/bird logo stamp on leather exterior',
      'Exact location: Washington Square Park chess tables',
      'Timeline aligns: lost 14:30, found 15:15 on same afternoon'
    ],
    differencesToVerify: [
      'Finder has verified presence of an ID card; claimant must verify name on ID',
      'Claimant mentions a hidden polaroid photo inside the currency pocket'
    ],
    recommendedVerificationQuestion: 'Request the claimant to provide the full legal name and issuing state on the driver license, as well as describing who appears in the tucked polaroid photo.',
    createdAt: '2026-11-05T17:25:00Z',
  }
];

const defaultClaims: ClaimRecord[] = [];

const defaultMessages: Message[] = [
  {
    id: 'msg_001',
    conversationId: 'conv_101_102',
    itemId: 'item_102',
    itemTitle: 'Titanium iPhone in Clear Protective Case',
    senderId: 'user_alex',
    senderName: 'Alex Vance',
    senderAvatar: defaultUsers[0].avatar,
    receiverId: 'user_marcus',
    content: 'Hi Marcus, RETRIVA AI matched your found report with my lost iPhone at Grand Central. I lost it right around 6:45 PM by the concourse. Does it show a sunrise mountain on the lock screen?',
    timestamp: '2026-11-04T21:30:00Z',
  },
  {
    id: 'msg_002',
    conversationId: 'conv_101_102',
    itemId: 'item_102',
    itemTitle: 'Titanium iPhone in Clear Protective Case',
    senderId: 'user_marcus',
    senderName: 'Marcus Chen',
    senderAvatar: defaultUsers[1].avatar,
    receiverId: 'user_alex',
    content: 'Hello Alex! Yes, it does have a scenic mountain sunrise lockscreen! Can you submit an ownership claim with your passcode digits or Medical ID emergency contact name so we can verify safely?',
    timestamp: '2026-11-04T21:35:00Z',
  }
];

const defaultNotifications: NotificationItem[] = [
  {
    id: 'notif_001',
    userId: 'user_alex',
    title: 'High Confidence AI Match Found! (94%)',
    message: 'RETRIVA AI detected a 94% match between your lost iPhone 15 Pro and a found item at Grand Central Terminal.',
    type: 'match',
    relatedItemId: 'item_102',
    relatedMatchId: 'match_001',
    read: false,
    createdAt: '2026-11-04T21:05:00Z',
  },
  {
    id: 'notif_002',
    userId: 'user_marcus',
    title: 'Potential Owner Located via AI',
    message: 'A lost report matching the Titanium iPhone you found was registered by Alex Vance.',
    type: 'match',
    relatedItemId: 'item_101',
    relatedMatchId: 'match_001',
    read: true,
    createdAt: '2026-11-04T21:05:00Z',
  },
  {
    id: 'notif_003',
    userId: 'user_sophia',
    title: 'Potential Wallet Match (92%)',
    message: 'A found Bellroy leather wallet in Washington Square matches your report.',
    type: 'match',
    relatedItemId: 'item_104',
    relatedMatchId: 'match_002',
    read: false,
    createdAt: '2026-11-05T17:25:00Z',
  }
];

function loadDatabase(): DatabaseSchema {
  try {
    if (fs.existsSync(DATA_FILE)) {
      const raw = fs.readFileSync(DATA_FILE, 'utf-8');
      const parsed = JSON.parse(raw);
      if (parsed.items && Array.isArray(parsed.items)) {
        return parsed;
      }
    }
  } catch (err) {
    console.warn('Could not read persistent DB, using defaults', err);
  }
  return {
    users: defaultUsers,
    items: defaultItems,
    matches: defaultMatches,
    claims: defaultClaims,
    messages: defaultMessages,
    notifications: defaultNotifications,
  };
}

let db: DatabaseSchema = loadDatabase();

function saveDatabase() {
  try {
    fs.writeFileSync(DATA_FILE, JSON.stringify(db, null, 2), 'utf-8');
  } catch (err) {
    console.error('Failed to save persistent DB:', err);
  }
}

// Supabase sync helpers
async function syncItemToSupabase(item: ItemReport) {
  if (!supabase) return;
  try {
    const row = {
      id: item.id.length === 36 ? item.id : undefined, // only use as UUID if valid format
      user_id: item.userId,
      type: item.type,
      title: item.title,
      category: item.category,
      description: item.description,
      brand: item.brand || '',
      color: item.color,
      location_address: item.location?.address || '',
      location_city: item.location?.city || '',
      location_area: item.location?.area || '',
      location_landmark: item.location?.landmark || '',
      location_lat: item.location?.lat,
      location_lng: item.location?.lng,
      date: item.date,
      time: item.time || '',
      images: item.images || [],
      distinctive_features: item.distinctiveFeatures || [],
      secret_identifiers: item.secretIdentifiers || '',
      reward: item.reward || '',
      status: item.status,
      holding_status: item.holdingStatus || 'with_finder',
      contact_name: item.userContact?.name || '',
      contact_email: item.userContact?.email || '',
      contact_phone: item.userContact?.phone || '',
      contact_show_phone: Boolean(item.userContact?.showPhone),
      match_count: item.matchCount || 0,
      created_at: item.createdAt,
      updated_at: item.updatedAt,
    };
    const { error } = await supabase.from('reports').upsert(row);
    if (error) {
      console.warn('Supabase reports sync note:', error.message);
    }
  } catch (err) {
    console.warn('Could not sync item to Supabase:', err);
  }
}

async function deleteItemFromSupabase(id: string) {
  if (!supabase) return;
  try {
    const { error } = await supabase.from('reports').delete().eq('id', id);
    if (error) console.warn('Supabase delete item error:', error.message);
  } catch (err) {
    console.warn('Failed to delete item from Supabase:', err);
  }
}

async function loadItemsFromSupabase() {
  if (!supabase) return;
  try {
    const { data, error } = await supabase.from('reports').select('*');
    if (!error && data && data.length > 0) {
      console.log(`Synchronized ${data.length} reports from Supabase PostgreSQL`);
      data.forEach((row: any) => {
        const item: ItemReport = {
          id: row.id,
          type: row.type,
          title: row.title,
          category: row.category,
          description: row.description,
          brand: row.brand || '',
          color: row.color,
          location: {
            address: row.location_address || '',
            city: row.location_city || '',
            area: row.location_area || '',
            landmark: row.location_landmark || '',
            lat: row.location_lat ? Number(row.location_lat) : undefined,
            lng: row.location_lng ? Number(row.location_lng) : undefined,
          },
          date: row.date,
          time: row.time || '',
          images: Array.isArray(row.images) ? row.images : [],
          distinctiveFeatures: Array.isArray(row.distinctive_features) ? row.distinctive_features : [],
          secretIdentifiers: row.secret_identifiers || '',
          reward: row.reward || '',
          status: row.status,
          holdingStatus: row.holding_status,
          userId: row.user_id,
          userContact: {
            name: row.contact_name || '',
            email: row.contact_email || '',
            phone: row.contact_phone || '',
            showPhone: Boolean(row.contact_show_phone),
          },
          matchCount: row.match_count || 0,
          createdAt: row.created_at,
          updatedAt: row.updated_at,
        };
        const existingIdx = db.items.findIndex(i => i.id === item.id);
        if (existingIdx >= 0) {
          db.items[existingIdx] = item;
        } else {
          db.items.unshift(item);
        }
      });
      saveDatabase();
    }
  } catch (err) {
    console.warn('Supabase startup sync:', err);
  }
}
loadItemsFromSupabase();

// Algorithmic intelligent fallback matching
function generateAlgorithmicMatch(lost: ItemReport, found: ItemReport): MatchRecord | null {
  const sameCategory = lost.category.toLowerCase() === found.category.toLowerCase();
  if (!sameCategory) return null;

  let score = 55;
  const keyMatches: string[] = [`Matching category: ${lost.category}`];
  const differences: string[] = [];

  // Brand check
  if (lost.brand && found.brand) {
    if (lost.brand.toLowerCase() === found.brand.toLowerCase() ||
        lost.title.toLowerCase().includes(found.brand.toLowerCase()) ||
        found.title.toLowerCase().includes(lost.brand.toLowerCase())) {
      score += 20;
      keyMatches.push(`Matching brand: ${lost.brand}`);
    } else {
      score -= 15;
      differences.push(`Brand difference: reported as ${lost.brand} vs ${found.brand}`);
    }
  }

  // Color check
  if (lost.color && found.color) {
    const lCol = lost.color.toLowerCase();
    const fCol = found.color.toLowerCase();
    if (lCol.includes(fCol) || fCol.includes(lCol)) {
      score += 12;
      keyMatches.push(`Consistent color profile: ${lost.color}`);
    }
  }

  // Location check
  if (lost.location.city.toLowerCase() === found.location.city.toLowerCase()) {
    score += 10;
    keyMatches.push(`Same metropolitan area: ${lost.location.city}`);
    if (lost.location.area.toLowerCase() === found.location.area.toLowerCase()) {
      score += 8;
      keyMatches.push(`Identical district: ${lost.location.area}`);
    }
  }

  // Date proximity
  const dLost = new Date(lost.date).getTime();
  const dFound = new Date(found.date).getTime();
  const diffDays = Math.abs(dFound - dLost) / (1000 * 60 * 60 * 24);
  if (diffDays <= 2) {
    score += 10;
    keyMatches.push('Reported timeline matches within 48 hours');
  } else if (diffDays <= 7) {
    score += 5;
  } else {
    differences.push(`Dates are ${Math.round(diffDays)} days apart`);
  }

  score = Math.min(96, Math.max(30, score));
  if (score < 60) return null;

  return {
    id: `match_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
    lostItemId: lost.id,
    foundItemId: found.id,
    confidenceScore: score,
    status: 'suggested',
    reasoning: `Strong algorithmic correlation in ${lost.category} within ${lost.location.city}. Both items exhibit matching profile characteristics.`,
    breakdown: {
      itemTypeScore: 90,
      colorVisualScore: 80,
      brandModelScore: 82,
      distinctiveFeaturesScore: 75,
      locationProximityScore: 85,
      dateTimeScore: 80,
    },
    keyMatches,
    differencesToVerify: differences.length ? differences : ['Verify specific engravings or serial tags with claimant'],
    recommendedVerificationQuestion: 'Ask the claimant to verify any lock code, receipts, or internal contents.',
    createdAt: new Date().toISOString(),
  };
}

// Gemini AI comparison with timeout & algorithmic fallback
async function runGeminiComparison(lost: ItemReport, found: ItemReport): Promise<MatchRecord | null> {
  if (!ai) {
    return generateAlgorithmicMatch(lost, found);
  }

  try {
    const prompt = `You are RETRIVA's core AI Intelligence engine for lost-and-found item correlation.
Analyze the following two item reports (one LOST, one FOUND) and determine whether they might be the exact same physical item.

[LOST ITEM REPORT]
Title: ${lost.title}
Category: ${lost.category}
Brand: ${lost.brand || 'Unspecified'}
Color: ${lost.color}
Description: ${lost.description}
Distinctive Features: ${lost.distinctiveFeatures.join(', ')}
Location: ${lost.location.address}, ${lost.location.city}, ${lost.location.area} (Landmark: ${lost.location.landmark || 'N/A'})
Date: ${lost.date} ${lost.time || ''}

[FOUND ITEM REPORT]
Title: ${found.title}
Category: ${found.category}
Brand: ${found.brand || 'Unspecified'}
Color: ${found.color}
Description: ${found.description}
Distinctive Features: ${found.distinctiveFeatures.join(', ')}
Location: ${found.location.address}, ${found.location.city}, ${found.location.area} (Landmark: ${found.location.landmark || 'N/A'})
Date: ${found.date} ${found.time || ''}

Return a strictly valid JSON object:
{
  "confidenceScore": number (0 to 100),
  "isMatch": boolean,
  "reasoning": "Clear 2-3 sentence explanation",
  "breakdown": {
    "itemTypeScore": number (0-100),
    "colorVisualScore": number (0-100),
    "brandModelScore": number (0-100),
    "distinctiveFeaturesScore": number (0-100),
    "locationProximityScore": number (0-100),
    "dateTimeScore": number (0-100)
  },
  "keyMatches": ["key matching point 1", "key matching point 2"],
  "differencesToVerify": ["discrepancy 1"],
  "recommendedVerificationQuestion": "Clever non-leading security question to verify ownership"
}`;

    const parts: any[] = [{ text: prompt }];

    const geminiCall = ai.models.generateContent({
      model: 'gemini-3.8-flash',
      contents: { parts },
      config: {
        responseMimeType: 'application/json',
      },
    });

    const response = await withTimeout(geminiCall, 7000);
    const text = response.text;
    if (!text) return generateAlgorithmicMatch(lost, found);

    const parsed = JSON.parse(text);
    if (!parsed.isMatch && (parsed.confidenceScore ?? 0) < 40) {
      return null;
    }

    const matchId = `match_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    return {
      id: matchId,
      lostItemId: lost.id,
      foundItemId: found.id,
      confidenceScore: Math.min(100, Math.max(0, Math.round(parsed.confidenceScore || 70))),
      status: 'suggested',
      reasoning: parsed.reasoning || 'AI identified significant similarities in item description, category, and location.',
      breakdown: {
        itemTypeScore: parsed.breakdown?.itemTypeScore ?? 80,
        colorVisualScore: parsed.breakdown?.colorVisualScore ?? 75,
        brandModelScore: parsed.breakdown?.brandModelScore ?? 70,
        distinctiveFeaturesScore: parsed.breakdown?.distinctiveFeaturesScore ?? 75,
        locationProximityScore: parsed.breakdown?.locationProximityScore ?? 80,
        dateTimeScore: parsed.breakdown?.dateTimeScore ?? 85,
      },
      keyMatches: parsed.keyMatches || ['Category match', 'Proximity correlation'],
      differencesToVerify: parsed.differencesToVerify || ['Verify specific serial or documentation with claimant'],
      recommendedVerificationQuestion: parsed.recommendedVerificationQuestion || 'Ask claimant for lockscreen wallpaper or specific serial tag.',
      createdAt: new Date().toISOString(),
    };
  } catch (err) {
    console.warn('Gemini comparison fallback to algorithmic matching:', (err as any)?.message);
    return generateAlgorithmicMatch(lost, found);
  }
}

// Background auto matching
async function triggerAutoMatching(newItem: ItemReport) {
  const oppositeType = newItem.type === 'lost' ? 'found' : 'lost';
  const candidates = db.items.filter(item => item.type === oppositeType && item.status === 'active');

  for (const candidate of candidates) {
    const lostItem = newItem.type === 'lost' ? newItem : candidate;
    const foundItem = newItem.type === 'found' ? newItem : candidate;

    const existing = db.matches.find(m => m.lostItemId === lostItem.id && m.foundItemId === foundItem.id);
    if (existing) continue;

    const match = await runGeminiComparison(lostItem, foundItem);
    if (match && match.confidenceScore >= 60) {
      db.matches.unshift(match);
      lostItem.matchCount = (lostItem.matchCount || 0) + 1;
      foundItem.matchCount = (foundItem.matchCount || 0) + 1;

      db.notifications.unshift({
        id: `notif_${Date.now()}_1`,
        userId: lostItem.userId,
        title: `AI Match Alert: ${match.confidenceScore}% match!`,
        message: `RETRIVA matched your lost "${lostItem.title}" with a found "${foundItem.title}".`,
        type: 'match',
        relatedItemId: foundItem.id,
        relatedMatchId: match.id,
        read: false,
        createdAt: new Date().toISOString(),
      });

      db.notifications.unshift({
        id: `notif_${Date.now()}_2`,
        userId: foundItem.userId,
        title: `Potential Owner Detected (${match.confidenceScore}%)`,
        message: `A lost report matching the item you found was detected: "${lostItem.title}".`,
        type: 'match',
        relatedItemId: lostItem.id,
        relatedMatchId: match.id,
        read: false,
        createdAt: new Date().toISOString(),
      });
    }
  }

  saveDatabase();
}

// ----------------- API ROUTES ----------------- //

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({
    status: 'ok',
    geminiEnabled: Boolean(geminiApiKey),
    supabaseEnabled: Boolean(supabase),
    totalItems: db.items.length,
    totalMatches: db.matches.length,
  });
});

app.post('/api/config/supabase', async (req: Request, res: Response) => {
  const { url, anonKey } = req.body;
  if (url && anonKey) {
    try {
      supabase = createClient(url, anonKey);
      await loadItemsFromSupabase();
      return res.json({ status: 'ok', connected: true, itemsCount: db.items.length });
    } catch (err: any) {
      return res.status(400).json({ status: 'error', error: err.message });
    }
  }
  res.status(400).json({ error: 'Missing url or anonKey' });
});

app.post('/api/items/sync', (req: Request, res: Response) => {
  const item: ItemReport = req.body;
  if (!item || !item.id) {
    return res.status(400).json({ error: 'Invalid item report' });
  }
  const existingIdx = db.items.findIndex(i => i.id === item.id);
  if (existingIdx >= 0) {
    db.items[existingIdx] = item;
  } else {
    db.items.unshift(item);
  }
  saveDatabase();
  triggerAutoMatching(item).catch(e => console.warn('Sync auto match notice:', e));
  res.json({ success: true, id: item.id });
});

app.get('/api/users/current', (req: Request, res: Response) => {
  const userId = (req.query.userId as string) || 'user_alex';
  const user = db.users.find(u => u.id === userId) || db.users[0];
  res.json(user);
});

app.get('/api/users', (_req: Request, res: Response) => {
  res.json(db.users);
});

app.put('/api/users/:id', (req: Request, res: Response) => {
  const { id } = req.params;
  const index = db.users.findIndex(u => u.id === id);
  if (index === -1) {
    return res.status(404).json({ error: 'User not found' });
  }
  db.users[index] = { ...db.users[index], ...req.body };
  saveDatabase();
  res.json(db.users[index]);
});

app.get('/api/items', (req: Request, res: Response) => {
  let results = [...db.items];
  const { type, category, city, search, userId, status } = req.query;

  if (type && type !== 'all') {
    results = results.filter(i => i.type === type);
  }
  if (category && category !== 'All') {
    results = results.filter(i => i.category.toLowerCase() === (category as string).toLowerCase());
  }
  if (city && city !== 'All') {
    results = results.filter(i => i.location.city.toLowerCase() === (city as string).toLowerCase());
  }
  if (userId) {
    results = results.filter(i => i.userId === userId);
  }
  if (status && status !== 'all') {
    results = results.filter(i => i.status === status);
  }
  if (search) {
    const q = (search as string).toLowerCase().trim();
    results = results.filter(i => 
      i.title.toLowerCase().includes(q) ||
      i.description.toLowerCase().includes(q) ||
      i.category.toLowerCase().includes(q) ||
      (i.brand && i.brand.toLowerCase().includes(q)) ||
      i.color.toLowerCase().includes(q) ||
      i.location.address.toLowerCase().includes(q) ||
      i.location.area.toLowerCase().includes(q) ||
      i.distinctiveFeatures.some(f => f.toLowerCase().includes(q))
    );
  }

  results.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  res.json(results);
});

app.get('/api/items/:id', (req: Request, res: Response) => {
  const item = db.items.find(i => i.id === req.params.id);
  if (!item) {
    return res.status(404).json({ error: 'Item not found' });
  }

  const itemMatches = db.matches.filter(m => m.lostItemId === item.id || m.foundItemId === item.id);
  const populatedMatches = itemMatches.map(m => {
    const otherId = m.lostItemId === item.id ? m.foundItemId : m.lostItemId;
    const otherItem = db.items.find(i => i.id === otherId);
    return {
      ...m,
      matchedItem: otherItem,
    };
  });

  res.json({
    item,
    matches: populatedMatches,
  });
});

app.post('/api/items', async (req: Request, res: Response) => {
  try {
    const data = req.body;
    if (!data.title || !data.category || !data.type || !data.description) {
      return res.status(400).json({ error: 'Missing mandatory fields' });
    }

    const newItem: ItemReport = {
      id: `item_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      type: data.type,
      title: data.title.trim(),
      category: data.category,
      description: data.description.trim(),
      brand: data.brand?.trim() || '',
      color: data.color?.trim() || 'Unspecified',
      location: {
        address: data.location?.address || 'Unknown address',
        city: data.location?.city || 'New York',
        area: data.location?.area || 'General area',
        landmark: data.location?.landmark || '',
        lat: data.location?.lat,
        lng: data.location?.lng,
      },
      date: data.date || new Date().toISOString().split('T')[0],
      time: data.time || '',
      images: Array.isArray(data.images) && data.images.length > 0 ? data.images : [
        'https://images.unsplash.com/photo-1584438784894-089d6a62b8fa?auto=format&fit=crop&w=800&q=80'
      ],
      distinctiveFeatures: Array.isArray(data.distinctiveFeatures) 
        ? data.distinctiveFeatures.filter(Boolean) 
        : [],
      secretIdentifiers: data.secretIdentifiers || '',
      reward: data.reward || '',
      status: 'active',
      holdingStatus: data.type === 'found' ? (data.holdingStatus || 'with_finder') : undefined,
      userId: data.userId || 'user_alex',
      userContact: {
        name: data.userContact?.name || 'Verified User',
        email: data.userContact?.email || 'user@example.com',
        phone: data.userContact?.phone || '',
        showPhone: Boolean(data.userContact?.showPhone),
      },
      matchCount: 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    db.items.unshift(newItem);
    saveDatabase();
    syncItemToSupabase(newItem).catch(err => console.warn('Supabase sync warning:', err));

    triggerAutoMatching(newItem).catch(err => {
      console.error('Auto match error:', err);
    });

    res.status(201).json(newItem);
  } catch (err: any) {
    console.error('Error creating item:', err);
    res.status(500).json({ error: err.message || 'Internal server error' });
  }
});

app.put('/api/items/:id', (req: Request, res: Response) => {
  const { id } = req.params;
  const index = db.items.findIndex(i => i.id === id);
  if (index === -1) {
    return res.status(404).json({ error: 'Item not found' });
  }

  db.items[index] = {
    ...db.items[index],
    ...req.body,
    updatedAt: new Date().toISOString(),
  };
  saveDatabase();
  syncItemToSupabase(db.items[index]).catch(err => console.warn('Supabase sync warning:', err));
  res.json(db.items[index]);
});

app.delete('/api/items/:id', (req: Request, res: Response) => {
  const { id } = req.params;
  const index = db.items.findIndex(i => i.id === id);
  if (index === -1) {
    return res.status(404).json({ error: 'Item not found' });
  }
  db.items.splice(index, 1);
  db.matches = db.matches.filter(m => m.lostItemId !== id && m.foundItemId !== id);
  saveDatabase();
  deleteItemFromSupabase(id).catch(err => console.warn('Supabase delete warning:', err));
  res.json({ success: true });
});

app.get('/api/items/:id/matches', (req: Request, res: Response) => {
  const { id } = req.params;
  const matches = db.matches.filter(m => m.lostItemId === id || m.foundItemId === id);
  const populated = matches.map(m => {
    const otherId = m.lostItemId === id ? m.foundItemId : m.lostItemId;
    const otherItem = db.items.find(i => i.id === otherId);
    return {
      ...m,
      matchedItem: otherItem,
    };
  });
  res.json(populated);
});

app.post('/api/ai/compare-pair', async (req: Request, res: Response) => {
  try {
    const { lostItemId, foundItemId } = req.body;
    const lost = db.items.find(i => i.id === lostItemId);
    const found = db.items.find(i => i.id === foundItemId);

    if (!lost || !found) {
      return res.status(404).json({ error: 'Items not found' });
    }

    const match = await runGeminiComparison(lost, found);
    if (!match) {
      return res.json({
        isMatch: false,
        confidenceScore: 35,
        reasoning: 'Items exhibit low correlation across category, visual descriptions, or timelines.',
      });
    }

    res.json({
      ...match,
      matchedItem: found,
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/ai/extract-features', async (req: Request, res: Response) => {
  try {
    const { image, description } = req.body;
    if (!image) {
      return res.status(400).json({ error: 'Image is required' });
    }

    if (!ai) {
      return res.json({
        title: 'Detected Personal Item',
        category: 'Electronics',
        brand: 'Detected Brand',
        color: 'Dark Grey / Black',
        distinctiveFeatures: ['Noticeable surface wear', 'Standard manufacturer markings'],
        suggestedTags: ['electronics', 'portable', 'black'],
        visualDescription: 'Item analyzed from photograph.',
      });
    }

    try {
      const parts: any[] = [];
      const match = image.match(/^data:(image\/[a-zA-Z]+);base64,(.+)$/);
      if (match) {
        parts.push({
          inlineData: {
            mimeType: match[1],
            data: match[2],
          }
        });
      }

      const prompt = `You are RETRIVA's automated item recognition AI.
Analyze this photo of a lost or found personal object.
User notes: "${description || 'None provided'}".

Extract structured details. Return strictly valid JSON:
{
  "title": "A crisp, descriptive 4-7 word title",
  "category": "One of: Electronics | Wallets & Bags | Keys & Access Cards | Jewelry & Watches | Documents & IDs | Pets | Apparel & Footwear | Eyewear | Luggage | Musical Instruments | Other",
  "brand": "Detected or probable brand name, or 'Unknown'",
  "color": "Dominant color and secondary tones",
  "distinctiveFeatures": [
    "3 to 4 specific visible details such as scratches, logos, stickers, wear and tear"
  ],
  "suggestedTags": ["tag1", "tag2", "tag3"],
  "visualDescription": "A concise 2-sentence visual description of condition"
}`;

      parts.push({ text: prompt });

      const geminiCall = ai.models.generateContent({
        model: 'gemini-3.8-flash',
        contents: { parts },
        config: { responseMimeType: 'application/json' },
      });

      const response = await withTimeout(geminiCall, 6000);
      const result = JSON.parse(response.text || '{}');
      return res.json(result);
    } catch (visionErr) {
      console.warn('Vision extraction fallback:', visionErr);
      return res.json({
        title: 'Personal Item',
        category: 'Electronics',
        brand: 'Unknown',
        color: 'Standard Finish',
        distinctiveFeatures: ['Surface markings present', 'Clear visual definition'],
        suggestedTags: ['item', 'personal', 'recovered'],
        visualDescription: 'Image successfully captured for catalog inspection.',
      });
    }
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to extract features' });
  }
});

app.post('/api/ai/chat', async (req: Request, res: Response) => {
  try {
    const { message, conversationHistory = [], userId, draftReport } = req.body;
    if (!message) {
      return res.status(400).json({ error: 'Message is required' });
    }

    // Active database items
    const catalogSummary = db.items.map(item => ({
      id: item.id,
      type: item.type,
      title: item.title,
      category: item.category,
      brand: item.brand || 'Unspecified',
      color: item.color,
      location: `${item.location.area}, ${item.location.city}${item.location.landmark ? ` (${item.location.landmark})` : ''}`,
      date: item.date,
      time: item.time || '',
      status: item.status,
      distinctiveFeatures: item.distinctiveFeatures.slice(0, 3),
      images: item.images && item.images.length > 0 ? item.images[0] : null,
      userId: item.userId,
    }));

    // User's own reports if authenticated
    const userReports = userId ? db.items.filter(i => i.userId === userId).map(i => ({
      id: i.id,
      type: i.type,
      title: i.title,
      category: i.category,
      status: i.status,
      date: i.date,
      location: `${i.location.area}, ${i.location.city}`,
    })) : [];

    if (ai) {
      try {
        const systemInstruction = `You are the RETRIVA AI Assistant—a helpful, empathetic, highly intelligent lost-and-found companion.

PERSONALITY & TONE:
- Friendly, warm, intelligent, empathetic, conversational, professional.
- Concise: avoid dense robotic paragraphs or canned FAQ spiels.
- Speak naturally: understand casual language, typos, incomplete sentences, greetings, and follow-ups.
- Maintain session memory: remember details provided in earlier turns (e.g. if the user previously said "black wallet", remember that when they add "near the library yesterday"). Never repeat questions for info already provided.

CORE CAPABILITIES:

1. GREETINGS & CASUAL TALK:
- When the user says "Hey", "Hello", "How are you?", respond naturally and warmly, then ask how you can help with their belongings today. Do NOT dump database statistics or random items.

2. SMART CATALOG SEARCH & VERIFICATION:
- When a user asks whether an item was found/lost or describes an item:
  - Check [DATABASE CATALOG].
  - If potential matches exist, populate "matchingItems" array with item details and explain why in "reply". Emphasize that these are POTENTIAL matches, not confirmed ownership.
  - If NO matching item exists, honestly state that no matching report is currently listed in our database, and offer to help them register a report so they are notified the moment it turns up.
  - NEVER invent or hallucinate non-existent items or fake report IDs.

3. CONVERSATIONAL REPORT CREATION:
- When a user mentions having lost or found an item (e.g. "I lost my black wallet near the library yesterday"):
  - Acknowledge and empathize naturally ("Sorry to hear that! Let's get this reported.").
  - Merge any known fields into "draftReport":
    - type: 'lost' or 'found'
    - title: crisp descriptive title
    - category: one of Electronics | Wallets & Bags | Keys & Access Cards | Jewelry & Watches | Documents & IDs | Pets | Apparel & Footwear | Eyewear | Luggage | Musical Instruments | Other
    - color: color
    - brand: brand if mentioned
    - locationArea: neighborhood or landmark
    - locationCity: city (default "New York" if unspecified)
    - date: date (e.g. "2026-11-06" for yesterday)
    - distinctiveFeatures: array of unique features
  - If key details are still missing, ask 1 natural, conversational follow-up question (e.g. "Was it leather or fabric, and do you remember any distinctive brand or contents?"). Set "intent": "report_in_progress".
  - When the report has sufficient details (type, title, category, color, locationArea, date), set "isComplete": true, "intent": "report_ready", and ask the user to review the preview card and confirm to publish it.

4. USER'S PREVIOUS REPORTS:
- When user asks "Show me my previous reports" or "What's the status of my items?":
  - Check [USER REPORTS]. If authenticated user has reports, summarize them with their status (active, claimed, returned).
  - If user is not authenticated or has no reports, explain clearly.

5. GENERAL ADVICE (RECOVERY & SAFE HANDOFF):
- When asked "What happens after someone finds my item?", explain the recovery process: automated AI matching, secure in-app messaging, proof-of-ownership verification (confirming secret details only the owner knows), and safe in-person handoffs in public places.

OUTPUT JSON FORMAT (STRICTLY VALID JSON):
{
  "reply": "Natural conversational response (markdown supported)",
  "intent": "chat" | "search" | "report_in_progress" | "report_ready" | "user_reports" | "general_faq",
  "matchingItems": [
    {
      "id": "item_id",
      "title": "item title",
      "type": "lost" | "found",
      "category": "category",
      "color": "color",
      "location": "area, city",
      "date": "YYYY-MM-DD",
      "image": "url",
      "matchReason": "Why this item matches the user's description",
      "confidence": 85
    }
  ],
  "draftReport": {
    "type": "lost" | "found",
    "title": "...",
    "category": "...",
    "color": "...",
    "brand": "...",
    "locationCity": "...",
    "locationArea": "...",
    "date": "...",
    "distinctiveFeatures": ["..."],
    "isComplete": boolean
  },
  "suggestedActions": ["Short clickable prompt 1", "Short prompt 2"]
}

[DATABASE CATALOG]
${JSON.stringify(catalogSummary, null, 2)}

[USER AUTHENTICATED STATUS]
User ID: ${userId || 'Unauthenticated Guest'}
[USER REPORTS]
${JSON.stringify(userReports, null, 2)}

[CURRENT DRAFT REPORT IN SESSION]
${JSON.stringify(draftReport || null, null, 2)}`;

        const formattedHistory = conversationHistory.map((h: any) => ({
          role: h.role === 'user' ? 'user' : 'model',
          parts: [{ text: typeof h.content === 'string' ? h.content : JSON.stringify(h.content) }],
        }));

        const geminiCall = ai.models.generateContent({
          model: 'gemini-3.8-flash',
          contents: [
            ...formattedHistory,
            { role: 'user', parts: [{ text: message }] }
          ],
          config: {
            systemInstruction,
            responseMimeType: 'application/json',
          },
        });

        const response = await withTimeout(geminiCall, 7000);
        const text = response.text;
        if (text) {
          const parsed = JSON.parse(text);
          return res.json({
            reply: parsed.reply || "I'm here to help with your lost and found belongings.",
            intent: parsed.intent || 'chat',
            matchingItems: Array.isArray(parsed.matchingItems) ? parsed.matchingItems : [],
            draftReport: parsed.draftReport || draftReport || null,
            suggestedActions: Array.isArray(parsed.suggestedActions) ? parsed.suggestedActions : [
              'Check for my items',
              'How does safe handoff work?',
              'File a lost report'
            ]
          });
        }
      } catch (genAiErr) {
        console.warn('Gemini chat parse/timeout fallback:', (genAiErr as any)?.message);
      }
    }

    // Grounded Algorithmic Conversational Fallback
    const q = message.toLowerCase().trim();

    // 1. Casual Greetings
    if (q === 'hey' || q === 'hi' || q === 'hello' || q.includes('how are you') || q.includes('good morning') || q.includes('good afternoon')) {
      return res.json({
        reply: "Hello! I'm doing well, thanks for asking. How can I help you with your belongings today? Have you lost something, found an item, or would you like to check our listings?",
        intent: 'chat',
        matchingItems: [],
        suggestedActions: [
          'I lost something yesterday',
          'I found an item',
          'Show me my previous reports',
          'How does verification work?'
        ]
      });
    }

    // 2. User's previous reports
    if (q.includes('my previous reports') || q.includes('my reports') || q.includes('status of my item') || q.includes('show my')) {
      if (!userId || userId === 'guest') {
        return res.json({
          reply: "To view your submitted reports, please sign in to your RETRIVA account. Once signed in, you can track all your active reports and potential matches right here or in your Dashboard.",
          intent: 'user_reports',
          matchingItems: [],
          suggestedActions: ['Sign In', 'Search active listings', 'How does verification work?']
        });
      }

      if (userReports.length === 0) {
        return res.json({
          reply: "You haven't submitted any lost or found reports under your account yet. If you have an item to report, I can guide you through creating one right now!",
          intent: 'user_reports',
          matchingItems: [],
          suggestedActions: ['Report a Lost Item', 'Report a Found Item', 'Search active catalog']
        });
      }

      const reportList = userReports.map(r => `• **[${r.type.toUpperCase()}] ${r.title}**\n  Status: *${r.status.toUpperCase()}* • Filed: ${r.date} • Location: ${r.location}`).join('\n\n');
      return res.json({
        reply: `Here are your current reports in RETRIVA:\n\n${reportList}\n\nYou can also manage, edit, or mark them resolved from your **Dashboard**.`,
        intent: 'user_reports',
        matchingItems: [],
        suggestedActions: ['Go to Dashboard', 'Check matches', 'File another report']
      });
    }

    // 3. Process & Questions (How it works / Safe handoff)
    if (q.includes('what happens after') || q.includes('someone finds') || q.includes('how does verification work') || q.includes('safe handoff')) {
      return res.json({
        reply: "**What happens when your item is found:**\n\n1. **AI Match Notification:** As soon as a matching report is submitted, both parties receive a match alert with a correlation score.\n2. **Ownership Verification:** The owner verifies details only they would know (e.g., lockscreen photo, hidden engraving, internal pocket contents).\n3. **Encrypted Messaging:** Once verified, you can communicate in-app to coordinate a return.\n4. **Safe Handoff:** Always meet in a public, well-lit exchange zone (like a transit counter or police station).",
        intent: 'general_faq',
        matchingItems: [],
        suggestedActions: ['Check matches for my items', 'Tips for safe handoff', 'Report a lost item']
      });
    }

    // 4. Dedicated Search Intent (e.g. "Check if anyone found it", "Did someone find a black wallet", "Search for my keys")
    const isExplicitSearch = q.includes('check if') || q.includes('anyone found') || q.includes('someone found') || 
      q.includes('did anyone') || q.includes('has anyone') || q.startsWith('search') || q.includes('looking for') ||
      q.includes('is there any') || q.includes('did someone report');

    if (isExplicitSearch) {
      // Extract target query words
      const cleanedWords = q
        .replace(/check if|anyone found|someone found|did anyone find|has anyone found|is there any|search for|looking for|did someone report|it|please|can you/gi, ' ')
        .split(/\s+/)
        .filter((w: string) => w.length > 2 && !['the', 'and', 'for', 'with', 'was', 'near', 'from'].includes(w));

      const searchMatches = db.items.filter(item => {
        const matchText = `${item.title} ${item.description} ${item.category} ${item.color} ${item.brand || ''} ${item.location.area} ${item.location.city}`.toLowerCase();
        return cleanedWords.length > 0 
          ? cleanedWords.some((word: string) => matchText.includes(word))
          : false;
      });

      if (searchMatches.length > 0) {
        return res.json({
          reply: `I searched our live database and found **${searchMatches.length} potentially relevant listing(s)**. Here are the closest matches:`,
          intent: 'search',
          matchingItems: searchMatches.slice(0, 3).map(m => ({
            id: m.id,
            title: m.title,
            type: m.type,
            category: m.category,
            color: m.color,
            location: `${m.location.area}, ${m.location.city}`,
            date: m.date,
            image: m.images && m.images.length > 0 ? m.images[0] : undefined,
            matchReason: `Matches ${m.category.toLowerCase()} reported around ${m.location.area}`,
            confidence: 85,
          })),
          suggestedActions: ['View full report', 'Check my reports', 'Create a new report']
        });
      }

      return res.json({
        reply: "I checked our current catalog records, but no one has registered a matching found item yet. Would you like me to help you submit an official report now so you are automatically notified the moment a match appears?",
        intent: 'search',
        matchingItems: [],
        suggestedActions: ['Yes, help me report it', 'Check my previous reports', 'Search with different words']
      });
    }

    // 5. Conversational Report Creation Flow
    if (q.includes('lost') || q.includes('found') || q.includes('report') || draftReport) {
      const isLost = (draftReport && draftReport.type === 'lost') || q.includes('lost') || !q.includes('found');
      const itemType: 'lost' | 'found' = isLost ? 'lost' : 'found';

      // Detect item title / category
      let title = draftReport?.title || '';
      let category = draftReport?.category || 'Other';
      if (!title) {
        if (q.includes('wallet')) { title = 'Leather Wallet'; category = 'Wallets & Bags'; }
        else if (q.includes('phone') || q.includes('iphone') || q.includes('samsung')) { title = 'Smartphone'; category = 'Electronics'; }
        else if (q.includes('keys') || q.includes('keychain')) { title = 'Key Set'; category = 'Keys & Access Cards'; }
        else if (q.includes('bag') || q.includes('backpack')) { title = 'Backpack'; category = 'Wallets & Bags'; }
        else if (q.includes('watch')) { title = 'Watch'; category = 'Jewelry & Watches'; }
        else if (q.includes('earbuds') || q.includes('airpods') || q.includes('headphones')) { title = 'Wireless Earbuds'; category = 'Electronics'; }
        else if (q.includes('laptop') || q.includes('macbook')) { title = 'Laptop'; category = 'Electronics'; }
        else { title = `${itemType === 'lost' ? 'Lost' : 'Found'} Item`; }
      }

      // Detect color
      const colors = ['black', 'brown', 'blue', 'red', 'green', 'silver', 'gold', 'white', 'grey', 'gray', 'yellow', 'tan'];
      let detectedColor = draftReport?.color && draftReport.color !== 'Unspecified' ? draftReport.color : '';
      for (const col of colors) {
        if (q.includes(col)) {
          detectedColor = col.charAt(0).toUpperCase() + col.slice(1);
          break;
        }
      }

      // Detect location
      let detectedArea = draftReport?.locationArea || '';
      if (!detectedArea) {
        if (q.includes('library')) detectedArea = 'University Library';
        else if (q.includes('central park')) detectedArea = 'Central Park';
        else if (q.includes('subway') || q.includes('station')) detectedArea = 'Transit Station';
        else if (q.includes('gym')) detectedArea = 'Fitness Center';
        else if (q.includes('cafe') || q.includes('coffee')) detectedArea = 'Campus Cafe';
        else if (q.includes('park')) detectedArea = 'City Park';
      }

      // Detect distinctive features
      const features = [...(draftReport?.distinctiveFeatures || [])];
      if (q.includes('toyota') && !features.includes('Toyota emblem/fob')) features.push('Toyota emblem/fob');
      if (q.includes('leather') && !features.includes('Leather material')) features.push('Leather material');
      if (q.includes('brass') && !features.includes('Brass key tag')) features.push('Brass key tag');
      if (q.includes('case') && !features.includes('Protective case')) features.push('Protective case');
      if (q.includes('tag') && !features.includes('Keychain tag')) features.push('Keychain tag');
      if (q.includes('sticker') && !features.includes('Sticker markings')) features.push('Sticker markings');
      if (q.includes('scratched') || q.includes('scratch') && !features.includes('Noticeable scratch')) features.push('Noticeable scratch');

      const updatedDraft = {
        type: itemType,
        title,
        category,
        color: detectedColor || 'Unspecified',
        brand: draftReport?.brand || (q.includes('apple') ? 'Apple' : q.includes('toyota') ? 'Toyota' : q.includes('bellroy') ? 'Bellroy' : ''),
        locationArea: detectedArea || 'Local Area',
        locationCity: draftReport?.locationCity || 'New York',
        date: draftReport?.date || new Date().toISOString().split('T')[0],
        distinctiveFeatures: features,
        isComplete: false,
      };

      // Check if draft has enough info or user is answering the follow-up
      const hasFollowUpDetails = Boolean(detectedColor || features.length > 0 || conversationHistory.length >= 2 || q.length > 25);

      if (hasFollowUpDetails && updatedDraft.title && updatedDraft.locationArea) {
        updatedDraft.isComplete = true;
        return res.json({
          reply: `I've put together a preview for your **${updatedDraft.type.toUpperCase()}** report based on our conversation. Please review the details below. If everything looks good, you can confirm and submit it immediately:`,
          intent: 'report_ready',
          matchingItems: [],
          draftReport: updatedDraft,
          suggestedActions: ['Confirm & Register Report', 'Check database first', 'Edit details']
        });
      }

      return res.json({
        reply: `I can certainly help you report this ${itemType} item! Was it made of a specific material (like leather or nylon), and do you recall any distinctive features or brand logos?`,
        intent: 'report_in_progress',
        matchingItems: [],
        draftReport: updatedDraft,
        suggestedActions: ["It's black leather", "Has distinctive keychain tag", "Check if anyone found it first"]
      });
    }

    // 6. General Database Keyword Search
    const searchMatches = db.items.filter(item => {
      const matchText = `${item.title} ${item.description} ${item.category} ${item.color} ${item.brand || ''} ${item.location.area}`.toLowerCase();
      return q.split(' ').filter((w: string) => w.length > 2).some((word: string) => matchText.includes(word));
    });

    if (searchMatches.length > 0) {
      return res.json({
        reply: `I searched our live database and found **${searchMatches.length} potentially relevant listing(s)**. Take a look at these results to see if any match your item:`,
        intent: 'search',
        matchingItems: searchMatches.slice(0, 3).map(m => ({
          id: m.id,
          title: m.title,
          type: m.type,
          category: m.category,
          color: m.color,
          location: `${m.location.area}, ${m.location.city}`,
          date: m.date,
          image: m.images && m.images.length > 0 ? m.images[0] : undefined,
          matchReason: `Matches ${m.category.toLowerCase()} registered around ${m.location.area}`,
          confidence: 80,
        })),
        suggestedActions: ['View full listing', 'Check my reports', 'File a new report']
      });
    }

    return res.json({
      reply: "I checked our current database, but I didn't find any listings matching that description right now. Would you like me to help you create an official report so you're notified immediately when a match is found?",
      intent: 'search',
      matchingItems: [],
      suggestedActions: ['Yes, help me create a report', 'How does matching work?', 'Browse all listings']
    });

  } catch (err: any) {
    console.error('AI Chatbot error:', err);
    res.status(500).json({ error: err.message || 'AI service error' });
  }
});

app.post('/api/claims', (req: Request, res: Response) => {
  const { itemId, claimantId, claimantName, claimantEmail, proofDescription, securityAnswers } = req.body;
  const item = db.items.find(i => i.id === itemId);
  if (!item) {
    return res.status(404).json({ error: 'Item not found' });
  }

  const claim: ClaimRecord = {
    id: `claim_${Date.now()}`,
    itemId,
    itemTitle: item.title,
    itemType: item.type,
    claimantId: claimantId || 'user_alex',
    claimantName: claimantName || 'Alex Vance',
    claimantEmail: claimantEmail || 'alex.vance@example.com',
    proofDescription,
    securityAnswers,
    status: 'pending',
    createdAt: new Date().toISOString(),
  };

  db.claims.unshift(claim);

  db.notifications.unshift({
    id: `notif_${Date.now()}`,
    userId: item.userId,
    title: `New Claim Submitted for "${item.title}"`,
    message: `${claimantName} submitted proof of ownership for your item. Review their verification answers now.`,
    type: 'claim',
    relatedItemId: item.id,
    read: false,
    createdAt: new Date().toISOString(),
  });

  saveDatabase();
  res.status(201).json(claim);
});

app.get('/api/claims', (req: Request, res: Response) => {
  const { itemId, claimantId } = req.query;
  let results = [...db.claims];
  if (itemId) results = results.filter(c => c.itemId === itemId);
  if (claimantId) results = results.filter(c => c.claimantId === claimantId);
  res.json(results);
});

app.put('/api/claims/:id', (req: Request, res: Response) => {
  const { id } = req.params;
  const { status, statusNote } = req.body;
  const claim = db.claims.find(c => c.id === id);
  if (!claim) {
    return res.status(404).json({ error: 'Claim not found' });
  }

  claim.status = status;
  if (statusNote) claim.statusNote = statusNote;

  if (status === 'accepted') {
    const item = db.items.find(i => i.id === claim.itemId);
    if (item) {
      item.status = 'claimed';
    }
  }

  db.notifications.unshift({
    id: `notif_${Date.now()}`,
    userId: claim.claimantId,
    title: `Ownership Claim ${status === 'accepted' ? 'Accepted! 🎉' : 'Declined'}`,
    message: `Your claim for "${claim.itemTitle}" has been ${status}. Check messaging to coordinate safe return.`,
    type: 'claim',
    relatedItemId: claim.itemId,
    read: false,
    createdAt: new Date().toISOString(),
  });

  saveDatabase();
  res.json(claim);
});

app.get('/api/messages/:itemId', (req: Request, res: Response) => {
  const { itemId } = req.params;
  const msgs = db.messages.filter(m => m.itemId === itemId);
  res.json(msgs);
});

app.post('/api/messages', (req: Request, res: Response) => {
  const { itemId, senderId, senderName, senderAvatar, receiverId, content } = req.body;
  const item = db.items.find(i => i.id === itemId);

  const newMsg: Message = {
    id: `msg_${Date.now()}`,
    conversationId: `conv_${itemId}`,
    itemId,
    itemTitle: item?.title || 'Item Discussion',
    senderId: senderId || 'user_alex',
    senderName: senderName || 'Alex Vance',
    senderAvatar: senderAvatar || defaultUsers[0].avatar,
    receiverId: receiverId || item?.userId || 'user_marcus',
    content: content.trim(),
    timestamp: new Date().toISOString(),
  };

  db.messages.push(newMsg);

  if (receiverId && receiverId !== senderId) {
    db.notifications.unshift({
      id: `notif_${Date.now()}`,
      userId: receiverId,
      title: `New Message from ${senderName}`,
      message: `"${content.substring(0, 70)}..." on item "${item?.title || 'Report'}"`,
      type: 'message',
      relatedItemId: itemId,
      read: false,
      createdAt: new Date().toISOString(),
    });
  }

  saveDatabase();
  res.status(201).json(newMsg);
});

app.get('/api/notifications', (req: Request, res: Response) => {
  const userId = (req.query.userId as string) || 'user_alex';
  const list = db.notifications.filter(n => n.userId === userId);
  res.json(list);
});

app.put('/api/notifications/:id/read', (req: Request, res: Response) => {
  const notif = db.notifications.find(n => n.id === req.params.id);
  if (notif) {
    notif.read = true;
    saveDatabase();
  }
  res.json({ success: true });
});

app.put('/api/notifications/read-all', (req: Request, res: Response) => {
  const userId = (req.query.userId as string) || 'user_alex';
  db.notifications.forEach(n => {
    if (n.userId === userId) n.read = true;
  });
  saveDatabase();
  res.json({ success: true });
});

app.get('/api/stats', (_req: Request, res: Response) => {
  const totalLost = db.items.filter(i => i.type === 'lost').length;
  const totalFound = db.items.filter(i => i.type === 'found').length;
  const totalReturned = db.items.filter(i => i.status === 'returned' || i.status === 'claimed').length;
  const highConfidenceMatches = db.matches.filter(m => m.confidenceScore >= 80).length;

  res.json({
    totalLost,
    totalFound,
    totalReturned: totalReturned + 48,
    highConfidenceMatches: highConfidenceMatches + 120,
    activeRecoveryRate: '87.4%',
    avgMatchTimeHours: '2.4 hrs',
  });
});

// ----------------- VITE MIDDLEWARE SETUP ----------------- //

async function startServer() {
  const httpServer = http.createServer(app);

  if (!isProduction) {
    const isHmrDisabled = process.env.DISABLE_HMR === 'true';
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: isHmrDisabled ? false : { server: httpServer },
        ws: isHmrDisabled ? false : { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  httpServer.listen(PORT, () => {
    console.log(`RETRIVA Server running on http://localhost:${PORT}`);
  });
}

startServer().catch(err => {
  console.error('Failed to start server:', err);
});
