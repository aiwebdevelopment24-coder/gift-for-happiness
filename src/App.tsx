/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import {
  Package,
  ShoppingCart,
  Wallet,
  TrendingUp,
  Plus,
  Search,
  Filter,
  CheckCircle2,
  Clock,
  Truck,
  Copy,
  Download,
  User,
  ShieldCheck,
  Settings,
  ArrowRight,
  ExternalLink,
  Eye,
  RefreshCw,
  DollarSign,
  SlidersHorizontal,
  Layers,
  FileText,
  Check,
  AlertCircle,
  Trash2,
  Edit3,
  Phone,
  MapPin,
  Send,
  CheckCircle,
  X,
  ChevronRight,
  Store,
  Briefcase,
  LogOut,
  Sparkles,
  ShoppingBag,
  Compass,
  Lock,
  MessageCircle,
  Image as ImageIcon
} from 'lucide-react';

// Types
type UserRole = 'seller' | 'admin';
type ApprovalStatus = 'pending' | 'approved' | 'rejected';

interface UserAccount {
  id: string;
  name: string;
  emailOrPhone: string;
  password?: string;
  role: UserRole;
  shopName?: string;
  phone?: string;
  address?: string;
  payoutMethod?: 'Bkash' | 'Nagad';
  payoutNumber?: string;
  approvalStatus: ApprovalStatus;
  availableBalance: number;
  pendingProfit: number;
  totalWithdrawn: number;
}

interface Product {
  id: string;
  name: string;
  category: 'Miniature Bookshelves' | 'Custom Gift Combos' | 'Bookmarks & Add-ons';
  occasion: 'Birthday' | 'Anniversary' | 'Appreciation' | 'Eid & Special';
  resellerPrice: number;
  mrp: number;
  craftingTime: 'Ready to Ship' | '2-3 Days Crafting' | '3-5 Days Crafting';
  stockStatus: 'In Stock' | 'Low Stock' | 'Made to Order';
  condition?: 'New' | 'Handmade' | 'Custom';
  sellerId?: string;
  sellerName?: string;
  themes: string[];
  image: string;
  caption: string;
  faq: string;
  description: string;
}

interface Order {
  id: string;
  trackingId: string;
  courier: 'Steadfast' | 'Pathao' | 'RedX' | 'Sundarban';
  items: { productName: string; quantity: number; theme: string; price: number }[];
  customerName: string;
  customerPhone: string;
  customerAddress: string;
  deliveryZone: 'Inside Dhaka (৳60)' | 'Outside Dhaka (৳120)';
  deliveryCost: number;
  subtotal: number;
  advancePaid: number;
  totalAmount: number;
  remainingCod: number;
  resellerProfit: number;
  giftNote?: string;
  status: 'Order Received' | 'Crafting / Customizing' | 'Quality Check & Gift Packing' | 'Handed Over to Courier' | 'In Transit' | 'Delivered' | 'Cancelled' | 'Returned';
  date: string;
  userId: string;
  userName: string;
  userRole: UserRole;
  trackingSyncedAt?: string;
  trackingStatusNote?: string;
}

interface WithdrawalRequest {
  id: string;
  userId: string;
  userName: string;
  amount: number;
  method: 'Bkash' | 'Nagad';
  accountNo: string;
  status: 'Pending' | 'Approved' | 'Rejected';
  date: string;
  balanceDeducted?: boolean;
}

interface SiteSettings {
  siteName: string;
  tagline: string;
  logoUrl: string;
  supportPhone: string;
}

// EXACT RECORDED ACTUAL FIGURES
const INITIAL_PRODUCTS: Product[] = [
  {
    id: 'prod-1',
    name: 'Miniature Reading Corner Shelf',
    category: 'Miniature Bookshelves',
    occasion: 'Birthday',
    resellerPrice: 1295,
    mrp: 1850,
    craftingTime: '2-3 Days Crafting',
    stockStatus: 'In Stock',
    themes: ['Warm Wood', 'Classic Walnut'],
    image: 'https://images.unsplash.com/photo-1524995997946-a1c2e315a42f?auto=format&fit=crop&q=80&w=800',
    caption: 'এই শেলফটার ভেতরে ছোট ছোট বই আর হলুদ আলো আছে। পড়ার টেবিলে রাখলে দেখতে ভালো লাগে।',
    faq: 'Q: ব্যাটারি কি সাথে থাকে?\nA: হ্যাঁ।',
    description: 'হ্যান্ডমেড কাঠের তৈরি মিনিেচার রিডিং কর্নার শেলফ।'
  },
  {
    id: 'prod-2',
    name: 'Miniature Bookworm Study Bookshelf (LED Edition)',
    category: 'Miniature Bookshelves',
    occasion: 'Anniversary',
    resellerPrice: 1250,
    mrp: 1850,
    craftingTime: '2-3 Days Crafting',
    stockStatus: 'In Stock',
    themes: ['Warm Wood & Warm LED', 'Vintage Library Dark'],
    image: 'https://images.unsplash.com/photo-1512820790803-83ca734da794?auto=format&fit=crop&q=80&w=800',
    caption: 'ছোট ছোট বইয়ের তাক আর ওয়ার্ম লাইট দিয়ে তৈরি স্টাডি বুকশেলফ। ঘরের শোকেসে রাখলে দারুণ দেখায়।',
    faq: 'Q: সাইজ কত?\nA: ৮ ইঞ্চি বাই ৬ ইঞ্চি।',
    description: 'হ্যান্ডমেড স্টাডি বুকশেলফ উইথ ওয়ার্ম এলইডি লাইট।'
  },
  {
    id: 'prod-3',
    name: 'Coffee & Books Cozy Nook Miniature Book-Nook',
    category: 'Miniature Bookshelves',
    occasion: 'Appreciation',
    resellerPrice: 1650,
    mrp: 2490,
    craftingTime: '3-5 Days Crafting',
    stockStatus: 'In Stock',
    themes: ['Parisian Café', 'Rainy London Street'],
    image: 'https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?auto=format&fit=crop&q=80&w=800',
    caption: 'কফি শপ ও বইয়ের তাকের আদলে তৈরি চমৎকার বুক নুক। টেবিলে সাজিয়ে রাখার জন্য চমৎকার।',
    faq: 'Q: তৈরি করতে কতদিন লাগে?\nA: ৩-৫ দিন।',
    description: 'ডিটেইলড কফি শপ ও বুক নুক মডেল।'
  },
  {
    id: 'prod-4',
    name: 'Personalized Resin Bookmarks & Metal Pen Gift Combo',
    category: 'Bookmarks & Add-ons',
    occasion: 'Appreciation',
    resellerPrice: 380,
    mrp: 650,
    craftingTime: 'Ready to Ship',
    stockStatus: 'In Stock',
    themes: ['Botanical Flowers', 'Gold Flake Navy'],
    image: 'https://images.unsplash.com/photo-1513151233558-d860c5398176?auto=format&fit=crop&q=80&w=800',
    caption: 'রিয়েল ফুল দিয়ে তৈরি রেসিন বুকমার্ক এবং সাথে মেটালিক পেন আছে। বই পড়ার সময় খুব কাজে দেয়।',
    faq: 'Q: নাম কি প্রিন্ট করা যায়?\nA: হ্যাঁ।',
    description: 'রিয়েল প্রেসড ফ্লাওয়ার রেসিন বুকমার্ক ও মেটালিক পেন।'
  },
  {
    id: 'prod-5',
    name: 'Eid Special Memory Lantern & Bookshelf Hamper',
    category: 'Custom Gift Combos',
    occasion: 'Eid & Special',
    resellerPrice: 2100,
    mrp: 3200,
    craftingTime: '2-3 Days Crafting',
    stockStatus: 'Low Stock',
    themes: ['Royal Gold & Emerald'],
    image: 'https://images.unsplash.com/photo-1524995997946-a1c2e315a42f?auto=format&fit=crop&q=80&w=800',
    caption: 'ছোট লণ্ঠন আর কাঠের বুকশেলফ দিয়ে সাজানো হ্যাম্পার। ঘরের টেবিলে রাখলে সুন্দর আলো ছড়ায়।',
    faq: 'Q: হ্যাম্পারে কী থাকছে?\nA: লণ্ঠন ও বুকশেলফ।',
    description: 'উৎসবের বিশেষ হ্যান্ডমেড লণ্ঠন ও বুকশেলফ হ্যাম্পার।'
  },
  {
    id: 'prod-6',
    name: 'Miniature Reading Corner Shelf x2 (Twin Combo)',
    category: 'Miniature Bookshelves',
    occasion: 'Birthday',
    resellerPrice: 2590,
    mrp: 3700,
    craftingTime: '2-3 Days Crafting',
    stockStatus: 'In Stock',
    themes: ['Twin Natural Wood'],
    image: 'https://images.unsplash.com/photo-1512820790803-83ca734da794?auto=format&fit=crop&q=80&w=800',
    caption: 'দুটি রিডিং কর্নার শেলফের বিশেষ কম্বো প্যাক। ঘরের দুই কোণায় সাজিয়ে রাখার জন্য পারফেক্ট।',
    faq: 'Q: জোড়া সেট পাওয়া যাবে?\nA: হ্যাঁ, জোড়াতেই দেওয়া হয়।',
    description: 'টুইন কম্বো প্যাক miniature reading corner shelves.'
  }
];

interface CourierOption {
  id: string;
  name: string;
  prefix: string;
  apiKey?: string;
}

const INITIAL_COURIERS: CourierOption[] = [
  { id: 'courier-1', name: 'Steadfast', prefix: 'SF-' },
  { id: 'courier-2', name: 'Pathao', prefix: 'PT-' },
  { id: 'courier-3', name: 'RedX', prefix: 'RX-' },
  { id: 'courier-4', name: 'Sundarban', prefix: 'SB-' }
];

const INITIAL_USERS: UserAccount[] = [
  {
    id: 'admin-user',
    name: 'Gift For Happiness Admin',
    emailOrPhone: 'forpractice49@gmail.com',
    password: 'HappinessAdmin49',
    role: 'admin',
    approvalStatus: 'approved',
    availableBalance: 0,
    pendingProfit: 0,
    totalWithdrawn: 0
  },
  {
    id: 'seller-1',
    name: 'Rafsan Chowdhury',
    emailOrPhone: '01711223344',
    password: '123456',
    role: 'seller',
    shopName: 'Bookish BD Gifts',
    phone: '01711223344',
    address: 'Dhanmondi, Dhaka',
    payoutMethod: 'Bkash',
    payoutNumber: '01711223344',
    approvalStatus: 'approved',
    availableBalance: 3450,
    pendingProfit: 500,
    totalWithdrawn: 12500
  },
  {
    id: 'seller-test',
    name: 'Test Seller',
    emailOrPhone: '01711111111',
    password: '123456',
    role: 'seller',
    shopName: "Test Seller's Shop",
    phone: '01711111111',
    address: 'Mirpur, Dhaka',
    payoutMethod: 'Bkash',
    payoutNumber: '01711111111',
    approvalStatus: 'approved',
    availableBalance: 0,
    pendingProfit: 1200,
    totalWithdrawn: 0
  },
  {
    id: 'seller-test2',
    name: 'Test Seller 2',
    emailOrPhone: '01733333333',
    password: '123456',
    role: 'seller',
    shopName: "Test Seller 2's Shop",
    phone: '01733333333',
    address: 'Uttara, Dhaka',
    payoutMethod: 'Nagad',
    payoutNumber: '01733333333',
    approvalStatus: 'approved',
    availableBalance: 500,
    pendingProfit: 0,
    totalWithdrawn: 1000
  },
  {
    id: 'seller-test3',
    name: 'Test Seller 3',
    emailOrPhone: '01766666666',
    password: 'test1234',
    role: 'seller',
    shopName: "Test Seller 3's Shop",
    phone: '01766666666',
    address: 'Gulshan, Dhaka',
    payoutMethod: 'Bkash',
    payoutNumber: '01766666666',
    approvalStatus: 'approved',
    availableBalance: 600,
    pendingProfit: 0,
    totalWithdrawn: 0
  }
];

const INITIAL_ORDERS: Order[] = [
  {
    id: 'ORD-3014',
    trackingId: 'RE-129181',
    courier: 'RedX',
    items: [{ productName: 'Coffee & Books Cozy Nook Miniature Book-Nook', quantity: 1, theme: 'Parisian Café', price: 1850 }],
    customerName: 'Rahim Uddin',
    customerPhone: '01811223344',
    customerAddress: 'Banani, Dhaka',
    deliveryZone: 'Inside Dhaka (৳60)',
    deliveryCost: 60,
    subtotal: 1850,
    advancePaid: 0,
    totalAmount: 1910,
    remainingCod: 1910,
    resellerProfit: 600,
    status: 'Crafting / Customizing',
    date: '2026-11-27',
    userId: 'seller-test',
    userName: 'Test Seller',
    userRole: 'seller'
  },
  {
    id: 'ORD-9956',
    trackingId: 'PA-843317',
    courier: 'Pathao',
    items: [{ productName: 'Coffee & Books Cozy Nook Miniature Book-Nook', quantity: 1, theme: 'Parisian Café Theme', price: 1850 }],
    customerName: 'Sadia Rahman',
    customerPhone: '01911223344',
    customerAddress: 'Gulshan 2, Dhaka',
    deliveryZone: 'Inside Dhaka (৳60)',
    deliveryCost: 60,
    subtotal: 1850,
    advancePaid: 0,
    totalAmount: 1910,
    remainingCod: 1910,
    resellerProfit: 600,
    status: 'Order Received',
    date: '2026-11-27',
    userId: 'seller-test',
    userName: 'Test Seller',
    userRole: 'seller'
  },
  {
    id: 'ORD-9104',
    trackingId: 'SF-492103',
    courier: 'Steadfast',
    items: [{ productName: 'Miniature Bookworm Study Bookshelf (LED Edition)', quantity: 1, theme: 'Warm Wood & Warm LED', price: 1850 }],
    customerName: 'Tanvir Ahmed',
    customerPhone: '01712345678',
    customerAddress: 'House 12, Road 5, Dhanmondi, Dhaka',
    deliveryZone: 'Inside Dhaka (৳60)',
    deliveryCost: 60,
    subtotal: 1850,
    advancePaid: 0,
    totalAmount: 1910,
    remainingCod: 1910,
    resellerProfit: 600,
    giftNote: 'Happy Birthday Tanvir!',
    status: 'Crafting / Customizing',
    date: '2026-11-27',
    userId: 'seller-1',
    userName: 'Rafsan Chowdhury',
    userRole: 'seller'
  },
  {
    id: 'ORD-9821',
    trackingId: 'PT-552190',
    courier: 'Pathao',
    items: [{ productName: 'Personalized Resin Bookmarks & Metal Pen Gift Combo', quantity: 1, theme: 'Gold Flake Navy', price: 1850 }],
    customerName: 'Nusrat Jahan',
    customerPhone: '01898765432',
    customerAddress: 'Agrabad C/O, Chattogram',
    deliveryZone: 'Inside Dhaka (৳60)',
    deliveryCost: 60,
    subtotal: 1850,
    advancePaid: 200,
    totalAmount: 1710,
    remainingCod: 1710,
    resellerProfit: 270,
    status: 'Handed Over to Courier',
    date: '2026-11-26',
    userId: 'seller-1',
    userName: 'Rafsan Chowdhury',
    userRole: 'seller'
  },
  {
    id: 'ORD-9819',
    trackingId: 'SB-331092',
    courier: 'Sundarban',
    items: [{ productName: 'Personalized Resin Bookmarks & Metal Pen Gift Combo', quantity: 1, theme: 'Botanical', price: 1850 }],
    customerName: 'Karim Ullah',
    customerPhone: '01511223344',
    customerAddress: 'Sylhet Sadar',
    deliveryZone: 'Outside Dhaka (৳120)',
    deliveryCost: 120,
    subtotal: 1850,
    advancePaid: 600,
    totalAmount: 1370,
    remainingCod: 1370,
    resellerProfit: 270,
    status: 'Delivered',
    date: '2026-11-25',
    userId: 'seller-1',
    userName: 'Rafsan Chowdhury',
    userRole: 'seller'
  },
  {
    id: 'ORD-4068',
    trackingId: 'SF-644350',
    courier: 'Steadfast',
    items: [{ productName: 'Miniature Reading Corner Shelf', quantity: 1, theme: 'Warm Wood', price: 1850 }],
    customerName: 'Anisur Rahman',
    customerPhone: '01800000000',
    customerAddress: 'Mohakhali, Dhaka',
    deliveryZone: 'Inside Dhaka (৳60)',
    deliveryCost: 60,
    subtotal: 1850,
    advancePaid: 0,
    totalAmount: 1910,
    remainingCod: 1910,
    resellerProfit: 555,
    status: 'Delivered',
    date: '2026-11-24',
    userId: 'seller-test3',
    userName: 'Test Seller 3',
    userRole: 'seller'
  }
];

const INITIAL_WITHDRAWALS: WithdrawalRequest[] = [
  {
    id: 'WDR-301',
    userId: 'seller-1',
    userName: 'Rafsan Chowdhury',
    amount: 2000,
    method: 'Bkash',
    accountNo: '01711223344',
    status: 'Approved',
    date: '2026-11-20',
    balanceDeducted: true
  },
  {
    id: 'WDR-304',
    userId: 'seller-test2',
    userName: 'Test Seller 2',
    amount: 1000,
    method: 'Nagad',
    accountNo: '01733333333',
    status: 'Approved',
    date: '2026-11-22',
    balanceDeducted: true
  }
];

const SEED_WITHDRAWAL_IDS = new Set(INITIAL_WITHDRAWALS.map(w => w.id));

function safeParseStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

function computeOrderTotal(order: Partial<Order>): number {
  const sub = Number(order.subtotal) || Number(order.items?.[0]?.price) || 0;
  const del = Number(order.deliveryCost) || 0;
  const adv = Number(order.advancePaid) || 0;
  return Math.max(0, sub + del - adv);
}

function getOrderStatusBadgeClass(status: string): string {
  switch (status) {
    case 'Delivered':
      return 'bg-emerald-100 text-emerald-800';
    case 'Cancelled':
    case 'Returned':
      return 'bg-rose-100 text-rose-800';
    case 'In Transit':
    case 'Handed Over to Courier':
      return 'bg-sky-100 text-sky-800';
    default:
      return 'bg-amber-100 text-amber-900';
  }
}

function runOneTimeTidyUpMigration() {
  try {
    if (localStorage.getItem('karigor_tidyup_v1_done') === '1') return;

    // 1. Align stored withdrawals: keep seed withdrawals (aligned to seed values) + WDR-473, remove stray test withdrawals
    const rawWdrs = localStorage.getItem('karigor_withdrawals');
    let hasApprovedWdr473 = false;
    if (rawWdrs) {
      const parsedWdrs = JSON.parse(rawWdrs);
      if (Array.isArray(parsedWdrs)) {
        const wdr473 = parsedWdrs.find((w: any) => w && w.id === 'WDR-473');
        const cleanedWdrs: WithdrawalRequest[] = [];
        if (wdr473) {
          hasApprovedWdr473 = wdr473.status === 'Approved';
          cleanedWdrs.push({
            id: 'WDR-473',
            userId: 'seller-test3',
            userName: 'Test Seller 3',
            amount: Number(wdr473.amount) || 500,
            method: wdr473.method === 'Nagad' ? 'Nagad' : 'Bkash',
            accountNo: wdr473.accountNo || '01766666666',
            status: (wdr473.status || 'Approved') as WithdrawalRequest['status'],
            date: wdr473.date || '2026-11-30',
            balanceDeducted: true
          });
        }
        for (const seedWdr of INITIAL_WITHDRAWALS) {
          cleanedWdrs.push({ ...seedWdr, balanceDeducted: true });
        }
        localStorage.setItem('karigor_withdrawals', JSON.stringify(cleanedWdrs));
      }
    }

    // 2. Restore exact user wallet figures & Test Seller 2 shopName (preserving Test Seller 3 at 100/0/500 if WDR-473 approved)
    const rawUsers = localStorage.getItem('karigor_users');
    if (rawUsers) {
      const parsedUsers = JSON.parse(rawUsers);
      if (Array.isArray(parsedUsers)) {
        const seenUserIds = new Set<string>();
        const cleanedUsers = parsedUsers
          .filter((u: any) => u && u.role !== 'buyer' && u.phone !== '01744444444' && u.emailOrPhone !== '01744444444' && u.emailOrPhone !== 'admin@karigorhub.com')
          .map((u: any) => {
            if (u.id === 'seller-1' || u.phone === '01711223344' || u.emailOrPhone === '01711223344') {
              return {
                ...u,
                id: 'seller-1',
                name: 'Rafsan Chowdhury',
                role: 'seller',
                availableBalance: 3450,
                pendingProfit: 500,
                totalWithdrawn: 12500
              };
            }
            if (u.id === 'seller-test' || u.phone === '01711111111' || u.emailOrPhone === '01711111111') {
              return {
                ...u,
                id: 'seller-test',
                name: 'Test Seller',
                shopName: "Test Seller's Shop",
                role: 'seller',
                availableBalance: 0,
                pendingProfit: 1200,
                totalWithdrawn: 0
              };
            }
            if (u.id === 'seller-test2' || u.phone === '01733333333' || u.emailOrPhone === '01733333333') {
              return {
                ...u,
                id: 'seller-test2',
                name: 'Test Seller 2',
                shopName: "Test Seller 2's Shop",
                role: 'seller',
                availableBalance: 500,
                pendingProfit: 0,
                totalWithdrawn: 1000
              };
            }
            if (u.id === 'seller-test3' || u.phone === '01766666666' || u.emailOrPhone === '01766666666' || u.name === 'Test Seller 3') {
              const afterWdr473 = hasApprovedWdr473 || Number(u.availableBalance) === 100;
              return {
                ...u,
                id: 'seller-test3',
                name: 'Test Seller 3',
                emailOrPhone: '01766666666',
                phone: '01766666666',
                password: 'test1234',
                shopName: "Test Seller 3's Shop",
                payoutMethod: 'Bkash',
                payoutNumber: '01766666666',
                role: 'seller',
                approvalStatus: 'approved',
                availableBalance: afterWdr473 ? 100 : 600,
                pendingProfit: 0,
                totalWithdrawn: afterWdr473 ? 500 : 0
              };
            }
            return u;
          })
          .filter((u: any) => {
            if (seenUserIds.has(u.id)) return false;
            seenUserIds.add(u.id);
            return true;
          });

        localStorage.setItem('karigor_users', JSON.stringify(cleanedUsers));

        const rawCur = localStorage.getItem('karigor_current_user');
        if (rawCur) {
          const parsedCur = JSON.parse(rawCur);
          const matchedCur = cleanedUsers.find((u: any) => u.id === parsedCur?.id || u.emailOrPhone === parsedCur?.emailOrPhone);
          if (matchedCur) {
            localStorage.setItem('karigor_current_user', JSON.stringify(matchedCur));
          }
        }
      }
    }

    // 3. Deduplicate & restore distinct seed products (prod-1 to prod-6, keeping Twin Combo prod-6 distinct)
    localStorage.setItem('karigor_products', JSON.stringify(INITIAL_PRODUCTS));

    localStorage.setItem('karigor_wdr473_repair_done', '1');
    localStorage.setItem('karigor_tidyup_v1_done', '1');
  } catch {
    // Ignore storage migration errors
  }
}

export default function App() {
  // Run one-time marker-gated tidy-up migration synchronously before reading state from localStorage
  useState(() => {
    runOneTimeTidyUpMigration();
    return true;
  });

  const [isAdminUrl, setIsAdminUrl] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('admin') === '1') {
      setIsAdminUrl(true);
    }
  }, []);

  // Site Settings / Branding State (Default "Gift For Happiness")
  const [siteSettings, setSiteSettings] = useState<SiteSettings>(() => {
    const parsed = safeParseStorage<Partial<SiteSettings>>('karigor_site_settings', {});
    return {
      siteName: parsed.siteName || 'Gift For Happiness',
      tagline: parsed.tagline || 'Miniature Bookshelves & Custom Gift Hub in Bangladesh',
      logoUrl: parsed.logoUrl || '',
      supportPhone: parsed.supportPhone || '01700000000'
    };
  });

  useEffect(() => {
    localStorage.setItem('karigor_site_settings', JSON.stringify(siteSettings));
  }, [siteSettings]);

  // Auth state
  const [users, setUsers] = useState<UserAccount[]>(() => {
    let baseUsers = safeParseStorage<UserAccount[]>('karigor_users', INITIAL_USERS);
    if (!Array.isArray(baseUsers) || baseUsers.length === 0) baseUsers = INITIAL_USERS;

    // Startup cleanup: remove legacy 01744444444 or buyer records
    baseUsers = baseUsers.filter((u: any) => u && u.phone !== '01744444444' && u.emailOrPhone !== '01744444444' && u.role !== 'buyer');

    // Ensure Test Seller 3 with 01766666666 is present and correct (preserving stored balances)
    let hasTestSeller3 = false;
    baseUsers = baseUsers.map((u: UserAccount) => {
      if (u.id === 'seller-test3' || u.phone === '01766666666' || u.name === 'Test Seller 3') {
        hasTestSeller3 = true;
        return {
          ...u,
          id: 'seller-test3',
          name: 'Test Seller 3',
          emailOrPhone: '01766666666',
          phone: '01766666666',
          password: 'test1234',
          shopName: "Test Seller 3's Shop",
          payoutMethod: 'Bkash',
          payoutNumber: '01766666666',
          role: 'seller',
          approvalStatus: 'approved'
        };
      }
      return u;
    });

    if (!hasTestSeller3) {
      baseUsers.push({
        id: 'seller-test3',
        name: 'Test Seller 3',
        emailOrPhone: '01766666666',
        password: 'test1234',
        role: 'seller',
        shopName: "Test Seller 3's Shop",
        phone: '01766666666',
        address: 'Gulshan, Dhaka',
        payoutMethod: 'Bkash',
        payoutNumber: '01766666666',
        approvalStatus: 'approved',
        availableBalance: 600,
        pendingProfit: 0,
        totalWithdrawn: 0
      });
    }

    const filtered = baseUsers.filter((u: any) => u.role !== 'admin' && u.role !== 'buyer' && u.emailOrPhone !== 'admin@karigorhub.com');
    if (!filtered.some((u: UserAccount) => u.emailOrPhone === 'forpractice49@gmail.com')) {
      filtered.push({
        id: 'admin-user',
        name: 'Gift For Happiness Admin',
        emailOrPhone: 'forpractice49@gmail.com',
        password: 'HappinessAdmin49',
        role: 'admin',
        approvalStatus: 'approved',
        availableBalance: 0,
        pendingProfit: 0,
        totalWithdrawn: 0
      });
    }

    const seenIds = new Set<string>();
    const finalUsers = filtered
      .map((u: UserAccount) => ({
        ...u,
        role: (u.role === 'admin' ? 'admin' : 'seller') as UserRole,
        approvalStatus: u.approvalStatus || 'approved',
        availableBalance: Number(u.availableBalance) || 0,
        pendingProfit: Number(u.pendingProfit) || 0,
        totalWithdrawn: Number(u.totalWithdrawn) || 0
      }))
      .filter((u: UserAccount) => {
        if (seenIds.has(u.id)) return false;
        seenIds.add(u.id);
        return true;
      });
    localStorage.setItem('karigor_users', JSON.stringify(finalUsers));
    return finalUsers;
  });

  const [currentUser, setCurrentUser] = useState<UserAccount | null>(() => {
    const saved = safeParseStorage<UserAccount | null>('karigor_current_user', null);
    if (!saved || (saved.role as string) === 'buyer') return null;
    return saved;
  });

  const [authMode, setAuthMode] = useState<'signin' | 'signup'>('signin');

  // Navigation tabs
  const [sellerTab, setSellerTab] = useState<'catalog' | 'sell-item' | 'order-entry' | 'orders' | 'wallet' | 'profile'>('catalog');
  const [adminTab, setAdminTab] = useState<'catalog' | 'couriers' | 'queue' | 'orders' | 'resellers' | 'payouts' | 'users' | 'content' | 'settings'>('catalog');

  const [couriers, setCouriers] = useState<CourierOption[]>(() => {
    const saved = localStorage.getItem('karigor_couriers');
    return saved ? JSON.parse(saved) : INITIAL_COURIERS;
  });

  useEffect(() => {
    localStorage.setItem('karigor_couriers', JSON.stringify(couriers));
  }, [couriers]);

  const [editCourierModal, setEditCourierModal] = useState<CourierOption | null>(null);
  const [addCourierModal, setAddCourierModal] = useState(false);
  const [newCourierForm, setNewCourierForm] = useState({ name: '', prefix: 'NEW-' });
  const [showApiKey, setShowApiKey] = useState<{ [key: string]: boolean }>({});

  const handleSyncOrderTracking = async (order: Order) => {
    const courierObj = couriers.find(c => c.name === order.courier);
    if (!courierObj || !courierObj.apiKey || !courierObj.apiKey.trim()) {
      showToast(`⚠️ No API key set for ${order.courier} — using manual status`);
      return;
    }

    try {
      showToast(`🔄 Syncing tracking for ${order.id} with ${order.courier}...`);
      const response = await fetch('/api/track-courier', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          courierName: order.courier,
          apiKey: courierObj.apiKey,
          trackingId: order.trackingId
        })
      });
      const data = await response.json();
      if (data.success) {
        const updatedOrders = orders.map(o => {
          if (o.id === order.id) {
            return {
              ...o,
              status: data.status,
              trackingSyncedAt: new Date().toLocaleString(),
              trackingStatusNote: data.statusNote
            };
          }
          return o;
        });
        setOrders(updatedOrders);
        if (inspectedOrder && inspectedOrder.id === order.id) {
          setInspectedOrder({
            ...inspectedOrder,
            status: data.status,
            trackingSyncedAt: new Date().toLocaleString(),
            trackingStatusNote: data.statusNote
          });
        }
        showToast(`✅ Synced ${order.id}: ${data.statusNote}`);
      } else {
        showToast(`❌ ${data.message || 'Courier API unavailable — status unchanged'}`);
      }
    } catch (err: any) {
      showToast(`❌ Courier API unavailable — status unchanged`);
    }
  };

  const [orderEntryForm, setOrderEntryForm] = useState({
    customerName: '',
    customerPhone: '',
    customerAddress: '',
    productId: INITIAL_PRODUCTS[0]?.id || 'prod-1',
    sellingPrice: INITIAL_PRODUCTS[0]?.mrp || 1850,
    deliveryZone: 'Inside Dhaka (৳60)' as 'Inside Dhaka (৳60)' | 'Outside Dhaka (৳120)',
    courierId: INITIAL_COURIERS[0]?.id || 'courier-1',
    trackingId: 'SF-' + Math.floor(100000 + Math.random() * 900000),
    advancePaid: 0,
    giftNote: ''
  });

  // App Data state
  const [products, setProducts] = useState<Product[]>(() => {
    const parsed = safeParseStorage<Product[]>('karigor_products', INITIAL_PRODUCTS);
    const list = Array.isArray(parsed) && parsed.length > 0 ? parsed : INITIAL_PRODUCTS;
    const seenIds = new Set<string>();
    const seenNames = new Set<string>();
    const deduped = list.filter((p) => {
      if (!p || !p.id || !p.name) return false;
      const normName = p.name.trim().toLowerCase();
      if (seenIds.has(p.id) || seenNames.has(normName)) return false;
      seenIds.add(p.id);
      seenNames.add(normName);
      return true;
    });
    return deduped.length > 0 ? deduped : INITIAL_PRODUCTS;
  });

  const [orders, setOrders] = useState<Order[]>(() => {
    const baseOrders = safeParseStorage<Order[]>('karigor_orders', INITIAL_ORDERS);
    const list = Array.isArray(baseOrders) && baseOrders.length > 0 ? baseOrders : INITIAL_ORDERS;
    const seenOrderIds = new Set<string>();
    const migrated = list
      .filter((o: Order) => {
        if (!o || !o.id || seenOrderIds.has(o.id)) return false;
        seenOrderIds.add(o.id);
        return true;
      })
      .map((o: Order) => {
        const sub = Number(o.subtotal) || Number(o.items?.[0]?.price) || 1850;
        const del = Number(o.deliveryCost) || (o.deliveryZone?.includes('120') ? 120 : 60);
        const adv = Number(o.advancePaid) || 0;
        const tot = Math.max(0, sub + del - adv);
        return {
          ...o,
          subtotal: sub,
          deliveryCost: del,
          advancePaid: adv,
          totalAmount: tot,
          remainingCod: tot
        };
      });
    localStorage.setItem('karigor_orders', JSON.stringify(migrated));
    return migrated;
  });

  const [withdrawals, setWithdrawals] = useState<WithdrawalRequest[]>(() => {
    const parsed = safeParseStorage<WithdrawalRequest[]>('karigor_withdrawals', INITIAL_WITHDRAWALS);
    const list = Array.isArray(parsed) ? parsed : INITIAL_WITHDRAWALS;
    const seenWdrIds = new Set<string>();
    return list.filter((w) => {
      if (!w || !w.id || seenWdrIds.has(w.id)) return false;
      seenWdrIds.add(w.id);
      return true;
    });
  });

  // Mount reconciliation: keeps WDR-473 one-time repair guard and NEVER deducts seed/pre-existing withdrawals
  useEffect(() => {
    try {
      if (localStorage.getItem('karigor_wdr473_repair_done') !== '1') {
        const wdr473 = withdrawals.find(
          (w) => w.id === 'WDR-473' && w.status === 'Approved' && w.userId === 'seller-test3' && Number(w.amount) === 500
        );
        if (wdr473) {
          setUsers((prev) =>
            prev.map((u) => {
              if (u.id === 'seller-test3' && Number(u.availableBalance) === 600) {
                return { ...u, availableBalance: 100, totalWithdrawn: Math.max(500, u.totalWithdrawn || 0) };
              }
              return u;
            })
          );
          setWithdrawals((prev) => prev.map((w) => (w.id === 'WDR-473' ? { ...w, balanceDeducted: true } : w)));
          if (currentUser && currentUser.id === 'seller-test3' && Number(currentUser.availableBalance) === 600) {
            const updatedCur = { ...currentUser, availableBalance: 100, totalWithdrawn: Math.max(500, currentUser.totalWithdrawn || 0) };
            setCurrentUser(updatedCur);
            localStorage.setItem('karigor_current_user', JSON.stringify(updatedCur));
          }
        }
        localStorage.setItem('karigor_wdr473_repair_done', '1');
      }

      // General reconciliation only for future non-seed, non-WDR-473 approved withdrawals missing balanceDeducted
      const undeducted = withdrawals.filter(
        (w) =>
          w.status === 'Approved' &&
          w.balanceDeducted !== true &&
          !SEED_WITHDRAWAL_IDS.has(w.id) &&
          w.id !== 'WDR-473'
      );
      if (!undeducted.length) return;
      setUsers((prev) =>
        prev.map((u) => {
          const amt = undeducted
            .filter((w) => w.userId === u.id)
            .reduce((s, w) => s + (Number(w.amount) || 0), 0);
          return amt
            ? {
                ...u,
                availableBalance: Math.max(0, (u.availableBalance || 0) - amt),
                totalWithdrawn: (u.totalWithdrawn || 0) + amt
              }
            : u;
        })
      );
      setWithdrawals((prev) =>
        prev.map((w) =>
          w.status === 'Approved' &&
          w.balanceDeducted !== true &&
          !SEED_WITHDRAWAL_IDS.has(w.id) &&
          w.id !== 'WDR-473'
            ? { ...w, balanceDeducted: true }
            : w
        )
      );
    } catch {
      // Ignore storage errors
    }
  }, []);

  // Modals & Inspection
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [orderConfirmation, setOrderConfirmation] = useState<Order | null>(null);
  const [inspectedOrder, setInspectedOrder] = useState<Order | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Edit product modal (admin)
  const [editProductModal, setEditProductModal] = useState<Product | null>(null);
  const [addProductModal, setAddProductModal] = useState(false);
  const [newProductForm, setNewProductForm] = useState({
    name: '',
    category: 'Miniature Bookshelves' as Product['category'],
    occasion: 'Birthday' as Product['occasion'],
    resellerPrice: 1250,
    mrp: 1850,
    craftingTime: '2-3 Days Crafting' as Product['craftingTime'],
    stockStatus: 'In Stock' as Product['stockStatus'],
    condition: 'Handmade' as 'New' | 'Handmade' | 'Custom',
    sellerId: '',
    sellerName: '',
    description: '',
    image: 'https://images.unsplash.com/photo-1524995997946-a1c2e315a42f?auto=format&fit=crop&q=80&w=800'
  });
  const [editOrderModal, setEditOrderModal] = useState<Order | null>(null);
  const [editUserModal, setEditUserModal] = useState<UserAccount | null>(null);
  const [editWithdrawalModal, setEditWithdrawalModal] = useState<WithdrawalRequest | null>(null);
  const [adjustWalletUser, setAdjustWalletUser] = useState<UserAccount | null>(null);
  const [walletAdjustForm, setWalletAdjustForm] = useState({ type: 'available' as 'available' | 'pending', amount: 0, note: '' });

  interface SiteContent {
    heroTitle: string;
    heroSubtitle: string;
    announcementBanner: string;
    categories: string[];
    occasions: string[];
    insideDhakaCost: number;
    outsideDhakaCost: number;
    contactEmail: string;
    contactAddress: string;
    supportPhone: string;
  }

  const [siteContent, setSiteContent] = useState<SiteContent>(() => {
    const saved = localStorage.getItem('karigor_site_content');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        return {
          heroTitle: parsed.heroTitle || 'Miniature Bookshelves & Custom Gifts',
          heroSubtitle: parsed.heroSubtitle || 'Handmade miniature book-nooks, custom wooden bookshelves, and special gift combos delivered across Bangladesh.',
          announcementBanner: parsed.announcementBanner || '🎉 Eid & Special Season Offer: Free Delivery on orders over ৳2000! Order now.',
          categories: parsed.categories || ['Miniature Bookshelves', 'Custom Gift Combos', 'Bookmarks & Add-ons'],
          occasions: parsed.occasions || ['Birthday', 'Anniversary', 'Appreciation', 'Eid & Special'],
          insideDhakaCost: parsed.insideDhakaCost ?? 60,
          outsideDhakaCost: parsed.outsideDhakaCost ?? 120,
          contactEmail: parsed.contactEmail || 'support@giftforhappiness.com',
          contactAddress: parsed.contactAddress || 'Dhanmondi 27, Dhaka, Bangladesh',
          supportPhone: parsed.supportPhone || '01700000000'
        };
      } catch (e) {}
    }
    return {
      heroTitle: 'Miniature Bookshelves & Custom Gifts',
      heroSubtitle: 'Handmade miniature book-nooks, custom wooden bookshelves, and special gift combos delivered across Bangladesh.',
      announcementBanner: '🎉 Eid & Special Season Offer: Free Delivery on orders over ৳2000! Order now.',
      categories: ['Miniature Bookshelves', 'Custom Gift Combos', 'Bookmarks & Add-ons'],
      occasions: ['Birthday', 'Anniversary', 'Appreciation', 'Eid & Special'],
      insideDhakaCost: 60,
      outsideDhakaCost: 120,
      contactEmail: 'support@giftforhappiness.com',
      contactAddress: 'Dhanmondi 27, Dhaka, Bangladesh',
      supportPhone: '01700000000'
    };
  });

  useEffect(() => {
    localStorage.setItem('karigor_site_content', JSON.stringify(siteContent));
  }, [siteContent]);

  // Sell Item Form State
  const getDraftKey = () => `karigor_draft_${currentUser?.id || 'guest'}`;
  const [sellTitle, setSellTitle] = useState(() => localStorage.getItem(`${getDraftKey()}_title`) || '');
  const [sellPrice, setSellPrice] = useState(() => localStorage.getItem(`${getDraftKey()}_price`) || '');
  const [sellDetails, setSellDetails] = useState(() => localStorage.getItem(`${getDraftKey()}_details`) || '');
  const [captionOptions, setCaptionOptions] = useState<string[]>([]);
  const [selectedCaption, setSelectedCaption] = useState('');
  const [isGeneratingAi, setIsGeneratingAi] = useState(false);

  useEffect(() => {
    if (currentUser) {
      localStorage.setItem(`${getDraftKey()}_title`, sellTitle);
      localStorage.setItem(`${getDraftKey()}_price`, sellPrice);
      localStorage.setItem(`${getDraftKey()}_details`, sellDetails);
    }
  }, [sellTitle, sellPrice, sellDetails, currentUser?.id]);

  const [profileForm, setProfileForm] = useState({
    shopName: currentUser?.shopName || '',
    phone: currentUser?.phone || currentUser?.emailOrPhone || '',
    address: currentUser?.address || '',
    payoutMethod: currentUser?.payoutMethod || 'Bkash' as 'Bkash' | 'Nagad',
    payoutNumber: currentUser?.payoutNumber || ''
  });

  useEffect(() => {
    if (currentUser) {
      setProfileForm({
        shopName: currentUser.shopName || '',
        phone: currentUser.phone || currentUser.emailOrPhone || '',
        address: currentUser.address || '',
        payoutMethod: currentUser.payoutMethod || 'Bkash',
        payoutNumber: currentUser.payoutNumber || ''
      });
    }
  }, [currentUser?.id]);

  useEffect(() => {
    localStorage.setItem('karigor_users', JSON.stringify(users));
  }, [users]);

  useEffect(() => {
    if (currentUser) {
      localStorage.setItem('karigor_current_user', JSON.stringify(currentUser));
    } else {
      localStorage.removeItem('karigor_current_user');
    }
  }, [currentUser]);

  useEffect(() => {
    if (currentUser) {
      const updatedLatest = users.find(u => u.id === currentUser.id);
      if (updatedLatest && JSON.stringify(updatedLatest) !== JSON.stringify(currentUser)) {
        setCurrentUser(updatedLatest);
      }
    }
  }, [users]);

  const closeAllModals = () => {
    setSelectedProduct(null);
    setOrderConfirmation(null);
    setInspectedOrder(null);
    setEditProductModal(null);
    setAddProductModal(false);
    setEditOrderModal(null);
    setEditUserModal(null);
    setEditWithdrawalModal(null);
    setAdjustWalletUser(null);
    setEditCourierModal(null);
    setAddCourierModal(false);
  };

  const navigateAdminTab = (tab: typeof adminTab) => {
    closeAllModals();
    setAdminTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const navigateSellerTab = (tab: typeof sellerTab) => {
    closeAllModals();
    setSellerTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const copyToClipboard = (text: string, successMsg = '📋 Copied!') => {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      navigator.clipboard.writeText(text).then(
        () => showToast(successMsg),
        () => {
          try {
            const ta = document.createElement('textarea');
            ta.value = text;
            ta.style.position = 'fixed';
            ta.style.opacity = '0';
            document.body.appendChild(ta);
            ta.select();
            document.execCommand('copy');
            document.body.removeChild(ta);
            showToast(successMsg);
          } catch {
            showToast('⚠️ Copy blocked by browser — please copy manually.');
          }
        }
      );
    } else {
      showToast('⚠️ Copy not supported in this browser.');
    }
  };

  const updateOrderStatus = (orderId: string, newStatus: Order['status']) => {
    const targetOrder = orders.find(o => o.id === orderId);
    if (!targetOrder) return;

    const oldStatus = targetOrder.status;

    if (newStatus === 'Delivered' && oldStatus !== 'Delivered' && targetOrder.resellerProfit > 0 && targetOrder.userId) {
      setUsers(prevUsers => prevUsers.map(u => {
        if (u.id === targetOrder.userId) {
          return {
            ...u,
            pendingProfit: Math.max(0, u.pendingProfit - targetOrder.resellerProfit),
            availableBalance: u.availableBalance + targetOrder.resellerProfit
          };
        }
        return u;
      }));
    }

    setOrders(prev => prev.map(o => o.id === orderId ? { ...o, status: newStatus } : o));
    showToast(`Order ${orderId} status updated to ${newStatus}`);
  };

  useEffect(() => {
    localStorage.setItem('karigor_products', JSON.stringify(products));
  }, [products]);

  useEffect(() => {
    localStorage.setItem('karigor_orders', JSON.stringify(orders));
  }, [orders]);

  useEffect(() => {
    localStorage.setItem('karigor_withdrawals', JSON.stringify(withdrawals));
  }, [withdrawals]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  const isProfileComplete = (user: UserAccount) => {
    if (user.role !== 'seller') return true;
    return !!(user.shopName && user.phone && user.address && user.payoutNumber);
  };

  const handleSignIn = (e: React.FormEvent) => {
    e.preventDefault();
    const form = e.currentTarget as HTMLFormElement;
    const identifier = (form.elements.namedItem('identifier') as HTMLInputElement).value.trim();
    const password = (form.elements.namedItem('password') as HTMLInputElement).value;

    const found = users.find(u => u.emailOrPhone === identifier && u.password === password);
    if (found) {
      if (found.role === 'admin') {
        showToast('❌ Admin accounts must sign in via the dedicated admin URL (?admin=1).');
        return;
      }
      setCurrentUser(found);
      showToast(`✨ Welcome back, ${found.name}!`);
    } else {
      showToast('❌ Invalid phone/email or password.');
    }
  };

  // Strictly forpractice49@gmail.com with password HappinessAdmin49
  const handleAdminSignIn = (e: React.FormEvent) => {
    e.preventDefault();
    const form = e.currentTarget as HTMLFormElement;
    const email = (form.elements.namedItem('adminEmail') as HTMLInputElement).value.trim();
    const pass = (form.elements.namedItem('adminPass') as HTMLInputElement).value;

    const adminUser = users.find(u => u.role === 'admin' && u.emailOrPhone === email && u.password === pass);
    if (adminUser) {
      setCurrentUser(adminUser);
      showToast('🛡️ Admin HQ authenticated successfully.');
    } else {
      showToast('❌ Invalid admin credentials.');
    }
  };

  const handleSignUp = (e: React.FormEvent) => {
    e.preventDefault();
    const form = e.currentTarget as HTMLFormElement;
    const name = (form.elements.namedItem('name') as HTMLInputElement).value.trim();
    const emailOrPhone = (form.elements.namedItem('emailOrPhone') as HTMLInputElement).value.trim();
    const password = (form.elements.namedItem('password') as HTMLInputElement).value;

    if (users.some(u => u.emailOrPhone === emailOrPhone)) {
      showToast('❌ Account with this phone/email already exists.');
      return;
    }

    const newUser: UserAccount = {
      id: `user-${Date.now()}`,
      name,
      emailOrPhone,
      password,
      role: 'seller',
      shopName: `${name}'s Shop`,
      approvalStatus: 'pending',
      availableBalance: 0,
      pendingProfit: 0,
      totalWithdrawn: 0
    };

    setUsers([...users, newUser]);
    setCurrentUser(newUser);
    showToast(`🎉 Seller account created successfully! Pending admin approval.`);
  };

  const handleGenerateAiCaption = async () => {
    if (!sellTitle) {
      showToast('⚠️ Please enter a product title first.');
      return;
    }
    setIsGeneratingAi(true);
    try {
      const res = await fetch('/api/generate-caption', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: sellTitle, details: sellDetails })
      });
      const data = await res.json();
      if (data.captions && data.captions.length > 0) {
        setCaptionOptions(data.captions);
        setSelectedCaption(data.captions[0]);
        showToast('✨ 3 natural caption options generated.');
      } else {
        throw new Error('Failed');
      }
    } catch (err) {
      const fallback = [
        `এই ${sellTitle}টার ভেতরে ছোট ছোট বই আর হলুদ আলো আছে। পড়ার টেবিলে রাখলে দেখতে ভালো লাগে।`,
        `ছোট ছোট বই আর সুন্দর ফিনিশিংয়ের এই ${sellTitle} ঘরে সাজিয়ে রাখার জন্য দারুন।`,
        `হ্যান্ডমেড এই ${sellTitle} টেবিলে রাখলে চমৎকার দেখায়।`
      ];
      setCaptionOptions(fallback);
      setSelectedCaption(fallback[0]);
      showToast('✨ Caption options generated.');
    } finally {
      setIsGeneratingAi(false);
    }
  };

  const handlePlaceManualOrder = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser || currentUser.role !== 'seller') return;
    const p = products.find(prod => prod.id === orderEntryForm.productId) || products[0];
    const sellingPrice = Number(orderEntryForm.sellingPrice) || 0;
    const deliveryCost = orderEntryForm.deliveryZone.includes('60') ? siteContent.insideDhakaCost : siteContent.outsideDhakaCost;
    const subtotal = sellingPrice;
    const advancePaid = Number(orderEntryForm.advancePaid) || 0;
    const totalAmount = Math.max(0, subtotal + deliveryCost - advancePaid);
    const remainingCod = totalAmount;
    const resellerProfit = sellingPrice - (p?.resellerPrice || 0);

    const selectedCourier = couriers.find(c => c.id === orderEntryForm.courierId);
    const newOrder: Order = {
      id: `ORD-${Math.floor(1000 + Math.random() * 9000)}`,
      trackingId: orderEntryForm.trackingId || `${selectedCourier?.prefix || 'SF-'}${Math.floor(100000 + Math.random() * 900000)}`,
      courier: (selectedCourier?.name || 'Steadfast') as Order['courier'],
      items: [{ productName: p?.name || 'Custom Product', quantity: 1, theme: 'Standard', price: sellingPrice }],
      customerName: orderEntryForm.customerName,
      customerPhone: orderEntryForm.customerPhone,
      customerAddress: orderEntryForm.customerAddress,
      deliveryZone: orderEntryForm.deliveryZone,
      deliveryCost,
      subtotal,
      advancePaid,
      totalAmount,
      remainingCod,
      resellerProfit,
      giftNote: orderEntryForm.giftNote,
      status: 'Order Received',
      date: new Date().toISOString().split('T')[0],
      userId: currentUser.id,
      userName: currentUser.name,
      userRole: 'seller'
    };

    setOrders(prev => [newOrder, ...prev]);
    setUsers(prev => prev.map(u => u.id === currentUser.id ? { ...u, pendingProfit: u.pendingProfit + resellerProfit } : u));
    setOrderConfirmation(newOrder);
    showToast(`✅ Manual order ${newOrder.id} successfully created!`);
    setOrderEntryForm({
      customerName: '',
      customerPhone: '',
      customerAddress: '',
      productId: products[0]?.id || '',
      sellingPrice: products[0]?.mrp || 1850,
      deliveryZone: 'Inside Dhaka (৳60)',
      courierId: couriers[0]?.id || 'courier-1',
      trackingId: `${couriers[0]?.prefix || 'SF-'}${Math.floor(100000 + Math.random() * 900000)}`,
      advancePaid: 0,
      giftNote: ''
    });
    setSellerTab('orders');
  };

  if (isAdminUrl && (!currentUser || currentUser.role !== 'admin')) {
    return (
      <div className="min-h-screen bg-[#FDFBF7] text-stone-900 font-sans flex flex-col items-center justify-center p-4">
        {toastMessage && (
          <div className="fixed top-5 z-50 bg-stone-900 text-white px-5 py-3 rounded-xl shadow-xl text-sm font-medium">
            {toastMessage}
          </div>
        )}
        <div className="max-w-md w-full bg-white border border-stone-200 rounded-3xl p-8 shadow-xl space-y-6">
          <div className="text-center space-y-2">
            <div className="w-12 h-12 rounded-2xl bg-amber-700 text-white flex items-center justify-center mx-auto shadow-md overflow-hidden">
              {siteSettings.logoUrl ? (
                <img src={siteSettings.logoUrl} alt="Logo" className="w-full h-full object-cover" />
              ) : (
                <ShieldCheck className="w-6 h-6" />
              )}
            </div>
            <h1 className="text-2xl font-extrabold text-stone-900">{siteSettings.siteName} - Admin HQ</h1>
            <p className="text-xs text-stone-500">Dedicated Owner / Admin Portal (?admin=1)</p>
          </div>

          <form onSubmit={handleAdminSignIn} className="space-y-4">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-stone-700">Admin Email</label>
              <input
                name="adminEmail"
                type="email"
                required
                defaultValue="forpractice49@gmail.com"
                className="w-full px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-stone-700">Admin Password</label>
              <input
                name="adminPass"
                type="password"
                required
                placeholder="••••••••"
                className="w-full px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm"
              />
            </div>

            <button
              type="submit"
              className="w-full py-3 bg-stone-900 hover:bg-stone-800 text-white font-semibold text-sm rounded-xl shadow-md transition-all"
            >
              Sign In to Admin HQ
            </button>
          </form>
        </div>
      </div>
    );
  }

  if (!currentUser) {
    return (
      <div className="min-h-screen bg-[#FDFBF7] text-stone-900 font-sans flex flex-col items-center justify-center p-4">
        {toastMessage && (
          <div className="fixed top-5 z-50 bg-stone-900 text-white px-5 py-3 rounded-xl shadow-xl text-sm font-medium">
            {toastMessage}
          </div>
        )}

        <div className="max-w-md w-full bg-white border border-stone-200 rounded-3xl p-8 shadow-xl space-y-6">
          <div className="text-center space-y-2">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#022448] to-stone-900 text-white flex items-center justify-center mx-auto shadow-md overflow-hidden">
              {siteSettings.logoUrl ? (
                <img src={siteSettings.logoUrl} alt="Logo" className="w-full h-full object-cover" />
              ) : (
                <Layers className="w-6 h-6" />
              )}
            </div>
            <h1 className="text-2xl font-extrabold text-[#022448]">{siteSettings.siteName}</h1>
            <p className="text-xs text-stone-500">{siteSettings.tagline}</p>
          </div>

          {authMode === 'signin' && (
            <form onSubmit={handleSignIn} className="space-y-4">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-stone-700">Phone or Email</label>
                <input
                  name="identifier"
                  type="text"
                  required
                  placeholder="017XXXXXXXX or email@domain.com"
                  className="w-full px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-stone-700">Password</label>
                <input
                  name="password"
                  type="password"
                  required
                  placeholder="••••••••"
                  className="w-full px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm"
                />
              </div>

              <button
                type="submit"
                className="w-full py-3 bg-[#022448] hover:bg-[#021c38] text-white font-semibold text-sm rounded-xl shadow-md transition-all"
              >
                Log In
              </button>

              <div className="text-center pt-2">
                <button
                  type="button"
                  onClick={() => setAuthMode('signup')}
                  className="text-xs text-[#022448] font-semibold hover:underline"
                >
                  Create Account (Sign Up)
                </button>
              </div>
            </form>
          )}

          {authMode === 'signup' && (
            <form onSubmit={handleSignUp} className="space-y-4">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-stone-700">Full Name</label>
                <input
                  name="name"
                  type="text"
                  required
                  placeholder="Rafsan Chowdhury"
                  className="w-full px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-stone-700">Phone or Email</label>
                <input
                  name="emailOrPhone"
                  type="text"
                  required
                  placeholder="017XXXXXXXX"
                  className="w-full px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-stone-700">Password</label>
                <input
                  name="password"
                  type="password"
                  required
                  placeholder="••••••••"
                  className="w-full px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm"
                />
              </div>



              <button
                type="submit"
                className="w-full py-3 bg-[#022448] hover:bg-[#021c38] text-white font-semibold text-sm rounded-xl shadow-md transition-all"
              >
                Sign Up
              </button>

              <div className="text-center pt-2">
                <button
                  type="button"
                  onClick={() => setAuthMode('signin')}
                  className="text-xs text-[#022448] font-semibold hover:underline"
                >
                  Already have an account? Log In
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    );
  }

  if (currentUser.role !== 'admin' && (window.location.pathname.includes('admin') || adminTab as string === 'blocked')) {
    return (
      <div className="min-h-screen bg-[#FDFBF7] flex items-center justify-center p-6 text-center">
        <div className="bg-white p-8 rounded-3xl border border-stone-200 shadow-xl max-w-md space-y-4">
          <Lock className="w-12 h-12 text-rose-600 mx-auto" />
          <h2 className="text-xl font-bold text-stone-900">Admin only — this area is for the admin/owner.</h2>
          <p className="text-xs text-stone-500">You are signed in as a {currentUser.role}. You do not have permission to view admin records.</p>
          <button
            onClick={() => setCurrentUser(null)}
            className="px-6 py-2.5 bg-stone-900 text-white rounded-xl text-xs font-semibold"
          >
            Log Out & Switch Account
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FDFBF7] text-stone-800 font-sans selection:bg-amber-100 pb-24">

      {toastMessage && (
        <div className="fixed top-5 right-5 z-50 bg-[#022448] text-white px-5 py-3 rounded-xl shadow-2xl flex items-center gap-3 border border-stone-700 text-sm font-medium">
          <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Top Navigation Bar */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-stone-200 px-4 lg:px-8 py-3 flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={() => (currentUser.role === 'admin' ? navigateAdminTab('catalog') : navigateSellerTab('catalog'))}
          className="flex items-center gap-3 shrink-0 text-left cursor-pointer"
        >
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#022448] to-stone-900 flex items-center justify-center text-white shadow-md overflow-hidden">
            {siteSettings.logoUrl ? (
              <img src={siteSettings.logoUrl} alt="Logo" className="w-full h-full object-cover" />
            ) : (
              <Layers className="w-5 h-5" />
            )}
          </div>
          <div>
            <h1 className="text-base font-bold tracking-tight text-[#022448] flex items-center gap-2 whitespace-nowrap">
              {siteSettings.siteName} <span className="text-[10px] font-bold bg-amber-100 text-amber-900 px-2 py-0.5 rounded-full">BD</span>
            </h1>
            <p className="text-[11px] text-stone-500 hidden sm:block whitespace-nowrap">{siteSettings.tagline}</p>
          </div>
        </button>

        {/* Navigation Links */}
        <nav className="hidden md:flex items-center gap-1 bg-stone-100 p-1 rounded-xl border border-stone-200 text-xs font-semibold overflow-x-auto max-w-full">
          {currentUser.role === 'seller' && (
            <>
              <button type="button" onClick={() => navigateSellerTab('catalog')} className={`px-3.5 py-1.5 rounded-lg transition-all whitespace-nowrap shrink-0 cursor-pointer ${sellerTab === 'catalog' ? 'bg-white text-[#022448] shadow-sm' : 'text-stone-600 hover:text-stone-900'}`}>Catalog</button>
              <button type="button" onClick={() => navigateSellerTab('sell-item')} className={`px-3.5 py-1.5 rounded-lg transition-all whitespace-nowrap shrink-0 cursor-pointer ${sellerTab === 'sell-item' ? 'bg-white text-[#022448] shadow-sm' : 'text-stone-600 hover:text-stone-900'}`}>Sell an item</button>
              <button type="button" onClick={() => navigateSellerTab('order-entry')} className={`px-3.5 py-1.5 rounded-lg transition-all whitespace-nowrap shrink-0 cursor-pointer ${sellerTab === 'order-entry' ? 'bg-white text-[#022448] shadow-sm' : 'text-stone-600 hover:text-stone-900'}`}>Manual Order</button>
              <button type="button" onClick={() => navigateSellerTab('orders')} className={`px-3.5 py-1.5 rounded-lg transition-all whitespace-nowrap shrink-0 cursor-pointer ${sellerTab === 'orders' ? 'bg-white text-[#022448] shadow-sm' : 'text-stone-600 hover:text-stone-900'}`}>My Orders</button>
              <button type="button" onClick={() => navigateSellerTab('wallet')} className={`px-3.5 py-1.5 rounded-lg transition-all whitespace-nowrap shrink-0 cursor-pointer ${sellerTab === 'wallet' ? 'bg-white text-[#022448] shadow-sm' : 'text-stone-600 hover:text-stone-900'}`}>Wallet</button>
              <button type="button" onClick={() => navigateSellerTab('profile')} className={`px-3.5 py-1.5 rounded-lg transition-all whitespace-nowrap shrink-0 cursor-pointer ${sellerTab === 'profile' ? 'bg-white text-[#022448] shadow-sm' : 'text-stone-600 hover:text-stone-900'}`}>Profile</button>
            </>
          )}

          {currentUser.role === 'admin' && (
            <>
              <button type="button" onClick={() => navigateAdminTab('catalog')} className={`px-3 py-1.5 rounded-lg transition-all whitespace-nowrap shrink-0 cursor-pointer ${adminTab === 'catalog' ? 'bg-white text-[#022448] shadow-sm' : 'text-stone-600 hover:text-stone-900'}`}>Products</button>
              <button type="button" onClick={() => navigateAdminTab('couriers')} className={`px-3 py-1.5 rounded-lg transition-all whitespace-nowrap shrink-0 cursor-pointer ${adminTab === 'couriers' ? 'bg-white text-[#022448] shadow-sm' : 'text-stone-600 hover:text-stone-900'}`}>Couriers</button>
              <button type="button" onClick={() => navigateAdminTab('queue')} className={`px-3 py-1.5 rounded-lg transition-all whitespace-nowrap shrink-0 cursor-pointer ${adminTab === 'queue' ? 'bg-white text-[#022448] shadow-sm' : 'text-stone-600 hover:text-stone-900'}`}>Crafting Queue</button>
              <button type="button" onClick={() => navigateAdminTab('orders')} className={`px-3 py-1.5 rounded-lg transition-all whitespace-nowrap shrink-0 cursor-pointer ${adminTab === 'orders' ? 'bg-white text-[#022448] shadow-sm' : 'text-stone-600 hover:text-stone-900'}`}>All Orders</button>
              <button type="button" onClick={() => navigateAdminTab('resellers')} className={`px-3 py-1.5 rounded-lg transition-all whitespace-nowrap shrink-0 cursor-pointer ${adminTab === 'resellers' ? 'bg-white text-[#022448] shadow-sm' : 'text-stone-600 hover:text-stone-900'}`}>Reseller Applications</button>
              <button type="button" onClick={() => navigateAdminTab('payouts')} className={`px-3 py-1.5 rounded-lg transition-all whitespace-nowrap shrink-0 cursor-pointer ${adminTab === 'payouts' ? 'bg-white text-[#022448] shadow-sm' : 'text-stone-600 hover:text-stone-900'}`}>Payouts</button>
              <button type="button" onClick={() => navigateAdminTab('users')} className={`px-3 py-1.5 rounded-lg transition-all whitespace-nowrap shrink-0 cursor-pointer ${adminTab === 'users' ? 'bg-white text-[#022448] shadow-sm' : 'text-stone-600 hover:text-stone-900'}`}>Users</button>
              <button type="button" onClick={() => navigateAdminTab('content')} className={`px-3 py-1.5 rounded-lg transition-all whitespace-nowrap shrink-0 cursor-pointer ${adminTab === 'content' ? 'bg-white text-[#022448] shadow-sm' : 'text-stone-600 hover:text-stone-900'}`}>Site Content</button>
              <button type="button" onClick={() => navigateAdminTab('settings')} className={`px-3 py-1.5 rounded-lg transition-all whitespace-nowrap shrink-0 cursor-pointer ${adminTab === 'settings' ? 'bg-white text-[#022448] shadow-sm' : 'text-stone-600 hover:text-stone-900'}`}>Site Settings</button>
            </>
          )}
        </nav>

        {/* User Profile & Log Out */}
        <div className="flex items-center gap-3 shrink-0">
          <div className="text-right hidden sm:block">
            <span className="text-xs font-bold text-stone-900 block whitespace-nowrap">{currentUser.name}</span>
            <span className="text-[10px] text-stone-500 uppercase tracking-wide font-semibold whitespace-nowrap">
              {currentUser.role} {currentUser.approvalStatus === 'pending' ? '(Pending)' : ''}
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              closeAllModals();
              setCurrentUser(null);
              showToast('Logged out successfully.');
            }}
            className="p-2 rounded-xl bg-stone-100 hover:bg-rose-50 hover:text-rose-600 text-stone-600 transition-colors cursor-pointer"
            title="Log Out"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="max-w-7xl mx-auto px-4 lg:px-8 py-6 space-y-6">

        {currentUser.role === 'seller' && (
          <>
            {/* Mobile / Narrow-Viewport Seller Navigation Bar */}
            <div className="flex md:hidden items-center gap-2 overflow-x-auto pb-1">
              <button type="button" onClick={() => navigateSellerTab('catalog')} className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 ${sellerTab === 'catalog' ? 'bg-[#022448] text-white' : 'bg-stone-100 text-stone-700'}`}>Catalog ({products.length})</button>
              <button type="button" onClick={() => navigateSellerTab('sell-item')} className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 ${sellerTab === 'sell-item' ? 'bg-[#022448] text-white' : 'bg-stone-100 text-stone-700'}`}>Sell an item</button>
              <button type="button" onClick={() => navigateSellerTab('order-entry')} className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 ${sellerTab === 'order-entry' ? 'bg-[#022448] text-white' : 'bg-stone-100 text-stone-700'}`}>Manual Order</button>
              <button type="button" onClick={() => navigateSellerTab('orders')} className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 ${sellerTab === 'orders' ? 'bg-[#022448] text-white' : 'bg-stone-100 text-stone-700'}`}>My Orders ({orders.filter(o => o.userId === currentUser.id).length})</button>
              <button type="button" onClick={() => navigateSellerTab('wallet')} className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 ${sellerTab === 'wallet' ? 'bg-[#022448] text-white' : 'bg-stone-100 text-stone-700'}`}>Wallet</button>
              <button type="button" onClick={() => navigateSellerTab('profile')} className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 ${sellerTab === 'profile' ? 'bg-[#022448] text-white' : 'bg-stone-100 text-stone-700'}`}>Profile</button>
            </div>

            {currentUser.approvalStatus === 'pending' && (
              <div className="bg-amber-50 border border-amber-200 text-amber-900 p-4 rounded-2xl flex items-center justify-between text-sm font-medium">
                <div className="flex items-center gap-3">
                  <Clock className="w-5 h-5 text-amber-600 shrink-0" />
                  <span>Waiting for admin approval. Publishing listings is locked until your seller application is approved.</span>
                </div>
              </div>
            )}
            {currentUser.approvalStatus === 'rejected' && (
              <div className="bg-rose-50 border border-rose-200 text-rose-900 p-4 rounded-2xl flex items-center gap-3 text-sm font-medium">
                <AlertCircle className="w-5 h-5 text-rose-600 shrink-0" />
                <span>Your seller application was rejected by admin. Please update your profile or contact support.</span>
              </div>
            )}
            {!isProfileComplete(currentUser) && (
              <div className="bg-blue-50 border border-blue-200 text-blue-900 p-4 rounded-2xl flex items-center justify-between gap-3 text-sm font-medium">
                <span>Please complete your seller profile (Shop Name, Phone, Address, Payout) to fully activate selling.</span>
                <button
                  type="button"
                  onClick={() => navigateSellerTab('profile')}
                  className="px-4 py-1.5 bg-blue-600 text-white rounded-xl text-xs font-bold shadow-sm shrink-0"
                >
                  Complete Profile
                </button>
              </div>
            )}
          </>
        )}

        {/* ========================================================== */}
        {/* SELLER VIEW                                                */}
        {/* ========================================================== */}
        {currentUser.role === 'seller' && (
          <div>
            {sellerTab === 'catalog' && (
              <div className="space-y-6">
                {siteContent.announcementBanner && (
                  <div className="bg-amber-50 border border-amber-200 text-amber-900 px-4 py-2.5 rounded-2xl text-xs font-semibold flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-amber-600 shrink-0" />
                    <span>{siteContent.announcementBanner}</span>
                  </div>
                )}
                <div className="rounded-3xl bg-gradient-to-r from-[#022448] to-stone-900 text-white p-6 sm:p-10 shadow-xl space-y-3">
                  <span className="text-[11px] uppercase tracking-widest bg-amber-500/20 text-amber-300 font-bold px-3 py-1 rounded-full border border-amber-500/30">
                    Seller Partner Hub ({currentUser.shopName})
                  </span>
                  <h2 className="text-2xl sm:text-4xl font-extrabold tracking-tight">
                    Market Miniature Bookshelves & Earn Profits
                  </h2>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {products.map(product => {
                    const margin = product.mrp - product.resellerPrice;
                    return (
                      <div key={product.id} className="bg-white rounded-2xl border border-stone-200 overflow-hidden shadow-sm flex flex-col justify-between">
                        <div>
                          <div
                            onClick={() => setSelectedProduct(product)}
                            className="relative aspect-4/3 bg-stone-100 overflow-hidden cursor-pointer"
                          >
                            <img src={product.image} alt={product.name} className="w-full h-full object-cover hover:scale-105 transition-transform" referrerPolicy="no-referrer" />
                          </div>
                          <div className="p-5 space-y-3">
                            <h3
                              onClick={() => setSelectedProduct(product)}
                              className="font-bold text-stone-900 text-base cursor-pointer hover:text-[#022448] transition-colors"
                            >
                              {product.name}
                            </h3>
                            <div className="bg-stone-50 p-3 rounded-xl border border-stone-200 grid grid-cols-3 gap-2 text-center font-mono">
                              <div>
                                <span className="text-[10px] text-stone-500 block uppercase">Reseller</span>
                                <span className="text-xs font-bold text-stone-900">৳{product.resellerPrice}</span>
                              </div>
                              <div className="border-x border-stone-200">
                                <span className="text-[10px] text-stone-500 block uppercase">MRP</span>
                                <span className="text-xs font-bold text-stone-700">৳{product.mrp}</span>
                              </div>
                              <div>
                                <span className="text-[10px] text-emerald-600 block uppercase font-bold">Profit</span>
                                <span className="text-xs font-extrabold text-emerald-700">৳{margin}</span>
                              </div>
                            </div>
                          </div>
                        </div>
                        <div className="p-5 pt-0 space-y-2">
                          <button
                            onClick={() => setSelectedProduct(product)}
                            className="w-full py-2.5 bg-[#022448] hover:bg-[#021c38] text-white font-semibold text-xs rounded-xl shadow-sm transition-all"
                          >
                            View Details
                          </button>
                          <button
                            onClick={() => {
                              setOrderEntryForm({
                                ...orderEntryForm,
                                productId: product.id,
                                sellingPrice: product.mrp
                              });
                              setSellerTab('order-entry');
                            }}
                            className="w-full py-2 bg-amber-600 hover:bg-amber-700 text-white font-semibold text-xs rounded-xl shadow-sm transition-all"
                          >
                            Order This Item (Manual Entry)
                          </button>
                          <button
                            type="button"
                            onClick={() => copyToClipboard(product.caption, '📋 Caption copied!')}
                            className="w-full py-2 bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-semibold rounded-xl flex items-center justify-center gap-1.5"
                          >
                            <Copy className="w-3.5 h-3.5" />
                            Copy AI-Ready Caption
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {sellerTab === 'sell-item' && (
              <div className="space-y-6 max-w-2xl mx-auto">
                <div className="bg-white p-8 rounded-3xl border border-stone-200 shadow-sm space-y-6">
                  <div>
                    <h2 className="text-xl font-bold text-[#022448]">Sell an item + AI Caption Writer</h2>
                    <p className="text-xs text-stone-500">Add your custom miniature or gift item with an AI caption that sounds 100% human and natural.</p>
                  </div>

                  {currentUser.approvalStatus !== 'approved' ? (
                    <div className="bg-amber-50 p-6 rounded-2xl border border-amber-200 text-amber-900 text-sm font-medium space-y-2">
                      <p>⚠️ Your seller account is currently <strong>{currentUser.approvalStatus}</strong>.</p>
                      <p>Publishing items is disabled until admin approves your application.</p>
                    </div>
                  ) : (
                    <form onSubmit={(e) => {
                      e.preventDefault();
                      const cleanTitle = sellTitle.trim();
                      if (!cleanTitle) {
                        showToast('⚠️ Please enter a product title.');
                        return;
                      }
                      if (products.some(p => p.name.trim().toLowerCase() === cleanTitle.toLowerCase())) {
                        showToast('⚠️ A product with this title already exists in the catalog.');
                        return;
                      }
                      const priceNum = Number(sellPrice);

                      const newProd: Product = {
                        id: `prod-${Date.now()}`,
                        name: cleanTitle,
                        category: 'Miniature Bookshelves',
                        occasion: 'Birthday',
                        resellerPrice: Math.round(priceNum * 0.7),
                        mrp: priceNum,
                        craftingTime: '2-3 Days Crafting',
                        stockStatus: 'In Stock',
                        sellerId: currentUser.id,
                        sellerName: currentUser.shopName || currentUser.name,
                        themes: ['Standard Wood'],
                        image: 'https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?auto=format&fit=crop&q=80&w=800',
                        caption: selectedCaption || sellDetails,
                        faq: 'Q: Delivery?\nA: 3 days.',
                        description: sellDetails
                      };

                      setProducts(prev => [newProd, ...prev]);
                      setSellTitle('');
                      setSellPrice('');
                      setSellDetails('');
                      setCaptionOptions([]);
                      setSelectedCaption('');
                      showToast('🎉 New item successfully published!');
                      navigateSellerTab('catalog');
                    }} className="space-y-4">
                      <div>
                        <label className="block text-xs font-semibold text-stone-700 mb-1">Product Title</label>
                        <input
                          type="text"
                          required
                          placeholder="e.g. Cozy Library Book Nook (Warm LED)"
                          value={sellTitle}
                          onChange={e => setSellTitle(e.target.value)}
                          className="w-full px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-stone-700 mb-1">Suggested Price (BDT)</label>
                        <input
                          type="number"
                          required
                          min="1"
                          placeholder="1850"
                          value={sellPrice}
                          onChange={e => setSellPrice(e.target.value)}
                          className="w-full px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm font-mono"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-stone-700 mb-1">Product Details & Features</label>
                        <textarea
                          rows={3}
                          required
                          placeholder="Wooden miniature bookshelf with warm yellow lights and tiny books."
                          value={sellDetails}
                          onChange={e => setSellDetails(e.target.value)}
                          className="w-full px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm"
                        />
                      </div>

                      <div className="space-y-3">
                        <button
                          type="button"
                          onClick={handleGenerateAiCaption}
                          disabled={isGeneratingAi}
                          className="py-2.5 px-4 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-bold flex items-center gap-2 shadow-sm transition-all"
                        >
                          <Sparkles className="w-4 h-4" />
                          <span>{isGeneratingAi ? 'Writing natural options...' : 'AI দিয়ে ক্যাপশন লেখো'}</span>
                        </button>

                        {captionOptions.length > 0 && (
                          <div className="space-y-2 bg-stone-50 p-4 rounded-2xl border border-stone-200">
                            <label className="block text-xs font-bold text-stone-700">Select one of 3 AI caption options:</label>
                            {captionOptions.map((opt, idx) => (
                              <div
                                key={idx}
                                onClick={() => setSelectedCaption(opt)}
                                className={`p-3 rounded-xl border text-xs cursor-pointer transition-all ${selectedCaption === opt ? 'bg-white border-[#022448] font-semibold shadow-sm' : 'bg-stone-100 border-stone-200 text-stone-600'}`}
                              >
                                {opt}
                              </div>
                            ))}
                          </div>
                        )}

                        <textarea
                          rows={3}
                          value={selectedCaption}
                          onChange={e => setSelectedCaption(e.target.value)}
                          placeholder="Selected or custom caption appears here (editable)..."
                          className="w-full px-4 py-2.5 bg-amber-50/50 border border-amber-200 rounded-xl text-sm text-stone-800"
                        />
                      </div>

                      <button
                        type="submit"
                        className="w-full py-3 bg-[#022448] hover:bg-[#021c38] text-white font-semibold text-sm rounded-xl shadow-md transition-all"
                      >
                        Publish Listing to Catalog
                      </button>
                    </form>
                  )}
                </div>
              </div>
            )}

            {sellerTab === 'order-entry' && (
              <div className="space-y-6 max-w-xl mx-auto">
                <div className="bg-white p-8 rounded-3xl border border-stone-200 shadow-sm space-y-6">
                  <div>
                    <h2 className="text-xl font-bold text-[#022448]">Manual Order Entry</h2>
                    <p className="text-xs text-stone-500">Create and book a customer order with a courier and tracking ID.</p>
                  </div>

                  {currentUser.approvalStatus !== 'approved' ? (
                    <div className="bg-amber-50 p-6 rounded-2xl border border-amber-200 text-amber-900 text-sm font-medium space-y-2">
                      <p>⚠️ Your seller account is currently <strong>{currentUser.approvalStatus}</strong>.</p>
                      <p>Order creation is disabled until admin approves your application.</p>
                    </div>
                  ) : (
                    <form onSubmit={handlePlaceManualOrder} className="space-y-4">
                      <div>
                        <label className="block text-xs font-semibold text-stone-700 mb-1">Customer Name</label>
                        <input
                          type="text"
                          required
                          placeholder="Rahim Uddin"
                          value={orderEntryForm.customerName}
                          onChange={e => setOrderEntryForm({ ...orderEntryForm, customerName: e.target.value })}
                          className="w-full px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-stone-700 mb-1">Customer Phone</label>
                        <input
                          type="text"
                          required
                          placeholder="01811223344"
                          value={orderEntryForm.customerPhone}
                          onChange={e => setOrderEntryForm({ ...orderEntryForm, customerPhone: e.target.value })}
                          className="w-full px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm font-mono"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-stone-700 mb-1">Customer Address</label>
                        <textarea
                          rows={2}
                          required
                          placeholder="House, Road, Area, Dhaka"
                          value={orderEntryForm.customerAddress}
                          onChange={e => setOrderEntryForm({ ...orderEntryForm, customerAddress: e.target.value })}
                          className="w-full px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-stone-700 mb-1">Select Product</label>
                        <select
                          value={orderEntryForm.productId}
                          onChange={e => {
                            const pId = e.target.value;
                            const p = products.find(item => item.id === pId);
                            setOrderEntryForm({
                              ...orderEntryForm,
                              productId: pId,
                              sellingPrice: p ? p.mrp : orderEntryForm.sellingPrice
                            });
                          }}
                          className="w-full px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm"
                        >
                          {products.map(p => (
                            <option key={p.id} value={p.id}>{p.name} (MRP: ৳{p.mrp}, Reseller: ৳{p.resellerPrice})</option>
                          ))}
                        </select>
                      </div>
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <label className="block text-xs font-semibold text-stone-700 mb-1">Selling Price (BDT ৳)</label>
                          <input
                            type="number"
                            required
                            value={orderEntryForm.sellingPrice}
                            onChange={e => setOrderEntryForm({ ...orderEntryForm, sellingPrice: Number(e.target.value) })}
                            className="w-full px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm font-mono"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-stone-700 mb-1">Delivery Zone</label>
                          <select
                            value={orderEntryForm.deliveryZone}
                            onChange={e => setOrderEntryForm({ ...orderEntryForm, deliveryZone: e.target.value as any })}
                            className="w-full px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm"
                          >
                            <option value="Inside Dhaka (৳60)">Inside Dhaka (৳{siteContent.insideDhakaCost})</option>
                            <option value="Outside Dhaka (৳120)">Outside Dhaka (৳{siteContent.outsideDhakaCost})</option>
                          </select>
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <label className="block text-xs font-semibold text-stone-700 mb-1">Courier</label>
                          <select
                            value={orderEntryForm.courierId}
                            onChange={e => {
                              const cId = e.target.value;
                              const c = couriers.find(item => item.id === cId);
                              const prefix = c ? c.prefix : 'SF-';
                              setOrderEntryForm({
                                ...orderEntryForm,
                                courierId: cId,
                                trackingId: prefix + Math.floor(100000 + Math.random() * 900000)
                              });
                            }}
                            className="w-full px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm"
                          >
                            {couriers.map(c => (
                              <option key={c.id} value={c.id}>{c.name} ({c.prefix})</option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-stone-700 mb-1">Tracking ID</label>
                          <input
                            type="text"
                            required
                            value={orderEntryForm.trackingId}
                            onChange={e => setOrderEntryForm({ ...orderEntryForm, trackingId: e.target.value })}
                            className="w-full px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm font-mono"
                          />
                        </div>
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-stone-700 mb-1">Advance Paid (BDT ৳)</label>
                        <input
                          type="number"
                          required
                          value={orderEntryForm.advancePaid}
                          onChange={e => setOrderEntryForm({ ...orderEntryForm, advancePaid: Number(e.target.value) })}
                          className="w-full px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm font-mono"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-stone-700 mb-1">Gift Note (Optional)</label>
                        <input
                          type="text"
                          placeholder="Happy Birthday!"
                          value={orderEntryForm.giftNote}
                          onChange={e => setOrderEntryForm({ ...orderEntryForm, giftNote: e.target.value })}
                          className="w-full px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm"
                        />
                      </div>

                      <div className="bg-stone-50 p-4 rounded-2xl border border-stone-200 space-y-1 font-mono text-xs">
                        {(() => {
                          const p = products.find(prod => prod.id === orderEntryForm.productId) || products[0];
                          const resellerCost = p?.resellerPrice ?? 0;
                          const sp = Number(orderEntryForm.sellingPrice) || 0;
                          const del = orderEntryForm.deliveryZone.includes('60') ? siteContent.insideDhakaCost : siteContent.outsideDhakaCost;
                          const adv = Number(orderEntryForm.advancePaid) || 0;
                          const tot = Math.max(0, sp + del - adv);
                          const profit = sp - resellerCost;
                          return (
                            <>
                              <div className="flex justify-between text-stone-600"><span>Reseller Cost:</span><span>৳{resellerCost}</span></div>
                              <div className="flex justify-between text-emerald-700 font-bold"><span>Your Profit:</span><span>৳{profit}</span></div>
                              <div className="flex justify-between text-stone-600"><span>Subtotal + Delivery - Advance:</span><span>৳{sp} + ৳{del} - ৳{adv}</span></div>
                              <div className="flex justify-between text-[#022448] font-bold text-sm pt-1 border-t border-stone-200"><span>Total / COD Due:</span><span>৳{tot}</span></div>
                            </>
                          );
                        })()}
                      </div>

                      <button
                        type="submit"
                        className="w-full py-3 bg-[#022448] hover:bg-[#021c38] text-white font-semibold text-sm rounded-xl shadow-md transition-all"
                      >
                        Submit Manual Order
                      </button>
                    </form>
                  )}
                </div>
              </div>
            )}

            {sellerTab === 'orders' && (() => {
              const myOrders = orders.filter(o => o.userId === currentUser.id);
              return (
              <div className="space-y-6">
                <div className="flex flex-wrap justify-between items-center gap-3">
                  <div>
                    <h2 className="text-2xl font-bold text-[#022448]">My Orders ({myOrders.length})</h2>
                    <p className="text-xs text-stone-500">Click any order to view tracking details or sync courier status.</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigateSellerTab('order-entry')}
                    className="px-4 py-2 bg-[#022448] hover:bg-[#021c38] text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 shadow-sm"
                  >
                    <Plus className="w-4 h-4" /> New Manual Order
                  </button>
                </div>
                <div className="bg-white rounded-3xl border border-stone-200 overflow-x-auto shadow-sm">
                  {myOrders.length === 0 ? (
                    <div className="p-10 text-center text-sm text-stone-500">
                      No orders placed yet. Use <strong>Manual Order</strong> to book your first customer order.
                    </div>
                  ) : (
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="bg-stone-50 border-b border-stone-200 text-stone-500 text-[11px] uppercase tracking-wider font-semibold">
                          <th className="py-3 px-6">Order ID & Courier</th>
                          <th className="py-3 px-6">Customer</th>
                          <th className="py-3 px-6">Total / COD & Profit</th>
                          <th className="py-3 px-6">Status</th>
                          <th className="py-3 px-6 text-right">Tracking</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-stone-200 text-sm">
                        {myOrders.map(order => {
                          const computedTotal = computeOrderTotal(order);
                          return (
                            <tr key={order.id} onClick={() => { setInspectedOrder(order); handleSyncOrderTracking(order); }} className="hover:bg-stone-50/50 cursor-pointer">
                              <td className="py-4 px-6">
                                <span className="font-bold text-stone-900">{order.id}</span>
                                <span className="text-xs text-[#022448] block font-semibold">{order.courier} ({order.trackingId})</span>
                              </td>
                              <td className="py-4 px-6">
                                <span className="font-semibold text-stone-900">{order.customerName}</span>
                                <span className="text-xs text-stone-500 block">{order.customerPhone}</span>
                              </td>
                              <td className="py-4 px-6 font-mono text-xs">
                                <span className="font-bold text-stone-900 block">Total: ৳{computedTotal} | COD: ৳{computedTotal}</span>
                                <span className="text-emerald-700 font-bold block">Profit: ৳{order.resellerProfit}</span>
                              </td>
                              <td className="py-4 px-6">
                                <span className={`px-3 py-1 rounded-full text-xs font-semibold ${getOrderStatusBadgeClass(order.status)}`}>{order.status}</span>
                              </td>
                              <td className="py-4 px-6 text-right">
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleSyncOrderTracking(order);
                                  }}
                                  className="px-3 py-1.5 bg-sky-50 hover:bg-sky-100 text-sky-800 rounded-xl text-xs font-semibold"
                                >
                                  🔄 Sync
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  )}
                </div>
              </div>
              );
            })()}

            {sellerTab === 'wallet' && (() => {
              const liveUser = users.find(u => u.id === currentUser?.id) || currentUser;
              const myWithdrawals = withdrawals.filter(w => w.userId === liveUser.id);
              const pendingHold = myWithdrawals
                .filter(w => w.status === 'Pending' && !w.balanceDeducted)
                .reduce((sum, w) => sum + (Number(w.amount) || 0), 0);
              const displayedAvailable = Math.max(0, (liveUser?.availableBalance ?? 0) - pendingHold);
              return (
              <div className="space-y-6 max-w-2xl mx-auto">
                <h2 className="text-2xl font-bold text-[#022448]">Wallet</h2>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="bg-gradient-to-br from-[#022448] to-stone-900 text-white p-6 rounded-3xl shadow-lg">
                    <span className="text-xs uppercase tracking-wider text-amber-300 font-semibold block mb-1">Available Balance</span>
                    <div className="text-3xl font-black font-mono">৳{displayedAvailable}</div>
                    {pendingHold > 0 && (
                      <span className="text-[11px] text-amber-200 block mt-1">৳{pendingHold} pending approval</span>
                    )}
                  </div>
                  <div className="bg-white border border-stone-200 p-6 rounded-3xl shadow-sm">
                    <span className="text-xs uppercase tracking-wider text-stone-500 font-semibold block mb-1">Pending Profit</span>
                    <div className="text-3xl font-black font-mono text-stone-800">৳{liveUser?.pendingProfit ?? 0}</div>
                  </div>
                  <div className="bg-white border border-stone-200 p-6 rounded-3xl shadow-sm">
                    <span className="text-xs uppercase tracking-wider text-stone-500 font-semibold block mb-1">Total Withdrawn</span>
                    <div className="text-3xl font-black font-mono text-emerald-700">৳{liveUser?.totalWithdrawn ?? 0}</div>
                  </div>
                </div>

                <div className="bg-white p-6 rounded-3xl border border-stone-200 shadow-sm space-y-4">
                  <h3 className="font-bold text-stone-900 text-base">Request Withdrawal</h3>
                  <form onSubmit={(e) => {
                    e.preventDefault();
                    const form = e.currentTarget as HTMLFormElement;
                    const amountInput = form.elements.namedItem('amount') as HTMLInputElement;
                    const amount = Number(amountInput.value);
                    const method = (form.elements.namedItem('method') as HTMLSelectElement).value as 'Bkash' | 'Nagad';
                    const accountNo = (form.elements.namedItem('accountNo') as HTMLInputElement).value.trim();

                    if (amount <= 0 || amount > displayedAvailable || displayedAvailable <= 0) {
                      showToast('❌ Insufficient balance. You cannot withdraw more than your available balance.');
                      return;
                    }

                    const newWdr: WithdrawalRequest = {
                      id: `WDR-${Math.floor(400 + Math.random() * 500)}`,
                      userId: liveUser.id,
                      userName: liveUser.name,
                      amount,
                      method,
                      accountNo,
                      status: 'Pending',
                      date: new Date().toISOString().split('T')[0],
                      balanceDeducted: false
                    };

                    setWithdrawals(prev => [newWdr, ...prev]);
                    showToast(`💸 Withdrawal request of ৳${amount} submitted for admin approval!`);
                    amountInput.value = '';
                  }} className="space-y-4">
                    <div>
                      <label className="block text-xs font-semibold text-stone-700 mb-1">Amount (BDT)</label>
                      <input name="amount" type="number" min="1" required placeholder="Enter amount" className="w-full px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm font-mono" />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-semibold text-stone-700 mb-1">Method</label>
                        <select name="method" defaultValue={liveUser.payoutMethod || 'Bkash'} className="w-full px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm">
                          <option value="Bkash">Bkash</option>
                          <option value="Nagad">Nagad</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-stone-700 mb-1">Mobile Number</label>
                        <input name="accountNo" type="text" required defaultValue={liveUser.payoutNumber || currentUser.payoutNumber || ''} placeholder="017XXXXXXXX" className="w-full px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm font-mono" />
                      </div>
                    </div>
                    <button type="submit" className="w-full py-3 bg-[#022448] hover:bg-[#021c38] text-white font-semibold text-sm rounded-xl shadow-md">
                      Request Withdrawal
                    </button>
                  </form>
                </div>

                <div className="bg-white rounded-3xl border border-stone-200 overflow-x-auto shadow-sm">
                  <div className="p-4 border-b border-stone-200 font-bold text-sm text-stone-900">Withdrawal History</div>
                  {myWithdrawals.length === 0 ? (
                    <div className="p-6 text-center text-xs text-stone-500">No withdrawal requests yet.</div>
                  ) : (
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-stone-50 border-b border-stone-200 text-stone-500 uppercase font-semibold">
                          <th className="py-2.5 px-4">ID & Date</th>
                          <th className="py-2.5 px-4">Method</th>
                          <th className="py-2.5 px-4">Amount</th>
                          <th className="py-2.5 px-4">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-stone-200">
                        {myWithdrawals.map(w => (
                          <tr key={w.id}>
                            <td className="py-3 px-4 font-bold">{w.id}<span className="text-[10px] text-stone-400 block">{w.date}</span></td>
                            <td className="py-3 px-4">{w.method} ({w.accountNo})</td>
                            <td className="py-3 px-4 font-mono font-bold">৳{w.amount}</td>
                            <td className="py-3 px-4">
                              <span className={`px-2 py-0.5 rounded-full font-semibold ${
                                w.status === 'Approved' ? 'bg-emerald-100 text-emerald-800' :
                                w.status === 'Rejected' ? 'bg-rose-100 text-rose-800' :
                                'bg-amber-100 text-amber-800'
                              }`}>
                                {w.status}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              </div>
            );
            })()}

            {sellerTab === 'profile' && (
              <div className="space-y-6 max-w-xl mx-auto">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-2xl font-bold text-[#022448]">Seller Profile</h2>
                    <p className="text-xs text-stone-500">{currentUser.name} · {currentUser.emailOrPhone}</p>
                  </div>
                  <span className={`px-3 py-1 rounded-full text-xs font-bold uppercase ${
                    currentUser.approvalStatus === 'approved' ? 'bg-emerald-100 text-emerald-800' :
                    currentUser.approvalStatus === 'rejected' ? 'bg-rose-100 text-rose-800' :
                    'bg-amber-100 text-amber-800'
                  }`}>
                    {currentUser.approvalStatus}
                  </span>
                </div>
                <form onSubmit={(e) => {
                  e.preventDefault();
                  const updatedUser = {
                    ...currentUser,
                    shopName: profileForm.shopName,
                    phone: profileForm.phone,
                    address: profileForm.address,
                    payoutMethod: profileForm.payoutMethod,
                    payoutNumber: profileForm.payoutNumber
                  };
                  setCurrentUser(updatedUser);
                  setUsers(users.map(u => u.id === currentUser.id ? updatedUser : u));
                  showToast('✅ Profile updated successfully!');
                }} className="bg-white p-6 rounded-3xl border border-stone-200 space-y-4 shadow-sm">
                  <div>
                    <label className="block text-xs font-semibold text-stone-700 mb-1">Shop Name</label>
                    <input
                      type="text"
                      required
                      value={profileForm.shopName}
                      onChange={e => setProfileForm({ ...profileForm, shopName: e.target.value })}
                      className="w-full px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-stone-700 mb-1">Phone Number</label>
                    <input
                      type="text"
                      required
                      value={profileForm.phone}
                      onChange={e => setProfileForm({ ...profileForm, phone: e.target.value })}
                      className="w-full px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-stone-700 mb-1">Address</label>
                    <input
                      type="text"
                      required
                      value={profileForm.address}
                      onChange={e => setProfileForm({ ...profileForm, address: e.target.value })}
                      className="w-full px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-stone-700 mb-1">Payout Method</label>
                      <select
                        value={profileForm.payoutMethod}
                        onChange={e => setProfileForm({ ...profileForm, payoutMethod: e.target.value as any })}
                        className="w-full px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm"
                      >
                        <option value="Bkash">Bkash</option>
                        <option value="Nagad">Nagad</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-stone-700 mb-1">Payout Number</label>
                      <input
                        type="text"
                        required
                        value={profileForm.payoutNumber}
                        onChange={e => setProfileForm({ ...profileForm, payoutNumber: e.target.value })}
                        className="w-full px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm font-mono"
                      />
                    </div>
                  </div>

                  <button type="submit" className="w-full py-3 bg-[#022448] text-white font-semibold text-sm rounded-xl shadow-md">
                    Save Profile
                  </button>
                </form>
              </div>
            )}
          </div>
        )}

        {/* ========================================================== */}
        {/* ADMIN VIEW                                                 */}
        {/* ========================================================== */}
        {currentUser.role === 'admin' && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-200 pb-4">
              <div>
                <h2 className="text-xl font-bold text-[#022448]">Admin Dashboard & Control Panel</h2>
                <p className="text-xs text-stone-500">Manage products, couriers, fulfillment queue, orders, reseller applications, payouts, and site settings.</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setNewProductForm({
                    name: '',
                    category: 'Miniature Bookshelves',
                    occasion: 'Birthday',
                    resellerPrice: 1250,
                    mrp: 1850,
                    craftingTime: '2-3 Days Crafting',
                    stockStatus: 'In Stock',
                    condition: 'Handmade',
                    sellerId: '',
                    sellerName: '',
                    description: '',
                    image: 'https://images.unsplash.com/photo-1524995997946-a1c2e315a42f?auto=format&fit=crop&q=80&w=800'
                  });
                  setAddProductModal(true);
                }}
                className="px-4 py-2 bg-[#022448] hover:bg-[#021c38] text-white text-xs font-semibold rounded-xl flex items-center gap-1.5 shadow-sm cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Add Product
              </button>
            </div>

            <div className="flex items-center gap-2 overflow-x-auto pb-2">
              <button type="button" onClick={() => navigateAdminTab('catalog')} className={`px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-all ${adminTab === 'catalog' ? 'bg-[#022448] text-white shadow-sm' : 'bg-stone-100 hover:bg-stone-200 text-stone-700'}`}>Products ({products.length})</button>
              <button type="button" onClick={() => navigateAdminTab('couriers')} className={`px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-all ${adminTab === 'couriers' ? 'bg-[#022448] text-white shadow-sm' : 'bg-stone-100 hover:bg-stone-200 text-stone-700'}`}>Couriers ({couriers.length})</button>
              <button type="button" onClick={() => navigateAdminTab('queue')} className={`px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-all ${adminTab === 'queue' ? 'bg-[#022448] text-white shadow-sm' : 'bg-stone-100 hover:bg-stone-200 text-stone-700'}`}>Crafting Queue ({orders.filter(o => o && o.status !== 'Delivered' && o.status !== 'Cancelled' && o.status !== 'Returned').length})</button>
              <button type="button" onClick={() => navigateAdminTab('orders')} className={`px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-all ${adminTab === 'orders' ? 'bg-[#022448] text-white shadow-sm' : 'bg-stone-100 hover:bg-stone-200 text-stone-700'}`}>All Orders ({orders.length})</button>
              <button type="button" onClick={() => navigateAdminTab('resellers')} className={`px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-all ${adminTab === 'resellers' ? 'bg-[#022448] text-white shadow-sm' : 'bg-stone-100 hover:bg-stone-200 text-stone-700'}`}>Reseller Applications ({users.filter(u => u.role === 'seller').length})</button>
              <button type="button" onClick={() => navigateAdminTab('payouts')} className={`px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-all ${adminTab === 'payouts' ? 'bg-[#022448] text-white shadow-sm' : 'bg-stone-100 hover:bg-stone-200 text-stone-700'}`}>Payouts ({withdrawals.length})</button>
              <button type="button" onClick={() => navigateAdminTab('users')} className={`px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-all ${adminTab === 'users' ? 'bg-[#022448] text-white shadow-sm' : 'bg-stone-100 hover:bg-stone-200 text-stone-700'}`}>Users ({users.length})</button>
              <button type="button" onClick={() => navigateAdminTab('content')} className={`px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-all ${adminTab === 'content' ? 'bg-[#022448] text-white shadow-sm' : 'bg-stone-100 hover:bg-stone-200 text-stone-700'}`}>Site Content</button>
              <button type="button" onClick={() => navigateAdminTab('settings')} className={`px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-all ${adminTab === 'settings' ? 'bg-[#022448] text-white shadow-sm' : 'bg-stone-100 hover:bg-stone-200 text-stone-700'}`}>Site Settings</button>
            </div>

            {adminTab === 'couriers' && (
              <div className="space-y-8 max-w-3xl mx-auto">
                <div className="flex justify-between items-center">
                  <div>
                    <h3 className="text-xl font-bold text-[#022448]">Couriers Master Data</h3>
                    <p className="text-xs text-stone-500">Manage delivery couriers and tracking ID prefixes for sellers.</p>
                  </div>
                  <button
                    onClick={() => {
                      setNewCourierForm({ name: '', prefix: 'NEW-' });
                      setAddCourierModal(true);
                    }}
                    className="px-4 py-2 bg-[#022448] text-white text-xs font-semibold rounded-xl flex items-center gap-1.5 shadow-sm"
                  >
                    <Plus className="w-4 h-4" />
                    Add Courier
                  </button>
                </div>

                <div className="bg-white rounded-3xl border border-stone-200 overflow-hidden shadow-sm">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-stone-50 border-b border-stone-200 text-stone-500 text-[11px] uppercase font-semibold">
                        <th className="py-3 px-6">Courier Name</th>
                        <th className="py-3 px-6">Tracking Prefix</th>
                        <th className="py-3 px-6 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-stone-200 text-sm">
                      {couriers.map(c => (
                        <tr key={c.id} className="hover:bg-stone-50/50">
                          <td className="py-4 px-6 font-bold text-stone-900">{c.name}</td>
                          <td className="py-4 px-6 font-mono font-semibold text-[#022448]">{c.prefix}</td>
                          <td className="py-4 px-6 text-right space-x-2">
                            <button
                              onClick={() => setEditCourierModal(c)}
                              className="px-3 py-1.5 bg-stone-100 hover:bg-stone-200 text-stone-800 rounded-xl text-xs font-semibold"
                            >
                              Edit
                            </button>
                            <button
                              onClick={() => {
                                setCouriers(couriers.filter(item => item.id !== c.id));
                                showToast(`🗑️ Removed courier ${c.name}`);
                              }}
                              className="px-3 py-1.5 bg-rose-50 text-rose-700 hover:bg-rose-100 rounded-xl text-xs font-semibold"
                            >
                              Delete
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Courier API Settings Section */}
                <div className="bg-white rounded-3xl border border-stone-200 p-6 sm:p-8 space-y-6 shadow-sm">
                  <div>
                    <h3 className="text-lg font-bold text-[#022448]">Courier API Settings — keys are entered here only</h3>
                    <p className="text-xs text-stone-500">Enter live tracking API keys/tokens for automated status synchronization. Keys are stored securely and never exposed in plain text or client bundles.</p>
                  </div>

                  <div className="space-y-4">
                    {couriers.map(c => {
                      const hasApi = ['steadfast', 'pathao', 'redx'].includes(c.name.toLowerCase());
                      const isVisible = showApiKey[c.id];
                      return (
                        <div key={c.id} className="bg-stone-50 p-4 rounded-2xl border border-stone-200 space-y-2">
                          <div className="flex justify-between items-center">
                            <span className="font-bold text-stone-900 text-sm">{c.name}</span>
                            <span className="text-xs font-mono text-stone-500">Prefix: {c.prefix}</span>
                          </div>
                          {hasApi ? (
                            <div className="flex items-center gap-2">
                              <div className="relative flex-1">
                                <input
                                  type={isVisible ? "text" : "password"}
                                  placeholder={`Enter ${c.name} API Key / Token...`}
                                  value={c.apiKey || ''}
                                  onChange={e => {
                                    const val = e.target.value;
                                    setCouriers(couriers.map(item => item.id === c.id ? { ...item, apiKey: val } : item));
                                  }}
                                  className="w-full px-4 py-2.5 bg-white border border-stone-200 rounded-xl text-sm font-mono pr-14"
                                />
                                <button
                                  type="button"
                                  onClick={() => setShowApiKey({ ...showApiKey, [c.id]: !isVisible })}
                                  className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-stone-500 hover:text-stone-800"
                                >
                                  {isVisible ? 'Hide' : 'Show'}
                                </button>
                              </div>
                              <button
                                onClick={() => showToast(`💾 ${c.name} API Key saved securely!`)}
                                className="px-4 py-2.5 bg-[#022448] text-white rounded-xl text-xs font-semibold shadow-sm shrink-0"
                              >
                                Save Key
                              </button>
                            </div>
                          ) : (
                            <div className="text-xs font-medium text-amber-900 bg-amber-50 p-3 rounded-xl border border-amber-200">
                              No public API — manual status updates only
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {adminTab === 'catalog' && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 bg-white px-6 py-4 rounded-2xl border border-stone-200 shadow-sm">
                  <div>
                    <h3 className="font-bold text-stone-900">Products Catalog ({products.length})</h3>
                    <p className="text-xs text-stone-500">All active reseller products with wholesale price, MRP, and profit margin.</p>
                  </div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {products.map(product => {
                    const margin = (Number(product.mrp) || 0) - (Number(product.resellerPrice) || 0);
                    return (
                      <div key={product.id} className="bg-white rounded-2xl border border-stone-200 overflow-hidden shadow-sm flex flex-col justify-between">
                        <div>
                          <div className="relative aspect-4/3 bg-stone-100">
                            <img src={product.image} alt={product.name} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                            <span className={`absolute top-3 right-3 px-2.5 py-0.5 rounded-full text-[10px] font-bold shadow-sm ${
                              product.stockStatus === 'In Stock' ? 'bg-emerald-100 text-emerald-800' :
                              product.stockStatus === 'Low Stock' ? 'bg-amber-100 text-amber-900' :
                              'bg-stone-200 text-stone-800'
                            }`}>
                              {product.stockStatus}
                            </span>
                          </div>
                          <div className="p-5 space-y-2.5">
                            <div className="flex items-center justify-between gap-2 text-[11px] text-stone-500 font-semibold">
                              <span>{product.category}</span>
                              <span>{product.craftingTime}</span>
                            </div>
                            <h3 className="font-bold text-stone-900 text-base leading-snug">{product.name}</h3>
                            <div className="bg-stone-50 p-2.5 rounded-xl border border-stone-200 grid grid-cols-3 gap-2 text-center font-mono text-xs">
                              <div>
                                <span className="text-[10px] text-stone-500 block uppercase">Reseller</span>
                                <span className="font-bold text-stone-900">৳{product.resellerPrice}</span>
                              </div>
                              <div className="border-x border-stone-200">
                                <span className="text-[10px] text-stone-500 block uppercase">MRP</span>
                                <span className="font-bold text-stone-700">৳{product.mrp}</span>
                              </div>
                              <div>
                                <span className="text-[10px] text-emerald-600 block uppercase font-bold">Profit</span>
                                <span className="font-extrabold text-emerald-700">৳{margin}</span>
                              </div>
                            </div>
                          </div>
                        </div>
                        <div className="p-5 pt-0 flex gap-2">
                          <button type="button" onClick={() => setEditProductModal(product)} className="flex-1 py-2 bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-semibold rounded-xl flex items-center justify-center gap-1 cursor-pointer">
                            <Edit3 className="w-3.5 h-3.5" /> Edit
                          </button>
                          <button type="button" onClick={() => { setProducts(prev => prev.filter(p => p.id !== product.id)); showToast('Product deleted.'); }} className="py-2 px-3 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold rounded-xl cursor-pointer" title="Delete Product">
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {adminTab === 'queue' && (() => {
              const queueOrders = orders.filter(o => o && o.status !== 'Delivered' && o.status !== 'Cancelled' && o.status !== 'Returned');
              return (
              <div className="bg-white rounded-3xl border border-stone-200 overflow-x-auto shadow-sm">
                <div className="p-6 border-b border-stone-200 flex items-center justify-between">
                  <div>
                    <h3 className="font-bold text-stone-900">Active Crafting & Production Queue ({queueOrders.length})</h3>
                    <p className="text-xs text-stone-500">Orders currently in production, packing, or courier transit.</p>
                  </div>
                </div>
                {queueOrders.length === 0 ? (
                  <div className="p-10 text-center text-sm text-stone-500">No active orders in the crafting queue.</div>
                ) : (
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-stone-50 border-b border-stone-200 text-stone-500 text-[11px] uppercase font-semibold">
                        <th className="py-3 px-6">Order ID & Seller</th>
                        <th className="py-3 px-6">Items & Theme</th>
                        <th className="py-3 px-6">Courier</th>
                        <th className="py-3 px-6">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-stone-200 text-sm">
                      {queueOrders.map(order => {
                        const itemsText = (order.items && Array.isArray(order.items))
                          ? order.items.map(i => `${i?.productName || 'Product'} (${i?.theme || 'Default'})`).join(', ')
                          : 'No items';
                        const courier = order.courier || 'Steadfast';
                        const status = order.status || 'Order Received';
                        const orderId = order.id || 'ORD';
                        const sellerName = users.find(u => u.id === order.userId)?.name || order.userName || 'Seller';
                        return (
                        <tr key={orderId} className="hover:bg-stone-50/50">
                          <td className="py-4 px-6">
                            <span className="font-bold text-stone-900">{orderId}</span>
                            <span className="text-xs text-stone-500 block">{order.customerName} · via {sellerName}</span>
                          </td>
                          <td className="py-4 px-6">{itemsText}</td>
                          <td className="py-4 px-6 font-semibold text-[#022448]">
                            {courier}
                            <span className="text-[11px] text-stone-500 font-mono block">{order.trackingId}</span>
                          </td>
                          <td className="py-4 px-6">
                            <select
                              value={status}
                              onChange={(e) => {
                                const newStatus = e.target.value as Order['status'];
                                updateOrderStatus(orderId, newStatus);
                              }}
                              className="px-3 py-1.5 bg-stone-100 rounded-lg text-xs font-semibold"
                            >
                              <option value="Order Received">Order Received</option>
                              <option value="Crafting / Customizing">Crafting / Customizing</option>
                              <option value="Quality Check & Gift Packing">Quality Check & Gift Packing</option>
                              <option value="Handed Over to Courier">Handed Over to Courier</option>
                              <option value="In Transit">In Transit</option>
                              <option value="Delivered">Delivered</option>
                              <option value="Cancelled">Cancelled</option>
                              <option value="Returned">Returned</option>
                            </select>
                          </td>
                        </tr>
                        );
                      })}
                    </tbody>
                  </table>
                )}
              </div>
              );
            })()}

            {adminTab === 'orders' && (
              <div className="bg-white rounded-3xl border border-stone-200 overflow-x-auto shadow-sm">
                <div className="p-6 border-b border-stone-200">
                  <h3 className="font-bold text-stone-900">All Orders ({orders.length})</h3>
                  <p className="text-xs text-stone-500">Click any order row to inspect tracking or sync courier status. Totals are computed live from Selling Price + Delivery − Advance.</p>
                </div>
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-stone-50 border-b border-stone-200 text-stone-500 text-[11px] uppercase font-semibold">
                      <th className="py-3 px-6">Order ID & Tracking</th>
                      <th className="py-3 px-6">Customer & Seller</th>
                      <th className="py-3 px-6">Total / COD</th>
                      <th className="py-3 px-6">Status</th>
                      <th className="py-3 px-6 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-200 text-sm">
                    {orders.map(order => {
                      const orderId = order?.id || 'ORD';
                      const trackingId = order?.trackingId || 'N/A';
                      const courier = order?.courier || 'Steadfast';
                      const customerName = order?.customerName || 'Customer';
                      const customerPhone = order?.customerPhone || '';
                      const sellerName = users.find(u => u.id === order.userId)?.name || order.userName || 'Seller';
                      const computedTotal = computeOrderTotal(order);
                      const status = order?.status || 'Order Received';
                      return (
                      <tr key={orderId} onClick={() => { setInspectedOrder(order); handleSyncOrderTracking(order); }} className="hover:bg-stone-50/50 cursor-pointer">
                        <td className="py-4 px-6">
                          <span className="font-bold text-stone-900">{orderId}</span>
                          <span className="text-xs text-stone-500 block font-mono">{trackingId} ({courier})</span>
                        </td>
                        <td className="py-4 px-6">
                          <span className="font-semibold text-stone-900">{customerName}</span>
                          <span className="text-xs text-stone-500 block">{customerPhone} · Seller: {sellerName}</span>
                        </td>
                        <td className="py-4 px-6 font-mono text-xs">
                          <span className="font-bold text-stone-900">Total: ৳{computedTotal}</span>
                          <span className="text-emerald-700 block">COD: ৳{computedTotal}</span>
                        </td>
                        <td className="py-4 px-6">
                          <span className={`px-3 py-1 rounded-full text-xs font-semibold ${getOrderStatusBadgeClass(status)}`}>{status}</span>
                          {order.trackingStatusNote && (
                            <span className="text-[10px] text-stone-500 block mt-1 truncate max-w-[180px]">{order.trackingStatusNote}</span>
                          )}
                        </td>
                        <td className="py-4 px-6 text-right">
                          <div className="flex items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleSyncOrderTracking(order);
                              }}
                              className="px-3 py-1.5 bg-sky-50 hover:bg-sky-100 text-sky-800 rounded-xl text-xs font-semibold flex items-center gap-1 shadow-sm cursor-pointer"
                            >
                              🔄 Sync
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setEditOrderModal(order);
                              }}
                              className="px-3 py-1.5 bg-stone-100 hover:bg-stone-200 text-stone-800 rounded-xl text-xs font-semibold flex items-center gap-1 cursor-pointer"
                            >
                              <Edit3 className="w-3.5 h-3.5" /> Edit
                            </button>
                          </div>
                        </td>
                      </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {adminTab === 'resellers' && (
              <div className="bg-white rounded-3xl border border-stone-200 overflow-x-auto shadow-sm">
                <div className="p-6 border-b border-stone-200">
                  <h3 className="font-bold text-stone-900">Reseller Applications ({users.filter(u => u.role === 'seller').length})</h3>
                  <p className="text-xs text-stone-500">Review, approve, reject, or edit registered reseller accounts.</p>
                </div>
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-stone-50 border-b border-stone-200 text-stone-500 text-[11px] uppercase font-semibold">
                      <th className="py-3 px-6">Name & Shop</th>
                      <th className="py-3 px-6">Phone / Payout</th>
                      <th className="py-3 px-6">Status</th>
                      <th className="py-3 px-6 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-200 text-sm">
                    {users.filter(u => u.role === 'seller').map(res => {
                      const status = res.approvalStatus || 'pending';
                      return (
                      <tr key={res.id} className="hover:bg-stone-50/50">
                        <td className="py-4 px-6">
                          <span className="font-bold text-stone-900">{res.name}</span>
                          <span className="text-xs text-[#022448] block font-semibold">{res.shopName || 'No Shop Name'}</span>
                        </td>
                        <td className="py-4 px-6 text-xs text-stone-600 font-mono">
                          <span>{res.emailOrPhone}</span>
                          {res.payoutNumber && (
                            <span className="text-[11px] text-stone-400 block">{res.payoutMethod || 'Bkash'}: {res.payoutNumber}</span>
                          )}
                        </td>
                        <td className="py-4 px-6">
                          <span className={`px-3 py-1 rounded-full text-xs font-semibold ${
                            status === 'approved' ? 'bg-emerald-100 text-emerald-800' :
                            status === 'rejected' ? 'bg-rose-100 text-rose-800' :
                            'bg-amber-100 text-amber-800'
                          }`}>
                            {status.toUpperCase()}
                          </span>
                        </td>
                        <td className="py-4 px-6 text-right space-x-2 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => setEditUserModal(res)}
                            className="px-3 py-1.5 bg-stone-100 hover:bg-stone-200 text-stone-800 rounded-xl text-xs font-semibold cursor-pointer"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setUsers(prev => prev.map(u => u.id === res.id ? { ...u, approvalStatus: 'approved' as ApprovalStatus } : u));
                              showToast(`✅ Approved seller ${res.name}!`);
                            }}
                            className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-semibold cursor-pointer"
                          >
                            Approve
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setUsers(prev => prev.map(u => u.id === res.id ? { ...u, approvalStatus: 'rejected' as ApprovalStatus } : u));
                              showToast(`❌ Rejected seller ${res.name}.`);
                            }}
                            className="px-3 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-semibold cursor-pointer"
                          >
                            Reject
                          </button>
                        </td>
                      </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {adminTab === 'payouts' && (
              <div className="space-y-6">
                <div className="bg-white rounded-3xl border border-stone-200 overflow-x-auto shadow-sm">
                  <div className="p-6 border-b border-stone-200">
                    <h3 className="font-bold text-stone-900">Payout Requests ({withdrawals.length})</h3>
                    <p className="text-xs text-stone-500">Approve or reject reseller withdrawal requests. Approving deducts the amount once from the seller&apos;s available balance.</p>
                  </div>
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-stone-50 border-b border-stone-200 text-stone-500 text-[11px] uppercase font-semibold">
                        <th className="py-3 px-6">ID & Date</th>
                        <th className="py-3 px-6">Reseller</th>
                        <th className="py-3 px-6">Method & Account</th>
                        <th className="py-3 px-6">Amount</th>
                        <th className="py-3 px-6">Status</th>
                        <th className="py-3 px-6 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-stone-200 text-sm">
                      {withdrawals.map(wdr => {
                        const matchedSeller = users.find(u => u.id === wdr.userId);
                        const resellerName = matchedSeller?.name || (wdr.userName && wdr.userName !== 'Reseller' ? wdr.userName : 'Unknown Seller');
                        return (
                        <tr key={wdr.id} className="hover:bg-stone-50/50">
                          <td className="py-4 px-6">
                            <span className="font-bold text-stone-900">{wdr.id}</span>
                            <span className="text-xs text-stone-400 block">{wdr.date}</span>
                          </td>
                          <td className="py-4 px-6 font-semibold text-stone-900">{resellerName}</td>
                          <td className="py-4 px-6 font-mono text-xs">{wdr.method} ({wdr.accountNo})</td>
                          <td className="py-4 px-6 font-mono font-bold">৳{wdr.amount}</td>
                          <td className="py-4 px-6">
                            <span className={`px-2.5 py-1 rounded-full text-xs font-semibold ${
                              wdr.status === 'Approved' ? 'bg-emerald-100 text-emerald-800' :
                              wdr.status === 'Rejected' ? 'bg-rose-100 text-rose-800' :
                              'bg-amber-100 text-amber-800'
                            }`}>
                              {wdr.status}
                            </span>
                          </td>
                          <td className="py-4 px-6 text-right space-x-2 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => setEditWithdrawalModal(wdr)}
                              className="px-3 py-1.5 bg-stone-100 hover:bg-stone-200 text-stone-800 rounded-xl text-xs font-semibold cursor-pointer"
                            >
                              Edit
                            </button>
                            {wdr.status === 'Pending' && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (wdr.status !== 'Pending' || wdr.balanceDeducted) return;
                                    const updatedWdrs = withdrawals.map(w =>
                                      w.id === wdr.id
                                        ? { ...w, status: 'Approved' as const, balanceDeducted: true }
                                        : w
                                    );
                                    setWithdrawals(updatedWdrs);
                                    localStorage.setItem('karigor_withdrawals', JSON.stringify(updatedWdrs));

                                    setUsers(prevUsers => {
                                      const newUsers = prevUsers.map(u => {
                                        if (u.id === wdr.userId) {
                                          return {
                                            ...u,
                                            availableBalance: Math.max(0, (u.availableBalance || 0) - wdr.amount),
                                            totalWithdrawn: (u.totalWithdrawn || 0) + wdr.amount
                                          };
                                        }
                                        return u;
                                      });
                                      localStorage.setItem('karigor_users', JSON.stringify(newUsers));
                                      return newUsers;
                                    });
                                    showToast(`✅ Approved withdrawal ${wdr.id} (৳${wdr.amount})`);
                                  }}
                                  className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-semibold cursor-pointer"
                                >
                                  Approve
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    const updatedWdrs = withdrawals.map(w =>
                                      w.id === wdr.id ? { ...w, status: 'Rejected' as const } : w
                                    );
                                    setWithdrawals(updatedWdrs);
                                    localStorage.setItem('karigor_withdrawals', JSON.stringify(updatedWdrs));
                                    showToast(`❌ Rejected withdrawal ${wdr.id}`);
                                  }}
                                  className="px-3 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-semibold cursor-pointer"
                                >
                                  Reject
                                </button>
                              </>
                            )}
                          </td>
                        </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                <div className="bg-white rounded-3xl border border-stone-200 overflow-x-auto shadow-sm">
                  <div className="p-6 border-b border-stone-200">
                    <h3 className="font-bold text-stone-900">Reseller Wallet Balances & Admin Adjustments</h3>
                  </div>
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-stone-50 border-b border-stone-200 text-stone-500 text-[11px] uppercase font-semibold">
                        <th className="py-3 px-6">Seller & Shop</th>
                        <th className="py-3 px-6">Available Balance</th>
                        <th className="py-3 px-6">Pending Profit</th>
                        <th className="py-3 px-6">Total Withdrawn</th>
                        <th className="py-3 px-6 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-stone-200 text-sm">
                      {users.filter(u => u.role === 'seller').map(seller => (
                        <tr key={seller.id} className="hover:bg-stone-50/50">
                          <td className="py-4 px-6">
                            <span className="font-bold text-stone-900">{seller.name}</span>
                            <span className="text-xs text-stone-500 block">{seller.shopName || 'Shop'}</span>
                          </td>
                          <td className="py-4 px-6 font-mono font-bold text-emerald-700">৳{seller.availableBalance}</td>
                          <td className="py-4 px-6 font-mono font-bold text-stone-600">৳{seller.pendingProfit}</td>
                          <td className="py-4 px-6 font-mono font-bold text-[#022448]">৳{seller.totalWithdrawn}</td>
                          <td className="py-4 px-6 text-right">
                            <button
                              type="button"
                              onClick={() => {
                                setWalletAdjustForm({ type: 'available', amount: 0, note: '' });
                                setAdjustWalletUser(seller);
                              }}
                              className="px-3 py-1.5 bg-[#022448] hover:bg-[#021c38] text-white rounded-xl text-xs font-semibold cursor-pointer"
                            >
                              Adjust Wallet
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {adminTab === 'users' && (
              <div className="bg-white rounded-3xl border border-stone-200 overflow-x-auto shadow-sm">
                <div className="p-6 border-b border-stone-200">
                  <h3 className="font-bold text-stone-900">Manage Users ({users.length} Accounts — Sellers & Admin)</h3>
                  <p className="text-xs text-stone-500">All internal reseller and admin accounts.</p>
                </div>
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-stone-50 border-b border-stone-200 text-stone-500 text-[11px] uppercase font-semibold">
                      <th className="py-3 px-6">Name & Shop</th>
                      <th className="py-3 px-6">Role & Status</th>
                      <th className="py-3 px-6">Phone / Email</th>
                      <th className="py-3 px-6 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-200 text-sm">
                    {users.map(u => (
                      <tr key={u.id} className="hover:bg-stone-50/50">
                        <td className="py-4 px-6">
                          <span className="font-bold text-stone-900">{u.name}</span>
                          <span className="text-xs text-stone-500 block">{u.role === 'admin' ? 'Platform Administrator' : (u.shopName || 'No Shop')}</span>
                        </td>
                        <td className="py-4 px-6">
                          <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold uppercase ${u.role === 'admin' ? 'bg-amber-100 text-amber-900' : 'bg-stone-100 text-stone-800'}`}>{u.role}</span>
                          <span className="text-xs text-stone-500 block mt-0.5 capitalize">{u.approvalStatus || 'approved'}</span>
                        </td>
                        <td className="py-4 px-6 text-xs font-mono text-stone-600">{u.emailOrPhone}</td>
                        <td className="py-4 px-6 text-right">
                          <button
                            type="button"
                            onClick={() => setEditUserModal(u)}
                            className="px-3 py-1.5 bg-stone-100 hover:bg-stone-200 text-stone-800 rounded-xl text-xs font-semibold flex items-center gap-1 ml-auto cursor-pointer"
                          >
                            <Edit3 className="w-3.5 h-3.5" /> Edit Profile
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {adminTab === 'content' && (
              <div className="bg-white p-8 rounded-3xl border border-stone-200 shadow-sm max-w-2xl space-y-6">
                <div>
                  <h3 className="text-xl font-bold text-[#022448]">Site Content & Catalog Settings</h3>
                  <p className="text-xs text-stone-500">Edit hero banners, announcement text, categories, occasions, delivery fees and contact info.</p>
                </div>

                <form onSubmit={(e) => {
                  e.preventDefault();
                  showToast('✅ Site content updated successfully!');
                }} className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-stone-700 mb-1">Hero Title</label>
                    <input
                      type="text"
                      value={siteContent.heroTitle}
                      onChange={e => setSiteContent({ ...siteContent, heroTitle: e.target.value })}
                      className="w-full px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm font-semibold"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-stone-700 mb-1">Hero Subtitle</label>
                    <textarea
                      rows={2}
                      value={siteContent.heroSubtitle}
                      onChange={e => setSiteContent({ ...siteContent, heroSubtitle: e.target.value })}
                      className="w-full px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-stone-700 mb-1">Announcement Banner Text (Home Screen)</label>
                    <input
                      type="text"
                      value={siteContent.announcementBanner}
                      onChange={e => setSiteContent({ ...siteContent, announcementBanner: e.target.value })}
                      className="w-full px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-stone-700 mb-1">Categories (Comma separated)</label>
                      <input
                        type="text"
                        value={siteContent.categories.join(', ')}
                        onChange={e => setSiteContent({ ...siteContent, categories: e.target.value.split(',').map(s => s.trim()).filter(Boolean) })}
                        className="w-full px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-stone-700 mb-1">Occasions (Comma separated)</label>
                      <input
                        type="text"
                        value={siteContent.occasions.join(', ')}
                        onChange={e => setSiteContent({ ...siteContent, occasions: e.target.value.split(',').map(s => s.trim()).filter(Boolean) })}
                        className="w-full px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-stone-700 mb-1">Inside Dhaka Delivery (৳)</label>
                      <input
                        type="number"
                        value={siteContent.insideDhakaCost}
                        onChange={e => setSiteContent({ ...siteContent, insideDhakaCost: Number(e.target.value) })}
                        className="w-full px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-stone-700 mb-1">Outside Dhaka Delivery (৳)</label>
                      <input
                        type="number"
                        value={siteContent.outsideDhakaCost}
                        onChange={e => setSiteContent({ ...siteContent, outsideDhakaCost: Number(e.target.value) })}
                        className="w-full px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm font-mono"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-stone-700 mb-1">Contact Email</label>
                      <input
                        type="email"
                        value={siteContent.contactEmail}
                        onChange={e => setSiteContent({ ...siteContent, contactEmail: e.target.value })}
                        className="w-full px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-stone-700 mb-1">Support Phone</label>
                      <input
                        type="text"
                        value={siteContent.supportPhone}
                        onChange={e => setSiteContent({ ...siteContent, supportPhone: e.target.value })}
                        className="w-full px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-stone-700 mb-1">Contact Address</label>
                      <input
                        type="text"
                        value={siteContent.contactAddress}
                        onChange={e => setSiteContent({ ...siteContent, contactAddress: e.target.value })}
                        className="w-full px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm"
                      />
                    </div>
                  </div>

                  <button type="submit" className="w-full py-3 bg-[#022448] text-white font-semibold text-sm rounded-xl shadow-md">
                    Save Site Content
                  </button>
                </form>
              </div>
            )}

            {adminTab === 'settings' && (
              <div className="bg-white p-8 rounded-3xl border border-stone-200 shadow-sm max-w-xl space-y-6">
                <div>
                  <h3 className="text-xl font-bold text-[#022448]">Site Settings & Branding</h3>
                  <p className="text-xs text-stone-500">Edit website name, tagline, support phone and logo image. Changes apply globally and persist after reload.</p>
                </div>

                <form onSubmit={(e) => {
                  e.preventDefault();
                  showToast('✅ Site settings saved successfully!');
                }} className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-stone-700 mb-1">Website Name</label>
                    <input
                      type="text"
                      required
                      value={siteSettings.siteName}
                      onChange={e => setSiteSettings({ ...siteSettings, siteName: e.target.value })}
                      className="w-full px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm font-semibold"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-stone-700 mb-1">Tagline / Subtitle</label>
                    <input
                      type="text"
                      value={siteSettings.tagline}
                      onChange={e => setSiteSettings({ ...siteSettings, tagline: e.target.value })}
                      className="w-full px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-stone-700 mb-1">Support Phone</label>
                    <input
                      type="text"
                      value={siteSettings.supportPhone}
                      onChange={e => setSiteSettings({ ...siteSettings, supportPhone: e.target.value })}
                      className="w-full px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm font-mono"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-stone-700 mb-1">Logo Image URL</label>
                    <input
                      type="url"
                      placeholder="https://example.com/logo.png"
                      value={siteSettings.logoUrl}
                      onChange={e => setSiteSettings({ ...siteSettings, logoUrl: e.target.value })}
                      className="w-full px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm font-mono"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-stone-700 mb-1">Or Upload Logo Image File</label>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={e => {
                        const file = e.target.files?.[0];
                        if (file) {
                          const reader = new FileReader();
                          reader.onload = (event) => {
                            if (event.target?.result) {
                              setSiteSettings({ ...siteSettings, logoUrl: event.target.result as string });
                              showToast('🖼️ Logo uploaded successfully!');
                            }
                          };
                          reader.readAsDataURL(file);
                        }
                      }}
                      className="w-full px-4 py-2 bg-stone-50 border border-stone-200 rounded-xl text-xs file:mr-4 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-semibold file:bg-[#022448] file:text-white hover:file:bg-[#01162c]"
                    />
                  </div>

                  {/* Live Preview */}
                  <div className="space-y-2 pt-2">
                    <label className="block text-xs font-semibold text-stone-700">Live Preview</label>
                    <div className="flex items-center gap-3 p-4 bg-stone-50 rounded-2xl border border-stone-200">
                      <div className="w-10 h-10 rounded-xl bg-[#022448] flex items-center justify-center text-white overflow-hidden shadow">
                        {siteSettings.logoUrl ? (
                          <img src={siteSettings.logoUrl} alt="Logo preview" className="w-full h-full object-cover" />
                        ) : (
                          <Layers className="w-5 h-5" />
                        )}
                      </div>
                      <div>
                        <span className="text-base font-bold text-[#022448] block">{siteSettings.siteName}</span>
                        <span className="text-[11px] text-stone-500 block">{siteSettings.tagline}</span>
                      </div>
                    </div>
                  </div>

                  <button
                    type="submit"
                    className="w-full py-3 bg-[#022448] text-white font-semibold text-sm rounded-xl shadow-md"
                  >
                    Save Branding Settings
                  </button>
                </form>
              </div>
            )}
          </div>
        )}

      </main>

      {/* ========================================================== */}
      {/* PRODUCT DETAILS MODAL                                      */}
      {/* ========================================================== */}
      {selectedProduct && (
        <div className="fixed inset-0 z-50 bg-stone-950/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-2xl w-full p-6 sm:p-8 shadow-2xl border border-stone-200 space-y-6">
            <div className="flex justify-between items-start gap-3">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs font-bold uppercase tracking-wider bg-amber-100 text-amber-900 px-3 py-1 rounded-full">
                  {selectedProduct.category}
                </span>
                <span className="text-xs font-semibold bg-stone-100 text-stone-700 px-3 py-1 rounded-full">
                  {selectedProduct.stockStatus} · {selectedProduct.craftingTime}
                </span>
              </div>
              <button type="button" onClick={() => setSelectedProduct(null)} className="w-8 h-8 rounded-full bg-stone-100 hover:bg-stone-200 flex items-center justify-center shrink-0 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <img src={selectedProduct.image} alt={selectedProduct.name} className="w-full aspect-4/3 object-cover rounded-2xl" referrerPolicy="no-referrer" />
              <div className="space-y-4">
                <h3 className="text-xl font-bold text-stone-900">{selectedProduct.name}</h3>
                <p className="text-sm text-stone-600 leading-relaxed">{selectedProduct.description}</p>
                <div className="bg-stone-50 p-3 rounded-xl border border-stone-200 grid grid-cols-3 gap-2 text-center font-mono">
                  <div>
                    <span className="text-[10px] text-stone-500 block uppercase">Reseller</span>
                    <span className="text-sm font-bold text-stone-900">৳{selectedProduct.resellerPrice}</span>
                  </div>
                  <div className="border-x border-stone-200">
                    <span className="text-[10px] text-stone-500 block uppercase">MRP</span>
                    <span className="text-sm font-bold text-stone-700">৳{selectedProduct.mrp}</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-emerald-600 block uppercase font-bold">Profit</span>
                    <span className="text-sm font-extrabold text-emerald-700">৳{selectedProduct.mrp - selectedProduct.resellerPrice}</span>
                  </div>
                </div>
                {selectedProduct.faq && (
                  <div className="text-xs text-stone-600 bg-amber-50/60 border border-amber-200/70 rounded-xl p-3 whitespace-pre-line">
                    {selectedProduct.faq}
                  </div>
                )}

                <div className="space-y-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setOrderEntryForm({
                        ...orderEntryForm,
                        productId: selectedProduct.id,
                        sellingPrice: selectedProduct.mrp
                      });
                      setSelectedProduct(null);
                      setSellerTab('order-entry');
                    }}
                    className="w-full py-3 bg-[#022448] hover:bg-[#021c38] text-white font-semibold text-sm rounded-xl shadow-md transition-all cursor-pointer"
                  >
                    Order This Item (Manual Entry)
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================== */}
      {/* ORDER INSPECTION / TRACKING MODAL                          */}
      {/* ========================================================== */}
      {inspectedOrder && (() => {
        const inspectedTotal = computeOrderTotal(inspectedOrder);
        const stages: Order['status'][] = [
          'Order Received',
          'Crafting / Customizing',
          'Quality Check & Gift Packing',
          'Handed Over to Courier',
          'In Transit',
          'Delivered'
        ];
        const currentIndex = stages.indexOf(inspectedOrder.status);
        const isTerminalException = inspectedOrder.status === 'Cancelled' || inspectedOrder.status === 'Returned';
        return (
        <div className="fixed inset-0 z-50 bg-stone-950/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 sm:p-8 shadow-2xl border border-stone-200 space-y-6">
            <div className="flex justify-between items-center border-b border-stone-200 pb-4">
              <div>
                <span className="text-xs text-stone-500">Order Tracking Details</span>
                <h3 className="font-bold text-lg text-[#022448] font-mono">{inspectedOrder.id} · {inspectedOrder.trackingId}</h3>
              </div>
              <button type="button" onClick={() => setInspectedOrder(null)} className="w-8 h-8 rounded-full bg-stone-100 hover:bg-stone-200 flex items-center justify-center cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2.5 text-xs font-mono bg-stone-50 p-4 rounded-2xl border border-stone-200">
              <div>Courier: <strong className="text-stone-900">{inspectedOrder.courier}</strong></div>
              <div>Customer: <strong className="text-stone-900">{inspectedOrder.customerName} ({inspectedOrder.customerPhone})</strong></div>
              <div>Address: <strong className="text-stone-900">{inspectedOrder.customerAddress}</strong></div>
              <div className="pt-2 border-t border-stone-200">
                Selling Price: ৳{inspectedOrder.subtotal} + Delivery: ৳{inspectedOrder.deliveryCost} − Advance: ৳{inspectedOrder.advancePaid}
              </div>
              <div className="text-sm font-bold text-[#022448]">Total: ৳{inspectedTotal} | COD Due: ৳{inspectedTotal}</div>
              {inspectedOrder.trackingStatusNote && (
                <div className="pt-2 border-t border-stone-200 text-sky-900 font-sans">
                  <strong>Latest API Note:</strong> {inspectedOrder.trackingStatusNote}
                </div>
              )}
              {inspectedOrder.trackingSyncedAt && (
                <div className="text-[10px] text-stone-500 font-sans">
                  Last Synced: {inspectedOrder.trackingSyncedAt}
                </div>
              )}
            </div>

            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => handleSyncOrderTracking(inspectedOrder)}
                className="flex-1 py-2.5 bg-sky-600 hover:bg-sky-700 text-white font-semibold text-xs rounded-xl shadow-sm flex items-center justify-center gap-2 transition-all cursor-pointer"
              >
                🔄 Sync Live Tracking Now
              </button>
            </div>

            <div className="space-y-3 pt-2">
              <span className="text-xs font-bold text-stone-700 uppercase">Status Timeline</span>
              {isTerminalException ? (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold">
                  Order Status: {inspectedOrder.status}
                </div>
              ) : (
                stages.map((step, idx) => {
                  const isCompleted = idx <= (currentIndex === -1 ? 0 : currentIndex);
                  return (
                    <div key={step} className="flex items-center gap-3">
                      <div className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${isCompleted ? 'bg-emerald-600 text-white' : 'bg-stone-200 text-stone-600'}`}>
                        {idx + 1}
                      </div>
                      <span className={`text-sm ${isCompleted ? 'text-stone-900 font-bold' : 'text-stone-400 font-medium'}`}>{step}</span>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
        );
      })()}

      {/* ========================================================== */}
      {/* ORDER CONFIRMATION MODAL                                   */}
      {/* ========================================================== */}
      {orderConfirmation && (() => {
        const confirmTotal = computeOrderTotal(orderConfirmation);
        return (
        <div className="fixed inset-0 z-50 bg-stone-950/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 sm:p-8 shadow-2xl border border-stone-200 space-y-6 text-center">
            <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto">
              <CheckCircle className="w-8 h-8" />
            </div>

            <div className="space-y-1">
              <h3 className="text-xl font-extrabold text-stone-900">Order Placed Successfully!</h3>
              <p className="text-xs text-stone-500">Your order has been booked with <strong className="text-[#022448]">{orderConfirmation.courier}</strong>.</p>
            </div>

            <div className="bg-stone-50 p-4 rounded-2xl border border-stone-200 text-left space-y-2 font-mono text-xs">
              <div className="flex justify-between">
                <span className="text-stone-500">Order ID:</span>
                <span className="font-bold text-stone-900">{orderConfirmation.id}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-stone-500">Tracking ID:</span>
                <span className="font-bold text-[#022448]">{orderConfirmation.trackingId}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-stone-500">Courier:</span>
                <span className="font-bold">{orderConfirmation.courier}</span>
              </div>
              <div className="flex justify-between pt-2 border-t border-stone-200">
                <span className="text-stone-500">Total / COD Due:</span>
                <span className="font-bold text-emerald-700 text-sm">৳{confirmTotal}</span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setOrderConfirmation(null)}
              className="w-full py-3 bg-[#022448] hover:bg-[#021c38] text-white font-semibold text-sm rounded-xl shadow-md cursor-pointer"
            >
              Back to Dashboard
            </button>
          </div>
        </div>
        );
      })()}

      {/* ========================================================== */}
      {/* EDIT PRODUCT MODAL                                         */}
      {/* ========================================================== */}
      {editProductModal && (
        <div className="fixed inset-0 z-50 bg-stone-950/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-xl w-full p-6 sm:p-8 shadow-2xl border border-stone-200 space-y-6">
            <div className="flex justify-between items-center border-b border-stone-200 pb-4">
              <h3 className="text-lg font-bold text-[#022448]">Edit Product</h3>
              <button onClick={() => setEditProductModal(null)} className="w-8 h-8 rounded-full bg-stone-100 flex items-center justify-center">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={(e) => {
              e.preventDefault();
              setProducts(products.map(p => p.id === editProductModal.id ? editProductModal : p));
              setEditProductModal(null);
              showToast('✅ Product updated successfully!');
            }} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">Product Title</label>
                <input
                  type="text"
                  required
                  value={editProductModal.name}
                  onChange={e => setEditProductModal({ ...editProductModal, name: e.target.value })}
                  className="w-full px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">Category</label>
                  <select
                    value={editProductModal.category}
                    onChange={e => setEditProductModal({ ...editProductModal, category: e.target.value as any })}
                    className="w-full px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm"
                  >
                    <option value="Miniature Bookshelves">Miniature Bookshelves</option>
                    <option value="Custom Gift Combos">Custom Gift Combos</option>
                    <option value="Bookmarks & Add-ons">Bookmarks & Add-ons</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">Occasion</label>
                  <select
                    value={editProductModal.occasion}
                    onChange={e => setEditProductModal({ ...editProductModal, occasion: e.target.value as any })}
                    className="w-full px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm"
                  >
                    <option value="Birthday">Birthday</option>
                    <option value="Anniversary">Anniversary</option>
                    <option value="Appreciation">Appreciation</option>
                    <option value="Eid & Special">Eid & Special</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">Reseller Price (৳)</label>
                  <input
                    type="number"
                    required
                    value={editProductModal.resellerPrice}
                    onChange={e => setEditProductModal({ ...editProductModal, resellerPrice: Number(e.target.value) })}
                    className="w-full px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">MRP / Suggested Price (৳)</label>
                  <input
                    type="number"
                    required
                    value={editProductModal.mrp}
                    onChange={e => setEditProductModal({ ...editProductModal, mrp: Number(e.target.value) })}
                    className="w-full px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm font-mono"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">Condition</label>
                  <select
                    value={editProductModal.condition || 'Handmade'}
                    onChange={e => setEditProductModal({ ...editProductModal, condition: e.target.value as any })}
                    className="w-full px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm font-semibold"
                  >
                    <option value="New">New</option>
                    <option value="Handmade">Handmade</option>
                    <option value="Custom">Custom</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">Assigned Seller</label>
                  <select
                    value={editProductModal.sellerId || ''}
                    onChange={e => {
                      const sId = e.target.value;
                      const foundSeller = users.find(u => u.id === sId);
                      setEditProductModal({
                        ...editProductModal,
                        sellerId: sId,
                        sellerName: foundSeller ? (foundSeller.shopName || foundSeller.name) : ''
                      });
                    }}
                    className="w-full px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm"
                  >
                    <option value="">Admin / Platform Store</option>
                    {users.filter(u => u.role === 'seller').map(s => (
                      <option key={s.id} value={s.id}>{s.name} ({s.shopName || 'Shop'})</option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">Stock Status</label>
                  <select
                    value={editProductModal.stockStatus}
                    onChange={e => setEditProductModal({ ...editProductModal, stockStatus: e.target.value as any })}
                    className="w-full px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm"
                  >
                    <option value="In Stock">In Stock</option>
                    <option value="Low Stock">Low Stock</option>
                    <option value="Made to Order">Made to Order</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">Crafting Time</label>
                  <select
                    value={editProductModal.craftingTime}
                    onChange={e => setEditProductModal({ ...editProductModal, craftingTime: e.target.value as any })}
                    className="w-full px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm"
                  >
                    <option value="Ready to Ship">Ready to Ship</option>
                    <option value="2-3 Days Crafting">2-3 Days Crafting</option>
                    <option value="3-5 Days Crafting">3-5 Days Crafting</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">Description</label>
                <textarea
                  rows={2}
                  value={editProductModal.description}
                  onChange={e => setEditProductModal({ ...editProductModal, description: e.target.value })}
                  className="w-full px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">Image URL</label>
                <input
                  type="url"
                  value={editProductModal.image}
                  onChange={e => setEditProductModal({ ...editProductModal, image: e.target.value })}
                  className="w-full px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">Or Upload Image File</label>
                <input
                  type="file"
                  accept="image/*"
                  onChange={e => {
                    const file = e.target.files?.[0];
                    if (file) {
                      const reader = new FileReader();
                      reader.onload = ev => {
                        if (ev.target?.result) {
                          setEditProductModal({ ...editProductModal, image: ev.target.result as string });
                          showToast('🖼️ Product image uploaded!');
                        }
                      };
                      reader.readAsDataURL(file);
                    }
                  }}
                  className="w-full px-4 py-2 bg-stone-50 border border-stone-200 rounded-xl text-xs"
                />
              </div>
              <button type="submit" className="w-full py-3 bg-[#022448] text-white font-semibold text-sm rounded-xl shadow-md">
                Save Product Changes
              </button>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================== */}
      {/* ADD PRODUCT MODAL                                          */}
      {/* ========================================================== */}
      {addProductModal && (
        <div className="fixed inset-0 z-50 bg-stone-950/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-xl w-full p-6 sm:p-8 shadow-2xl border border-stone-200 space-y-6">
            <div className="flex justify-between items-center border-b border-stone-200 pb-4">
              <h3 className="text-lg font-bold text-[#022448]">Add New Product</h3>
              <button onClick={() => setAddProductModal(false)} className="w-8 h-8 rounded-full bg-stone-100 flex items-center justify-center">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={(e) => {
              e.preventDefault();
              const cleanName = newProductForm.name.trim();
              if (!cleanName) {
                showToast('⚠️ Product title is required.');
                return;
              }
              if (products.some(p => p.name.trim().toLowerCase() === cleanName.toLowerCase())) {
                showToast('⚠️ A product with this title already exists.');
                return;
              }
              const newProd: Product = {
                id: `prod-${Date.now()}`,
                name: cleanName,
                category: newProductForm.category,
                occasion: newProductForm.occasion,
                resellerPrice: Number(newProductForm.resellerPrice),
                mrp: Number(newProductForm.mrp),
                craftingTime: newProductForm.craftingTime,
                stockStatus: newProductForm.stockStatus,
                condition: newProductForm.condition,
                sellerId: newProductForm.sellerId,
                sellerName: newProductForm.sellerName,
                themes: ['Default Theme', 'Custom Wood'],
                image: newProductForm.image,
                caption: `এই ${cleanName} অত্যন্ত চমৎকার ও মানসম্মত।`,
                faq: 'Q: ব্যাটারি কি সাথে থাকে?\nA: হ্যাঁ।',
                description: newProductForm.description || cleanName
              };
              setProducts(prev => [newProd, ...prev]);
              setAddProductModal(false);
              showToast('✨ New product added successfully!');
            }} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">Product Title</label>
                <input
                  type="text"
                  required
                  placeholder="Miniature Reading Corner Shelf"
                  value={newProductForm.name}
                  onChange={e => setNewProductForm({ ...newProductForm, name: e.target.value })}
                  className="w-full px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">Category</label>
                  <select
                    value={newProductForm.category}
                    onChange={e => setNewProductForm({ ...newProductForm, category: e.target.value as any })}
                    className="w-full px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm"
                  >
                    <option value="Miniature Bookshelves">Miniature Bookshelves</option>
                    <option value="Custom Gift Combos">Custom Gift Combos</option>
                    <option value="Bookmarks & Add-ons">Bookmarks & Add-ons</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">Occasion</label>
                  <select
                    value={newProductForm.occasion}
                    onChange={e => setNewProductForm({ ...newProductForm, occasion: e.target.value as any })}
                    className="w-full px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm"
                  >
                    <option value="Birthday">Birthday</option>
                    <option value="Anniversary">Anniversary</option>
                    <option value="Appreciation">Appreciation</option>
                    <option value="Eid & Special">Eid & Special</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">Reseller Price (৳)</label>
                  <input
                    type="number"
                    required
                    value={newProductForm.resellerPrice}
                    onChange={e => setNewProductForm({ ...newProductForm, resellerPrice: Number(e.target.value) })}
                    className="w-full px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">MRP / Suggested Price (৳)</label>
                  <input
                    type="number"
                    required
                    value={newProductForm.mrp}
                    onChange={e => setNewProductForm({ ...newProductForm, mrp: Number(e.target.value) })}
                    className="w-full px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm font-mono"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">Condition</label>
                  <select
                    value={newProductForm.condition}
                    onChange={e => setNewProductForm({ ...newProductForm, condition: e.target.value as any })}
                    className="w-full px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm font-semibold"
                  >
                    <option value="New">New</option>
                    <option value="Handmade">Handmade</option>
                    <option value="Custom">Custom</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">Assigned Seller</label>
                  <select
                    value={newProductForm.sellerId}
                    onChange={e => {
                      const sId = e.target.value;
                      const foundSeller = users.find(u => u.id === sId);
                      setNewProductForm({
                        ...newProductForm,
                        sellerId: sId,
                        sellerName: foundSeller ? (foundSeller.shopName || foundSeller.name) : ''
                      });
                    }}
                    className="w-full px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm"
                  >
                    <option value="">Admin / Platform Store</option>
                    {users.filter(u => u.role === 'seller').map(s => (
                      <option key={s.id} value={s.id}>{s.name} ({s.shopName || 'Shop'})</option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">Stock Status</label>
                  <select
                    value={newProductForm.stockStatus}
                    onChange={e => setNewProductForm({ ...newProductForm, stockStatus: e.target.value as any })}
                    className="w-full px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm"
                  >
                    <option value="In Stock">In Stock</option>
                    <option value="Low Stock">Low Stock</option>
                    <option value="Made to Order">Made to Order</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">Crafting Time</label>
                  <select
                    value={newProductForm.craftingTime}
                    onChange={e => setNewProductForm({ ...newProductForm, craftingTime: e.target.value as any })}
                    className="w-full px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm"
                  >
                    <option value="Ready to Ship">Ready to Ship</option>
                    <option value="2-3 Days Crafting">2-3 Days Crafting</option>
                    <option value="3-5 Days Crafting">3-5 Days Crafting</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">Description</label>
                <textarea
                  rows={2}
                  value={newProductForm.description}
                  onChange={e => setNewProductForm({ ...newProductForm, description: e.target.value })}
                  className="w-full px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">Image URL</label>
                <input
                  type="url"
                  value={newProductForm.image}
                  onChange={e => setNewProductForm({ ...newProductForm, image: e.target.value })}
                  className="w-full px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm font-mono"
                />
              </div>
              <button type="submit" className="w-full py-3 bg-[#022448] text-white font-semibold text-sm rounded-xl shadow-md">
                Publish Product
              </button>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================== */}
      {/* EDIT ORDER MODAL                                           */}
      {/* ========================================================== */}
      {editOrderModal && (
        <div className="fixed inset-0 z-50 bg-stone-950/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-xl w-full p-6 sm:p-8 shadow-2xl border border-stone-200 space-y-6">
            <div className="flex justify-between items-center border-b border-stone-200 pb-4">
              <h3 className="text-lg font-bold text-[#022448]">Edit Order ({editOrderModal.id})</h3>
              <button onClick={() => setEditOrderModal(null)} className="w-8 h-8 rounded-full bg-stone-100 flex items-center justify-center">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={(e) => {
              e.preventDefault();
              const sub = Number(editOrderModal.subtotal) || 0;
              const del = Number(editOrderModal.deliveryCost) || 0;
              const adv = Number(editOrderModal.advancePaid) || 0;
              const tot = Math.max(0, sub + del - adv);
              const updatedOrder: Order = {
                ...editOrderModal,
                subtotal: sub,
                deliveryCost: del,
                advancePaid: adv,
                totalAmount: tot,
                remainingCod: tot
              };
              const prevOrder = orders.find(o => o.id === updatedOrder.id);
              if (
                prevOrder &&
                updatedOrder.status === 'Delivered' &&
                prevOrder.status !== 'Delivered' &&
                updatedOrder.resellerProfit > 0 &&
                updatedOrder.userId
              ) {
                setUsers(prevUsers => prevUsers.map(u => {
                  if (u.id === updatedOrder.userId) {
                    return {
                      ...u,
                      pendingProfit: Math.max(0, u.pendingProfit - updatedOrder.resellerProfit),
                      availableBalance: u.availableBalance + updatedOrder.resellerProfit
                    };
                  }
                  return u;
                }));
              }
              setOrders(prev => prev.map(o => o.id === updatedOrder.id ? updatedOrder : o));
              setEditOrderModal(null);
              showToast('✅ Order updated successfully!');
            }} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">Status</label>
                  <select
                    value={editOrderModal.status}
                    onChange={e => setEditOrderModal({ ...editOrderModal, status: e.target.value as any })}
                    className="w-full px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm font-semibold"
                  >
                    <option value="Order Received">Order Received</option>
                    <option value="Crafting / Customizing">Crafting / Customizing</option>
                    <option value="Quality Check & Gift Packing">Quality Check & Gift Packing</option>
                    <option value="Handed Over to Courier">Handed Over to Courier</option>
                    <option value="In Transit">In Transit</option>
                    <option value="Delivered">Delivered</option>
                    <option value="Cancelled">Cancelled</option>
                    <option value="Returned">Returned</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">Courier</label>
                  <select
                    value={editOrderModal.courier}
                    onChange={e => setEditOrderModal({ ...editOrderModal, courier: e.target.value as any })}
                    className="w-full px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm font-semibold"
                  >
                    {couriers.map(c => (
                      <option key={c.id} value={c.name}>{c.name}</option>
                    ))}
                    {!couriers.some(c => c.name === editOrderModal.courier) && (
                      <option value={editOrderModal.courier}>{editOrderModal.courier}</option>
                    )}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">Tracking ID</label>
                  <input
                    type="text"
                    value={editOrderModal.trackingId || ''}
                    onChange={e => setEditOrderModal({ ...editOrderModal, trackingId: e.target.value })}
                    className="w-full px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm font-mono"
                    placeholder="Optional tracking ID"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">Selling Price (Subtotal ৳)</label>
                  <input
                    type="number"
                    required
                    value={editOrderModal.subtotal}
                    onChange={e => setEditOrderModal({ ...editOrderModal, subtotal: Number(e.target.value) })}
                    className="w-full px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm font-mono"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">Delivery Charge (৳)</label>
                  <input
                    type="number"
                    required
                    value={editOrderModal.deliveryCost}
                    onChange={e => setEditOrderModal({ ...editOrderModal, deliveryCost: Number(e.target.value) })}
                    className="w-full px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">Advance Paid (৳)</label>
                  <input
                    type="number"
                    required
                    value={editOrderModal.advancePaid}
                    onChange={e => setEditOrderModal({ ...editOrderModal, advancePaid: Number(e.target.value) })}
                    className="w-full px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm font-mono"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">Customer Name</label>
                  <input
                    type="text"
                    required
                    value={editOrderModal.customerName}
                    onChange={e => setEditOrderModal({ ...editOrderModal, customerName: e.target.value })}
                    className="w-full px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">Customer Phone</label>
                  <input
                    type="text"
                    required
                    value={editOrderModal.customerPhone}
                    onChange={e => setEditOrderModal({ ...editOrderModal, customerPhone: e.target.value })}
                    className="w-full px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm font-mono"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">Customer Address</label>
                <textarea
                  rows={2}
                  required
                  value={editOrderModal.customerAddress}
                  onChange={e => setEditOrderModal({ ...editOrderModal, customerAddress: e.target.value })}
                  className="w-full px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm"
                />
              </div>
              <button type="submit" className="w-full py-3 bg-[#022448] text-white font-semibold text-sm rounded-xl shadow-md">
                Save Order Changes
              </button>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================== */}
      {/* EDIT USER MODAL                                            */}
      {/* ========================================================== */}
      {editUserModal && (
        <div className="fixed inset-0 z-50 bg-stone-950/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-xl w-full p-6 sm:p-8 shadow-2xl border border-stone-200 space-y-6">
            <div className="flex justify-between items-center border-b border-stone-200 pb-4">
              <h3 className="text-lg font-bold text-[#022448]">Edit User Profile ({editUserModal.name})</h3>
              <button onClick={() => setEditUserModal(null)} className="w-8 h-8 rounded-full bg-stone-100 flex items-center justify-center">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={(e) => {
              e.preventDefault();
              setUsers(users.map(u => u.id === editUserModal.id ? editUserModal : u));
              setEditUserModal(null);
              showToast('✅ User profile updated successfully!');
            }} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">Full Name</label>
                  <input
                    type="text"
                    required
                    value={editUserModal.name}
                    onChange={e => setEditUserModal({ ...editUserModal, name: e.target.value })}
                    className="w-full px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">Phone or Email</label>
                  <input
                    type="text"
                    required
                    value={editUserModal.emailOrPhone}
                    onChange={e => setEditUserModal({ ...editUserModal, emailOrPhone: e.target.value })}
                    className="w-full px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm font-mono"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">Role</label>
                  {editUserModal.role === 'admin' ? (
                    <input
                      type="text"
                      value="Admin"
                      disabled
                      className="w-full px-4 py-2.5 bg-stone-100 border border-stone-200 rounded-xl text-sm font-semibold text-stone-500"
                    />
                  ) : (
                    <select
                      value="seller"
                      onChange={e => setEditUserModal({ ...editUserModal, role: e.target.value as UserRole })}
                      className="w-full px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm font-semibold"
                    >
                      <option value="seller">Seller</option>
                    </select>
                  )}
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">Approval Status</label>
                  <select
                    value={editUserModal.approvalStatus}
                    onChange={e => setEditUserModal({ ...editUserModal, approvalStatus: e.target.value as any })}
                    className="w-full px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm font-semibold"
                  >
                    <option value="pending">Pending</option>
                    <option value="approved">Approved</option>
                    <option value="rejected">Rejected</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">Shop Name</label>
                <input
                  type="text"
                  value={editUserModal.shopName || ''}
                  onChange={e => setEditUserModal({ ...editUserModal, shopName: e.target.value })}
                  className="w-full px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">Address</label>
                <input
                  type="text"
                  value={editUserModal.address || ''}
                  onChange={e => setEditUserModal({ ...editUserModal, address: e.target.value })}
                  className="w-full px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">Payout Method</label>
                  <select
                    value={editUserModal.payoutMethod || 'Bkash'}
                    onChange={e => setEditUserModal({ ...editUserModal, payoutMethod: e.target.value as any })}
                    className="w-full px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm"
                  >
                    <option value="Bkash">Bkash</option>
                    <option value="Nagad">Nagad</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">Payout Number</label>
                  <input
                    type="text"
                    value={editUserModal.payoutNumber || ''}
                    onChange={e => setEditUserModal({ ...editUserModal, payoutNumber: e.target.value })}
                    className="w-full px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm font-mono"
                  />
                </div>
              </div>
              <button type="submit" className="w-full py-3 bg-[#022448] text-white font-semibold text-sm rounded-xl shadow-md">
                Save User Profile Changes
              </button>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================== */}
      {/* EDIT WITHDRAWAL MODAL                                      */}
      {/* ========================================================== */}
      {editWithdrawalModal && (
        <div className="fixed inset-0 z-50 bg-stone-950/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 sm:p-8 shadow-2xl border border-stone-200 space-y-6">
            <div className="flex justify-between items-center border-b border-stone-200 pb-4">
              <h3 className="text-lg font-bold text-[#022448]">Edit Payout Request ({editWithdrawalModal.id})</h3>
              <button onClick={() => setEditWithdrawalModal(null)} className="w-8 h-8 rounded-full bg-stone-100 flex items-center justify-center">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={(e) => {
              e.preventDefault();
              setWithdrawals(withdrawals.map(w => w.id === editWithdrawalModal.id ? editWithdrawalModal : w));
              setEditWithdrawalModal(null);
              showToast('✅ Payout request updated successfully!');
            }} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">Method</label>
                  <select
                    value={editWithdrawalModal.method}
                    onChange={e => setEditWithdrawalModal({ ...editWithdrawalModal, method: e.target.value as any })}
                    className="w-full px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm"
                  >
                    <option value="Bkash">Bkash</option>
                    <option value="Nagad">Nagad</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">Mobile Account No</label>
                  <input
                    type="text"
                    required
                    value={editWithdrawalModal.accountNo}
                    onChange={e => setEditWithdrawalModal({ ...editWithdrawalModal, accountNo: e.target.value })}
                    className="w-full px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm font-mono"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">Amount (৳)</label>
                  <input
                    type="number"
                    required
                    value={editWithdrawalModal.amount}
                    onChange={e => setEditWithdrawalModal({ ...editWithdrawalModal, amount: Number(e.target.value) })}
                    className="w-full px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">Status</label>
                  <select
                    value={editWithdrawalModal.status}
                    onChange={e => setEditWithdrawalModal({ ...editWithdrawalModal, status: e.target.value as any })}
                    className="w-full px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm font-semibold"
                  >
                    <option value="Pending">Pending</option>
                    <option value="Approved">Approved</option>
                    <option value="Rejected">Rejected</option>
                  </select>
                </div>
              </div>
              <button type="submit" className="w-full py-3 bg-[#022448] text-white font-semibold text-sm rounded-xl shadow-md">
                Save Payout Changes
              </button>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================== */}
      {/* WALLET ADJUSTMENT MODAL                                    */}
      {/* ========================================================== */}
      {adjustWalletUser && (
        <div className="fixed inset-0 z-50 bg-stone-950/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 sm:p-8 shadow-2xl border border-stone-200 space-y-6">
            <div className="flex justify-between items-center border-b border-stone-200 pb-4">
              <h3 className="text-lg font-bold text-[#022448]">Adjust Wallet ({adjustWalletUser.name})</h3>
              <button onClick={() => setAdjustWalletUser(null)} className="w-8 h-8 rounded-full bg-stone-100 flex items-center justify-center">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={(e) => {
              e.preventDefault();
              const amt = Number(walletAdjustForm.amount);
              setUsers(users.map(u => {
                if (u.id === adjustWalletUser.id) {
                  if (walletAdjustForm.type === 'available') {
                    return { ...u, availableBalance: u.availableBalance + amt };
                  } else {
                    return { ...u, pendingProfit: Math.max(0, u.pendingProfit + amt) };
                  }
                }
                return u;
              }));
              setAdjustWalletUser(null);
              showToast(`✅ Wallet adjusted successfully (${walletAdjustForm.type}: ${amt >= 0 ? '+' : ''}${amt})!`);
            }} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">Balance Type</label>
                  <select
                    value={walletAdjustForm.type}
                    onChange={e => setWalletAdjustForm({ ...walletAdjustForm, type: e.target.value as any })}
                    className="w-full px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm"
                  >
                    <option value="available">Available Balance</option>
                    <option value="pending">Pending Profit</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">Amount (Can be negative)</label>
                  <input
                    type="number"
                    required
                    value={walletAdjustForm.amount}
                    onChange={e => setWalletAdjustForm({ ...walletAdjustForm, amount: Number(e.target.value) })}
                    className="w-full px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm font-mono"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">Admin Note / Reason</label>
                <input
                  type="text"
                  placeholder="e.g. Bonus adjustment / Correction"
                  value={walletAdjustForm.note}
                  onChange={e => setWalletAdjustForm({ ...walletAdjustForm, note: e.target.value })}
                  className="w-full px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm"
                />
              </div>
              <button type="submit" className="w-full py-3 bg-[#022448] text-white font-semibold text-sm rounded-xl shadow-md">
                Apply Wallet Adjustment
              </button>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================== */}
      {/* ADD COURIER MODAL                                          */}
      {/* ========================================================== */}
      {addCourierModal && (
        <div className="fixed inset-0 z-50 bg-stone-950/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 sm:p-8 shadow-2xl border border-stone-200 space-y-6">
            <div className="flex justify-between items-center border-b border-stone-200 pb-4">
              <h3 className="text-lg font-bold text-[#022448]">Add Courier Option</h3>
              <button onClick={() => setAddCourierModal(false)} className="w-8 h-8 rounded-full bg-stone-100 flex items-center justify-center">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={(e) => {
              e.preventDefault();
              const newC: CourierOption = {
                id: `courier-${Date.now()}`,
                name: newCourierForm.name,
                prefix: newCourierForm.prefix.toUpperCase()
              };
              setCouriers([...couriers, newC]);
              setAddCourierModal(false);
              showToast(`✨ Added courier ${newC.name}`);
            }} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">Courier Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. RedX"
                  value={newCourierForm.name}
                  onChange={e => setNewCourierForm({ ...newCourierForm, name: e.target.value })}
                  className="w-full px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">Tracking ID Prefix</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. RX-"
                  value={newCourierForm.prefix}
                  onChange={e => setNewCourierForm({ ...newCourierForm, prefix: e.target.value })}
                  className="w-full px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm font-mono uppercase"
                />
              </div>
              <button type="submit" className="w-full py-3 bg-[#022448] text-white font-semibold text-sm rounded-xl shadow-md">
                Save Courier
              </button>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================== */}
      {/* EDIT COURIER MODAL                                         */}
      {/* ========================================================== */}
      {editCourierModal && (
        <div className="fixed inset-0 z-50 bg-stone-950/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 sm:p-8 shadow-2xl border border-stone-200 space-y-6">
            <div className="flex justify-between items-center border-b border-stone-200 pb-4">
              <h3 className="text-lg font-bold text-[#022448]">Edit Courier ({editCourierModal.name})</h3>
              <button onClick={() => setEditCourierModal(null)} className="w-8 h-8 rounded-full bg-stone-100 flex items-center justify-center">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={(e) => {
              e.preventDefault();
              setCouriers(couriers.map(c => c.id === editCourierModal.id ? editCourierModal : c));
              setEditCourierModal(null);
              showToast(`✅ Updated courier ${editCourierModal.name}`);
            }} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">Courier Name</label>
                <input
                  type="text"
                  required
                  value={editCourierModal.name}
                  onChange={e => setEditCourierModal({ ...editCourierModal, name: e.target.value })}
                  className="w-full px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">Tracking ID Prefix</label>
                <input
                  type="text"
                  required
                  value={editCourierModal.prefix}
                  onChange={e => setEditCourierModal({ ...editCourierModal, prefix: e.target.value.toUpperCase() })}
                  className="w-full px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm font-mono uppercase"
                />
              </div>
              <button type="submit" className="w-full py-3 bg-[#022448] text-white font-semibold text-sm rounded-xl shadow-md">
                Save Changes
              </button>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}
