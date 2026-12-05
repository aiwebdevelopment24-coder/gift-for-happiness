export type UserRole = 'seller' | 'admin';
export type ApprovalStatus = 'pending' | 'approved' | 'rejected';

export type OrderStatus =
  | 'Order Received'
  | 'Courier Booking'
  | 'Courier Received'
  | 'In Transit'
  | 'Rider Assign'
  | 'Delivered'
  | 'Cancelled'
  | 'Returned'
  | 'Crafting / Customizing'
  | 'Quality Check & Gift Packing'
  | 'Handed Over to Courier';

export const ORDER_STATUSES: OrderStatus[] = [
  'Order Received',
  'Courier Booking',
  'Courier Received',
  'In Transit',
  'Rider Assign',
  'Delivered',
  'Cancelled',
  'Returned'
];

export interface Profile {
  id: string;
  email: string;
  role: UserRole;
  name: string;
  phone: string;
  shop_name: string;
  address: string;
  payout_method: 'bKash' | 'Bkash' | 'Nagad';
  payout_number: string;
  status: ApprovalStatus;
  created_at: string;
  is_test?: boolean;
}

export interface WalletRow {
  user_id: string;
  available_balance: number;
  pending_profit: number;
}

export interface Product {
  id: string;
  seller_id: string | null;
  title: string;
  category: string;
  condition: string;
  price: number; // Reseller price
  mrp: number; // Suggested selling price (MRP)
  profit: number; // mrp - price
  cost?: number | null; // Admin-only optional product cost (never exposed to sellers)
  description: string;
  caption: string;
  image_url: string;
  uploaded_image_url?: string;
  drive_link?: string;
  drive_image_url?: string;
  status: string; // e.g., 'In Stock', 'Low Stock', 'Made to Order'
  created_at: string;
  is_test?: boolean;
}

export interface OrderItem {
  id: string;
  order_id: string;
  product_id: string | null;
  qty: number;
  price: number;
}

export interface AdminPersonalItem {
  name: string;
  qty: number;
}

export interface AdminPersonalOrderMeta {
  items: AdminPersonalItem[];
  sellerCost: number;
  sellingPrice: number;
  deliveryZone?: 'inside' | 'outside' | 'free';
}

export interface Order {
  id: string;
  buyer_id: string | null;
  total: number;
  subtotal: number;
  delivery_charge: number;
  courier: string;
  tracking_id: string;
  orderNumber?: string;
  consignmentId?: string;
  trackingCode?: string;
  trackingUrl?: string;
  riderPhone?: string;
  status: OrderStatus;
  payment_method: string;
  address: string;
  created_at: string;
  // Derived client-side metadata from order_items + address/payment_method formatting
  items: OrderItem[];
  customerName: string;
  customerPhone: string;
  customerAddress: string;
  giftNote: string;
  advancePaid: number;
  is_test?: boolean;
  is_admin_personal?: boolean;
  adminPersonalMeta?: AdminPersonalOrderMeta | null;
}

export interface WithdrawalRequest {
  id: string;
  user_id: string | null;
  method: 'bKash' | 'Bkash' | 'Nagad';
  number: string;
  amount: number;
  status: 'Pending' | 'Approved' | 'Rejected';
  created_at: string;
  is_test?: boolean;
}

export interface TestDataRegistry {
  orders: string[];
  users: string[];
  withdrawals: string[];
  products: string[];
  reasons?: Record<string, string>;
}

export interface MessageReplyQuote {
  id: string;
  sender_id: string | null;
  sender_name: string;
  text: string;
  image_url?: string | null;
  deleted_for_everyone?: boolean;
}

export interface MessageRow {
  id: string;
  sender_id: string | null;
  receiver_id: string | null;
  product_id: string | null;
  order_id: string | null;
  text: string;
  image_url?: string | null;
  created_at: string;
  deleted_for?: string[];
  deleted_for_everyone?: boolean;
  edited_at?: string | null;
  reply_to_id?: string | null;
  reply_to?: MessageReplyQuote | null;
  reactions?: Record<string, string[]>;
  read_by?: Record<string, string>;
}

export interface CourierOption {
  id: string;
  name: string;
  prefix: string;
  apiKey: string;
  secretKey?: string;
}

export interface SiteSettings {
  siteName: string;
  tagline: string;
  siteDescription: string;
  logoUrl: string;
  supportPhone: string;
  cloudinaryCloudName: string;
  cloudinaryUploadPreset: string;
  heroBannerUrl: string;
  noticeTitle: string;
  noticeText: string;
  noticeVisible: boolean;
  defaultCourierId: string;
  geminiApiKey?: string;
}

export interface SiteContent {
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

export const ADMIN_EMAIL = 'forpractice49@gmail.com';

export const DEFAULT_COURIERS: CourierOption[] = [
  { id: 'courier-steadfast', name: 'Steadfast', prefix: 'SF-', apiKey: '', secretKey: '' },
  { id: 'courier-pathao', name: 'Pathao', prefix: 'PA-', apiKey: '', secretKey: '' },
  { id: 'courier-redx', name: 'RedX', prefix: 'RE-', apiKey: '', secretKey: '' },
  { id: 'courier-sundarban', name: 'Sundarban', prefix: 'SB-', apiKey: '', secretKey: '' }
];

export const DEFAULT_SITE_SETTINGS: SiteSettings = {
  siteName: 'Gift For Happiness',
  tagline: 'Miniature Bookshelves & Custom Gifts',
  siteDescription: '',
  logoUrl: '',
  supportPhone: '',
  cloudinaryCloudName: '',
  cloudinaryUploadPreset: '',
  heroBannerUrl: '',
  noticeTitle: '',
  noticeText: '',
  noticeVisible: false,
  defaultCourierId: 'courier-steadfast',
  geminiApiKey: ''
};

export const DEFAULT_SITE_CONTENT: SiteContent = {
  heroTitle: 'Miniature Bookshelves & Custom Gifts',
  heroSubtitle: 'Internal reselling hub for handmade miniature bookshelves and custom gift items across Bangladesh.',
  announcementBanner: '',
  categories: ['Miniature Bookshelves', 'Custom Gift Combos', 'Bookmarks & Add-ons'],
  occasions: ['Birthday', 'Anniversary', 'Appreciation', 'Eid & Special'],
  insideDhakaCost: 60,
  outsideDhakaCost: 120,
  contactEmail: '',
  contactAddress: '',
  supportPhone: ''
};

export const EMPTY_TEST_DATA_REGISTRY: TestDataRegistry = {
  orders: [],
  users: [],
  withdrawals: [],
  products: []
};
