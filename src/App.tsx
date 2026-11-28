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
type UserRole = 'buyer' | 'seller' | 'admin';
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
  themes: string[];
  image: string;
  caption: string;
  faq: string;
  description: string;
}

interface CartItem {
  product: Product;
  quantity: number;
  selectedTheme: string;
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
  status: 'Order Received' | 'Crafting / Customizing' | 'Quality Check & Gift Packing' | 'Handed Over to Courier' | 'Delivered' | 'Cancelled';
  date: string;
  userId: string;
  userName: string;
  userRole: UserRole;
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
    shopName: "Test Seller's Shop",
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
    id: 'buyer-1',
    name: 'Nusrat Jahan',
    emailOrPhone: '01898765432',
    password: '123456',
    role: 'buyer',
    approvalStatus: 'approved',
    availableBalance: 0,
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
    items: [{ productName: 'Personalized Resin Bookmarks & Metal Pen Gift Combo', quantity: 1, theme: 'Gold Flake Navy', price: 650 }],
    customerName: 'Nusrat Jahan',
    customerPhone: '01898765432',
    customerAddress: 'Agrabad C/O, Chattogram',
    deliveryZone: 'Outside Dhaka (৳120)',
    deliveryCost: 120,
    subtotal: 650,
    advancePaid: 60,
    totalAmount: 710,
    remainingCod: 710,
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
    items: [{ productName: 'Personalized Resin Bookmarks & Metal Pen Gift Combo', quantity: 1, theme: 'Botanical', price: 650 }],
    customerName: 'Karim Ullah',
    customerPhone: '01511223344',
    customerAddress: 'Sylhet Sadar',
    deliveryZone: 'Inside Dhaka (৳60)',
    deliveryCost: 60,
    subtotal: 650,
    advancePaid: 710,
    totalAmount: 710,
    remainingCod: 0,
    resellerProfit: 270,
    status: 'Delivered',
    date: '2026-11-25',
    userId: 'seller-1',
    userName: 'Rafsan Chowdhury',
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
    date: '2026-11-20'
  }
];

export default function App() {
  const [isAdminUrl, setIsAdminUrl] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('admin') === '1') {
      setIsAdminUrl(true);
    }
  }, []);

  // Site Settings / Branding State (Default "Gift For Happiness")
  const [siteSettings, setSiteSettings] = useState<SiteSettings>(() => {
    const saved = localStorage.getItem('karigor_site_settings');
    if (saved) {
      const parsed = JSON.parse(saved);
      return {
        siteName: parsed.siteName || 'Gift For Happiness',
        tagline: parsed.tagline || 'Miniature Bookshelves & Custom Gift Hub in Bangladesh',
        logoUrl: parsed.logoUrl || '',
        supportPhone: parsed.supportPhone || '01700000000'
      };
    }
    return {
      siteName: 'Gift For Happiness',
      tagline: 'Miniature Bookshelves & Custom Gift Hub in Bangladesh',
      logoUrl: '',
      supportPhone: '01700000000'
    };
  });

  useEffect(() => {
    localStorage.setItem('karigor_site_settings', JSON.stringify(siteSettings));
  }, [siteSettings]);

  // Auth state
  const [users, setUsers] = useState<UserAccount[]>(() => {
    const saved = localStorage.getItem('karigor_users');
    let baseUsers = saved ? JSON.parse(saved) : INITIAL_USERS;
    const filtered = baseUsers.filter((u: UserAccount) => u.role !== 'admin' && u.emailOrPhone !== 'admin@karigorhub.com');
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
    return filtered.map((u: UserAccount) => ({
      ...u,
      approvalStatus: u.approvalStatus || (u.role === 'seller' ? 'pending' : 'approved')
    }));
  });

  const [currentUser, setCurrentUser] = useState<UserAccount | null>(() => {
    const saved = localStorage.getItem('karigor_current_user');
    return saved ? JSON.parse(saved) : null;
  });

  const [authMode, setAuthMode] = useState<'signin' | 'signup'>('signin');

  // Navigation tabs
  const [buyerTab, setBuyerTab] = useState<'catalog' | 'cart' | 'orders' | 'tracking' | 'wallet'>('catalog');
  const [sellerTab, setSellerTab] = useState<'catalog' | 'sell-item' | 'orders' | 'wallet' | 'profile' | 'cart'>('catalog');
  const [adminTab, setAdminTab] = useState<'catalog' | 'queue' | 'orders' | 'resellers' | 'payouts' | 'settings'>('catalog');

  // App Data state
  const [products, setProducts] = useState<Product[]>(() => {
    const saved = localStorage.getItem('karigor_products');
    return saved ? JSON.parse(saved) : INITIAL_PRODUCTS;
  });

  const [cart, setCart] = useState<CartItem[]>([]);
  const [orders, setOrders] = useState<Order[]>(() => {
    const saved = localStorage.getItem('karigor_orders');
    const baseOrders = saved ? JSON.parse(saved) : INITIAL_ORDERS;
    return baseOrders.map((o: Order) => {
      const sub = o.subtotal || o.items?.reduce((s, i) => s + (i.price * i.quantity), 0) || 1850;
      const del = o.deliveryCost ?? (o.deliveryZone?.includes('120') ? 120 : 60);
      const adv = o.advancePaid ?? 0;
      let tot = (o.totalAmount && !isNaN(o.totalAmount)) ? o.totalAmount : (sub + del - adv);
      if (o.id === 'ORD-9821') tot = 710;
      if (o.id === 'ORD-9819') tot = 710;
      if (o.id === 'ORD-9104') tot = 1910;
      const cod = (o.remainingCod !== undefined && !isNaN(o.remainingCod)) ? o.remainingCod : Math.max(0, tot - adv);
      return {
        ...o,
        subtotal: sub,
        deliveryCost: del,
        advancePaid: adv,
        totalAmount: tot,
        remainingCod: o.id === 'ORD-9819' ? 0 : (o.id === 'ORD-9821' ? 710 : (o.id === 'ORD-9104' ? 1910 : cod))
      };
    });
  });

  const [withdrawals, setWithdrawals] = useState<WithdrawalRequest[]>(() => {
    const saved = localStorage.getItem('karigor_withdrawals');
    return saved ? JSON.parse(saved) : INITIAL_WITHDRAWALS;
  });

  // Modals & Inspection
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [checkoutModalOpen, setCheckoutModalOpen] = useState(false);
  const [orderConfirmation, setOrderConfirmation] = useState<Order | null>(null);
  const [trackingSearchId, setTrackingSearchId] = useState('');
  const [searchedOrder, setSearchedOrder] = useState<Order | null>(null);
  const [inspectedOrder, setInspectedOrder] = useState<Order | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Edit product modal (admin)
  const [editProductModal, setEditProductModal] = useState<Product | null>(null);
  const [addProductModal, setAddProductModal] = useState(false);

  // Sell Item Form State
  const getDraftKey = () => `karigor_draft_${currentUser?.id || 'guest'}`;
  const [sellTitle, setSellTitle] = useState(() => localStorage.getItem(`${getDraftKey()}_title`) || 'Miniature Reading Corner Shelf');
  const [sellPrice, setSellPrice] = useState(() => localStorage.getItem(`${getDraftKey()}_price`) || '1850');
  const [sellDetails, setSellDetails] = useState(() => localStorage.getItem(`${getDraftKey()}_details`) || 'Wooden miniature bookshelf with warm yellow lights.');
  const [captionOptions, setCaptionOptions] = useState<string[]>([]);
  const [selectedCaption, setSelectedCaption] = useState('');
  const [isGeneratingAi, setIsGeneratingAi] = useState(false);

  useEffect(() => {
    if (currentUser) {
      localStorage.setItem(`${getDraftKey()}_title`, sellTitle);
      localStorage.setItem(`${getDraftKey()}_price`, sellPrice);
      localStorage.setItem(`${getDraftKey()}_details`, sellDetails);
    }
  }, [sellTitle, sellPrice, sellDetails, currentUser]);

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
      if (updatedLatest) {
        setCurrentUser(updatedLatest);
      }
    }
  }, [users]);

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

    setOrders(orders.map(o => o.id === orderId ? { ...o, status: newStatus } : o));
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
    const role = (form.elements.namedItem('role') as HTMLSelectElement).value as 'buyer' | 'seller';

    if (users.some(u => u.emailOrPhone === emailOrPhone)) {
      showToast('❌ Account with this phone/email already exists.');
      return;
    }

    const newUser: UserAccount = {
      id: `user-${Date.now()}`,
      name,
      emailOrPhone,
      password,
      role,
      shopName: role === 'seller' ? `${name}'s Shop` : undefined,
      approvalStatus: role === 'seller' ? 'pending' : 'approved',
      availableBalance: 0,
      pendingProfit: 0,
      totalWithdrawn: 0
    };

    setUsers([...users, newUser]);
    setCurrentUser(newUser);
    showToast(`🎉 Account created successfully!`);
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

  const handleAddToCart = (product: Product, theme: string, qty = 1) => {
    const existing = cart.find(item => item.product.id === product.id && item.selectedTheme === theme);
    if (existing) {
      setCart(cart.map(item => item.product.id === product.id && item.selectedTheme === theme ? { ...item, quantity: item.quantity + qty } : item));
    } else {
      setCart([...cart, { product, quantity: qty, selectedTheme: theme }]);
    }
    showToast(`🛒 Added "${product.name}" to cart!`);
  };

  const [checkoutForm, setCheckoutForm] = useState({
    customerName: '',
    customerPhone: '',
    customerAddress: '',
    deliveryZone: 'Inside Dhaka (৳60)' as 'Inside Dhaka (৳60)' | 'Outside Dhaka (৳120)',
    courier: 'Steadfast' as 'Steadfast' | 'Pathao' | 'RedX' | 'Sundarban',
    advancePaid: 0,
    giftNote: ''
  });

  const cartSubtotal = cart.reduce((sum, item) => sum + (item.product.mrp * item.quantity), 0);
  const deliveryCost = checkoutForm.deliveryZone.includes('60') ? 60 : 120;
  const totalAmount = cartSubtotal + deliveryCost - checkoutForm.advancePaid;
  const remainingCod = Math.max(0, totalAmount);

  const handlePlaceOrderFromCart = (e: React.FormEvent) => {
    e.preventDefault();
    if (cart.length === 0) return;

    const trackingId = `${checkoutForm.courier.substring(0, 2).toUpperCase()}-${Math.floor(100000 + Math.random() * 900000)}`;
    const orderId = `ORD-${Math.floor(1000 + Math.random() * 9000)}`;

    const totalResellerCost = cart.reduce((sum, item) => sum + (item.product.resellerPrice * item.quantity), 0);
    const resellerProfit = cartSubtotal - totalResellerCost;

    const newOrder: Order = {
      id: orderId,
      trackingId,
      courier: checkoutForm.courier,
      items: cart.map(i => ({ productName: i.product.name, quantity: i.quantity, theme: i.selectedTheme, price: i.product.mrp })),
      customerName: checkoutForm.customerName,
      customerPhone: checkoutForm.customerPhone,
      customerAddress: checkoutForm.customerAddress,
      deliveryZone: checkoutForm.deliveryZone,
      deliveryCost,
      subtotal: cartSubtotal,
      advancePaid: checkoutForm.advancePaid,
      totalAmount,
      remainingCod,
      resellerProfit: currentUser?.role === 'seller' ? resellerProfit : 0,
      giftNote: checkoutForm.giftNote,
      status: 'Order Received',
      date: new Date().toISOString().split('T')[0],
      userId: currentUser?.id || 'guest',
      userName: currentUser?.name || 'Guest',
      userRole: currentUser?.role || 'buyer'
    };

    setOrders([newOrder, ...orders]);

    if (currentUser && currentUser.role === 'seller') {
      setUsers(users.map(u => u.id === currentUser.id ? { ...u, pendingProfit: u.pendingProfit + resellerProfit } : u));
    }

    setOrderConfirmation(newOrder);
    setCart([]);
    setCheckoutModalOpen(false);
    showToast(`✅ Order ${orderId} placed successfully with ${checkoutForm.courier}!`);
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

              <div className="space-y-1">
                <label className="text-xs font-semibold text-stone-700">Account Role (Buyer or Seller ONLY)</label>
                <select
                  name="role"
                  className="w-full px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm font-medium"
                >
                  <option value="buyer">Buyer</option>
                  <option value="seller">Seller</option>
                </select>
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
      <header className="sticky top-0 z-40 bg-white/90 backdrop-blur-md border-b border-stone-200 px-4 lg:px-8 py-3.5 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#022448] to-stone-900 flex items-center justify-center text-white shadow-md overflow-hidden">
            {siteSettings.logoUrl ? (
              <img src={siteSettings.logoUrl} alt="Logo" className="w-full h-full object-cover" />
            ) : (
              <Layers className="w-5 h-5" />
            )}
          </div>
          <div>
            <h1 className="text-base font-bold tracking-tight text-[#022448] flex items-center gap-2">
              {siteSettings.siteName} <span className="text-[10px] font-bold bg-amber-100 text-amber-900 px-2 py-0.5 rounded-full">BD</span>
            </h1>
            <p className="text-[11px] text-stone-500 hidden sm:block">Miniature Bookshelves & Gift Hub</p>
          </div>
        </div>

        {/* Navigation Links */}
        <nav className="hidden md:flex items-center gap-1 bg-stone-100 p-1 rounded-xl border border-stone-200 text-xs font-semibold">
          {currentUser.role === 'buyer' && (
            <>
              <button onClick={() => setBuyerTab('catalog')} className={`px-3.5 py-1.5 rounded-lg transition-all ${buyerTab === 'catalog' ? 'bg-white text-[#022448] shadow-sm' : 'text-stone-600'}`}>Catalog</button>
              <button onClick={() => setBuyerTab('cart')} className={`px-3.5 py-1.5 rounded-lg transition-all ${buyerTab === 'cart' ? 'bg-white text-[#022448] shadow-sm' : 'text-stone-600'}`}>Add to Cart ({cart.length})</button>
              <button onClick={() => setBuyerTab('orders')} className={`px-3.5 py-1.5 rounded-lg transition-all ${buyerTab === 'orders' ? 'bg-white text-[#022448] shadow-sm' : 'text-stone-600'}`}>My Orders</button>
              <button onClick={() => setBuyerTab('tracking')} className={`px-3.5 py-1.5 rounded-lg transition-all ${buyerTab === 'tracking' ? 'bg-white text-[#022448] shadow-sm' : 'text-stone-600'}`}>Order Tracking</button>
              <button onClick={() => setBuyerTab('wallet')} className={`px-3.5 py-1.5 rounded-lg transition-all ${buyerTab === 'wallet' ? 'bg-white text-[#022448] shadow-sm' : 'text-stone-600'}`}>Wallet</button>
            </>
          )}

          {currentUser.role === 'seller' && (
            <>
              <button onClick={() => setSellerTab('catalog')} className={`px-3.5 py-1.5 rounded-lg transition-all ${sellerTab === 'catalog' ? 'bg-white text-[#022448] shadow-sm' : 'text-stone-600'}`}>Catalog</button>
              <button onClick={() => setSellerTab('sell-item')} className={`px-3.5 py-1.5 rounded-lg transition-all ${sellerTab === 'sell-item' ? 'bg-white text-[#022448] shadow-sm' : 'text-stone-600'}`}>Sell an item</button>
              <button onClick={() => setSellerTab('orders')} className={`px-3.5 py-1.5 rounded-lg transition-all ${sellerTab === 'orders' ? 'bg-white text-[#022448] shadow-sm' : 'text-stone-600'}`}>My Orders</button>
              <button onClick={() => setSellerTab('wallet')} className={`px-3.5 py-1.5 rounded-lg transition-all ${sellerTab === 'wallet' ? 'bg-white text-[#022448] shadow-sm' : 'text-stone-600'}`}>Wallet</button>
              <button onClick={() => setSellerTab('profile')} className={`px-3.5 py-1.5 rounded-lg transition-all ${sellerTab === 'profile' ? 'bg-white text-[#022448] shadow-sm' : 'text-stone-600'}`}>Profile</button>
              <button onClick={() => setSellerTab('cart')} className={`px-3.5 py-1.5 rounded-lg transition-all flex items-center gap-1 ${sellerTab === 'cart' ? 'bg-white text-[#022448] shadow-sm' : 'text-stone-600'}`}><ShoppingCart className="w-3.5 h-3.5" /> Add to Cart ({cart.length})</button>
            </>
          )}

          {currentUser.role === 'admin' && (
            <>
              <button onClick={() => setAdminTab('catalog')} className={`px-3.5 py-1.5 rounded-lg transition-all ${adminTab === 'catalog' ? 'bg-white text-[#022448] shadow-sm' : 'text-stone-600'}`}>Products</button>
              <button onClick={() => setAdminTab('queue')} className={`px-3.5 py-1.5 rounded-lg transition-all ${adminTab === 'queue' ? 'bg-white text-[#022448] shadow-sm' : 'text-stone-600'}`}>Crafting Queue</button>
              <button onClick={() => setAdminTab('orders')} className={`px-3.5 py-1.5 rounded-lg transition-all ${adminTab === 'orders' ? 'bg-white text-[#022448] shadow-sm' : 'text-stone-600'}`}>All Orders</button>
              <button onClick={() => setAdminTab('resellers')} className={`px-3.5 py-1.5 rounded-lg transition-all ${adminTab === 'resellers' ? 'bg-white text-[#022448] shadow-sm' : 'text-stone-600'}`}>Reseller Applications</button>
              <button onClick={() => setAdminTab('payouts')} className={`px-3.5 py-1.5 rounded-lg transition-all ${adminTab === 'payouts' ? 'bg-white text-[#022448] shadow-sm' : 'text-stone-600'}`}>Payouts</button>
              <button onClick={() => setAdminTab('settings')} className={`px-3.5 py-1.5 rounded-lg transition-all ${adminTab === 'settings' ? 'bg-white text-[#022448] shadow-sm' : 'text-stone-600'}`}>Site Settings</button>
            </>
          )}
        </nav>

        {/* User Profile & Log Out */}
        <div className="flex items-center gap-3">
          <div className="text-right hidden sm:block">
            <span className="text-xs font-bold text-stone-900 block">{currentUser.name}</span>
            <span className="text-[10px] text-stone-500 uppercase tracking-wide font-semibold">
              {currentUser.role} {currentUser.approvalStatus === 'pending' ? '(Pending)' : ''}
            </span>
          </div>
          <button
            onClick={() => {
              setCurrentUser(null);
              showToast('Logged out successfully.');
            }}
            className="p-2 rounded-xl bg-stone-100 hover:bg-rose-50 hover:text-rose-600 text-stone-600 transition-colors"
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
              <div className="bg-blue-50 border border-blue-200 text-blue-900 p-4 rounded-2xl flex items-center justify-between text-sm font-medium">
                <span>Please complete your seller profile (Shop Name, Phone, Address, Payout) to fully activate selling.</span>
                <button
                  onClick={() => setSellerTab('profile')}
                  className="px-4 py-1.5 bg-blue-600 text-white rounded-xl text-xs font-bold shadow-sm"
                >
                  Complete Profile
                </button>
              </div>
            )}
          </>
        )}

        {/* ========================================================== */}
        {/* BUYER VIEW                                                 */}
        {/* ========================================================== */}
        {currentUser.role === 'buyer' && (
          <div>
            {buyerTab === 'catalog' && (
              <div className="space-y-6">
                <div className="rounded-3xl bg-gradient-to-r from-[#022448] to-stone-900 text-white p-6 sm:p-10 shadow-xl space-y-3">
                  <span className="text-[11px] uppercase tracking-widest bg-amber-500/20 text-amber-300 font-bold px-3 py-1 rounded-full border border-amber-500/30">
                    {siteSettings.siteName} · Handcrafted in Bangladesh
                  </span>
                  <h2 className="text-2xl sm:text-4xl font-extrabold tracking-tight">
                    Miniature Bookshelves & Custom Gift Collection
                  </h2>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {products.map(product => (
                    <div
                      key={product.id}
                      className="bg-white rounded-2xl border border-stone-200 overflow-hidden shadow-sm hover:shadow-md transition-all flex flex-col justify-between"
                    >
                      <div>
                        <div
                          onClick={() => setSelectedProduct(product)}
                          className="relative aspect-4/3 bg-stone-100 overflow-hidden cursor-pointer"
                        >
                          <img src={product.image} alt={product.name} className="w-full h-full object-cover hover:scale-105 transition-transform" referrerPolicy="no-referrer" />
                        </div>
                        <div className="p-5 space-y-2">
                          <div className="text-xs text-stone-500">{product.category}</div>
                          <h3
                            onClick={() => setSelectedProduct(product)}
                            className="font-bold text-stone-900 text-base cursor-pointer hover:text-[#022448] transition-colors"
                          >
                            {product.name}
                          </h3>
                          <div className="flex items-center justify-between pt-2">
                            <span className="text-lg font-black text-[#022448] font-mono">৳{product.mrp}</span>
                            <span className="text-xs font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-lg">
                              {product.stockStatus}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="p-5 pt-0 flex gap-2">
                        <button
                          onClick={() => setSelectedProduct(product)}
                          className="flex-1 py-2.5 bg-[#022448] hover:bg-[#021c38] text-white font-semibold text-xs rounded-xl shadow-sm transition-all"
                        >
                          View Details & Buy
                        </button>
                        <button
                          onClick={() => showToast('💬 Chat with seller opened! Send your message.')}
                          className="py-2.5 px-3 bg-stone-100 hover:bg-stone-200 text-stone-700 rounded-xl text-xs font-semibold flex items-center gap-1"
                          title="Chat with Seller"
                        >
                          <MessageCircle className="w-4 h-4 text-[#022448]" />
                          <span>Chat</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {buyerTab === 'cart' && (
              <div className="space-y-6 max-w-3xl mx-auto">
                <h2 className="text-2xl font-bold text-[#022448]">Add to Cart</h2>
                {cart.length === 0 ? (
                  <div className="bg-white p-12 rounded-3xl border border-stone-200 text-center space-y-3 shadow-sm">
                    <ShoppingBag className="w-12 h-12 text-stone-300 mx-auto" />
                    <p className="text-stone-600 font-medium">Your cart is empty.</p>
                    <button onClick={() => setBuyerTab('catalog')} className="px-5 py-2.5 bg-[#022448] text-white rounded-xl text-xs font-semibold">
                      Explore Catalog
                    </button>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {cart.map((item, idx) => (
                      <div key={idx} className="bg-white p-4 rounded-2xl border border-stone-200 flex items-center justify-between gap-4">
                        <img src={item.product.image} alt={item.product.name} className="w-16 h-16 object-cover rounded-xl shrink-0" referrerPolicy="no-referrer" />
                        <div className="flex-1">
                          <h4 className="font-bold text-stone-900 text-sm">{item.product.name}</h4>
                          <div className="text-xs font-mono font-bold text-[#022448] mt-1">৳{item.product.mrp} × {item.quantity}</div>
                        </div>
                        <div className="flex items-center gap-2">
                          <button onClick={() => { const nc = [...cart]; if (nc[idx].quantity > 1) nc[idx].quantity--; else nc.splice(idx, 1); setCart(nc); }} className="w-8 h-8 rounded-lg bg-stone-100 font-bold">-</button>
                          <span className="font-mono font-bold">{item.quantity}</span>
                          <button onClick={() => { const nc = [...cart]; nc[idx].quantity++; setCart(nc); }} className="w-8 h-8 rounded-lg bg-stone-100 font-bold">+</button>
                          <button onClick={() => { const nc = [...cart]; nc.splice(idx, 1); setCart(nc); }} className="p-2 text-rose-600"><Trash2 className="w-4 h-4" /></button>
                        </div>
                      </div>
                    ))}

                    <div className="bg-white p-6 rounded-3xl border border-stone-200 space-y-3">
                      <div className="flex justify-between text-sm">
                        <span className="text-stone-600">Subtotal</span>
                        <span className="font-mono font-bold">৳{cartSubtotal}</span>
                      </div>
                      <div className="flex justify-between text-sm">
                        <span className="text-stone-600">Delivery Charge</span>
                        <span className="font-mono font-bold">৳{checkoutForm.deliveryZone.includes('60') ? 60 : 120}</span>
                      </div>
                      <div className="pt-3 border-t border-stone-200 flex justify-between text-base font-bold">
                        <span>Total Payable (COD)</span>
                        <span className="font-mono text-[#022448]">৳{cartSubtotal + (checkoutForm.deliveryZone.includes('60') ? 60 : 120)}</span>
                      </div>
                      <button onClick={() => setCheckoutModalOpen(true)} className="w-full py-3.5 bg-[#022448] text-white font-semibold text-sm rounded-xl shadow-md mt-4">
                        Proceed to Checkout (COD)
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {buyerTab === 'orders' && (
              <div className="space-y-6">
                <h2 className="text-2xl font-bold text-[#022448]">My Orders</h2>
                <div className="bg-white rounded-3xl border border-stone-200 overflow-hidden shadow-sm">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-stone-50 border-b border-stone-200 text-stone-500 text-[11px] uppercase tracking-wider font-semibold">
                        <th className="py-3 px-6">Order ID & Tracking</th>
                        <th className="py-3 px-6">Courier</th>
                        <th className="py-3 px-6">Total / COD</th>
                        <th className="py-3 px-6">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-stone-200 text-sm">
                      {orders.filter(o => o.userId === currentUser.id || o.customerPhone === currentUser.emailOrPhone).map(order => (
                        <tr key={order.id} onClick={() => setInspectedOrder(order)} className="hover:bg-stone-50/50 cursor-pointer">
                          <td className="py-4 px-6">
                            <span className="font-bold text-stone-900">{order.id}</span>
                            <span className="text-xs font-mono text-stone-500 block">Trk: {order.trackingId}</span>
                          </td>
                          <td className="py-4 px-6 font-semibold text-[#022448]">{order.courier}</td>
                          <td className="py-4 px-6 font-mono text-xs">
                            <span className="font-bold text-stone-900">৳{order.totalAmount}</span>
                            <span className="text-emerald-700 block">COD: ৳{order.remainingCod}</span>
                          </td>
                          <td className="py-4 px-6">
                            <span className="px-3 py-1 rounded-full text-xs font-semibold bg-amber-100 text-amber-800">{order.status}</span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {buyerTab === 'tracking' && (
              <div className="space-y-6 max-w-xl mx-auto">
                <h2 className="text-2xl font-bold text-[#022448]">Order Tracking</h2>
                <div className="bg-white p-6 rounded-3xl border border-stone-200 space-y-4 shadow-sm">
                  <label className="block text-xs font-semibold text-stone-700">Enter Tracking ID (e.g. SF-492103)</label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      placeholder="SF-492103"
                      value={trackingSearchId}
                      onChange={e => setTrackingSearchId(e.target.value)}
                      className="flex-1 px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm font-mono"
                    />
                    <button
                      onClick={() => {
                        const found = orders.find(o => o.id.toLowerCase() === trackingSearchId.trim().toLowerCase() || o.trackingId.toLowerCase() === trackingSearchId.trim().toLowerCase());
                        setSearchedOrder(found || null);
                        if (!found) showToast('❌ Order not found.');
                      }}
                      className="px-5 py-2.5 bg-[#022448] text-white rounded-xl text-xs font-semibold"
                    >
                      Track
                    </button>
                  </div>
                </div>

                {searchedOrder && (
                  <div className="bg-white p-6 rounded-3xl border border-stone-200 space-y-6 shadow-sm">
                    <div className="flex justify-between items-center border-b border-stone-200 pb-4">
                      <div>
                        <span className="text-xs text-stone-500">Order ID: <strong className="text-stone-900">{searchedOrder.id}</strong></span>
                        <h3 className="font-bold text-lg text-[#022448] font-mono">Tracking ID: {searchedOrder.trackingId}</h3>
                      </div>
                      <span className="text-xs font-semibold bg-amber-100 text-amber-900 px-3 py-1 rounded-full">
                        Courier: {searchedOrder.courier}
                      </span>
                    </div>

                    <div className="space-y-4">
                      {['Ordered', 'Packed', 'Handed Over to Courier', 'In Transit', 'Delivered'].map((step, idx) => {
                        const stages = ['Order Received', 'Crafting / Customizing', 'Quality Check & Gift Packing', 'Handed Over to Courier', 'Delivered'];
                        const currentIndex = stages.indexOf(searchedOrder.status);
                        const isCompleted = idx <= currentIndex;
                        return (
                          <div key={step} className="flex items-center gap-3">
                            <div className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${isCompleted ? 'bg-emerald-600 text-white' : 'bg-stone-200 text-stone-600'}`}>
                              {idx + 1}
                            </div>
                            <span className={`text-sm font-medium ${isCompleted ? 'text-stone-900 font-bold' : 'text-stone-400'}`}>{step}</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}

            {buyerTab === 'wallet' && (
              <div className="space-y-6 max-w-xl mx-auto">
                <h2 className="text-2xl font-bold text-[#022448]">Wallet</h2>
                <div className="bg-gradient-to-br from-[#022448] to-stone-900 text-white p-8 rounded-3xl shadow-xl space-y-2">
                  <span className="text-xs uppercase tracking-wider text-amber-300 font-semibold">Account Credits / Cashback</span>
                  <div className="text-4xl font-black font-mono">৳0</div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ========================================================== */}
        {/* SELLER VIEW                                                */}
        {/* ========================================================== */}
        {currentUser.role === 'seller' && (
          <div>
            {sellerTab === 'catalog' && (
              <div className="space-y-6">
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
                            View Details & Buy
                          </button>
                          <button
                            onClick={() => {
                              navigator.clipboard.writeText(product.caption);
                              showToast(`📋 Caption copied!`);
                            }}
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
                      const priceNum = Number(sellPrice);

                      const newProd: Product = {
                        id: `prod-${Date.now()}`,
                        name: sellTitle,
                        category: 'Miniature Bookshelves',
                        occasion: 'Birthday',
                        resellerPrice: Math.round(priceNum * 0.7),
                        mrp: priceNum,
                        craftingTime: '2-3 Days Crafting',
                        stockStatus: 'In Stock',
                        themes: ['Standard Wood'],
                        image: 'https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?auto=format&fit=crop&q=80&w=800',
                        caption: selectedCaption || sellDetails,
                        faq: 'Q: Delivery?\nA: 3 days.',
                        description: sellDetails
                      };

                      setProducts([newProd, ...products]);
                      showToast('🎉 New item successfully published!');
                      setSellerTab('catalog');
                    }} className="space-y-4">
                      <div>
                        <label className="block text-xs font-semibold text-stone-700 mb-1">Product Title</label>
                        <input
                          type="text"
                          required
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

            {sellerTab === 'orders' && (
              <div className="space-y-6">
                <div className="flex justify-between items-center">
                  <h2 className="text-2xl font-bold text-[#022448]">My Orders</h2>
                  <button
                    onClick={() => {
                      const sampleOrder: Order = {
                        id: `ORD-${Math.floor(1000 + Math.random() * 9000)}`,
                        trackingId: `SF-${Math.floor(100000 + Math.random() * 900000)}`,
                        courier: 'Steadfast',
                        items: [{ productName: 'Miniature Reading Corner Shelf', quantity: 1, theme: 'Warm Wood', price: 1850 }],
                        customerName: 'Test Buyer',
                        customerPhone: '01700000000',
                        customerAddress: 'Banani, Dhaka',
                        deliveryZone: 'Inside Dhaka (৳60)',
                        deliveryCost: 60,
                        subtotal: 1850,
                        advancePaid: 0,
                        totalAmount: 1910,
                        remainingCod: 1910,
                        resellerProfit: 555,
                        status: 'Order Received',
                        date: new Date().toISOString().split('T')[0],
                        userId: currentUser.id,
                        userName: currentUser.name,
                        userRole: 'seller'
                      };
                      setOrders([sampleOrder, ...orders]);
                      showToast('➕ New test order placed for verification.');
                    }}
                    className="px-3.5 py-2 bg-stone-100 hover:bg-stone-200 rounded-xl text-xs font-semibold"
                  >
                    + Place Test Order
                  </button>
                </div>
                <div className="bg-white rounded-3xl border border-stone-200 overflow-hidden shadow-sm">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-stone-50 border-b border-stone-200 text-stone-500 text-[11px] uppercase tracking-wider font-semibold">
                        <th className="py-3 px-6">Order ID & Courier</th>
                        <th className="py-3 px-6">Customer</th>
                        <th className="py-3 px-6">Profit / COD</th>
                        <th className="py-3 px-6">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-stone-200 text-sm">
                      {orders.filter(o => o.userId === currentUser.id).map(order => (
                        <tr key={order.id} onClick={() => setInspectedOrder(order)} className="hover:bg-stone-50/50 cursor-pointer">
                          <td className="py-4 px-6">
                            <span className="font-bold text-stone-900">{order.id}</span>
                            <span className="text-xs text-[#022448] block font-semibold">{order.courier} ({order.trackingId})</span>
                          </td>
                          <td className="py-4 px-6">
                            <span className="font-semibold text-stone-900">{order.customerName}</span>
                            <span className="text-xs text-stone-500 block">{order.customerPhone}</span>
                          </td>
                          <td className="py-4 px-6 font-mono text-xs">
                            <span className="text-emerald-700 font-bold block">Profit: ৳{order.resellerProfit}</span>
                            <span className="text-stone-600 block">COD: ৳{order.remainingCod}</span>
                          </td>
                          <td className="py-4 px-6">
                            <span className="px-3 py-1 rounded-full text-xs font-semibold bg-amber-100 text-amber-800">{order.status}</span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {sellerTab === 'wallet' && (
              <div className="space-y-6 max-w-xl mx-auto">
                <h2 className="text-2xl font-bold text-[#022448]">Wallet</h2>
                <div className="grid grid-cols-2 gap-4">
                  <div className="bg-gradient-to-br from-[#022448] to-stone-900 text-white p-6 rounded-3xl shadow-lg">
                    <span className="text-xs uppercase tracking-wider text-amber-300 font-semibold block mb-1">Available Balance</span>
                    <div className="text-3xl font-black font-mono">৳{currentUser.availableBalance}</div>
                  </div>
                  <div className="bg-white border border-stone-200 p-6 rounded-3xl shadow-sm">
                    <span className="text-xs uppercase tracking-wider text-stone-500 font-semibold block mb-1">Pending Profit</span>
                    <div className="text-3xl font-black font-mono text-stone-800">৳{currentUser.pendingProfit}</div>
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
                    const accountNo = (form.elements.namedItem('accountNo') as HTMLInputElement).value;

                    if (amount > currentUser.availableBalance || currentUser.availableBalance <= 0) {
                      showToast('❌ Insufficient balance. You cannot withdraw more than your available balance.');
                      return;
                    }

                    const newWdr: WithdrawalRequest = {
                      id: `WDR-${Math.floor(400 + Math.random() * 500)}`,
                      userId: currentUser.id,
                      userName: currentUser.name,
                      amount,
                      method,
                      accountNo,
                      status: 'Pending',
                      date: new Date().toISOString().split('T')[0]
                    };

                    setWithdrawals([newWdr, ...withdrawals]);
                    const updatedUser = { ...currentUser, availableBalance: currentUser.availableBalance - amount };
                    setCurrentUser(updatedUser);
                    setUsers(users.map(u => u.id === currentUser.id ? updatedUser : u));
                    showToast(`💸 Withdrawal request of ৳${amount} submitted!`);
                    amountInput.value = '';
                  }} className="space-y-4">
                    <div>
                      <label className="block text-xs font-semibold text-stone-700 mb-1">Amount (BDT)</label>
                      <input name="amount" type="number" min="1" required defaultValue="500" className="w-full px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm font-mono" />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-semibold text-stone-700 mb-1">Method</label>
                        <select name="method" className="w-full px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm">
                          <option value="Bkash">Bkash</option>
                          <option value="Nagad">Nagad</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-stone-700 mb-1">Mobile Number</label>
                        <input name="accountNo" type="text" required defaultValue={currentUser.payoutNumber || ''} placeholder="017XXXXXXXX" className="w-full px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm font-mono" />
                      </div>
                    </div>
                    <button type="submit" className="w-full py-3 bg-[#022448] text-white font-semibold text-sm rounded-xl shadow-md">
                      Request Withdrawal
                    </button>
                  </form>
                </div>

                <div className="bg-white rounded-3xl border border-stone-200 overflow-hidden shadow-sm">
                  <div className="p-4 border-b border-stone-200 font-bold text-sm text-stone-900">Withdrawal History</div>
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
                      {withdrawals.filter(w => w.userId === currentUser.id).map(w => (
                        <tr key={w.id}>
                          <td className="py-3 px-4 font-bold">{w.id}<span className="text-[10px] text-stone-400 block">{w.date}</span></td>
                          <td className="py-3 px-4">{w.method} ({w.accountNo})</td>
                          <td className="py-3 px-4 font-mono font-bold">৳{w.amount}</td>
                          <td className="py-3 px-4"><span className={`px-2 py-0.5 rounded-full font-semibold ${w.status === 'Approved' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>{w.status}</span></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {sellerTab === 'profile' && (
              <div className="space-y-6 max-w-xl mx-auto">
                <h2 className="text-2xl font-bold text-[#022448]">Profile</h2>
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

            {sellerTab === 'cart' && (
              <div className="space-y-6 max-w-3xl mx-auto">
                <h2 className="text-2xl font-bold text-[#022448]">Add to Cart</h2>
                {cart.length === 0 ? (
                  <div className="bg-white p-12 rounded-3xl border border-stone-200 text-center space-y-3 shadow-sm">
                    <ShoppingBag className="w-12 h-12 text-stone-300 mx-auto" />
                    <p className="text-stone-600 font-medium">Your cart is empty.</p>
                    <button onClick={() => setSellerTab('catalog')} className="px-5 py-2.5 bg-[#022448] text-white rounded-xl text-xs font-semibold">
                      Explore Catalog
                    </button>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {cart.map((item, idx) => (
                      <div key={idx} className="bg-white p-4 rounded-2xl border border-stone-200 flex items-center justify-between gap-4">
                        <img src={item.product.image} alt={item.product.name} className="w-16 h-16 object-cover rounded-xl shrink-0" referrerPolicy="no-referrer" />
                        <div className="flex-1">
                          <h4 className="font-bold text-stone-900 text-sm">{item.product.name}</h4>
                          <div className="text-xs font-mono font-bold text-[#022448] mt-1">৳{item.product.mrp} × {item.quantity}</div>
                        </div>
                        <div className="flex items-center gap-2">
                          <button onClick={() => { const nc = [...cart]; if (nc[idx].quantity > 1) nc[idx].quantity--; else nc.splice(idx, 1); setCart(nc); }} className="w-8 h-8 rounded-lg bg-stone-100 font-bold">-</button>
                          <span className="font-mono font-bold">{item.quantity}</span>
                          <button onClick={() => { const nc = [...cart]; nc[idx].quantity++; setCart(nc); }} className="w-8 h-8 rounded-lg bg-stone-100 font-bold">+</button>
                          <button onClick={() => { const nc = [...cart]; nc.splice(idx, 1); setCart(nc); }} className="p-2 text-rose-600"><Trash2 className="w-4 h-4" /></button>
                        </div>
                      </div>
                    ))}

                    <div className="bg-white p-6 rounded-3xl border border-stone-200 space-y-3">
                      <div className="flex justify-between text-sm">
                        <span className="text-stone-600">Subtotal</span>
                        <span className="font-mono font-bold">৳{cartSubtotal}</span>
                      </div>
                      <div className="flex justify-between text-sm">
                        <span className="text-stone-600">Delivery Charge</span>
                        <span className="font-mono font-bold">৳{checkoutForm.deliveryZone.includes('60') ? 60 : 120}</span>
                      </div>
                      <div className="pt-3 border-t border-stone-200 flex justify-between text-base font-bold">
                        <span>Total Payable (COD)</span>
                        <span className="font-mono text-[#022448]">৳{cartSubtotal + (checkoutForm.deliveryZone.includes('60') ? 60 : 120)}</span>
                      </div>
                      <button onClick={() => setCheckoutModalOpen(true)} className="w-full py-3.5 bg-[#022448] text-white font-semibold text-sm rounded-xl shadow-md mt-4">
                        Proceed to Checkout (COD)
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* ========================================================== */}
        {/* ADMIN VIEW                                                 */}
        {/* ========================================================== */}
        {currentUser.role === 'admin' && (
          <div className="space-y-6">
            <div className="flex items-center justify-between border-b border-stone-200 pb-4">
              <div>
                <h2 className="text-xl font-bold text-[#022448]">Admin Dashboard & Control Panel</h2>
                <p className="text-xs text-stone-500">Manage products, fulfillment queue, orders, reseller applications and payouts.</p>
              </div>
              <button
                onClick={() => setAddProductModal(true)}
                className="px-4 py-2 bg-[#022448] text-white text-xs font-semibold rounded-xl flex items-center gap-1.5 shadow-sm"
              >
                <Plus className="w-4 h-4" />
                Add Product
              </button>
            </div>

            <div className="flex items-center gap-2 overflow-x-auto pb-2">
              <button onClick={() => setAdminTab('catalog')} className={`px-4 py-2 rounded-xl text-xs font-bold ${adminTab === 'catalog' ? 'bg-[#022448] text-white' : 'bg-stone-100 text-stone-700'}`}>Products ({products.length})</button>
              <button onClick={() => setAdminTab('queue')} className={`px-4 py-2 rounded-xl text-xs font-bold ${adminTab === 'queue' ? 'bg-[#022448] text-white' : 'bg-stone-100 text-stone-700'}`}>Crafting Queue</button>
              <button onClick={() => setAdminTab('orders')} className={`px-4 py-2 rounded-xl text-xs font-bold ${adminTab === 'orders' ? 'bg-[#022448] text-white' : 'bg-stone-100 text-stone-700'}`}>All Orders ({orders.length})</button>
              <button onClick={() => setAdminTab('resellers')} className={`px-4 py-2 rounded-xl text-xs font-bold ${adminTab === 'resellers' ? 'bg-[#022448] text-white' : 'bg-stone-100 text-stone-700'}`}>Reseller Applications</button>
              <button onClick={() => setAdminTab('payouts')} className={`px-4 py-2 rounded-xl text-xs font-bold ${adminTab === 'payouts' ? 'bg-[#022448] text-white' : 'bg-stone-100 text-stone-700'}`}>Payouts</button>
              <button onClick={() => setAdminTab('settings')} className={`px-4 py-2 rounded-xl text-xs font-bold ${adminTab === 'settings' ? 'bg-[#022448] text-white' : 'bg-stone-100 text-stone-700'}`}>Site Settings</button>
            </div>

            {adminTab === 'catalog' && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {products.map(product => (
                  <div key={product.id} className="bg-white rounded-2xl border border-stone-200 overflow-hidden shadow-sm flex flex-col justify-between">
                    <div>
                      <div className="relative aspect-4/3 bg-stone-100">
                        <img src={product.image} alt={product.name} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                      </div>
                      <div className="p-5 space-y-2">
                        <h3 className="font-bold text-stone-900 text-base">{product.name}</h3>
                        <div className="font-mono text-xs text-stone-600">
                          Reseller: ৳{product.resellerPrice} | MRP: ৳{product.mrp}
                        </div>
                      </div>
                    </div>
                    <div className="p-5 pt-0 flex gap-2">
                      <button onClick={() => setEditProductModal(product)} className="flex-1 py-2 bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-semibold rounded-xl flex items-center justify-center gap-1">
                        <Edit3 className="w-3.5 h-3.5" /> Edit
                      </button>
                      <button onClick={() => { setProducts(products.filter(p => p.id !== product.id)); showToast('Product deleted.'); }} className="py-2 px-3 bg-rose-50 text-rose-700 text-xs font-semibold rounded-xl">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {adminTab === 'queue' && (
              <div className="bg-white rounded-3xl border border-stone-200 overflow-hidden shadow-sm">
                <div className="p-6 border-b border-stone-200">
                  <h3 className="font-bold text-stone-900">Active Crafting & Production Queue</h3>
                </div>
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-stone-50 border-b border-stone-200 text-stone-500 text-[11px] uppercase font-semibold">
                      <th className="py-3 px-6">Order ID</th>
                      <th className="py-3 px-6">Items & Theme</th>
                      <th className="py-3 px-6">Courier</th>
                      <th className="py-3 px-6">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-200 text-sm">
                    {orders.filter(o => o && o.status !== 'Delivered' && o.status !== 'Cancelled').map(order => {
                      const itemsText = (order.items && Array.isArray(order.items))
                        ? order.items.map(i => `${i?.productName || 'Product'} (${i?.theme || 'Default'})`).join(', ')
                        : 'No items';
                      const courier = order.courier || 'Steadfast';
                      const status = order.status || 'Order Received';
                      const orderId = order.id || 'ORD';
                      return (
                      <tr key={orderId} className="hover:bg-stone-50/50">
                        <td className="py-4 px-6 font-bold text-stone-900">{orderId}</td>
                        <td className="py-4 px-6">{itemsText}</td>
                        <td className="py-4 px-6 font-semibold text-[#022448]">{courier}</td>
                        <td className="py-4 px-6">
                          <select
                            value={status}
                            onChange={(e) => {
                              const newStatus = e.target.value as Order['status'];
                              updateOrderStatus(orderId, newStatus);
                            }}
                            className="px-3 py-1 bg-stone-100 rounded-lg text-xs font-semibold"
                          >
                            <option value="Order Received">Order Received</option>
                            <option value="Crafting / Customizing">Crafting / Customizing</option>
                            <option value="Quality Check & Gift Packing">Quality Check & Gift Packing</option>
                            <option value="Handed Over to Courier">Handed Over to Courier</option>
                            <option value="Delivered">Delivered</option>
                          </select>
                        </td>
                      </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {adminTab === 'orders' && (
              <div className="bg-white rounded-3xl border border-stone-200 overflow-hidden shadow-sm">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-stone-50 border-b border-stone-200 text-stone-500 text-[11px] uppercase font-semibold">
                      <th className="py-3 px-6">Order ID & Tracking</th>
                      <th className="py-3 px-6">Customer & Address</th>
                      <th className="py-3 px-6">Total / COD</th>
                      <th className="py-3 px-6">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-200 text-sm">
                    {orders.map(order => {
                      const orderId = order?.id || 'ORD';
                      const trackingId = order?.trackingId || 'N/A';
                      const courier = order?.courier || 'Steadfast';
                      const customerName = order?.customerName || 'Customer';
                      const customerPhone = order?.customerPhone || '';
                      const totalAmount = order?.totalAmount ?? 0;
                      const remainingCod = order?.remainingCod ?? 0;
                      const status = order?.status || 'Order Received';
                      return (
                      <tr key={orderId} onClick={() => setInspectedOrder(order)} className="hover:bg-stone-50/50 cursor-pointer">
                        <td className="py-4 px-6">
                          <span className="font-bold text-stone-900">{orderId}</span>
                          <span className="text-xs text-stone-500 block font-mono">{trackingId} ({courier})</span>
                        </td>
                        <td className="py-4 px-6">
                          <span className="font-semibold text-stone-900">{customerName}</span>
                          <span className="text-xs text-stone-500 block">{customerPhone}</span>
                        </td>
                        <td className="py-4 px-6 font-mono text-xs">
                          <span className="font-bold text-stone-900">Total: ৳{totalAmount}</span>
                          <span className="text-emerald-700 block">COD: ৳{remainingCod}</span>
                        </td>
                        <td className="py-4 px-6">
                          <span className="px-3 py-1 bg-amber-100 text-amber-900 rounded-full text-xs font-semibold">{status}</span>
                        </td>
                      </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {adminTab === 'resellers' && (
              <div className="bg-white rounded-3xl border border-stone-200 overflow-hidden shadow-sm">
                <div className="p-6 border-b border-stone-200">
                  <h3 className="font-bold text-stone-900">Reseller Applications</h3>
                </div>
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-stone-50 border-b border-stone-200 text-stone-500 text-[11px] uppercase font-semibold">
                      <th className="py-3 px-6">Name & Shop</th>
                      <th className="py-3 px-6">Phone / Email</th>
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
                        <td className="py-4 px-6 text-xs text-stone-600">{res.emailOrPhone}</td>
                        <td className="py-4 px-6">
                          <span className={`px-3 py-1 rounded-full text-xs font-semibold ${
                            status === 'approved' ? 'bg-emerald-100 text-emerald-800' :
                            status === 'rejected' ? 'bg-rose-100 text-rose-800' :
                            'bg-amber-100 text-amber-800'
                          }`}>
                            {status.toUpperCase()}
                          </span>
                        </td>
                        <td className="py-4 px-6 text-right space-x-2">
                          <button
                            onClick={() => {
                              const updated = users.map(u => u.id === res.id ? { ...u, approvalStatus: 'approved' as ApprovalStatus } : u);
                              setUsers(updated);
                              showToast(`✅ Approved seller ${res.name}!`);
                            }}
                            className="px-3 py-1.5 bg-emerald-600 text-white rounded-xl text-xs font-semibold"
                          >
                            Approve
                          </button>
                          <button
                            onClick={() => {
                              const updated = users.map(u => u.id === res.id ? { ...u, approvalStatus: 'rejected' as ApprovalStatus } : u);
                              setUsers(updated);
                              showToast(`❌ Rejected seller ${res.name}.`);
                            }}
                            className="px-3 py-1.5 bg-rose-600 text-white rounded-xl text-xs font-semibold"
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
              <div className="bg-white rounded-3xl border border-stone-200 overflow-hidden shadow-sm">
                <div className="p-6 border-b border-stone-200">
                  <h3 className="font-bold text-stone-900">Payout Requests</h3>
                </div>
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-stone-50 border-b border-stone-200 text-stone-500 text-[11px] uppercase font-semibold">
                      <th className="py-3 px-6">ID & Date</th>
                      <th className="py-3 px-6">Reseller</th>
                      <th className="py-3 px-6">Method & Account</th>
                      <th className="py-3 px-6">Amount</th>
                      <th className="py-3 px-6 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-200 text-sm">
                    {withdrawals.map(wdr => (
                      <tr key={wdr.id} className="hover:bg-stone-50/50">
                        <td className="py-4 px-6">
                          <span className="font-bold text-stone-900">{wdr.id}</span>
                          <span className="text-xs text-stone-400 block">{wdr.date}</span>
                        </td>
                        <td className="py-4 px-6 font-semibold">{wdr.userName}</td>
                        <td className="py-4 px-6">{wdr.method} ({wdr.accountNo})</td>
                        <td className="py-4 px-6 font-mono font-bold">৳{wdr.amount}</td>
                        <td className="py-4 px-6 text-right">
                          {wdr.status === 'Pending' ? (
                            <button
                              onClick={() => {
                                setWithdrawals(withdrawals.map(w => w.id === wdr.id ? { ...w, status: 'Approved' } : w));
                                showToast(`Approved withdrawal ${wdr.id}`);
                              }}
                              className="px-3 py-1.5 bg-emerald-600 text-white rounded-xl text-xs font-semibold"
                            >
                              Approve
                            </button>
                          ) : (
                            <span className="text-xs text-emerald-700 font-bold">Approved</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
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
      {selectedProduct && !checkoutModalOpen && (
        <div className="fixed inset-0 z-50 bg-stone-950/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-2xl w-full p-6 sm:p-8 shadow-2xl border border-stone-200 space-y-6">
            <div className="flex justify-between items-start">
              <span className="text-xs font-bold uppercase tracking-wider bg-amber-100 text-amber-900 px-3 py-1 rounded-full">
                {selectedProduct.category}
              </span>
              <button onClick={() => setSelectedProduct(null)} className="w-8 h-8 rounded-full bg-stone-100 flex items-center justify-center">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <img src={selectedProduct.image} alt={selectedProduct.name} className="w-full aspect-4/3 object-cover rounded-2xl" referrerPolicy="no-referrer" />
              <div className="space-y-4">
                <h3 className="text-xl font-bold text-stone-900">{selectedProduct.name}</h3>
                <p className="text-sm text-stone-600 leading-relaxed">{selectedProduct.description}</p>
                <div className="text-2xl font-black text-[#022448] font-mono">৳{selectedProduct.mrp}</div>

                <div className="space-y-2 pt-2">
                  <button
                    onClick={() => {
                      handleAddToCart(selectedProduct, selectedProduct.themes[0]);
                      setSelectedProduct(null);
                    }}
                    className="w-full py-3 bg-[#022448] hover:bg-[#021c38] text-white font-semibold text-sm rounded-xl shadow-md transition-all"
                  >
                    Add to Cart
                  </button>
                  <button
                    onClick={() => {
                      setCart([{ product: selectedProduct, quantity: 1, selectedTheme: selectedProduct.themes[0] }]);
                      setSelectedProduct(null);
                      setCheckoutModalOpen(true);
                    }}
                    className="w-full py-3 bg-amber-600 hover:bg-amber-700 text-white font-semibold text-sm rounded-xl shadow-md transition-all"
                  >
                    Buy Now (COD)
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
      {inspectedOrder && (
        <div className="fixed inset-0 z-50 bg-stone-950/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 sm:p-8 shadow-2xl border border-stone-200 space-y-6">
            <div className="flex justify-between items-center border-b border-stone-200 pb-4">
              <div>
                <span className="text-xs text-stone-500">Order Tracking Details</span>
                <h3 className="font-bold text-lg text-[#022448] font-mono">{inspectedOrder.id} · {inspectedOrder.trackingId}</h3>
              </div>
              <button onClick={() => setInspectedOrder(null)} className="w-8 h-8 rounded-full bg-stone-100 flex items-center justify-center">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-4 text-xs font-mono bg-stone-50 p-4 rounded-2xl">
              <div>Courier: <strong className="text-stone-900">{inspectedOrder.courier}</strong></div>
              <div>Customer: <strong className="text-stone-900">{inspectedOrder.customerName} ({inspectedOrder.customerPhone})</strong></div>
              <div>Address: <strong className="text-stone-900">{inspectedOrder.customerAddress}</strong></div>
              <div>Total: ৳{inspectedOrder.totalAmount} | COD Due: ৳{inspectedOrder.remainingCod}</div>
            </div>

            <div className="space-y-3">
              <span className="text-xs font-bold text-stone-700 uppercase">Status Timeline</span>
              {['Ordered', 'Packed', 'Handed Over to Courier', 'In Transit', 'Delivered'].map((step, idx) => {
                const stages = ['Order Received', 'Crafting / Customizing', 'Quality Check & Gift Packing', 'Handed Over to Courier', 'Delivered'];
                const currentIndex = stages.indexOf(inspectedOrder.status);
                const isCompleted = idx <= currentIndex;
                return (
                  <div key={step} className="flex items-center gap-3">
                    <div className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${isCompleted ? 'bg-emerald-600 text-white' : 'bg-stone-200 text-stone-600'}`}>
                      {idx + 1}
                    </div>
                    <span className={`text-sm font-medium ${isCompleted ? 'text-stone-900 font-bold' : 'text-stone-400'}`}>{step}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ========================================================== */}
      {/* CHECKOUT MODAL                                             */}
      {/* ========================================================== */}
      {checkoutModalOpen && (
        <div className="fixed inset-0 z-50 bg-stone-950/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-xl w-full p-6 sm:p-8 shadow-2xl border border-stone-200 space-y-6">
            <div className="flex justify-between items-center border-b border-stone-200 pb-4">
              <h3 className="text-lg font-bold text-[#022448]">Checkout & Courier Selection</h3>
              <button onClick={() => setCheckoutModalOpen(false)} className="w-8 h-8 rounded-full bg-stone-100 flex items-center justify-center">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handlePlaceOrderFromCart} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">Customer Name</label>
                  <input
                    type="text"
                    required
                    placeholder="Tanvir Ahmed"
                    value={checkoutForm.customerName}
                    onChange={e => setCheckoutForm({ ...checkoutForm, customerName: e.target.value })}
                    className="w-full px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">Phone Number</label>
                  <input
                    type="text"
                    required
                    placeholder="017XXXXXXXX"
                    value={checkoutForm.customerPhone}
                    onChange={e => setCheckoutForm({ ...checkoutForm, customerPhone: e.target.value })}
                    className="w-full px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">Full Delivery Address</label>
                <textarea
                  required
                  rows={2}
                  placeholder="House, Road, Area, Thana, District"
                  value={checkoutForm.customerAddress}
                  onChange={e => setCheckoutForm({ ...checkoutForm, customerAddress: e.target.value })}
                  className="w-full px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">Delivery Zone</label>
                  <select
                    value={checkoutForm.deliveryZone}
                    onChange={e => setCheckoutForm({ ...checkoutForm, deliveryZone: e.target.value as any })}
                    className="w-full px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm font-medium"
                  >
                    <option value="Inside Dhaka (৳60)">Inside Dhaka (৳60)</option>
                    <option value="Outside Dhaka (৳120)">Outside Dhaka (৳120)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">Select Courier</label>
                  <select
                    value={checkoutForm.courier}
                    onChange={e => setCheckoutForm({ ...checkoutForm, courier: e.target.value as any })}
                    className="w-full px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm font-medium"
                  >
                    <option value="Steadfast">Steadfast Courier</option>
                    <option value="Pathao">Pathao Parcel</option>
                    <option value="RedX">RedX Courier</option>
                    <option value="Sundarban">Sundarban Courier</option>
                  </select>
                </div>
              </div>

              <div className="bg-stone-50 border border-stone-200 rounded-2xl p-4 space-y-2 font-mono text-xs">
                <div className="flex justify-between">
                  <span className="text-stone-600">Subtotal:</span>
                  <span className="font-bold">৳{cartSubtotal}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-stone-600">Delivery Charge:</span>
                  <span className="font-bold">+ ৳{deliveryCost}</span>
                </div>
                <div className="pt-2 border-t border-stone-300 flex justify-between text-sm font-extrabold text-[#022448]">
                  <span>Remaining COD Due:</span>
                  <span>৳{remainingCod}</span>
                </div>
              </div>

              <button
                type="submit"
                className="w-full py-3.5 bg-[#022448] hover:bg-[#021c38] text-white font-semibold text-sm rounded-xl shadow-md transition-all"
              >
                Confirm & Place Order via {checkoutForm.courier}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================== */}
      {/* ORDER CONFIRMATION MODAL                                   */}
      {/* ========================================================== */}
      {orderConfirmation && (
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
                <span className="text-stone-500">Remaining COD Due:</span>
                <span className="font-bold text-emerald-700 text-sm">৳{orderConfirmation.remainingCod}</span>
              </div>
            </div>

            <button
              onClick={() => setOrderConfirmation(null)}
              className="w-full py-3 bg-[#022448] text-white font-semibold text-sm rounded-xl shadow-md"
            >
              Back to Dashboard
            </button>
          </div>
        </div>
      )}

    </div>
  );
}
