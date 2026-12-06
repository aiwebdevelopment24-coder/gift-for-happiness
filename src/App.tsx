/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  Calculator,
  ClipboardList,
  Clock,
  Copy,
  Edit3,
  ExternalLink,
  Eye,
  EyeOff,
  LogOut,
  Menu,
  MessageCircle,
  Package,
  Plus,
  RefreshCw,
  Search,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Store,
  Trash2,
  Truck,
  User,
  Users,
  Wallet,
  X
} from 'lucide-react';
import { initSupabase, getSupabaseClient } from './lib/supabase';
import {
  approveWithdrawalAtomic,
  computeAdminAccounting,
  computeAdminPersonalOrderProfit,
  computeOrderProfit,
  computeOrderTotal,
  computeSellerOrderAdminCostAndProfit,
  computeSellerPendingHold,
  computeSellerTotalWithdrawn,
  createAdminPersonalOrderInDb,
  createOrderWithItemsInDb,
  createProductInDb,
  createWithdrawalInDb,
  deleteMessageForEveryoneInDb,
  deleteMessageForMeInDb,
  deleteOrderInDb,
  deleteProductInDb,
  deleteUserInDb,
  deleteWithdrawalInDb,
  editMessageInDb,
  ensureProfileAndWallet,
  ensureWalletRow,
  fetchAllAppData,
  fetchProfileById,
  fetchSitePublicConfig,
  filterCountableMessages,
  filterMessagesVisibleToUser,
  formatOrderItemsCourierNote,
  GEMINI_API_KEY_SETTINGS_KEY,
  generateUuid,
  getOrderProductNames,
  getOrderProfitOwnerId,
  getOrderStatusBadgeClass,
  getOrderTrackingInfo,
  isAdminPersonalOrder,
  isOrderAssignedToSeller,
  isSafeUrl,
  markMessagesSeenInDb,
  MIN_WITHDRAWAL_AMOUNT,
  persistOrderCourierBookingInDb,
  rejectWithdrawalInDb,
  resolveOrderFulfilmentStage,
  sendMessageInDb,
  setWalletRow,
  shortOrderCode,
  shortWithdrawalCode,
  toggleMessageReactionInDb,
  updateOrderWithWalletSync,
  updateProductInDb,
  updateProfileInDb,
  updateWithdrawalInDb,
  upsertSiteSetting,
  type LiveCourierStatusInfo
} from './lib/db';
import { splitTextWithLinks } from './lib/linkify';
import {
  analyzeTestDataDeletionImpact,
  getOrderTestReason,
  getProductTestReason,
  getUserTestReason,
  getWithdrawalTestReason,
  isAdminProfile,
  isExplicitTestOrder,
  isExplicitTestProduct,
  isExplicitTestUser,
  isExplicitTestWithdrawal,
  pruneDeletedTestIdsInDb
} from './lib/testData';
import { AdminAccountingPanel } from './components/AdminAccountingPanel';
import { AuthScreen } from './components/AuthScreen';
import { ChatPanel, type TypingParticipant } from './components/ChatPanel';
import { DailySection } from './components/DailySection';
import { HeroSection } from './components/HeroSection';
import { ImageUpload } from './components/ImageUpload';
import {
  AdjustWalletModal,
  AdminCreateOrderModal,
  ConfirmDeleteModal,
  EditOrderModal,
  EditWithdrawalModal,
  OrderInspectionModal,
  ProductDetailsModal,
  ProductEditorModal
} from './components/Modals';
import {
  ADMIN_EMAIL,
  DEFAULT_COURIERS,
  DEFAULT_SITE_CONTENT,
  DEFAULT_SITE_SETTINGS,
  EMPTY_TEST_DATA_REGISTRY,
  ORDER_STATUSES,
  type CourierOption,
  type MessageReplyQuote,
  type MessageRow,
  type Order,
  type OrderStatus,
  type Product,
  type Profile,
  type SiteContent,
  type SiteSettings,
  type TestDataRegistry,
  type WalletRow,
  type WithdrawalRequest
} from './types';

type SellerTab = 'catalog' | 'order-entry' | 'orders' | 'wallet' | 'messages' | 'profile';
type AdminTab =
  | 'accounting'
  | 'catalog'
  | 'couriers'
  | 'orders'
  | 'admin-booking'
  | 'resellers'
  | 'payouts'
  | 'users'
  | 'messages'
  | 'content'
  | 'settings';

function mapSignInAuthError(rawMessage: string | undefined | null): string {
  const msg = String(rawMessage || '').trim();
  const lower = msg.toLowerCase();
  if (lower.includes('email not confirmed')) {
    return 'Your email is not confirmed yet. Please check your inbox for the confirmation link, or ask the admin to confirm your account.';
  }
  if (lower.includes('invalid login credentials')) {
    return 'Incorrect email or password. Please check your details and try again.';
  }
  return msg || 'Sign in failed. Please check your email and password.';
}

type CourierFieldSpec =
  | { mode: 'manual'; note: string }
  | { mode: 'single'; primaryLabel: string; primaryPlaceholder: string }
  | {
      mode: 'dual';
      primaryLabel: string;
      primaryPlaceholder: string;
      secondaryLabel: string;
      secondaryPlaceholder: string;
    };

const SAVED_KEY_MASK = '••••••••••••';

function getCourierCredentialSpec(courierName: string): CourierFieldSpec {
  const lower = (courierName || '').toLowerCase();
  if (lower.includes('sundarban')) {
    return {
      mode: 'manual',
      note: 'Manual only — no API available for Sundarban. Update order status manually.'
    };
  }
  if (lower.includes('redx')) {
    return {
      mode: 'single',
      primaryLabel: 'Access Token',
      primaryPlaceholder: 'Enter RedX Access Token'
    };
  }
  if (lower.includes('pathao')) {
    return {
      mode: 'dual',
      primaryLabel: 'Client ID',
      primaryPlaceholder: 'Enter Pathao Client ID',
      secondaryLabel: 'Client Secret',
      secondaryPlaceholder: 'Enter Pathao Client Secret'
    };
  }
  if (lower.includes('steadfast')) {
    return {
      mode: 'dual',
      primaryLabel: 'API Key',
      primaryPlaceholder: 'Enter Steadfast API Key',
      secondaryLabel: 'Secret Key',
      secondaryPlaceholder: 'Enter Steadfast Secret Key'
    };
  }
  return {
    mode: 'dual',
    primaryLabel: 'API Key',
    primaryPlaceholder: `Enter ${courierName} API Key`,
    secondaryLabel: 'Secret Key (Optional)',
    secondaryPlaceholder: `Enter ${courierName} Secret Key`
  };
}

function compressImageForAi(file: File): Promise<{ dataUrl: string; mimeType: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the selected image file.'));
    reader.onload = () => {
      const rawDataUrl = String(reader.result || '');
      if (!rawDataUrl.startsWith('data:image/')) {
        reject(new Error('Please upload a valid image file.'));
        return;
      }
      const img = new Image();
      img.onerror = () => {
        resolve({ dataUrl: rawDataUrl, mimeType: file.type || 'image/jpeg' });
      };
      img.onload = () => {
        try {
          const maxDim = 1280;
          let { width, height } = img;
          if (width > maxDim || height > maxDim) {
            const ratio = Math.min(maxDim / width, maxDim / height);
            width = Math.max(1, Math.round(width * ratio));
            height = Math.max(1, Math.round(height * ratio));
          }
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve({ dataUrl: rawDataUrl, mimeType: file.type || 'image/jpeg' });
            return;
          }
          ctx.drawImage(img, 0, 0, width, height);
          const compressed = canvas.toDataURL('image/jpeg', 0.82);
          resolve({ dataUrl: compressed, mimeType: 'image/jpeg' });
        } catch {
          resolve({ dataUrl: rawDataUrl, mimeType: file.type || 'image/jpeg' });
        }
      };
      img.src = rawDataUrl;
    };
    reader.readAsDataURL(file);
  });
}

export default function App() {
  const [booting, setBooting] = useState(true);
  const [supabaseReady, setSupabaseReady] = useState(false);
  const [isAdminUrl, setIsAdminUrl] = useState(false);
  const [busy, setBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Authenticated profile + live Supabase state (no hardcoded demo records)
  const [currentUser, setCurrentUser] = useState<Profile | null>(null);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [wallets, setWallets] = useState<WalletRow[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [withdrawals, setWithdrawals] = useState<WithdrawalRequest[]>([]);
  const [messages, setMessages] = useState<MessageRow[]>([]);
  const [siteSettings, setSiteSettings] = useState<SiteSettings>(DEFAULT_SITE_SETTINGS);
  const [siteSettingsLoaded, setSiteSettingsLoaded] = useState(false);
  const [siteContent, setSiteContent] = useState<SiteContent>(DEFAULT_SITE_CONTENT);
  const [couriers, setCouriers] = useState<CourierOption[]>(DEFAULT_COURIERS);
  const [testDataRegistry, setTestDataRegistry] = useState<TestDataRegistry>(EMPTY_TEST_DATA_REGISTRY);

  // Navigation
  const [sellerTab, setSellerTab] = useState<SellerTab>('catalog');
  const [adminTab, setAdminTab] = useState<AdminTab>('catalog');
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const authFlowBusyRef = useRef(false);

  // Chat context & realtime typing state
  const [chatPartnerId, setChatPartnerId] = useState<string | null>(null);
  const [chatProductId, setChatProductId] = useState<string | null>(null);
  const [chatOrderId, setChatOrderId] = useState<string | null>(null);
  const [typingByChannel, setTypingByChannel] = useState<Record<string, TypingParticipant[]>>({});
  const chatRealtimeRef = useRef<any>(null);

  // Catalog filters
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');

  // Seller: Manual Order form (multi-select products + essential fields)
  const [selectedOrderItems, setSelectedOrderItems] = useState<
    Record<string, { qty: string; sellingPrice: string }>
  >({});
  const [orderCustomerName, setOrderCustomerName] = useState('');
  const [orderCustomerPhone, setOrderCustomerPhone] = useState('');
  const [orderCustomerAddress, setOrderCustomerAddress] = useState('');
  const [orderZone, setOrderZone] = useState<'inside' | 'outside' | 'free'>('inside');
  const [orderAdvancePaid, setOrderAdvancePaid] = useState('0');
  const [orderCodZeroMode, setOrderCodZeroMode] = useState(false);
  const savedOrderAdvanceRef = useRef('0');

  // Seller: Wallet Withdrawal form
  const [wdrMethod, setWdrMethod] = useState<'bKash' | 'Nagad'>('bKash');
  const [wdrNumber, setWdrNumber] = useState('');
  const [wdrAmount, setWdrAmount] = useState('');

  // Seller: Profile form
  const [profileName, setProfileName] = useState('');
  const [profileShopName, setProfileShopName] = useState('');
  const [profilePhone, setProfilePhone] = useState('');
  const [profileAddress, setProfileAddress] = useState('');
  const [profilePayoutMethod, setProfilePayoutMethod] = useState<'bKash' | 'Nagad'>('bKash');
  const [profilePayoutNumber, setProfilePayoutNumber] = useState('');

  // Admin: Couriers form
  const [newCourierName, setNewCourierName] = useState('');
  const [newCourierPrefix, setNewCourierPrefix] = useState('');
  const [showApiKeys, setShowApiKeys] = useState<Record<string, boolean>>({});
  const [courierCredDrafts, setCourierCredDrafts] = useState<
    Record<string, { apiKey?: string; secretKey?: string }>
  >({});
  const [checkingSteadfastBalance, setCheckingSteadfastBalance] = useState(false);
  const [steadfastBalances, setSteadfastBalances] = useState<Record<string, string>>({});
  const [bookingOrderId, setBookingOrderId] = useState<string | null>(null);
  const [bookingErrors, setBookingErrors] = useState<Record<string, string>>({});

  // Admin: Separate Admin Courier Booking (no catalog needed)
  const [adminBookingItems, setAdminBookingItems] = useState<Array<{ name: string; qty: string }>>([
    { name: '', qty: '1' }
  ]);
  const [adminBookingSellerCost, setAdminBookingSellerCost] = useState('');
  const [adminBookingSellingPrice, setAdminBookingSellingPrice] = useState('');
  const [adminBookingAdvancePaid, setAdminBookingAdvancePaid] = useState('');
  const [adminBookingZone, setAdminBookingZone] = useState<'inside' | 'outside' | 'free'>('inside');
  const [adminBookingCourier, setAdminBookingCourier] = useState('Steadfast');
  const [adminBookingCustomerName, setAdminBookingCustomerName] = useState('');
  const [adminBookingCustomerPhone, setAdminBookingCustomerPhone] = useState('');
  const [adminBookingCustomerAddress, setAdminBookingCustomerAddress] = useState('');
  const [adminBookingNote, setAdminBookingNote] = useState('');

  // Admin: AI Autofill for Admin Courier Booking + Gemini Key visibility in Site Settings
  const [aiBookingText, setAiBookingText] = useState('');
  const [aiBookingPhotoDataUrl, setAiBookingPhotoDataUrl] = useState('');
  const [aiBookingPhotoMime, setAiBookingPhotoMime] = useState('image/jpeg');
  const [aiBookingLoading, setAiBookingLoading] = useState(false);
  const [aiBookingError, setAiBookingError] = useState<string | null>(null);
  const [aiBookingAutofilled, setAiBookingAutofilled] = useState(false);
  const [showGeminiApiKey, setShowGeminiApiKey] = useState(false);

  // Admin: Catalogs / Categories one-by-one manager
  const [newCatalogName, setNewCatalogName] = useState('');
  const [editingCatalogIndex, setEditingCatalogIndex] = useState<number | null>(null);
  const [editingCatalogValue, setEditingCatalogValue] = useState('');
  const [adminCatalogFilter, setAdminCatalogFilter] = useState('All');

  // Modals
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [inspectedOrder, setInspectedOrder] = useState<Order | null>(null);
  const [addProductModalOpen, setAddProductModalOpen] = useState(false);
  const [editProductModal, setEditProductModal] = useState<Product | null>(null);
  const [createOrderModalOpen, setCreateOrderModalOpen] = useState(false);
  const [editOrderModal, setEditOrderModal] = useState<Order | null>(null);
  const [deletionRequestedOrders, setDeletionRequestedOrders] = useState<Record<string, boolean>>({});
  const [requestingDeleteOrderId, setRequestingDeleteOrderId] = useState<string | null>(null);
  const [adjustWalletProfile, setAdjustWalletProfile] = useState<Profile | null>(null);
  const [editWithdrawalModal, setEditWithdrawalModal] = useState<WithdrawalRequest | null>(null);
  const [pendingDelete, setPendingDelete] = useState<
    | { kind: 'user'; profile: Profile; testOnly?: boolean }
    | { kind: 'withdrawal'; withdrawal: WithdrawalRequest; testOnly?: boolean }
    | { kind: 'order'; order: Order; testOnly?: boolean }
    | { kind: 'product'; product: Product; testOnly?: boolean }
    | null
  >(null);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3500);
  }, []);

  const copyToClipboard = useCallback(
    async (text: string) => {
      try {
        if (navigator.clipboard && window.isSecureContext) {
          await navigator.clipboard.writeText(text);
          showToast('Copied to clipboard.');
          return;
        }
      } catch {
        // Fallback below
      }
      try {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
        showToast('Copied to clipboard.');
      } catch {
        showToast('Copy not supported in this browser.');
      }
    },
    [showToast]
  );

  const closeAllModals = useCallback(() => {
    setSelectedProduct(null);
    setInspectedOrder(null);
    setAddProductModalOpen(false);
    setEditProductModal(null);
    setCreateOrderModalOpen(false);
    setEditOrderModal(null);
    setAdjustWalletProfile(null);
    setEditWithdrawalModal(null);
  }, []);

  const syncProfileForm = useCallback((p: Profile) => {
    setProfileName(p.name || '');
    setProfileShopName(p.shop_name || '');
    setProfilePhone(p.phone || '');
    setProfileAddress(p.address || '');
    setProfilePayoutMethod(p.payout_method === 'Nagad' ? 'Nagad' : 'bKash');
    setProfilePayoutNumber(p.payout_number || p.phone || '');
    setWdrMethod(p.payout_method === 'Nagad' ? 'Nagad' : 'bKash');
    setWdrNumber(p.payout_number || p.phone || '');
  }, []);

  const refreshAllData = useCallback(
    async (activeUserId?: string) => {
      const client = getSupabaseClient();
      if (!client) return;
      const targetId = activeUserId || currentUser?.id || null;
      const data = await fetchAllAppData(client, { viewerUserId: targetId });
      setProfiles(data.profiles);
      setWallets(data.wallets);
      setProducts(data.products);
      setOrders(data.orders);
      setWithdrawals(data.withdrawals);
      setMessages(data.messages);
      setSiteSettings(data.siteSettings);
      setSiteSettingsLoaded(true);
      setSiteContent(data.siteContent);
      setCouriers(data.couriers);
      setTestDataRegistry(data.testDataRegistry);

      setSelectedOrderItems((prev) => {
        const validIds = new Set(data.products.map((p) => p.id));
        const next: Record<string, { qty: string; sellingPrice: string }> = {};
        let changed = false;
        for (const [pid, draft] of Object.entries(prev)) {
          if (validIds.has(pid)) {
            next[pid] = draft;
          } else {
            changed = true;
          }
        }
        return changed ? next : prev;
      });

      if (targetId) {
        const freshProfile = data.profiles.find((p) => p.id === targetId);
        if (freshProfile) {
          setCurrentUser(freshProfile);
          syncProfileForm(freshProfile);
        }
      }
    },
    [currentUser?.id, syncProfileForm]
  );

  // Sync page title, description, OG/Twitter tags & favicons only after live siteSettings loads
  useEffect(() => {
    if (!siteSettingsLoaded) return;
    const siteName = (siteSettings.siteName || '').trim() || 'Gift For Happiness';
    const tagline = (siteSettings.tagline || '').trim();
    const siteDescription = (siteSettings.siteDescription || '').trim();
    const effectiveDescription = siteDescription || tagline;

    document.title = tagline ? `${siteName} — ${tagline}` : siteName;

    const upsertMeta = (attr: 'name' | 'property', key: string, content: string) => {
      let tag = document.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
      if (!tag) {
        tag = document.createElement('meta');
        tag.setAttribute(attr, key);
        document.head.appendChild(tag);
      }
      tag.setAttribute('content', content);
    };

    const rawLogo = (siteSettings.logoUrl || '').trim();
    const safeLogo = rawLogo && isSafeUrl(rawLogo) ? rawLogo : '';
    const origin = window.location.origin;
    const ogImageUrl = !safeLogo
      ? `${origin}/favicon.svg?v=3`
      : safeLogo.startsWith('data:image/')
        ? `${origin}/api/site-logo`
        : new URL(safeLogo, origin).href;

    upsertMeta('name', 'description', effectiveDescription);
    upsertMeta('property', 'og:title', siteName);
    upsertMeta('property', 'og:description', effectiveDescription);
    upsertMeta('property', 'og:image', ogImageUrl);
    upsertMeta('property', 'og:url', window.location.href);
    upsertMeta('property', 'og:type', 'website');
    upsertMeta('name', 'twitter:card', 'summary_large_image');
    upsertMeta('name', 'twitter:title', siteName);
    upsertMeta('name', 'twitter:description', effectiveDescription);
    upsertMeta('name', 'twitter:image', ogImageUrl);

    const iconHref = safeLogo || '/favicon.svg?v=3';
    const setIcon = (rel: string) => {
      let link = document.querySelector<HTMLLinkElement>(`link[rel="${rel}"]`);
      if (!link) {
        link = document.createElement('link');
        link.rel = rel;
        document.head.appendChild(link);
      }
      const absolute = new URL(iconHref, origin).href;
      if (link.href !== absolute) link.href = iconHref;
    };
    setIcon('icon');
    setIcon('apple-touch-icon');
  }, [siteSettingsLoaded, siteSettings.siteName, siteSettings.tagline, siteSettings.siteDescription, siteSettings.logoUrl]);

  // Initial bootstrap: check ?admin=1, initialize Supabase, load site_settings + session
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('admin') === '1') {
      setIsAdminUrl(true);
    }

    let unsubscribe: (() => void) | null = null;
    let mounted = true;

    (async () => {
      try {
        const client = await initSupabase();
        if (!mounted) return;
        if (!client) {
          setSupabaseReady(false);
          setBooting(false);
          return;
        }
        setSupabaseReady(true);

        // Load site_settings first so branding displays on auth screen
        try {
          const publicCfg = await fetchSitePublicConfig(client);
          if (mounted) {
            setSiteSettings(publicCfg.siteSettings);
            setSiteSettingsLoaded(true);
            setSiteContent(publicCfg.siteContent);
            setCouriers(publicCfg.couriers);
            setTestDataRegistry(publicCfg.testDataRegistry);
          }
        } catch (err) {
          console.error('Failed to load site_settings:', err);
        }

        const resolveAndApplySessionProfile = async (
          authUser: { id: string; email?: string | null; user_metadata?: Record<string, any> },
          showStatusError: boolean
        ) => {
          const emailLower = String(authUser.email || '').trim().toLowerCase();
          if (emailLower === ADMIN_EMAIL.toLowerCase()) {
            const adminProfile = await ensureProfileAndWallet(client, authUser);
            if (!mounted) return;
            setCurrentUser(adminProfile);
            syncProfileForm(adminProfile);
            await refreshAllData(adminProfile.id);
            return;
          }

          // Always fetch seller profile fresh from Supabase
          const freshProfile = await fetchProfileById(client, authUser.id);
          if (!mounted) return;
          if (!freshProfile) {
            await client.auth.signOut();
            setCurrentUser(null);
            if (showStatusError) {
              setAuthError('We could not find your seller profile. Please sign up again or contact the admin.');
            }
            return;
          }
          if (freshProfile.status === 'pending') {
            await client.auth.signOut();
            setCurrentUser(null);
            if (showStatusError) {
              setAuthError('Your account is awaiting admin approval. Please wait for the admin to approve it.');
            }
            return;
          }
          if (freshProfile.status === 'rejected') {
            await client.auth.signOut();
            setCurrentUser(null);
            if (showStatusError) {
              setAuthError('Your seller application was not approved. Please contact the admin.');
            }
            return;
          }

          await ensureWalletRow(client, freshProfile.id);
          if (!mounted) return;
          setCurrentUser(freshProfile);
          syncProfileForm(freshProfile);
          await refreshAllData(freshProfile.id);
        };

        const { data: sessionData } = await client.auth.getSession();
        if (sessionData?.session?.user && mounted) {
          await resolveAndApplySessionProfile(sessionData.session.user, true);
        }

        const { data: authListener } = client.auth.onAuthStateChange(async (event, session) => {
          if (!mounted) return;
          if (authFlowBusyRef.current) return;
          if (event === 'SIGNED_OUT' || !session?.user) {
            setCurrentUser(null);
            return;
          }
          if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED') {
            try {
              await resolveAndApplySessionProfile(session.user, false);
            } catch (err) {
              console.error('Auth state sync error:', err);
            }
          }
        });
        unsubscribe = () => authListener.subscription.unsubscribe();
      } catch (err: any) {
        console.error('Supabase bootstrap error:', err);
        if (mounted) setAuthError(err?.message || 'Failed to initialize database connection.');
      } finally {
        if (mounted) setBooting(false);
      }
    })();

    return () => {
      mounted = false;
      if (unsubscribe) unsubscribe();
    };
  }, [refreshAllData, syncProfileForm]);

  // Derived live views
  const sellers = useMemo(() => profiles.filter((p) => p.role === 'seller'), [profiles]);
  const pendingSellers = useMemo(() => sellers.filter((s) => s.status === 'pending'), [sellers]);
  const isAdmin = currentUser?.role === 'admin';
  const isApprovedSeller = currentUser?.role === 'seller' && currentUser.status === 'approved';

  const currentWallet: WalletRow = useMemo(() => {
    if (!currentUser) return { user_id: '', available_balance: 0, pending_profit: 0 };
    return (
      wallets.find((w) => w.user_id === currentUser.id) || {
        user_id: currentUser.id,
        available_balance: 0,
        pending_profit: 0
      }
    );
  }, [wallets, currentUser]);

  // FIX FOR MY ORDERS BUG: show ALL orders assigned to seller via order_items -> products.seller_id OR orders.buyer_id
  const mySellerOrders = useMemo(() => {
    if (!currentUser) return [];
    return orders.filter((o) => isOrderAssignedToSeller(o, currentUser.id, products));
  }, [orders, currentUser, products]);

  // Admin: Separate personal courier bookings (excluded from seller orders, wallets & payouts)
  const adminPersonalOrders = useMemo(
    () => orders.filter((o) => isAdminPersonalOrder(o)),
    [orders]
  );

  const adminPersonalTotals = useMemo(() => {
    let activeCount = 0;
    let totalSelling = 0;
    let totalSellerCost = 0;
    let totalCod = 0;
    let totalAdminProfit = 0;
    for (const o of adminPersonalOrders) {
      if (o.status === 'Cancelled' || o.status === 'Returned') continue;
      activeCount += 1;
      const selling = Math.max(0, Number(o.adminPersonalMeta?.sellingPrice ?? o.subtotal) || 0);
      const cost = Math.max(0, Number(o.adminPersonalMeta?.sellerCost) || 0);
      totalSelling += selling;
      totalSellerCost += cost;
      totalCod += computeOrderTotal(o);
      totalAdminProfit += Math.max(0, selling - cost);
    }
    return {
      totalBookings: adminPersonalOrders.length,
      activeCount,
      totalSelling,
      totalSellerCost,
      totalCod,
      totalAdminProfit
    };
  }, [adminPersonalOrders]);

  const adminAccounting = useMemo(
    () =>
      computeAdminAccounting({
        orders,
        products,
        withdrawals,
        wallets,
        profiles
      }),
    [orders, products, withdrawals, wallets, profiles]
  );

  const sellerOrderDraftFullTotal = useMemo(() => {
    const subtotal = products
      .filter((p) => Boolean(selectedOrderItems[p.id]))
      .reduce((sum, prod) => {
        const draft = selectedOrderItems[prod.id];
        const qty = Math.max(1, Number(draft.qty) || 1);
        const rawPrice = String(draft.sellingPrice ?? '').trim();
        const parsedPrice = rawPrice === '' ? 0 : Number(rawPrice);
        const unitPrice = Math.max(0, Number.isFinite(parsedPrice) ? parsedPrice : 0);
        return sum + unitPrice * qty;
      }, 0);
    const delivery =
      orderZone === 'free'
        ? 0
        : orderZone === 'inside'
        ? siteContent.insideDhakaCost
        : siteContent.outsideDhakaCost;
    return Math.max(0, subtotal + delivery);
  }, [products, selectedOrderItems, orderZone, siteContent.insideDhakaCost, siteContent.outsideDhakaCost]);

  useEffect(() => {
    if (orderCodZeroMode) {
      setOrderAdvancePaid(String(sellerOrderDraftFullTotal));
    }
  }, [orderCodZeroMode, sellerOrderDraftFullTotal]);

  const handleToggleSellerCodZero = () => {
    if (orderCodZeroMode) {
      setOrderCodZeroMode(false);
      setOrderAdvancePaid(savedOrderAdvanceRef.current);
    } else {
      savedOrderAdvanceRef.current = orderAdvancePaid;
      setOrderCodZeroMode(true);
      setOrderAdvancePaid(String(sellerOrderDraftFullTotal));
    }
  };

  const myWithdrawals = useMemo(() => {
    if (!currentUser) return [];
    return withdrawals.filter((w) => w.user_id === currentUser.id);
  }, [withdrawals, currentUser]);

  const myPendingHold = useMemo(
    () => (currentUser ? computeSellerPendingHold(currentUser.id, withdrawals) : 0),
    [currentUser, withdrawals]
  );

  const myTotalWithdrawn = useMemo(
    () => (currentUser ? computeSellerTotalWithdrawn(currentUser.id, withdrawals) : 0),
    [currentUser, withdrawals]
  );

  const myWithdrawableBalance = Math.max(0, currentWallet.available_balance - myPendingHold);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((p) => {
      const catOk = categoryFilter === 'All' || p.category === categoryFilter;
      const qOk =
        !q ||
        p.title.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q);
      return catOk && qOk;
    });
  }, [products, searchQuery, categoryFilter]);

  const visibleAdminProducts = useMemo(() => {
    if (adminCatalogFilter === 'All') return products;
    return products.filter((p) => p.category === adminCatalogFilter);
  }, [products, adminCatalogFilter]);

  const visibleMessages = useMemo(
    () => filterMessagesVisibleToUser(messages, currentUser?.id),
    [messages, currentUser?.id]
  );

  const countableMessages = useMemo(
    () => filterCountableMessages(messages, currentUser?.id),
    [messages, currentUser?.id]
  );

  const sellerVisibleMessagesCount = useMemo(() => {
    if (!currentUser) return 0;
    const approvedGroupMemberIds = new Set<string>();
    profiles.forEach((p) => {
      if (p.role === 'admin' || (p.role === 'seller' && p.status === 'approved')) {
        approvedGroupMemberIds.add(p.id);
      }
    });
    const isEligibleGroup =
      currentUser.role === 'admin' ||
      (currentUser.role === 'seller' && currentUser.status === 'approved');
    return countableMessages.filter((m) => {
      if (m.receiver_id === null) {
        return isEligibleGroup && (!m.sender_id || approvedGroupMemberIds.has(m.sender_id));
      }
      return m.sender_id === currentUser.id || m.receiver_id === currentUser.id;
    }).length;
  }, [countableMessages, currentUser, profiles]);

  // Admin: Test-purpose records (strictly auto-flagged TEST markers or registry entries)
  const testOrdersList = useMemo(
    () =>
      orders
        .map((order) => ({ order, reason: getOrderTestReason(order, testDataRegistry, profiles) }))
        .filter((item): item is { order: Order; reason: string } => Boolean(item.reason)),
    [orders, testDataRegistry, profiles]
  );

  const testWithdrawalsList = useMemo(
    () =>
      withdrawals
        .map((withdrawal) => ({
          withdrawal,
          reason: getWithdrawalTestReason(withdrawal, testDataRegistry, profiles)
        }))
        .filter((item): item is { withdrawal: WithdrawalRequest; reason: string } => Boolean(item.reason)),
    [withdrawals, testDataRegistry, profiles]
  );

  const testDataImpact = useMemo(
    () =>
      analyzeTestDataDeletionImpact({
        orders,
        profiles,
        withdrawals,
        products,
        registry: testDataRegistry,
        currentAdminId: currentUser?.id
      }),
    [orders, profiles, withdrawals, products, testDataRegistry, currentUser?.id]
  );

  
  const resolveSellerName = useCallback(
    (userId: string | null) => {
      if (!userId) return '';
      const p = profiles.find((u) => u.id === userId);
      return p ? p.name : 'Unknown Seller';
    },
    [profiles]
  );

  const resolveOrderSellerName = useCallback(
    (order: Order) => {
      if (isAdminPersonalOrder(order)) return 'Admin (Personal Booking)';
      const ownerId = getOrderProfitOwnerId(order, products, profiles);
      if (!ownerId) return 'Unassigned';
      const p = profiles.find((u) => u.id === ownerId);
      return p ? p.name : 'Unknown Seller';
    },
    [products, profiles]
  );

  // Auth handlers
  const handleSignIn = async (email: string, password: string) => {
    const client = getSupabaseClient();
    if (!client) return;
    authFlowBusyRef.current = true;
    setBusy(true);
    setAuthError(null);
    setAuthNotice(null);
    try {
      const { data, error } = await client.auth.signInWithPassword({ email, password });
      if (error) {
        setAuthError(mapSignInAuthError(error.message));
        return;
      }
      if (!data.user) {
        setAuthError('We could not find your seller profile. Please sign up again or contact the admin.');
        return;
      }

      const emailLower = String(data.user.email || email).trim().toLowerCase();
      if (emailLower === ADMIN_EMAIL.toLowerCase()) {
        const adminProfile = await ensureProfileAndWallet(client, data.user);
        setCurrentUser(adminProfile);
        syncProfileForm(adminProfile);
        await refreshAllData(adminProfile.id);
        setAdminTab('catalog');
        showToast(`Signed in as ${adminProfile.name}`);
        return;
      }

      // Always re-fetch the seller's profile fresh from Supabase (never stale cached status)
      const freshProfile = await fetchProfileById(client, data.user.id);
      if (!freshProfile) {
        await client.auth.signOut();
        setCurrentUser(null);
        setAuthError('We could not find your seller profile. Please sign up again or contact the admin.');
        return;
      }
      if (freshProfile.status === 'pending') {
        await client.auth.signOut();
        setCurrentUser(null);
        setAuthError('Your account is awaiting admin approval. Please wait for the admin to approve it.');
        return;
      }
      if (freshProfile.status === 'rejected') {
        await client.auth.signOut();
        setCurrentUser(null);
        setAuthError('Your seller application was not approved. Please contact the admin.');
        return;
      }

      await ensureWalletRow(client, freshProfile.id);
      setCurrentUser(freshProfile);
      syncProfileForm(freshProfile);
      await refreshAllData(freshProfile.id);
      setSellerTab('catalog');
      showToast(`Signed in as ${freshProfile.name}`);
    } catch (err: any) {
      setAuthError(mapSignInAuthError(err?.message));
    } finally {
      authFlowBusyRef.current = false;
      setBusy(false);
    }
  };

  const handleSellerSignUp = async (payload: {
    name: string;
    email: string;
    password: string;
    phone: string;
    shopName: string;
  }) => {
    const client = getSupabaseClient();
    if (!client) return;
    if (payload.email.toLowerCase() === ADMIN_EMAIL.toLowerCase()) {
      setAuthError('This email is reserved for Admin sign in.');
      return;
    }
    authFlowBusyRef.current = true;
    setBusy(true);
    setAuthError(null);
    setAuthNotice(null);
    try {
      const { data, error } = await client.auth.signUp({
        email: payload.email,
        password: payload.password,
        options: {
          data: {
            name: payload.name,
            phone: payload.phone,
            shop_name: payload.shopName,
            role: 'seller'
          }
        }
      });
      if (error) throw error;
      if (!data.user) throw new Error('Registration did not return a user account.');

      await ensureProfileAndWallet(client, data.user, {
        email: payload.email,
        name: payload.name,
        phone: payload.phone,
        shop_name: payload.shopName,
        payout_number: payload.phone
      });

      if (data.session) {
        await client.auth.signOut();
      }
      setCurrentUser(null);
      setAuthNotice(
        'Seller account created! Your account is awaiting admin approval. Once approved by the admin, you can sign in here.'
      );
    } catch (err: any) {
      setAuthError(err?.message || 'Could not create seller account.');
    } finally {
      authFlowBusyRef.current = false;
      setBusy(false);
    }
  };

  const handleSignOut = async () => {
    const client = getSupabaseClient();
    closeAllModals();
    setMobileDrawerOpen(false);
    if (client) {
      await client.auth.signOut();
    }
    setCurrentUser(null);
    setAuthError(null);
    setAuthNotice(null);
  };

  const toggleManualOrderProduct = useCallback((product: Product) => {
    setSelectedOrderItems((prev) => {
      if (prev[product.id]) {
        const next = { ...prev };
        delete next[product.id];
        return next;
      }
      return {
        ...prev,
        [product.id]: {
          qty: '1',
          sellingPrice: String(product.mrp)
        }
      };
    });
  }, []);

  const updateManualOrderItemQty = useCallback((productId: string, qty: string) => {
    setSelectedOrderItems((prev) => {
      const existing = prev[productId];
      if (!existing) return prev;
      return {
        ...prev,
        [productId]: { ...existing, qty }
      };
    });
  }, []);

  const updateManualOrderItemPrice = useCallback((productId: string, sellingPrice: string) => {
    setSelectedOrderItems((prev) => {
      const existing = prev[productId];
      if (!existing) return prev;
      return {
        ...prev,
        [productId]: { ...existing, sellingPrice }
      };
    });
  }, []);

  // Seller: Submit Manual Order
  const handleSellerPlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    const client = getSupabaseClient();
    if (!client || !currentUser || !isApprovedSeller) return;
    const selectedEntries = products
      .filter((p) => Boolean(selectedOrderItems[p.id]))
      .map((product) => {
        const draft = selectedOrderItems[product.id];
        const qty = Math.max(1, Number(draft.qty) || 1);
        const rawPrice = String(draft.sellingPrice ?? '').trim();
        const parsedPrice = rawPrice === '' ? Number(product.mrp) || 0 : Number(rawPrice);
        const sellingPrice = Math.max(
          0,
          Number.isFinite(parsedPrice) ? parsedPrice : Number(product.mrp) || 0
        );
        return { product, qty, sellingPrice };
      });
    if (selectedEntries.length === 0) {
      showToast('Select at least one product first.');
      return;
    }

    const deliveryCharge =
      orderZone === 'free'
        ? 0
        : orderZone === 'inside'
        ? siteContent.insideDhakaCost
        : siteContent.outsideDhakaCost;
    const advancePaid = orderCodZeroMode
      ? sellerOrderDraftFullTotal
      : Math.max(0, Number(orderAdvancePaid) || 0);

    setBusy(true);
    try {
      const selectedCourier =
        couriers.find((c) => c.id === siteSettings.defaultCourierId)?.name ||
        couriers.find((c) => c.name.toLowerCase().includes('steadfast'))?.name ||
        'Steadfast';
      const created = await createOrderWithItemsInDb(client, {
        buyer_id: currentUser.id,
        items: selectedEntries,
        deliveryCharge,
        advancePaid,
        courier: selectedCourier,
        trackingId: '',
        customerName: orderCustomerName,
        customerPhone: orderCustomerPhone,
        customerAddress: orderCustomerAddress,
        profitOwnerId: currentUser.id
      });
      const productNote = formatOrderItemsCourierNote(created, products);
      const booking = await bookOrderWithCourier(created, {
        silent: true,
        productNote
      });
      const finalOrder = booking.updatedOrder;
      setOrders((prev) => {
        const exists = prev.some((o) => o.id === finalOrder.id);
        return exists
          ? prev.map((o) => (o.id === finalOrder.id ? finalOrder : o))
          : [finalOrder, ...prev];
      });
      setSelectedOrderItems({});
      setOrderCustomerName('');
      setOrderCustomerPhone('');
      setOrderCustomerAddress('');
      setOrderZone('inside');
      setOrderAdvancePaid('0');
      setOrderCodZeroMode(false);
      savedOrderAdvanceRef.current = '0';
      setSellerTab('orders');
      setInspectedOrder(finalOrder);
      if (booking.booked) {
        showToast(
          `Order ${shortOrderCode(created.id)} created & booked with ${finalOrder.courier} (${finalOrder.tracking_id})!`
        );
      } else {
        showToast(`Order ${shortOrderCode(created.id)} saved (Not booked yet — ${booking.message})`);
      }
      await refreshAllData();
    } catch (err: any) {
      showToast(`Failed to create order: ${err?.message || 'Error'}`);
    } finally {
      setBusy(false);
    }
  };

  // Admin: AI Autofill for Admin Courier Booking (photo and/or pasted text; never auto-submits or guesses cost)
  const handleAiAutofillBooking = async () => {
    if (!isAdmin) return;
    if (!aiBookingText.trim() && !aiBookingPhotoDataUrl) {
      setAiBookingError('অনুগ্রহ করে একটি ছবি আপলোড করুন অথবা অর্ডারের মেসেজ/টেক্সট পেস্ট করুন।');
      return;
    }

    setAiBookingLoading(true);
    setAiBookingError(null);
    setAiBookingAutofilled(false);
    try {
      const res = await fetch('/api/autofill-booking', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: aiBookingText,
          imageBase64: aiBookingPhotoDataUrl || undefined,
          imageMimeType: aiBookingPhotoDataUrl ? aiBookingPhotoMime : undefined,
          apiKey: (siteSettings.geminiApiKey || '').trim() || undefined
        })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.success) {
        const msg =
          data?.message ||
          'AI could not read this input. Please check your Gemini API key in Site Settings.';
        setAiBookingError(msg);
        showToast(msg);
        return;
      }

      const f = data.fields || {};
      const extractedItems = Array.isArray(f.items)
        ? f.items
            .map((it: any) => ({
              name: String(it?.name || '').trim(),
              qty: String(Math.max(1, Number(it?.qty) || 1))
            }))
            .filter((it: { name: string; qty: string }) => Boolean(it.name))
        : [];

      setAdminBookingItems(extractedItems.length > 0 ? extractedItems : [{ name: '', qty: '1' }]);
      setAdminBookingSellingPrice(
        f.sellingPrice !== null &&
          f.sellingPrice !== undefined &&
          Number.isFinite(Number(f.sellingPrice))
          ? String(Math.max(0, Number(f.sellingPrice)))
          : ''
      );
      setAdminBookingCustomerName(typeof f.customerName === 'string' ? f.customerName : '');
      setAdminBookingCustomerPhone(typeof f.customerPhone === 'string' ? f.customerPhone : '');
      setAdminBookingCustomerAddress(typeof f.customerAddress === 'string' ? f.customerAddress : '');
      setAdminBookingNote(typeof f.note === 'string' ? f.note : '');
      if (f.deliveryZone === 'inside' || f.deliveryZone === 'outside' || f.deliveryZone === 'free') {
        setAdminBookingZone(f.deliveryZone);
      }
      setAdminBookingAdvancePaid(
        f.advancePaid !== null &&
          f.advancePaid !== undefined &&
          Number.isFinite(Number(f.advancePaid))
          ? String(Math.max(0, Number(f.advancePaid)))
          : ''
      );
      // Never guess cost — leave cost for admin to enter manually.
      setAiBookingAutofilled(true);
      showToast('AI দিয়ে পূরণ করা হয়েছে — যাচাই করে নিন');
    } catch {
      const msg = 'Could not reach the AI autofill service. Please try again.';
      setAiBookingError(msg);
      showToast(msg);
    } finally {
      setAiBookingLoading(false);
    }
  };

  // Admin: Separate Admin Courier Booking (no catalog product required; never touches seller wallets)
  const handleAdminPlacePersonalBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    const client = getSupabaseClient();
    if (!client || !currentUser || !isAdmin) return;

    const cleanItems = adminBookingItems
      .map((it) => ({
        name: it.name.trim(),
        qty: Math.max(1, Number(it.qty) || 1)
      }))
      .filter((it) => Boolean(it.name));

    if (cleanItems.length === 0) {
      showToast('Enter at least one item name and quantity.');
      return;
    }

    const deliveryCharge =
      adminBookingZone === 'free'
        ? 0
        : adminBookingZone === 'inside'
        ? siteContent.insideDhakaCost
        : siteContent.outsideDhakaCost;
    const sellerCost = Math.max(0, Number(adminBookingSellerCost) || 0);
    const sellingPrice = Math.max(0, Number(adminBookingSellingPrice) || 0);
    const advancePaid = Math.max(0, Number(adminBookingAdvancePaid) || 0);
    const selectedCourier =
      adminBookingCourier.trim() ||
      couriers.find((c) => c.id === siteSettings.defaultCourierId)?.name ||
      couriers.find((c) => c.name.toLowerCase().includes('steadfast'))?.name ||
      'Steadfast';

    setBusy(true);
    try {
      const created = await createAdminPersonalOrderInDb(client, {
        items: cleanItems,
        sellerCost,
        sellingPrice,
        deliveryCharge,
        deliveryZone: adminBookingZone,
        advancePaid,
        courier: selectedCourier,
        customerName: adminBookingCustomerName,
        customerPhone: adminBookingCustomerPhone,
        customerAddress: adminBookingCustomerAddress,
        giftNote: adminBookingNote
      });
      const booking = await bookOrderWithCourier(created, {
        silent: true,
        productNote: formatOrderItemsCourierNote(created, products)
      });
      const finalOrder = booking.updatedOrder;
      setOrders((prev) => {
        const exists = prev.some((o) => o.id === finalOrder.id);
        return exists
          ? prev.map((o) => (o.id === finalOrder.id ? finalOrder : o))
          : [finalOrder, ...prev];
      });
      setAdminBookingItems([{ name: '', qty: '1' }]);
      setAdminBookingSellerCost('');
      setAdminBookingSellingPrice('');
      setAdminBookingAdvancePaid('');
      setAdminBookingCustomerName('');
      setAdminBookingCustomerPhone('');
      setAdminBookingCustomerAddress('');
      setAdminBookingNote('');
      setAiBookingText('');
      setAiBookingPhotoDataUrl('');
      setAiBookingPhotoMime('image/jpeg');
      setAiBookingError(null);
      setAiBookingAutofilled(false);
      setInspectedOrder(finalOrder);
      if (booking.booked) {
        showToast(
          `Admin booking ${shortOrderCode(created.id)} created & booked with ${finalOrder.courier} (${finalOrder.tracking_id})!`
        );
      } else {
        showToast(`Admin booking ${shortOrderCode(created.id)} saved (Not booked yet — ${booking.message})`);
      }
      await refreshAllData();
    } catch (err: any) {
      showToast(`Failed to create admin booking: ${err?.message || 'Error'}`);
    } finally {
      setBusy(false);
    }
  };

  // Seller: Request Withdrawal
  const handleRequestWithdrawal = async (e: React.FormEvent) => {
    e.preventDefault();
    const client = getSupabaseClient();
    if (!client || !currentUser) return;
    const amount = Math.max(0, Number(wdrAmount) || 0);
    if (amount <= 0) {
      showToast('Enter a valid withdrawal amount.');
      return;
    }
    if (amount < MIN_WITHDRAWAL_AMOUNT) {
      showToast(`Minimum withdrawal is ৳${MIN_WITHDRAWAL_AMOUNT}.`);
      return;
    }
    if (amount > myWithdrawableBalance) {
      showToast(`Maximum withdrawable balance is ৳${myWithdrawableBalance}.`);
      return;
    }
    if (!wdrNumber.trim()) {
      showToast('Enter your bKash or Nagad number.');
      return;
    }

    setBusy(true);
    try {
      await createWithdrawalInDb(client, {
        user_id: currentUser.id,
        method: wdrMethod,
        number: wdrNumber.trim(),
        amount
      });
      await refreshAllData();
      setWdrAmount('');
      showToast(`Withdrawal request for ৳${amount} submitted!`);
    } catch (err: any) {
      showToast(`Withdrawal request failed: ${err?.message || 'Error'}`);
    } finally {
      setBusy(false);
    }
  };

  // Seller: Request Admin to delete an order (seller never deletes orders directly)
  const handleRequestOrderDeletion = async (order: Order) => {
    const client = getSupabaseClient();
    if (!client || !currentUser || isAdmin) return;
    if (isAdminPersonalOrder(order) || !isOrderAssignedToSeller(order, currentUser.id, products)) {
      showToast('You can only request deletion for your own orders.');
      return;
    }
    const adminProfile =
      profiles.find((p) => isAdminProfile(p)) ||
      profiles.find((p) => p.role === 'admin') ||
      null;
    setRequestingDeleteOrderId(order.id);
    try {
      const orderTotal = order.subtotal + order.delivery_charge;
      await sendMessageInDb(client, {
        sender_id: currentUser.id,
        receiver_id: adminProfile?.id || null,
        order_id: order.id,
        product_id: null,
        text: `অর্ডার ${shortOrderCode(order.id)} ডিলিট করে দিন (কাস্টমার: ${order.customerName}, মোট: ৳${orderTotal})।`
      });
      setDeletionRequestedOrders((prev) => ({ ...prev, [order.id]: true }));
      await refreshAllData();
      showToast(`অর্ডার ${shortOrderCode(order.id)} ডিলিট করার অনুরোধ অ্যাডমিনকে জানানো হয়েছে!`);
    } catch (err: any) {
      showToast(`Could not send deletion request: ${err?.message || 'Error'}`);
    } finally {
      setRequestingDeleteOrderId((prev) => (prev === order.id ? null : prev));
    }
  };

  // Seller: Save Profile
  const handleSaveMyProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const client = getSupabaseClient();
    if (!client || !currentUser) return;
    setBusy(true);
    try {
      await updateProfileInDb(client, currentUser.id, {
        name: profileName.trim() || currentUser.name,
        shop_name: profileShopName.trim(),
        phone: profilePhone.trim(),
        address: profileAddress.trim(),
        payout_method: profilePayoutMethod,
        payout_number: profilePayoutNumber.trim()
      });
      await refreshAllData();
      showToast('Profile saved to Supabase!');
    } catch (err: any) {
      showToast(`Could not save profile: ${err?.message || 'Error'}`);
    } finally {
      setBusy(false);
    }
  };

  const [liveCourierMap, setLiveCourierMap] = useState<Record<string, LiveCourierStatusInfo>>({});

  // Read-only live courier probe (populates liveCourierMap in memory without mutating DB)
  const probeOrderCourierTracking = async (order: Order): Promise<LiveCourierStatusInfo | null> => {
    const courierObj =
      couriers.find((c) => c.name.toLowerCase() === (order.courier || '').toLowerCase()) ||
      couriers.find((c) => c.name.toLowerCase().includes('steadfast'));
    const spec = getCourierCredentialSpec(order.courier);
    if (spec.mode === 'manual' || !courierObj) return null;
    const primaryVal = (courierObj.apiKey || '').trim();
    const secondaryVal = (courierObj.secretKey || '').trim();
    if (!primaryVal) return null;
    if (
      spec.mode === 'dual' &&
      (order.courier.toLowerCase().includes('steadfast') || order.courier.toLowerCase().includes('pathao')) &&
      !secondaryVal
    ) {
      return null;
    }
    try {
      const res = await fetch('/api/track-courier', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          courierName: order.courier,
          apiKey: primaryVal,
          secretKey: spec.mode === 'dual' ? secondaryVal : '',
          trackingId: order.tracking_id
        })
      });
      const data = await res.json().catch(() => ({}));
      if (data?.success && data?.status) {
        const info: LiveCourierStatusInfo = {
          status: data.status as OrderStatus,
          rawStatus: data.rawStatus,
          courierEntered: data.courierEntered,
          riderPhone: data.riderPhone
        };
        setLiveCourierMap((prev) => ({ ...prev, [order.id]: info }));
        return info;
      }
    } catch {
      // Ignore read-only probe error
    }
    return null;
  };

  // Sync Courier Tracking
  const handleSyncOrderTracking = async (order: Order, silent = false) => {
    const courierObj = couriers.find((c) => c.name === order.courier);
    const spec = getCourierCredentialSpec(order.courier);
    if (spec.mode === 'manual') {
      showToast(`${order.courier} is manual only (no API) — update status manually.`);
      return;
    }
    const primaryVal = (courierObj?.apiKey || '').trim();
    const secondaryVal = (courierObj?.secretKey || '').trim();
    if (!courierObj || !primaryVal) {
      showToast(`No ${spec.primaryLabel} set for ${order.courier} — update status manually.`);
      return;
    }
    if (
      spec.mode === 'dual' &&
      (order.courier.toLowerCase().includes('steadfast') || order.courier.toLowerCase().includes('pathao')) &&
      !secondaryVal
    ) {
      showToast(`Set both ${spec.primaryLabel} and ${spec.secondaryLabel} for ${order.courier} — update status manually.`);
      return;
    }
    try {
      const res = await fetch('/api/track-courier', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          courierName: order.courier,
          apiKey: primaryVal,
          secretKey: spec.mode === 'dual' ? secondaryVal : '',
          trackingId: order.tracking_id
        })
      });
      const data = await res.json();
      if (data?.success && data?.status && ORDER_STATUSES.includes(data.status)) {
        const info: LiveCourierStatusInfo = {
          status: data.status as OrderStatus,
          rawStatus: data.rawStatus,
          courierEntered: data.courierEntered,
          riderPhone: data.riderPhone
        };
        setLiveCourierMap((prev) => ({ ...prev, [order.id]: info }));
        // Preserve existing live order status in DB if legacy Handed Over to Courier is still in_review
        const isLegacyInReview =
          order.status === 'Handed Over to Courier' && data.rawStatus === 'in_review';
        if (!isLegacyInReview && order.status !== data.status) {
          await handleQuickOrderStatusChange(order, data.status as OrderStatus);
        }
        if (!silent) showToast(data?.statusNote || `Synced ${order.courier} status: ${data.status}`);
      } else {
        if (!silent) showToast(data?.message || `No live courier update for ${order.courier}.`);
      }
    } catch {
      if (!silent) showToast('Courier API unavailable — update status manually.');
    }
  };

  const bookOrderWithCourier = async (
    order: Order,
    options?: { silent?: boolean; productNote?: string }
  ): Promise<{ booked: boolean; updatedOrder: Order; message: string }> => {
    if ((order.tracking_id || '').trim()) {
      const msg = 'This order is already booked with the courier.';
      if (!options?.silent) showToast(msg);
      return { booked: false, updatedOrder: order, message: msg };
    }

    const targetCourierName = (order.courier || '').trim() || 'Steadfast';
    const courierObj =
      couriers.find((c) => c.name.toLowerCase() === targetCourierName.toLowerCase()) ||
      couriers.find((c) => c.name.toLowerCase().includes('steadfast'));

    if (!targetCourierName.toLowerCase().includes('steadfast')) {
      const msg = `Auto-booking is only enabled for Steadfast (${targetCourierName} kept as Not booked yet).`;
      if (!options?.silent) showToast(msg);
      return { booked: false, updatedOrder: order, message: msg };
    }

    const apiKey = (courierObj?.apiKey || '').trim();
    const secretKey = (courierObj?.secretKey || '').trim();
    if (!apiKey || !secretKey) {
      const msg = 'Steadfast API keys are not saved — add them in Courier Settings to book.';
      if (!options?.silent) showToast(msg);
      return { booked: false, updatedOrder: order, message: msg };
    }

    const noteText =
      options?.productNote || formatOrderItemsCourierNote(order, products);

    try {
      const res = await fetch('/api/create-consignment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          courierName: targetCourierName,
          apiKey,
          secretKey,
          invoice: shortOrderCode(order.id),
          recipientName: order.customerName,
          recipientPhone: order.customerPhone,
          recipientAddress: order.customerAddress,
          codAmount: computeOrderTotal(order),
          note: noteText
        })
      });
      const data = await res.json().catch(() => ({}));
      const consignmentId = String(data?.consignmentId || data?.trackingCode || '').trim();
      const trackingCode = String(data?.trackingCode || consignmentId).trim();
      const storedTrackingId = String(data?.storedTrackingId || consignmentId).trim();
      if (data?.success && storedTrackingId) {
        const trackingUrl =
          (typeof data?.trackingUrl === 'string' && data.trackingUrl.trim()) ||
          `https://steadfast.com.bd/t/${encodeURIComponent(trackingCode)}`;
        const client = getSupabaseClient();
        if (!client) {
          const noDbMsg = 'Steadfast returned a consignment, but Supabase is not connected.';
          setBookingErrors((prev) => ({ ...prev, [order.id]: noDbMsg }));
          if (!options?.silent) showToast(noDbMsg);
          return { booked: false, updatedOrder: order, message: noDbMsg };
        }
        const candidateOrder: Order = {
          ...order,
          courier: targetCourierName,
          tracking_id: storedTrackingId,
          consignmentId,
          trackingCode,
          trackingUrl,
          status: 'Courier Booking'
        };
        try {
          const persisted = await persistOrderCourierBookingInDb(
            client,
            order,
            candidateOrder,
            products,
            profiles
          );
          const resolvedInfo = getOrderTrackingInfo({
            ...candidateOrder,
            tracking_id: persisted.tracking_id
          });
          const updatedOrder: Order = {
            ...candidateOrder,
            courier: persisted.courier,
            tracking_id: persisted.tracking_id,
            consignmentId: resolvedInfo.consignmentId || consignmentId,
            trackingCode: resolvedInfo.trackingCode || trackingCode,
            trackingUrl: resolvedInfo.trackingUrl || trackingUrl,
            status: persisted.status
          };
          setLiveCourierMap((prev) => ({
            ...prev,
            [order.id]: {
              status: 'Courier Booking',
              rawStatus: String(data?.steadfastStatus || 'in_review'),
              courierEntered: false
            }
          }));
          setBookingErrors((prev) => {
            if (!prev[order.id]) return prev;
            const next = { ...prev };
            delete next[order.id];
            return next;
          });
          setOrders((prev) => {
            const exists = prev.some((o) => o.id === updatedOrder.id);
            return exists
              ? prev.map((o) => (o.id === updatedOrder.id ? updatedOrder : o))
              : [updatedOrder, ...prev];
          });
          setInspectedOrder((prev) => (prev && prev.id === updatedOrder.id ? updatedOrder : prev));
          const msg = data?.message || `Booked with Steadfast: ${updatedOrder.consignmentId}`;
          if (!options?.silent) showToast(msg);
          return { booked: true, updatedOrder, message: msg };
        } catch (dbErr: any) {
          const persistMsg =
            dbErr?.message ||
            'Steadfast created the consignment, but saving it to Supabase failed.';
          setBookingErrors((prev) => ({ ...prev, [order.id]: persistMsg }));
          if (!options?.silent) showToast(persistMsg);
          return { booked: false, updatedOrder: order, message: persistMsg };
        }
      }
      const failMsg = data?.message || 'Steadfast did not confirm the booking.';
      setBookingErrors((prev) => ({ ...prev, [order.id]: failMsg }));
      if (!options?.silent) showToast(failMsg);
      return { booked: false, updatedOrder: order, message: failMsg };
    } catch {
      const errMsg = 'Courier API unavailable — try again.';
      setBookingErrors((prev) => ({ ...prev, [order.id]: errMsg }));
      if (!options?.silent) showToast(errMsg);
      return { booked: false, updatedOrder: order, message: errMsg };
    }
  };

  const handleBookCourier = async (order: Order): Promise<boolean> => {
    setBookingOrderId(order.id);
    try {
      const result = await bookOrderWithCourier(order, { silent: false });
      if (result.booked) {
        setInspectedOrder((prev) => (prev && prev.id === order.id ? result.updatedOrder : prev));
        await refreshAllData();
      }
      return result.booked;
    } finally {
      setBookingOrderId((prev) => (prev === order.id ? null : prev));
    }
  };

  const autoSyncedRef = useRef(false);
  useEffect(() => {
    if (autoSyncedRef.current) return;
    if (!currentUser || orders.length === 0 || couriers.length === 0) return;
    const withTracking = orders.filter((o) => o.tracking_id);
    if (withTracking.length === 0) return;
    autoSyncedRef.current = true;
    withTracking.forEach((o) => {
      const c = couriers.find((x) => x.name === o.courier);
      if (!c?.apiKey) return;
      void probeOrderCourierTracking(o);
    });
  }, [currentUser, orders, couriers]);

  // Admin: Save Couriers list to site_settings
  const saveCouriersToDb = async (nextCouriers: CourierOption[], toastText: string) => {
    const client = getSupabaseClient();
    if (!client) return;
    setBusy(true);
    try {
      await upsertSiteSetting(client, 'couriers', JSON.stringify(nextCouriers));
      setCouriers(nextCouriers);
      showToast(toastText);
    } catch (err: any) {
      showToast(`Failed to save couriers: ${err?.message || 'Error'}`);
    } finally {
      setBusy(false);
    }
  };

  // Admin: Quick status update (with automatic wallet profit move)
  const handleQuickOrderStatusChange = async (order: Order, nextStatus: OrderStatus) => {
    const client = getSupabaseClient();
    if (!client) return;
    setBusy(true);
    try {
      await updateOrderWithWalletSync(
        client,
        order,
        { ...order, status: nextStatus },
        products,
        profiles
      );
      await refreshAllData();
      showToast(`Order ${shortOrderCode(order.id)} updated to ${nextStatus}`);
    } catch (err: any) {
      showToast(`Failed to update status: ${err?.message || 'Error'}`);
    } finally {
      setBusy(false);
    }
  };

  // Admin: Update Seller Account Status (Approve / Reject / Pending)
  const handleSellerApproval = async (
    seller: Profile,
    nextStatus: 'approved' | 'rejected' | 'pending'
  ) => {
    const client = getSupabaseClient();
    if (!client) return;
    setBusy(true);
    try {
      await updateProfileInDb(client, seller.id, { status: nextStatus });
      await refreshAllData();
      showToast(`${seller.name} marked as ${nextStatus}.`);
    } catch (err: any) {
      showToast(`Failed to update seller status: ${err?.message || 'Error'}`);
    } finally {
      setBusy(false);
    }
  };

  // Admin: Approve/Reject Withdrawal
  const handleApproveWithdrawal = async (wdr: WithdrawalRequest) => {
    const client = getSupabaseClient();
    if (!client) return;
    setBusy(true);
    try {
      const transitioned = await approveWithdrawalAtomic(client, wdr);
      await refreshAllData();
      if (transitioned) {
        showToast(`Approved ${shortWithdrawalCode(wdr.id)} (৳${wdr.amount} deducted from wallet).`);
      } else {
        showToast('Withdrawal was already processed.');
      }
    } catch (err: any) {
      showToast(`Failed to approve withdrawal: ${err?.message || 'Error'}`);
    } finally {
      setBusy(false);
    }
  };

  const handleRejectWithdrawal = async (wdr: WithdrawalRequest) => {
    const client = getSupabaseClient();
    if (!client) return;
    setBusy(true);
    try {
      await rejectWithdrawalInDb(client, wdr.id);
      await refreshAllData();
      showToast(`Rejected ${shortWithdrawalCode(wdr.id)}. Balance restored.`);
    } catch (err: any) {
      showToast(`Failed to reject withdrawal: ${err?.message || 'Error'}`);
    } finally {
      setBusy(false);
    }
  };

  // Admin: Catalogs / Categories one-by-one add, edit, remove (supports Bengali names with spaces)
  const handleAddCatalog = async () => {
    const trimmed = newCatalogName.trim();
    if (!trimmed) {
      showToast('Please enter a catalog name.');
      return;
    }
    const currentCategories = siteContent.categories || [];
    if (currentCategories.some((c) => c.trim().toLowerCase() === trimmed.toLowerCase())) {
      showToast('This catalog already exists.');
      return;
    }
    const nextCategories = [...currentCategories, trimmed];
    const nextSiteContent: SiteContent = {
      ...siteContent,
      categories: nextCategories
    };
    setSiteContent(nextSiteContent);
    setNewCatalogName('');

    const client = getSupabaseClient();
    if (!client) return;
    setBusy(true);
    try {
      await upsertSiteSetting(client, 'site_content', JSON.stringify(nextSiteContent));
      showToast(`Catalog "${trimmed}" added.`);
    } catch (err: any) {
      setSiteContent(siteContent);
      setNewCatalogName(trimmed);
      showToast(`Failed to add catalog: ${err?.message || 'Error'}`);
    } finally {
      setBusy(false);
    }
  };

  const handleSaveEditedCatalog = async (index: number) => {
    const trimmed = editingCatalogValue.trim();
    const currentCategories = siteContent.categories || [];
    const oldName = currentCategories[index];
    if (oldName === undefined) {
      setEditingCatalogIndex(null);
      setEditingCatalogValue('');
      return;
    }
    if (!trimmed) {
      showToast('Catalog name cannot be empty.');
      return;
    }
    if (
      currentCategories.some(
        (c, idx) => idx !== index && c.trim().toLowerCase() === trimmed.toLowerCase()
      )
    ) {
      showToast('Another catalog already has this name.');
      return;
    }
    if (trimmed === oldName) {
      setEditingCatalogIndex(null);
      setEditingCatalogValue('');
      return;
    }

    const nextCategories = currentCategories.map((c, idx) => (idx === index ? trimmed : c));
    const nextSiteContent: SiteContent = {
      ...siteContent,
      categories: nextCategories
    };
    setSiteContent(nextSiteContent);
    setEditingCatalogIndex(null);
    setEditingCatalogValue('');
    if (adminCatalogFilter === oldName) setAdminCatalogFilter(trimmed);
    if (categoryFilter === oldName) setCategoryFilter(trimmed);

    const client = getSupabaseClient();
    if (!client) return;
    setBusy(true);
    try {
      await upsertSiteSetting(client, 'site_content', JSON.stringify(nextSiteContent));
      if (products.some((p) => p.category === oldName)) {
        await client.from('products').update({ category: trimmed }).eq('category', oldName);
        setProducts((prev) =>
          prev.map((p) => (p.category === oldName ? { ...p, category: trimmed } : p))
        );
      }
      showToast(`Catalog renamed to "${trimmed}".`);
    } catch (err: any) {
      setSiteContent(siteContent);
      showToast(`Failed to rename catalog: ${err?.message || 'Error'}`);
    } finally {
      setBusy(false);
    }
  };

  const handleRemoveCatalog = async (index: number) => {
    const currentCategories = siteContent.categories || [];
    if (currentCategories.length <= 1) {
      showToast('Keep at least one catalog.');
      return;
    }
    const removedName = currentCategories[index];
    const nextCategories = currentCategories.filter((_, idx) => idx !== index);
    const nextSiteContent: SiteContent = {
      ...siteContent,
      categories: nextCategories
    };
    setSiteContent(nextSiteContent);
    if (editingCatalogIndex === index) {
      setEditingCatalogIndex(null);
      setEditingCatalogValue('');
    }
    if (adminCatalogFilter === removedName) setAdminCatalogFilter('All');
    if (categoryFilter === removedName) setCategoryFilter('All');

    const client = getSupabaseClient();
    if (!client) return;
    setBusy(true);
    try {
      await upsertSiteSetting(client, 'site_content', JSON.stringify(nextSiteContent));
      showToast(`Catalog "${removedName}" removed.`);
    } catch (err: any) {
      setSiteContent(siteContent);
      showToast(`Failed to remove catalog: ${err?.message || 'Error'}`);
    } finally {
      setBusy(false);
    }
  };

  // Admin: Save Site Content to site_settings
  const handleSaveSiteContent = async (e: React.FormEvent) => {
    e.preventDefault();
    const client = getSupabaseClient();
    if (!client) return;
    setBusy(true);
    try {
      const pendingCatalog = newCatalogName.trim();
      const currentCats = siteContent.categories || [];
      const finalCategories =
        pendingCatalog &&
        !currentCats.some((c) => c.trim().toLowerCase() === pendingCatalog.toLowerCase())
          ? [...currentCats, pendingCatalog]
          : currentCats;
      const contentToSave: SiteContent = {
        ...siteContent,
        categories: finalCategories
      };
      setSiteContent(contentToSave);
      if (pendingCatalog) setNewCatalogName('');
      await upsertSiteSetting(client, 'site_content', JSON.stringify(contentToSave));
      if (contentToSave.supportPhone) {
        await upsertSiteSetting(client, 'support_phone', contentToSave.supportPhone);
      }
      await refreshAllData();
      showToast('Site content saved to Supabase!');
    } catch (err: any) {
      showToast(`Failed to save site content: ${err?.message || 'Error'}`);
    } finally {
      setBusy(false);
    }
  };

  // Admin: Save Site Settings (site_name, logo, tagline, support_phone, cloudinary + hero banner) to site_settings
  const handleSaveSiteSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    const client = getSupabaseClient();
    if (!client) return;
    if (siteSettings.logoUrl.trim() && !isSafeUrl(siteSettings.logoUrl.trim())) {
      showToast('Please enter a valid http(s) logo URL or upload an image file.');
      return;
    }
    if (siteSettings.heroBannerUrl.trim() && !isSafeUrl(siteSettings.heroBannerUrl.trim())) {
      showToast('Please enter a valid http(s) hero banner URL.');
      return;
    }
    setBusy(true);
    try {
      await Promise.all([
        upsertSiteSetting(client, 'site_name', siteSettings.siteName.trim() || 'Gift For Happiness'),
        upsertSiteSetting(client, 'logo', siteSettings.logoUrl.trim()),
        upsertSiteSetting(client, 'tagline', siteSettings.tagline.trim()),
        upsertSiteSetting(client, 'site_description', (siteSettings.siteDescription || '').trim()),
        upsertSiteSetting(client, 'support_phone', siteSettings.supportPhone.trim()),
        upsertSiteSetting(client, 'cloudinary_cloud_name', siteSettings.cloudinaryCloudName.trim()),
        upsertSiteSetting(client, 'cloudinary_upload_preset', siteSettings.cloudinaryUploadPreset.trim()),
        upsertSiteSetting(client, 'hero_banner_url', siteSettings.heroBannerUrl.trim()),
        upsertSiteSetting(client, 'notice_title', siteSettings.noticeTitle || ''),
        upsertSiteSetting(client, 'notice_text', siteSettings.noticeText || ''),
        upsertSiteSetting(client, 'notice_visible', siteSettings.noticeVisible ? 'true' : 'false'),
        upsertSiteSetting(client, GEMINI_API_KEY_SETTINGS_KEY, (siteSettings.geminiApiKey || '').trim())
      ]);
      await refreshAllData();
      showToast('Site settings saved to Supabase!');
    } catch (err: any) {
      showToast(`Failed to save site settings: ${err?.message || 'Error'}`);
    } finally {
      setBusy(false);
    }
  };

  // Realtime channel for live typing indicators & cross-client chat updates
  useEffect(() => {
    const client = getSupabaseClient();
    if (!client || !supabaseReady || !currentUser?.id) return;

    const channel = client.channel('gfh-chat-realtime', {
      config: { broadcast: { self: false } }
    });

    channel
      .on('broadcast', { event: 'typing' }, ({ payload }: { payload: any }) => {
        const channelKey = String(payload?.channelKey || '');
        const userId = String(payload?.userId || '');
        const userName = String(payload?.userName || 'Member');
        const isTyping = payload?.isTyping === true;
        if (!channelKey || !userId || userId === currentUser.id) return;

        setTypingByChannel((prev) => {
          const existing = (prev[channelKey] || []).filter(
            (t) => t.userId !== userId && t.expiresAt > Date.now()
          );
          if (isTyping) {
            return {
              ...prev,
              [channelKey]: [
                ...existing,
                { userId, userName, expiresAt: Date.now() + 4000 }
              ]
            };
          }
          return { ...prev, [channelKey]: existing };
        });
      })
      .on('broadcast', { event: 'chat_sync' }, () => {
        void refreshAllData();
      })
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'messages' },
        () => {
          void refreshAllData();
        }
      )
      .subscribe();

    chatRealtimeRef.current = channel;
    return () => {
      chatRealtimeRef.current = null;
      void client.removeChannel(channel);
    };
  }, [supabaseReady, currentUser?.id, refreshAllData]);

  // Prune expired typing indicators automatically
  useEffect(() => {
    const hasTyping = Object.values(typingByChannel).some((list) => list.length > 0);
    if (!hasTyping) return;
    const timer = setInterval(() => {
      const now = Date.now();
      setTypingByChannel((prev) => {
        let changed = false;
        const next: Record<string, TypingParticipant[]> = {};
        for (const [k, list] of Object.entries(prev)) {
          const active = list.filter((t) => t.expiresAt > now);
          if (active.length !== list.length) changed = true;
          if (active.length > 0) next[k] = active;
        }
        return changed ? next : prev;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [typingByChannel]);

  const broadcastChatEvent = useCallback((event: 'typing' | 'chat_sync', payload: Record<string, any>) => {
    const ch = chatRealtimeRef.current;
    if (!ch) return;
    void ch.send({ type: 'broadcast', event, payload });
  }, []);

  const handleTypingChange = useCallback(
    (channelKey: string, isTyping: boolean) => {
      if (!currentUser) return;
      broadcastChatEvent('typing', {
        channelKey,
        userId: currentUser.id,
        userName: currentUser.name || 'Member',
        isTyping
      });
    },
    [broadcastChatEvent, currentUser]
  );

  // Messaging handlers (Messenger-style)
  const handleSendMessage = async (payload: {
    receiver_id: string | null;
    product_id?: string | null;
    order_id?: string | null;
    text: string;
    image_url?: string | null;
    reply_to?: MessageReplyQuote | null;
  }) => {
    const client = getSupabaseClient();
    if (!client || !currentUser) return;
    try {
      const created = await sendMessageInDb(client, {
        sender_id: currentUser.id,
        receiver_id: payload.receiver_id,
        product_id: payload.product_id || null,
        order_id: payload.order_id || null,
        text: payload.text,
        image_url: payload.image_url || null,
        reply_to: payload.reply_to || null
      });
      setMessages((prev) => [...prev, created]);
      broadcastChatEvent('chat_sync', { msgId: created.id });
      await refreshAllData();
    } catch (err: any) {
      showToast(`Could not send message: ${err?.message || 'Error'}`);
    }
  };

  const handleDeleteMessageForMe = async (msg: MessageRow) => {
    const client = getSupabaseClient();
    if (!client || !currentUser) return;
    if (msg.sender_id !== currentUser.id) {
      showToast('You can only delete your own messages.');
      return;
    }
    setBusy(true);
    try {
      const nextDeletedFor = await deleteMessageForMeInDb(client, msg, currentUser.id);
      setMessages((prev) =>
        prev.map((m) => (m.id === msg.id ? { ...m, deleted_for: nextDeletedFor } : m))
      );
      await refreshAllData();
      showToast('Message deleted for you.');
    } catch (err: any) {
      showToast(`Could not delete message: ${err?.message || 'Error'}`);
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteMessageForEveryone = async (msg: MessageRow) => {
    const client = getSupabaseClient();
    if (!client || !currentUser) return;
    if (msg.sender_id !== currentUser.id) {
      showToast('You can only delete your own messages.');
      return;
    }
    setBusy(true);
    try {
      await deleteMessageForEveryoneInDb(client, msg, currentUser.id);
      setMessages((prev) =>
        prev.map((m) =>
          m.id === msg.id
            ? {
                ...m,
                deleted_for_everyone: true,
                deleted_for: (m.deleted_for || []).filter((uid) => uid !== currentUser.id),
                text: '',
                image_url: null,
                edited_at: null,
                reply_to_id: null,
                reply_to: null,
                reactions: {}
              }
            : m
        )
      );
      broadcastChatEvent('chat_sync', { msgId: msg.id });
      await refreshAllData();
      showToast('Message deleted for everyone.');
    } catch (err: any) {
      showToast(`Could not delete message: ${err?.message || 'Error'}`);
    } finally {
      setBusy(false);
    }
  };

  const handleEditMessage = async (msg: MessageRow, nextText: string) => {
    const client = getSupabaseClient();
    if (!client || !currentUser) return;
    if (msg.sender_id !== currentUser.id) {
      showToast('You can only edit your own messages.');
      return;
    }
    try {
      const res = await editMessageInDb(client, msg, currentUser.id, nextText);
      setMessages((prev) =>
        prev.map((m) =>
          m.id === msg.id ? { ...m, text: res.text, edited_at: res.edited_at } : m
        )
      );
      broadcastChatEvent('chat_sync', { msgId: msg.id });
      await refreshAllData();
      showToast('Message edited.');
    } catch (err: any) {
      showToast(`Could not edit message: ${err?.message || 'Error'}`);
    }
  };

  const handleToggleReaction = async (msg: MessageRow, emoji: string) => {
    const client = getSupabaseClient();
    if (!client || !currentUser || msg.deleted_for_everyone) return;
    try {
      const reactions = await toggleMessageReactionInDb(client, msg.id, currentUser.id, emoji);
      setMessages((prev) =>
        prev.map((m) => (m.id === msg.id ? { ...m, reactions } : m))
      );
      broadcastChatEvent('chat_sync', { msgId: msg.id });
    } catch (err: any) {
      showToast(`Could not update reaction: ${err?.message || 'Error'}`);
    }
  };

  const handleMarkMessagesSeen = useCallback(
    async (messageIds: string[]) => {
      const client = getSupabaseClient();
      if (!client || !currentUser || messageIds.length === 0) return;
      const idSet = new Set(messageIds);
      const nowIso = new Date().toISOString();
      setMessages((prev) =>
        prev.map((m) =>
          idSet.has(m.id) && !m.read_by?.[currentUser.id]
            ? { ...m, read_by: { ...(m.read_by || {}), [currentUser.id]: nowIso } }
            : m
        )
      );
      try {
        const updated = await markMessagesSeenInDb(client, messageIds, currentUser.id);
        if (Object.keys(updated).length > 0) {
          broadcastChatEvent('chat_sync', { seenBy: currentUser.id });
        }
      } catch {
        // Non-fatal
      }
    },
    [broadcastChatEvent, currentUser]
  );

  if (booting) {
    return (
      <div className="min-h-screen bg-[#faf7f0] islamic-pattern-light flex flex-col items-center justify-center gap-3 text-[#083b28] text-sm font-medium p-6">
        <p dir="rtl" lang="ar" className="font-arabic text-2xl font-bold text-[#0d5c3f]">
          بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ
        </p>
        <span className="text-stone-700">Loading {siteSettings.siteName}...</span>
      </div>
    );
  }

  if (!currentUser) {
    return (
      <AuthScreen
        siteSettings={siteSettings}
        isAdminMode={isAdminUrl}
        supabaseReady={supabaseReady}
        authError={authError}
        authNotice={authNotice}
        busy={busy}
        onSignIn={handleSignIn}
        onSellerSignUp={handleSellerSignUp}
      />
    );
  }

  const sellerNavItems: Array<{
    tab: SellerTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
  }> = [
    { tab: 'catalog', label: 'Catalog', icon: Store },
    { tab: 'order-entry', label: 'Manual Order', icon: ClipboardList },
    { tab: 'orders', label: 'My Orders', icon: ShoppingBag, badge: mySellerOrders.length },
    { tab: 'wallet', label: 'Wallet', icon: Wallet },
    { tab: 'messages', label: 'Messages', icon: MessageCircle, badge: sellerVisibleMessagesCount },
    { tab: 'profile', label: 'Profile', icon: User }
  ];

  const adminNavItems: Array<{
    tab: AdminTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
  }> = [
    { tab: 'accounting', label: 'হিসাব (Accounting)', icon: Calculator },
    { tab: 'catalog', label: 'Products', icon: Package, badge: products.length },
    { tab: 'couriers', label: 'Couriers', icon: Truck, badge: couriers.length },
    { tab: 'orders', label: 'All Orders', icon: ShoppingBag, badge: orders.length },
    { tab: 'admin-booking', label: 'Admin Courier Booking', icon: ClipboardList, badge: adminPersonalOrders.length },
    { tab: 'resellers', label: 'Applications', icon: ShieldCheck, badge: pendingSellers.length },
    { tab: 'payouts', label: 'Payouts', icon: Wallet, badge: withdrawals.length },
    { tab: 'users', label: 'Users', icon: Users, badge: profiles.length },
    { tab: 'messages', label: 'Messages', icon: MessageCircle, badge: countableMessages.length },
    { tab: 'settings', label: 'Site Settings', icon: Settings }
  ];

  const renderSidebarContent = (onAfterNavigate?: () => void) => (
    <div className="flex flex-col h-full bg-white">
      {/* Top Emerald & Gold Accent Bar */}
      <div className="h-1.5 bg-[#0d5c3f] border-b border-[#c9a227] shrink-0" />

      {/* Prominent Dark Brand Header on Warm Ivory */}
      <div className="bg-[#faf7f0] islamic-pattern-light px-5 pt-4 pb-4 border-b border-[#e6dfd0] space-y-3">
        <div className="flex items-center justify-between gap-2">
          <p dir="rtl" lang="ar" className="font-arabic text-base font-bold text-[#0d5c3f] leading-none">
            بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ
          </p>
          {onAfterNavigate && (
            <button
              type="button"
              aria-label="Close navigation menu"
              onClick={onAfterNavigate}
              className="p-1.5 rounded-xl bg-white border border-[#dfd7c5] hover:bg-[#f4efe4] text-stone-800 lg:hidden"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
        <div className="gold-hairline" />
        <button
          type="button"
          onClick={() => {
            closeAllModals();
            if (isAdmin) setAdminTab('catalog');
            else setSellerTab('catalog');
            onAfterNavigate?.();
          }}
          className="flex items-center gap-3 text-left w-full cursor-pointer group"
        >
          <div className="w-10 h-10 rounded-xl bg-[#0d5c3f] border border-[#c9a227] text-[#c9a227] flex items-center justify-center shadow-sm overflow-hidden shrink-0">
            {siteSettings.logoUrl ? (
              <img src={siteSettings.logoUrl} alt={siteSettings.siteName} className="w-full h-full object-cover" />
            ) : (
              <BookOpen className="w-5 h-5" />
            )}
          </div>
          <div className="min-w-0">
            <span className="text-[15px] font-extrabold text-[#083b28] block leading-tight truncate group-hover:text-[#0d5c3f] transition-colors">
              {siteSettings.siteName}
            </span>
            <span className="text-xs font-medium text-stone-700 block leading-tight truncate mt-0.5">
              {siteSettings.tagline}
            </span>
          </div>
        </button>
      </div>

      {/* Navigation Links */}
      <nav aria-label="Main navigation" className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        <p className="px-3 pb-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-stone-600">
          {isAdmin ? 'Admin Workspace' : 'Seller Portal'}
        </p>

        {isAdmin
          ? adminNavItems.map(({ tab, label, icon: Icon, badge }) => {
              const active = adminTab === tab || (tab === 'settings' && adminTab === 'content');
              return (
                <button
                  key={tab}
                  type="button"
                  onClick={() => {
                    closeAllModals();
                    setAdminTab(tab);
                    onAfterNavigate?.();
                  }}
                  className={`w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                    active
                      ? 'bg-[#0d5c3f] text-white shadow-sm'
                      : 'text-stone-800 hover:bg-[#faf7f0] hover:text-[#0d5c3f]'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[#c9a227]' : 'text-stone-600'}`} />
                    <span className="truncate">{label}</span>
                  </span>
                  {badge !== undefined && (
                    <span
                      className={`text-[11px] font-bold tabular-nums px-2 py-0.5 rounded-lg ${
                        active ? 'bg-white/20 text-white' : 'bg-[#f4efe4] text-stone-800'
                      }`}
                    >
                      {badge}
                    </span>
                  )}
                </button>
              );
            })
          : sellerNavItems.map(({ tab, label, icon: Icon, badge }) => {
              const active = sellerTab === tab;
              return (
                <button
                  key={tab}
                  type="button"
                  onClick={() => {
                    closeAllModals();
                    setSellerTab(tab);
                    onAfterNavigate?.();
                  }}
                  className={`w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                    active
                      ? 'bg-[#0d5c3f] text-white shadow-sm'
                      : 'text-stone-800 hover:bg-[#faf7f0] hover:text-[#0d5c3f]'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[#c9a227]' : 'text-stone-600'}`} />
                    <span className="truncate">{label}</span>
                  </span>
                  {badge !== undefined && (
                    <span
                      className={`text-[11px] font-bold tabular-nums px-2 py-0.5 rounded-lg ${
                        active ? 'bg-white/20 text-white' : 'bg-[#f4efe4] text-stone-800'
                      }`}
                    >
                      {badge}
                    </span>
                  )}
                </button>
              );
            })}
      </nav>

      {/* Sidebar Account Footer */}
      <div className="p-3 border-t border-[#ece5d5] bg-[#faf7f0] space-y-2.5">
        <div className="px-2 py-1 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="text-xs font-bold text-stone-900 truncate">{currentUser.name}</p>
            <p className="text-[10px] font-bold uppercase tracking-wider text-[#0d5c3f] truncate">
              {isAdmin ? 'Admin' : `Seller • ${currentUser.status}`}
            </p>
          </div>
          <button
            type="button"
            onClick={() => refreshAllData()}
            title="Refresh data from Supabase"
            className="p-2 rounded-xl bg-white border border-[#dfd7c5] hover:bg-[#f4efe4] text-[#0d5c3f] shrink-0 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
        </div>
        <button
          type="button"
          onClick={handleSignOut}
          className="w-full py-2.5 px-3 rounded-xl bg-white border border-[#dfd7c5] hover:bg-rose-50 hover:border-rose-200 hover:text-rose-700 text-stone-800 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" /> Sign Out
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#faf7f0] text-stone-900">
      {/* Toast */}
      {toastMessage && (
        <div className="fixed bottom-5 right-5 z-[60] max-w-sm bg-[#083b28] text-white text-xs font-semibold px-4 py-3 rounded-2xl shadow-xl border border-[#c9a227]">
          {toastMessage}
        </div>
      )}

      {/* Desktop Fixed Left Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:fixed lg:inset-y-0 lg:left-0 lg:w-64 border-r border-[#e6dfd0] z-40 shadow-xs">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Sticky Top Bar with 3-line Hamburger */}
      <header className="lg:hidden sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-[#e6dfd0]">
        <div className="px-4 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              aria-label="Open navigation menu"
              onClick={() => setMobileDrawerOpen(true)}
              className="p-2.5 rounded-xl bg-[#faf7f0] border border-[#dfd7c5] text-[#0d5c3f] hover:bg-[#f4efe4] shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => {
                closeAllModals();
                if (isAdmin) setAdminTab('catalog');
                else setSellerTab('catalog');
              }}
              className="min-w-0 text-left"
            >
              <span className="text-[15px] font-extrabold text-[#083b28] block leading-tight truncate">
                {siteSettings.siteName}
              </span>
              <span dir="rtl" lang="ar" className="font-arabic text-xs font-bold text-[#0d5c3f] block leading-tight">
                بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ
              </span>
            </button>
          </div>
          <button
            type="button"
            onClick={() => refreshAllData()}
            title="Refresh data from Supabase"
            className="p-2.5 rounded-xl bg-[#faf7f0] border border-[#dfd7c5] text-[#0d5c3f] hover:bg-[#f4efe4] shrink-0"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Mobile Slide-Over Navigation Drawer */}
      {mobileDrawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-stone-950/50 backdrop-blur-xs"
            onClick={() => setMobileDrawerOpen(false)}
          />
          <div className="relative w-72 max-w-[85vw] h-full bg-white shadow-2xl border-r border-[#e6dfd0] z-10">
            {renderSidebarContent(() => setMobileDrawerOpen(false))}
          </div>
        </div>
      )}

      {/* Main Content Viewport */}
      <div className="lg:pl-64 min-h-screen pb-16">
        <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        {/* ============================================================ */}
        {/* SELLER PORTAL (Sellers NEVER see Admin panel)                */}
        {/* ============================================================ */}
        {!isAdmin && (
          <div className="space-y-6">
            {currentUser.status === 'pending' && (
              <div className="p-4 rounded-2xl bg-[#faf7f0] border border-[#c9a227]/60 text-stone-900 text-sm flex items-start gap-3">
                <Clock className="w-5 h-5 shrink-0 mt-0.5 text-[#c9a227]" />
                <div>
                  <p className="font-bold text-[#083b28]">Seller Account Pending Admin Approval</p>
                  <p className="text-xs text-stone-700 mt-0.5">
                    Your account is awaiting admin approval. Order entry will unlock once Admin approves your account.
                  </p>
                </div>
              </div>
            )}

            {currentUser.status === 'rejected' && (
              <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-900 text-sm flex items-start gap-3">
                <AlertCircle className="w-5 h-5 shrink-0 mt-0.5 text-rose-700" />
                <div>
                  <p className="font-bold">Seller Application Not Approved</p>
                  <p className="text-xs text-rose-800 mt-0.5">
                    Please contact the admin if you believe this is an error.
                  </p>
                </div>
              </div>
            )}

            {/* SELLER: CATALOG */}
            {sellerTab === 'catalog' && (
              <div className="space-y-7">
                <HeroSection siteSettings={siteSettings} siteContent={siteContent} />
                <DailySection />{siteSettings.noticeVisible && (siteSettings.noticeText || '').trim() && (<section className="bg-amber-50 border border-amber-200 rounded-3xl px-5 py-4 shadow-sm"><p className="text-[11px] font-bold uppercase tracking-[0.2em] text-amber-700">Notice Board</p>{siteSettings.noticeTitle ? (<h3 className="mt-1 text-base font-bold text-[#083b28]">{siteSettings.noticeTitle}</h3>) : null}<p className="mt-1 text-sm leading-relaxed text-stone-800 whitespace-pre-line">{splitTextWithLinks(siteSettings.noticeText).map((seg, idx) => seg.type === 'link' && seg.href ? (<a key={idx} href={seg.href} target="_blank" rel="noopener noreferrer" className="text-[#0d5c3f] underline underline-offset-2 hover:text-[#083b28] break-all font-medium">{seg.text}</a>) : (<React.Fragment key={idx}>{seg.text}</React.Fragment>))}</p></section>)}

                <div className="bg-white rounded-3xl border border-[#e6dfd0] p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-sm">
                  <div>
                    <h2 className="text-xl font-bold text-[#083b28]">Product Catalog ({filteredProducts.length})</h2>
                    <p className="text-xs text-stone-600 mt-0.5">
                      Browse handmade miniature bookshelves &amp; custom gifts ready for manual ordering.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="relative">
                      <Search className="w-4 h-4 text-stone-600 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Search products..."
                        className="pl-9 pr-4 py-2 bg-[#faf7f0] border border-[#dfd7c5] rounded-xl text-xs text-stone-900 placeholder:text-stone-600 w-52 focus:outline-none focus:ring-2 focus:ring-[#0d5c3f]/30 focus:border-[#0d5c3f]"
                      />
                    </div>
                    <select
                      value={categoryFilter}
                      onChange={(e) => setCategoryFilter(e.target.value)}
                      className="px-3 py-2 bg-[#faf7f0] border border-[#dfd7c5] rounded-xl text-xs font-semibold text-stone-800"
                    >
                      <option value="All">All Categories</option>
                      {siteContent.categories.map((cat) => (
                        <option key={cat} value={cat}>{cat}</option>
                      ))}
                    </select>
                  </div>
                </div>

                {filteredProducts.length === 0 ? (
                  <div className="bg-white rounded-3xl border border-[#e6dfd0] p-12 text-center space-y-3 shadow-sm">
                    <Package className="w-10 h-10 text-[#c9a227] mx-auto" />
                    <h3 className="text-lg font-bold text-[#083b28]">No Products in Catalog Yet</h3>
                    <p className="text-xs text-stone-600 max-w-md mx-auto">
                      {products.length === 0
                        ? 'Your catalog is currently empty. New products added by Admin will appear here automatically.'
                        : 'No products match your current search filter.'}
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5">
                    {filteredProducts.map((product) => {
                      const profit = Math.max(0, Number(product.mrp) - Number(product.price));
                      return (
                        <div
                          key={product.id}
                          className="bg-white rounded-3xl border border-[#e6dfd0] overflow-hidden shadow-sm hover:shadow-md transition-all flex flex-col"
                        >
                          <div className="bg-[#f4efe4] relative overflow-hidden">
                            {product.image_url || product.drive_image_url ? (
                              <img
                                src={product.image_url || product.drive_image_url}
                                alt={product.title}
                                onError={(e) => {
                                  if (
                                    product.drive_image_url &&
                                    e.currentTarget.src !== product.drive_image_url
                                  ) {
                                    e.currentTarget.src = product.drive_image_url;
                                  }
                                }}
                                className="block max-w-full h-auto mx-auto"
                              />
                            ) : (
                              <div className="w-full h-36 flex items-center justify-center text-stone-600 text-xs font-semibold islamic-pattern-light">
                                No Image
                              </div>
                            )}
                            <span className="absolute top-3 right-3 px-2.5 py-1 rounded-lg bg-white/95 border border-[#e6dfd0] text-[10px] font-bold text-[#083b28] shadow-xs">
                              {product.status}
                            </span>
                            {product.uploaded_image_url && product.drive_image_url && (
                              <div className="border-t border-[#e6dfd0] bg-[#faf7f0]">
                                <a
                                  href={product.drive_link || product.drive_image_url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  title="Open Google Drive Photo"
                                  onClick={(e) => e.stopPropagation()}
                                  className="block"
                                >
                                  <img
                                    src={product.drive_image_url}
                                    alt={`${product.title} — Drive`}
                                    className="block max-w-full h-auto mx-auto"
                                  />
                                </a>
                              </div>
                            )}
                            {product.drive_link && (
                              <div className="px-3.5 py-2 bg-[#faf7f0] border-t border-[#e6dfd0] flex items-center justify-between gap-2">
                                <span className="text-[11px] font-semibold text-stone-600">Google Drive</span>
                                <a
                                  href={product.drive_link}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  onClick={(e) => e.stopPropagation()}
                                  className="text-[11px] font-bold text-[#0d5c3f] hover:text-[#083b28] inline-flex items-center gap-1"
                                >
                                  Drive Photo <ExternalLink className="w-3 h-3" />
                                </a>
                              </div>
                            )}
                          </div>
                          <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                            <div className="space-y-1.5">
                              <span className="text-[10px] font-bold uppercase tracking-wider text-stone-700">
                                {product.category}
                              </span>
                              <h3 className="text-base font-bold text-[#083b28] leading-snug">{product.title}</h3>
                              <div className="grid grid-cols-3 gap-2 pt-2 text-center font-mono tabular-nums">
                                <div className="p-2 rounded-xl bg-[#faf7f0] border border-[#e6dfd0]">
                                  <span className="text-[10px] font-medium text-stone-700 block font-sans">Reseller</span>
                                  <span className="text-xs font-bold text-stone-900">৳{product.price}</span>
                                </div>
                                <div className="p-2 rounded-xl bg-[#faf7f0] border border-[#e6dfd0]">
                                  <span className="text-[10px] font-medium text-stone-700 block font-sans">MRP</span>
                                  <span className="text-xs font-bold text-[#0d5c3f]">৳{product.mrp}</span>
                                </div>
                                <div className="p-2 rounded-xl bg-emerald-50 border border-emerald-200">
                                  <span className="text-[10px] font-semibold text-[#0d5c3f] block font-sans">Profit</span>
                                  <span className="text-xs font-bold text-[#083b28]">৳{profit}</span>
                                </div>
                              </div>
                            </div>

                            <div className="flex flex-wrap gap-2">
                              <button
                                type="button"
                                onClick={() => setSelectedProduct(product)}
                                className="flex-1 py-2 px-3 rounded-xl bg-[#f4efe4] hover:bg-[#ebe3d2] text-stone-900 text-xs font-semibold cursor-pointer"
                              >
                                Details
                              </button>
                              {product.caption && (
                                <button
                                  type="button"
                                  onClick={() => copyToClipboard(product.caption)}
                                  className="py-2 px-3 rounded-xl bg-[#faf7f0] hover:bg-[#f2ecdd] border border-[#c9a227]/70 text-stone-900 text-xs font-semibold flex items-center gap-1 cursor-pointer"
                                >
                                  <Copy className="w-3.5 h-3.5 text-[#0d5c3f]" /> Caption
                                </button>
                              )}
                              {isApprovedSeller && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedOrderItems({
                                      [product.id]: {
                                        qty: '1',
                                        sellingPrice: String(product.mrp)
                                      }
                                    });
                                    setSellerTab('order-entry');
                                  }}
                                  className="flex-1 py-2 px-3 rounded-xl bg-[#0d5c3f] hover:bg-[#09442e] text-white text-xs font-semibold cursor-pointer"
                                >
                                  Order
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* SELLER: MANUAL ORDER ENTRY (Simplified single-column, essential fields only) */}
            {sellerTab === 'order-entry' && (
              <div className="max-w-xl mx-auto bg-white rounded-3xl border border-[#e6dfd0] p-6 sm:p-8 shadow-sm space-y-6">
                <div className="space-y-1">
                  <h2 className="text-2xl font-bold text-[#083b28]">Manual Order</h2>
                  <p className="text-xs text-stone-600">
                    Submit a customer order quickly. Your profit moves from Pending to Available once Delivered.
                  </p>
                </div>

                {!isApprovedSeller ? (
                  <div className="p-6 rounded-2xl bg-[#faf7f0] border border-[#c9a227]/60 text-stone-900 text-sm">
                    Your seller account must be <strong>Approved</strong> by Admin before submitting orders.
                  </div>
                ) : products.length === 0 ? (
                  <div className="p-8 text-center text-sm text-stone-600 bg-[#faf7f0] rounded-2xl border border-[#e6dfd0]">
                    No products available in the catalog yet. Ask Admin to add catalog items first.
                  </div>
                ) : (
                  <form onSubmit={handleSellerPlaceOrder} className="space-y-4">
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <label className="block text-xs font-semibold text-stone-700">
                          Products (tick one or more)
                        </label>
                        <span className="text-[11px] font-semibold text-[#0d5c3f]">
                          {products.filter((p) => Boolean(selectedOrderItems[p.id])).length} selected
                        </span>
                      </div>
                      <div className="space-y-2 max-h-80 overflow-y-auto pr-0.5">
                        {products.map((p) => {
                          const draft = selectedOrderItems[p.id];
                          const isSelected = Boolean(draft);
                          const itemQty = isSelected ? Math.max(1, Number(draft.qty) || 1) : 1;
                          const rawPrice = isSelected ? String(draft.sellingPrice ?? '').trim() : '';
                          const parsedPrice = isSelected ? (rawPrice === '' ? 0 : Number(rawPrice)) : p.mrp;
                          const itemPrice = isSelected
                            ? Math.max(0, Number.isFinite(parsedPrice) ? parsedPrice : 0)
                            : p.mrp;
                          const lineSubtotal = itemPrice * itemQty;

                          return (
                            <div
                              key={p.id}
                              className={`rounded-xl border transition-colors ${
                                isSelected
                                  ? 'bg-emerald-50/60 border-[#0d5c3f]'
                                  : 'bg-[#faf7f0] border-[#dfd7c5] hover:border-[#0d5c3f]/50'
                              }`}
                            >
                              <label className="flex items-start gap-3 p-3 cursor-pointer select-none">
                                <input
                                  type="checkbox"
                                  checked={isSelected}
                                  onChange={() => toggleManualOrderProduct(p)}
                                  className="mt-0.5 w-4 h-4 accent-[#0d5c3f] rounded cursor-pointer shrink-0"
                                />
                                <div className="min-w-0 flex-1">
                                  <span className="text-sm font-semibold text-stone-900 block leading-snug">
                                    {p.title}
                                  </span>
                                  <span className="text-[11px] text-stone-600 font-mono tabular-nums block mt-0.5">
                                    Reseller ৳{p.price} / MRP ৳{p.mrp}
                                  </span>
                                </div>
                                {isSelected && (
                                  <span className="text-xs font-bold font-mono tabular-nums text-[#0d5c3f] shrink-0">
                                    ৳{lineSubtotal}
                                  </span>
                                )}
                              </label>

                              {isSelected && (
                                <div className="px-3 pb-3 pt-2 border-t border-[#dfd7c5]/80 grid grid-cols-2 gap-3">
                                  <div>
                                    <label className="block text-[11px] font-semibold text-stone-700 mb-1">
                                      Quantity
                                    </label>
                                    <input
                                      type="number"
                                      min={1}
                                      required
                                      value={draft.qty}
                                      onChange={(e) => updateManualOrderItemQty(p.id, e.target.value)}
                                      className="w-full px-3 py-2 bg-white border border-[#dfd7c5] rounded-xl text-sm font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0d5c3f]/30 focus:border-[#0d5c3f]"
                                    />
                                  </div>
                                  <div>
                                    <label className="block text-[11px] font-semibold text-stone-700 mb-1">
                                      Selling Price / Unit (৳)
                                    </label>
                                    <input
                                      type="number"
                                      min={0}
                                      required
                                      value={draft.sellingPrice}
                                      onChange={(e) => updateManualOrderItemPrice(p.id, e.target.value)}
                                      className="w-full px-3 py-2 bg-white border border-[#dfd7c5] rounded-xl text-sm font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0d5c3f]/30 focus:border-[#0d5c3f]"
                                    />
                                  </div>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    <div className="gold-hairline my-1" />

                    <div>
                      <label className="block text-xs font-semibold text-stone-700 mb-1">Customer Name</label>
                      <input
                        type="text"
                        required
                        value={orderCustomerName}
                        onChange={(e) => setOrderCustomerName(e.target.value)}
                        placeholder="Customer full name"
                        className="w-full px-3.5 py-2.5 bg-[#faf7f0] border border-[#dfd7c5] rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#0d5c3f]/30 focus:border-[#0d5c3f]"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-stone-700 mb-1">Customer Phone</label>
                      <input
                        type="tel"
                        required
                        value={orderCustomerPhone}
                        onChange={(e) => setOrderCustomerPhone(e.target.value)}
                        placeholder="01XXXXXXXXX"
                        className="w-full px-3.5 py-2.5 bg-[#faf7f0] border border-[#dfd7c5] rounded-xl text-sm font-mono focus:outline-none focus:ring-2 focus:ring-[#0d5c3f]/30 focus:border-[#0d5c3f]"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-stone-700 mb-1">Delivery Address</label>
                      <textarea
                        rows={2}
                        required
                        value={orderCustomerAddress}
                        onChange={(e) => setOrderCustomerAddress(e.target.value)}
                        placeholder="House, Road, Area, District"
                        className="w-full px-3.5 py-2.5 bg-[#faf7f0] border border-[#dfd7c5] rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#0d5c3f]/30 focus:border-[#0d5c3f]"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-stone-700 mb-1">Delivery Zone</label>
                      <select
                        value={orderZone}
                        onChange={(e) => setOrderZone(e.target.value as 'inside' | 'outside' | 'free')}
                        className="w-full px-3.5 py-2.5 bg-[#faf7f0] border border-[#dfd7c5] rounded-xl text-sm"
                      >
                        <option value="inside">Inside Dhaka (৳{siteContent.insideDhakaCost})</option>
                        <option value="outside">Outside Dhaka (৳{siteContent.outsideDhakaCost})</option>
                        <option value="free">Free delivery (৳0)</option>
                      </select>
                    </div>

                    <div>
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <label className="block text-xs font-semibold text-stone-700">Advance Paid (৳ — optional)</label>
                        <button
                          type="button"
                          onClick={handleToggleSellerCodZero}
                          aria-pressed={orderCodZeroMode}
                          className={`px-2.5 py-0.5 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
                            orderCodZeroMode
                              ? 'bg-[#0d5c3f] text-white border-[#0d5c3f]'
                              : 'bg-[#faf7f0] text-[#0d5c3f] border-[#0d5c3f]/40 hover:bg-emerald-50'
                          }`}
                        >
                          COD ৳0
                        </button>
                      </div>
                      <input
                        type="number"
                        min={0}
                        value={orderAdvancePaid}
                        onChange={(e) => {
                          const nextVal = e.target.value;
                          if (orderCodZeroMode && nextVal !== String(sellerOrderDraftFullTotal)) {
                            setOrderCodZeroMode(false);
                          }
                          setOrderAdvancePaid(nextVal);
                        }}
                        className="w-full px-3.5 py-2.5 bg-[#faf7f0] border border-[#dfd7c5] rounded-xl text-sm font-mono tabular-nums"
                      />
                    </div>

                    {(() => {
                      const selectedEntries = products
                        .filter((p) => Boolean(selectedOrderItems[p.id]))
                        .map((prod) => {
                          const draft = selectedOrderItems[prod.id];
                          const qty = Math.max(1, Number(draft.qty) || 1);
                          const rawPrice = String(draft.sellingPrice ?? '').trim();
                          const parsedPrice = rawPrice === '' ? 0 : Number(rawPrice);
                          const unitPrice = Math.max(0, Number.isFinite(parsedPrice) ? parsedPrice : 0);
                          const lineSubtotal = unitPrice * qty;
                          const lineProfit = Math.max(0, (unitPrice - prod.price) * qty);
                          return { prod, qty, unitPrice, lineSubtotal, lineProfit };
                        });
                      const subtotal = selectedEntries.reduce((sum, entry) => sum + entry.lineSubtotal, 0);
                      const totalQty = selectedEntries.reduce((sum, entry) => sum + entry.qty, 0);
                      const delivery =
                        orderZone === 'free'
                          ? 0
                          : orderZone === 'inside'
                          ? siteContent.insideDhakaCost
                          : siteContent.outsideDhakaCost;
                      const fullOrderTotal = Math.max(0, subtotal + delivery);
                      const adv = orderCodZeroMode ? fullOrderTotal : Math.max(0, Number(orderAdvancePaid) || 0);
                      const total = Math.max(0, fullOrderTotal - adv);
                      const estProfit = selectedEntries.reduce((sum, entry) => sum + entry.lineProfit, 0);

                      return (
                        <div className="p-4 rounded-2xl bg-[#faf7f0] border border-[#e5d39b] space-y-1.5 text-xs font-mono tabular-nums">
                          {selectedEntries.length === 0 ? (
                            <p className="text-stone-600 font-sans">
                              Tick at least one product above to calculate order totals.
                            </p>
                          ) : (
                            selectedEntries.map((entry) => (
                              <div key={entry.prod.id} className="flex justify-between gap-2 text-stone-700">
                                <span className="font-sans truncate">
                                  {entry.prod.title} ({entry.qty} × ৳{entry.unitPrice})
                                </span>
                                <span className="font-semibold text-stone-900 shrink-0">৳{entry.lineSubtotal}</span>
                              </div>
                            ))
                          )}
                          <div className={`flex justify-between ${selectedEntries.length > 0 ? 'pt-1.5 border-t border-[#e5d39b]/60' : ''}`}>
                            <span className="text-stone-600 font-sans">
                              Subtotal ({selectedEntries.length} {selectedEntries.length === 1 ? 'product' : 'products'}, {totalQty} qty):
                            </span>
                            <span className="font-semibold text-stone-900">৳{subtotal}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-stone-600 font-sans">Delivery Charge:</span>
                            <span className="font-semibold text-stone-900">৳{delivery}</span>
                          </div>
                          {adv > 0 && (
                            <>
                              <div className="flex justify-between">
                                <span className="text-stone-600 font-sans">Order Total:</span>
                                <span className="font-semibold text-stone-900">৳{fullOrderTotal}</span>
                              </div>
                              <div className="flex justify-between">
                                <span className="text-stone-600 font-sans">Advance Paid:</span>
                                <span className="font-semibold text-stone-900">-৳{adv}</span>
                              </div>
                            </>
                          )}
                          <div className="flex justify-between items-center pt-2 border-t border-[#e5d39b] text-sm">
                            <span className="font-bold font-sans text-[#0d5c3f]">
                              {total === 0 && (adv > 0 || orderCodZeroMode) ? 'COD:' : 'Total / COD:'}
                            </span>
                            <span className="font-bold text-[#0d5c3f]">
                              ৳{total}
                              {total === 0 && (adv > 0 || orderCodZeroMode) && (
                                <span className="ml-1.5 text-xs font-sans font-semibold text-emerald-700">• Fully paid</span>
                              )}
                            </span>
                          </div>
                          <div className="flex justify-between text-[#083b28] font-bold">
                            <span className="font-sans">Your Estimated Profit:</span>
                            <span>৳{estProfit}</span>
                          </div>
                        </div>
                      );
                    })()}

                    <button
                      type="submit"
                      disabled={busy || products.filter((p) => Boolean(selectedOrderItems[p.id])).length === 0}
                      className="w-full py-3 bg-[#0d5c3f] hover:bg-[#09442e] disabled:opacity-50 text-white font-semibold text-sm rounded-xl shadow-md cursor-pointer"
                    >
                      {busy ? 'Submitting...' : 'Submit Order'}
                    </button>
                  </form>
                )}
              </div>
            )}

            {/* SELLER: MY ORDERS */}
            {sellerTab === 'orders' && (
              <div className="space-y-6">
                <div className="flex flex-wrap justify-between items-center gap-3">
                  <div>
                    <h2 className="text-2xl font-bold text-[#083b28]">My Orders ({mySellerOrders.length})</h2>
                    <p className="text-xs text-stone-600">
                      Shows all orders placed by you or linked to your listed products.
                    </p>
                  </div>
                  {isApprovedSeller && (
                    <button
                      type="button"
                      onClick={() => setSellerTab('order-entry')}
                      className="px-4 py-2.5 bg-[#0d5c3f] hover:bg-[#09442e] text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 shadow-sm cursor-pointer"
                    >
                      <Plus className="w-4 h-4" /> New Manual Order
                    </button>
                  )}
                </div>

                <div className="bg-white rounded-3xl border border-[#e6dfd0] overflow-x-auto shadow-sm">
                  {mySellerOrders.length === 0 ? (
                    <div className="p-12 text-center text-sm text-stone-600">
                      No orders assigned to your account yet.
                    </div>
                  ) : (
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="bg-[#faf7f0] border-b border-[#ece5d5] text-stone-700 text-[11px] uppercase tracking-wider font-bold">
                          <th className="py-3 px-4">Order &amp; Courier</th>
                          <th className="py-3 px-4">Product</th>
                          <th className="py-3 px-4">Consignment &amp; Tracking</th>
                          <th className="py-3 px-4">Customer</th>
                          <th className="py-3 px-4">Total / COD &amp; Profit</th>
                          <th className="py-3 px-4">Status</th>
                          <th className="py-3 px-4 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#ece5d5] text-sm">
                        {mySellerOrders.map((order) => {
                          const total = computeOrderTotal(order);
                          const profit = computeOrderProfit(order, products);
                          const productNames = getOrderProductNames(order, products);
                          const { consignmentId, trackingUrl } = getOrderTrackingInfo(order);
                          const { currentStage, courierEntered } = resolveOrderFulfilmentStage(
                            order,
                            liveCourierMap[order.id]
                          );
                          const isTerminal = order.status === 'Cancelled' || order.status === 'Returned';
                          const effectiveStatusLabel = isTerminal ? order.status : currentStage;
                          return (
                            <tr
                              key={order.id}
                              onClick={() => setInspectedOrder(order)}
                              className="hover:bg-[#faf7f0]/70 cursor-pointer"
                            >
                              <td className="py-4 px-4 align-top">
                                <span className="font-bold font-mono text-stone-900 block">{shortOrderCode(order.id)}</span>
                                <span className="text-xs text-[#0d5c3f] font-semibold block">
                                  {order.courier}
                                </span>
                              </td>
                              <td className="py-4 px-4 align-top max-w-[220px]">
                                {productNames.length > 0 ? (
                                  <div className="space-y-0.5">
                                    {productNames.map((name, idx) => (
                                      <span key={idx} className="font-semibold text-stone-900 text-xs block leading-snug">
                                        {name}
                                      </span>
                                    ))}
                                  </div>
                                ) : (
                                  <span className="text-xs text-stone-500">—</span>
                                )}
                              </td>
                              <td className="py-4 px-4 align-top" onClick={(e) => e.stopPropagation()}>
                                {!consignmentId && !trackingUrl ? (
                                  <div className="space-y-1.5">
                                    <span className="text-xs text-stone-500 italic block">Not booked yet</span>
                                    {bookingErrors[order.id] && (
                                      <span className="text-[11px] text-rose-700 font-semibold block break-words">
                                        {bookingErrors[order.id]}
                                      </span>
                                    )}
                                    {(!order.courier || order.courier.toLowerCase().includes('steadfast')) && (
                                      <button
                                        type="button"
                                        disabled={bookingOrderId === order.id}
                                        onClick={() => void handleBookCourier(order)}
                                        className="px-2.5 py-1 rounded-lg bg-[#c9a227] hover:bg-[#b08d1f] disabled:opacity-60 text-white text-[11px] font-semibold inline-flex items-center gap-1"
                                      >
                                        <Truck className="w-3 h-3" />
                                        {bookingOrderId === order.id ? 'Booking...' : 'Book courier'}
                                      </button>
                                    )}
                                  </div>
                                ) : (
                                  <div className="space-y-1 text-xs">
                                    <div className="font-mono text-stone-900 font-semibold break-all">
                                      <span className="text-stone-500 font-sans font-medium">Consignment ID: </span>
                                      {consignmentId || '—'}
                                    </div>
                                    {trackingUrl ? (
                                      <div className="space-y-0.5">
                                        <a
                                          href={trackingUrl}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          className="inline-flex items-center gap-1 font-semibold text-[#0d5c3f] hover:text-[#083b28] underline underline-offset-2 break-all"
                                        >
                                          <span>{trackingUrl.replace(/^https?:\/\//, '')}</span>
                                          <ExternalLink className="w-3 h-3 shrink-0" />
                                        </a>
                                        <span className={`block text-[11px] ${courierEntered ? 'text-emerald-700 font-semibold' : 'text-amber-800'}`}>
                                          {courierEntered
                                            ? 'Courier entered — link active (ট্র্যাকিং লিংক সচল)'
                                            : 'Link works after courier entry (কুরিয়ার এন্ট্রির পর লিংক কাজ করবে)'}
                                        </span>
                                      </div>
                                    ) : (
                                      <span className="text-stone-500 block">No tracking link</span>
                                    )}
                                  </div>
                                )}
                              </td>
                              <td className="py-4 px-4 align-top">
                                <span className="font-semibold text-stone-900 block">{order.customerName}</span>
                                <span className="text-xs text-stone-600 font-mono">{order.customerPhone || '—'}</span>
                              </td>
                              <td className="py-4 px-4 align-top font-mono tabular-nums text-xs">
                                <span className="font-bold text-stone-900 block">
                                  Total: ৳{order.subtotal + order.delivery_charge} | COD: ৳{total}
                                </span>
                                {total === 0 && (order.advancePaid > 0 || order.subtotal + order.delivery_charge > 0) && (
                                  <span className="text-[11px] font-sans font-semibold text-emerald-700 block">
                                    Fully paid • No COD due
                                  </span>
                                )}
                                <span className="font-bold text-[#0d5c3f] block">Profit: ৳{profit}</span>
                              </td>
                              <td className="py-4 px-4 align-top">
                                <span className={`px-2.5 py-1 rounded-lg text-xs font-semibold inline-block ${getOrderStatusBadgeClass(effectiveStatusLabel)}`}>
                                  {effectiveStatusLabel}
                                </span>
                              </td>
                              <td className="py-4 px-4 align-top text-right" onClick={(e) => e.stopPropagation()}>
                                <div className="inline-flex flex-wrap justify-end items-center gap-1.5">
                                  {!isAdminPersonalOrder(order) &&
                                    isOrderAssignedToSeller(order, currentUser.id, products) && (
                                      <>
                                        <button
                                          type="button"
                                          onClick={() => setEditOrderModal(order)}
                                          className="px-2.5 py-1.5 rounded-lg bg-[#f4efe4] hover:bg-[#ebe3d2] text-xs font-semibold text-stone-900 inline-flex items-center gap-1 cursor-pointer"
                                        >
                                          <Edit3 className="w-3.5 h-3.5" /> Edit
                                        </button>
                                        <button
                                          type="button"
                                          disabled={requestingDeleteOrderId === order.id}
                                          onClick={() => void handleRequestOrderDeletion(order)}
                                          className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1 cursor-pointer border disabled:opacity-60 ${
                                            deletionRequestedOrders[order.id]
                                              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                                              : 'bg-amber-50 hover:bg-amber-100 border-amber-200 text-amber-900'
                                          }`}
                                        >
                                          <MessageCircle className="w-3.5 h-3.5" />
                                          {requestingDeleteOrderId === order.id
                                            ? 'পাঠানো হচ্ছে...'
                                            : deletionRequestedOrders[order.id]
                                            ? 'অ্যাডমিনকে জানানো হয়েছে'
                                            : 'ডিলিটের জন্য অ্যাডমিনকে জানান'}
                                        </button>
                                      </>
                                    )}
                                  <button
                                    type="button"
                                    onClick={() => handleSyncOrderTracking(order)}
                                    className="px-3 py-1.5 rounded-lg bg-[#f4efe4] hover:bg-[#ebe3d2] text-xs font-semibold text-stone-900 inline-flex items-center gap-1"
                                  >
                                    <RefreshCw className="w-3.5 h-3.5" /> Sync
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  )}
                </div>
              </div>
            )}

            {/* SELLER: WALLET */}
            {sellerTab === 'wallet' && (
              <div className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="bg-white rounded-3xl border border-[#e6dfd0] border-t-4 border-t-[#0d5c3f] p-6 shadow-sm">
                    <span className="text-xs font-bold text-stone-700 uppercase tracking-wider">Available Balance</span>
                    <p className="text-3xl font-bold font-mono tabular-nums text-[#0d5c3f] mt-2">৳{myWithdrawableBalance}</p>
                    {myPendingHold > 0 && (
                      <p className="text-xs text-stone-700 mt-1 font-semibold tabular-nums">
                        ৳{myPendingHold} held in pending withdrawal (Wallet total: ৳{currentWallet.available_balance})
                      </p>
                    )}
                  </div>
                  <div className="bg-white rounded-3xl border border-[#e6dfd0] border-t-4 border-t-[#c9a227] p-6 shadow-sm">
                    <span className="text-xs font-bold text-stone-700 uppercase tracking-wider">Pending Profit</span>
                    <p className="text-3xl font-bold font-mono tabular-nums text-stone-900 mt-2">৳{currentWallet.pending_profit}</p>
                    <p className="text-xs text-stone-600 mt-1">Moves to Available when orders are Delivered</p>
                  </div>
                  <div className="bg-white rounded-3xl border border-[#e6dfd0] border-t-4 border-t-[#083b28] p-6 shadow-sm">
                    <span className="text-xs font-bold text-stone-700 uppercase tracking-wider">Total Withdrawn</span>
                    <p className="text-3xl font-bold font-mono tabular-nums text-[#083b28] mt-2">৳{myTotalWithdrawn}</p>
                    <p className="text-xs text-stone-600 mt-1">Sum of Approved payouts</p>
                  </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                  <div className="bg-white rounded-3xl border border-[#e6dfd0] p-6 shadow-sm space-y-4">
                    <h3 className="text-lg font-bold text-[#083b28]">Request Payout</h3>
                    <form onSubmit={handleRequestWithdrawal} className="space-y-3">
                      <div>
                        <label className="block text-xs font-semibold text-stone-800 mb-1">Method</label>
                        <select
                          value={wdrMethod}
                          onChange={(e) => setWdrMethod(e.target.value as 'bKash' | 'Nagad')}
                          className="w-full px-3 py-2.5 bg-[#faf7f0] border border-[#dfd7c5] rounded-xl text-sm"
                        >
                          <option value="bKash">bKash</option>
                          <option value="Nagad">Nagad</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-stone-800 mb-1">Account Number</label>
                        <input
                          type="tel"
                          required
                          value={wdrNumber}
                          onChange={(e) => setWdrNumber(e.target.value)}
                          placeholder="01XXXXXXXXX"
                          className="w-full px-3 py-2.5 bg-[#faf7f0] border border-[#dfd7c5] rounded-xl text-sm font-mono"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-stone-800 mb-1">Amount (৳)</label>
                        <input
                          type="number"
                          min={1}
                          max={myWithdrawableBalance || undefined}
                          required
                          value={wdrAmount}
                          onChange={(e) => setWdrAmount(e.target.value)}
                          placeholder={`Min ৳${MIN_WITHDRAWAL_AMOUNT} — Max ৳${myWithdrawableBalance}`}
                          className="w-full px-3 py-2.5 bg-[#faf7f0] border border-[#dfd7c5] rounded-xl text-sm font-mono tabular-nums"
                        />
                        <p className="text-[11px] text-stone-600 mt-1 font-medium tabular-nums">
                          Minimum withdrawal is ৳{MIN_WITHDRAWAL_AMOUNT}. Maximum: ৳{myWithdrawableBalance}.
                        </p>
                      </div>
                      <button
                        type="submit"
                        disabled={busy || myWithdrawableBalance <= 0}
                        className="w-full py-2.5 bg-[#0d5c3f] hover:bg-[#09442e] disabled:opacity-50 text-white font-semibold text-sm rounded-xl shadow-sm cursor-pointer"
                      >
                        Submit Withdrawal Request
                      </button>
                    </form>
                  </div>

                  <div className="lg:col-span-2 bg-white rounded-3xl border border-[#e6dfd0] overflow-x-auto shadow-sm">
                    <div className="px-6 py-4 border-b border-[#ece5d5] bg-[#faf7f0]/70">
                      <h3 className="text-base font-bold text-[#083b28]">Withdrawal History</h3>
                    </div>
                    {myWithdrawals.length === 0 ? (
                      <div className="p-10 text-center text-sm text-stone-600">
                        No withdrawal requests submitted yet.
                      </div>
                    ) : (
                      <table className="w-full text-left border-collapse text-sm">
                        <thead>
                          <tr className="bg-[#faf7f0] border-b border-[#ece5d5] text-[11px] uppercase font-bold text-stone-700">
                            <th className="py-3 px-6">ID &amp; Date</th>
                            <th className="py-3 px-6">Method &amp; Number</th>
                            <th className="py-3 px-6">Amount</th>
                            <th className="py-3 px-6">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#ece5d5]">
                          {myWithdrawals.map((w) => (
                            <tr key={w.id}>
                              <td className="py-3.5 px-6">
                                <span className="font-bold font-mono text-stone-900 block">{shortWithdrawalCode(w.id)}</span>
                                <span className="text-xs text-stone-600 tabular-nums">
                                  {new Date(w.created_at).toLocaleDateString()}
                                </span>
                              </td>
                              <td className="py-3.5 px-6 font-mono text-xs text-stone-800">
                                {w.method} — {w.number}
                              </td>
                              <td className="py-3.5 px-6 font-mono tabular-nums font-bold text-stone-900">৳{w.amount}</td>
                              <td className="py-3.5 px-6">
                                <span
                                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold ${
                                    w.status === 'Approved'
                                      ? 'bg-emerald-100 text-emerald-900'
                                      : w.status === 'Rejected'
                                      ? 'bg-rose-100 text-rose-900'
                                      : 'bg-amber-100 text-amber-950'
                                  }`}
                                >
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
              </div>
            )}

            {/* SELLER: MESSAGES */}
            {sellerTab === 'messages' && (
              <ChatPanel
                currentUser={currentUser}
                profiles={profiles}
                messages={visibleMessages}
                products={products}
                orders={mySellerOrders}
                cloudinaryCloudName={siteSettings.cloudinaryCloudName}
                cloudinaryUploadPreset={siteSettings.cloudinaryUploadPreset}
                initialProductId={chatProductId}
                initialOrderId={chatOrderId}
                typingByChannel={typingByChannel}
                onTypingChange={handleTypingChange}
                onSendMessage={handleSendMessage}
                onDeleteMessageForMe={handleDeleteMessageForMe}
                onDeleteMessageForEveryone={handleDeleteMessageForEveryone}
                onEditMessage={handleEditMessage}
                onToggleReaction={handleToggleReaction}
                onMarkMessagesSeen={handleMarkMessagesSeen}
                onRefresh={() => refreshAllData()}
              />
            )}

            {/* SELLER: PROFILE */}
            {sellerTab === 'profile' && (
              <div className="max-w-xl mx-auto bg-white rounded-3xl border border-[#e6dfd0] p-6 sm:p-8 shadow-sm space-y-6">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h2 className="text-2xl font-bold text-[#083b28]">Seller Profile</h2>
                    <p className="text-xs text-stone-600">{currentUser.email}</p>
                  </div>
                  <span
                    className={`px-3 py-1 rounded-lg text-xs font-bold uppercase ${
                      currentUser.status === 'approved'
                        ? 'bg-emerald-100 text-emerald-800'
                        : currentUser.status === 'rejected'
                        ? 'bg-rose-100 text-rose-800'
                        : 'bg-amber-100 text-amber-900'
                    }`}
                  >
                    {currentUser.status}
                  </span>
                </div>

                <form onSubmit={handleSaveMyProfile} className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-stone-700 mb-1">Full Name</label>
                      <input
                        type="text"
                        required
                        value={profileName}
                        onChange={(e) => setProfileName(e.target.value)}
                        className="w-full px-3 py-2.5 bg-[#faf7f0] border border-[#dfd7c5] rounded-xl text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-stone-700 mb-1">Shop Name</label>
                      <input
                        type="text"
                        value={profileShopName}
                        onChange={(e) => setProfileShopName(e.target.value)}
                        placeholder="Your shop name"
                        className="w-full px-3 py-2.5 bg-[#faf7f0] border border-[#dfd7c5] rounded-xl text-sm"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-stone-700 mb-1">Phone</label>
                      <input
                        type="tel"
                        value={profilePhone}
                        onChange={(e) => setProfilePhone(e.target.value)}
                        className="w-full px-3 py-2.5 bg-[#faf7f0] border border-[#dfd7c5] rounded-xl text-sm font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-stone-700 mb-1">Address</label>
                      <input
                        type="text"
                        value={profileAddress}
                        onChange={(e) => setProfileAddress(e.target.value)}
                        placeholder="Area, City"
                        className="w-full px-3 py-2.5 bg-[#faf7f0] border border-[#dfd7c5] rounded-xl text-sm"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-stone-700 mb-1">Payout Method</label>
                      <select
                        value={profilePayoutMethod}
                        onChange={(e) => setProfilePayoutMethod(e.target.value as 'bKash' | 'Nagad')}
                        className="w-full px-3 py-2.5 bg-[#faf7f0] border border-[#dfd7c5] rounded-xl text-sm"
                      >
                        <option value="bKash">bKash</option>
                        <option value="Nagad">Nagad</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-stone-700 mb-1">bKash / Nagad Number</label>
                      <input
                        type="tel"
                        value={profilePayoutNumber}
                        onChange={(e) => setProfilePayoutNumber(e.target.value)}
                        className="w-full px-3 py-2.5 bg-[#faf7f0] border border-[#dfd7c5] rounded-xl text-sm font-mono"
                      />
                    </div>
                  </div>
                  <button
                    type="submit"
                    disabled={busy}
                    className="w-full py-3 bg-[#0d5c3f] hover:bg-[#09442e] disabled:opacity-50 text-white font-semibold text-sm rounded-xl shadow-md cursor-pointer"
                  >
                    {busy ? 'Saving...' : 'Save Profile'}
                  </button>
                </form>
              </div>
            )}
          </div>
        )}

        {/* ============================================================ */}
        {/* ADMIN DASHBOARD                                              */}
        {/* ============================================================ */}
        {isAdmin && (
          <div className="space-y-6">

            {/* ADMIN: ACCOUNTING (হিসাব) */}
            {adminTab === 'accounting' && (
              <AdminAccountingPanel
                summary={adminAccounting}
                orders={orders}
                products={products}
                profiles={profiles}
                wallets={wallets}
                withdrawals={withdrawals}
                busy={busy}
                onRefresh={() => refreshAllData()}
                onNavigate={(tab) => setAdminTab(tab)}
              />
            )}

            {/* ADMIN: PRODUCTS (HOME) */}
            {adminTab === 'catalog' && (
              <div className="space-y-7">
                <HeroSection siteSettings={siteSettings} siteContent={siteContent} />
                <DailySection />{siteSettings.noticeVisible && (siteSettings.noticeText || '').trim() && (<section className="bg-amber-50 border border-amber-200 rounded-3xl px-5 py-4 shadow-sm"><p className="text-[11px] font-bold uppercase tracking-[0.2em] text-amber-700">Notice Board</p>{siteSettings.noticeTitle ? (<h3 className="mt-1 text-base font-bold text-[#083b28]">{siteSettings.noticeTitle}</h3>) : null}<p className="mt-1 text-sm leading-relaxed text-stone-800 whitespace-pre-line">{splitTextWithLinks(siteSettings.noticeText).map((seg, idx) => seg.type === 'link' && seg.href ? (<a key={idx} href={seg.href} target="_blank" rel="noopener noreferrer" className="text-[#0d5c3f] underline underline-offset-2 hover:text-[#083b28] break-all font-medium">{seg.text}</a>) : (<React.Fragment key={idx}>{seg.text}</React.Fragment>))}</p></section>)}

                <div className="flex flex-wrap justify-between items-center gap-3">
                  <div>
                    <h2 className="text-2xl font-bold text-[#083b28]">Products Catalog ({products.length})</h2>
                    <p className="text-xs text-stone-600">Add, edit, or delete products directly in Supabase.</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setAddProductModalOpen(true)}
                    className="px-4 py-2.5 bg-[#0d5c3f] hover:bg-[#09442e] text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 shadow-sm cursor-pointer"
                  >
                    <Plus className="w-4 h-4" /> Add Product
                  </button>
                </div>

                <div className="bg-white rounded-3xl border border-[#e6dfd0] p-5 shadow-sm space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-bold text-[#083b28]">
                        Catalogs ({siteContent.categories.length})
                      </h3>
                      <p className="text-xs text-stone-600">
                        Add catalogs one by one with separate Bengali names (spaces supported).
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-col sm:flex-row gap-2.5">
                    <input
                      type="text"
                      value={newCatalogName}
                      onChange={(e) => setNewCatalogName(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          void handleAddCatalog();
                        }
                      }}
                      placeholder="নতুন ক্যাটালগের নাম লিখুন (যেমন: কাস্টম গিফট বক্স)"
                      className="flex-1 px-4 py-2.5 bg-[#faf7f0] border border-[#dfd7c5] rounded-xl text-sm text-stone-900 placeholder:text-stone-500 focus:outline-none focus:ring-2 focus:ring-[#0d5c3f]/30 focus:border-[#0d5c3f]"
                    />
                    <button
                      type="button"
                      disabled={busy || !newCatalogName.trim()}
                      onClick={() => void handleAddCatalog()}
                      className="px-4 py-2.5 bg-[#0d5c3f] hover:bg-[#09442e] disabled:opacity-50 text-white rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 shadow-sm cursor-pointer shrink-0"
                    >
                      <Plus className="w-4 h-4" /> Add Catalog
                    </button>
                  </div>

                  <div className="space-y-2.5">
                    {siteContent.categories.map((cat, idx) => {
                      const count = products.filter((p) => p.category === cat).length;
                      const isEditing = editingCatalogIndex === idx;
                      const isActiveFilter = adminCatalogFilter === cat;
                      return (
                        <div
                          key={`${cat}-${idx}`}
                          className={`px-4 py-2.5 rounded-xl border flex flex-wrap items-center justify-between gap-3 ${
                            isActiveFilter
                              ? 'bg-emerald-50 border-[#0d5c3f]/40'
                              : 'bg-[#faf7f0] border-[#e6dfd0]'
                          }`}
                        >
                          {isEditing ? (
                            <div className="flex-1 flex flex-wrap items-center gap-2">
                              <input
                                type="text"
                                value={editingCatalogValue}
                                onChange={(e) => setEditingCatalogValue(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    e.preventDefault();
                                    void handleSaveEditedCatalog(idx);
                                  } else if (e.key === 'Escape') {
                                    setEditingCatalogIndex(null);
                                    setEditingCatalogValue('');
                                  }
                                }}
                                className="flex-1 min-w-[180px] px-3 py-1.5 bg-white border border-[#0d5c3f] rounded-lg text-sm text-stone-900 focus:outline-none"
                              />
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => void handleSaveEditedCatalog(idx)}
                                className="px-3 py-1.5 rounded-lg bg-[#0d5c3f] hover:bg-[#09442e] text-white text-xs font-semibold cursor-pointer"
                              >
                                Save
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingCatalogIndex(null);
                                  setEditingCatalogValue('');
                                }}
                                className="px-3 py-1.5 rounded-lg bg-white border border-[#dfd7c5] text-stone-700 text-xs font-semibold cursor-pointer"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <>
                              <button
                                type="button"
                                onClick={() =>
                                  setAdminCatalogFilter((prev) => (prev === cat ? 'All' : cat))
                                }
                                className="text-left flex items-center gap-2.5 cursor-pointer"
                              >
                                <span className="text-sm font-semibold text-[#083b28] whitespace-pre-wrap">
                                  {cat}
                                </span>
                                <span className="text-[11px] text-stone-600 font-mono">
                                  ({count})
                                </span>
                              </button>
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => {
                                    setEditingCatalogIndex(idx);
                                    setEditingCatalogValue(cat);
                                  }}
                                  className="px-2.5 py-1.5 rounded-lg bg-white border border-[#dfd7c5] hover:bg-[#f4efe4] text-stone-800 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                                >
                                  <Edit3 className="w-3.5 h-3.5" /> Edit
                                </button>
                                <button
                                  type="button"
                                  disabled={busy || siteContent.categories.length <= 1}
                                  onClick={() => void handleRemoveCatalog(idx)}
                                  className="px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 disabled:opacity-40 text-rose-800 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {adminCatalogFilter !== 'All' && (
                    <div className="flex items-center justify-between text-xs text-stone-700 pt-1">
                      <span>
                        Showing products in: <strong className="text-[#083b28]">{adminCatalogFilter}</strong>
                      </span>
                      <button
                        type="button"
                        onClick={() => setAdminCatalogFilter('All')}
                        className="font-semibold text-[#0d5c3f] hover:underline cursor-pointer"
                      >
                        Show all products
                      </button>
                    </div>
                  )}
                </div>

                {visibleAdminProducts.length === 0 ? (
                  <div className="bg-white rounded-3xl border border-[#e6dfd0] p-12 text-center text-sm text-stone-600 shadow-sm">
                    {products.length === 0 ? (
                      <>
                        No products in Supabase yet. Click <strong className="text-stone-900">Add Product</strong> to create your first item.
                      </>
                    ) : (
                      <>No products in this catalog yet.</>
                    )}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
                    {visibleAdminProducts.map((product) => {
                      const profit = Math.max(0, Number(product.mrp) - Number(product.price));
                      return (
                        <div key={product.id} className="bg-white rounded-3xl border border-[#e6dfd0] overflow-hidden shadow-sm flex flex-col">
                          <div className="bg-[#f4efe4] relative overflow-hidden">
                            {product.image_url || product.drive_image_url ? (
                              <img
                                src={product.image_url || product.drive_image_url}
                                alt={product.title}
                                onError={(e) => {
                                  if (
                                    product.drive_image_url &&
                                    e.currentTarget.src !== product.drive_image_url
                                  ) {
                                    e.currentTarget.src = product.drive_image_url;
                                  }
                                }}
                                className="block max-w-full h-auto mx-auto"
                              />
                            ) : (
                              <div className="w-full h-36 flex items-center justify-center text-stone-600 text-xs font-semibold islamic-pattern-light">
                                No Image
                              </div>
                            )}
                            <span className="absolute top-3 right-3 px-2.5 py-1 rounded-lg bg-white/95 border border-[#e6dfd0] text-[10px] font-bold text-[#083b28] shadow-xs">
                              {product.status}
                            </span>
                            {product.uploaded_image_url && product.drive_image_url && (
                              <div className="border-t border-[#e6dfd0] bg-[#faf7f0]">
                                <a
                                  href={product.drive_link || product.drive_image_url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  title="Open Google Drive Photo"
                                  onClick={(e) => e.stopPropagation()}
                                  className="block"
                                >
                                  <img
                                    src={product.drive_image_url}
                                    alt={`${product.title} — Drive`}
                                    className="block max-w-full h-auto mx-auto"
                                  />
                                </a>
                              </div>
                            )}
                            {product.drive_link && (
                              <div className="px-3.5 py-2 bg-[#faf7f0] border-t border-[#e6dfd0] flex items-center justify-between gap-2">
                                <span className="text-[11px] font-semibold text-stone-600">Google Drive</span>
                                <a
                                  href={product.drive_link}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  onClick={(e) => e.stopPropagation()}
                                  className="text-[11px] font-bold text-[#0d5c3f] hover:text-[#083b28] inline-flex items-center gap-1"
                                >
                                  Drive Photo <ExternalLink className="w-3 h-3" />
                                </a>
                              </div>
                            )}
                          </div>
                          <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                            <div className="space-y-1">
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-[10px] font-bold uppercase text-stone-700">
                                  {product.category}
                                </span>
                                {getProductTestReason(product, testDataRegistry) && (
                                  <span className="px-2 py-0.5 rounded-md bg-amber-100 text-amber-900 text-[10px] font-bold uppercase">
                                    TEST
                                  </span>
                                )}
                              </div>
                              <h3 className="text-base font-bold text-[#083b28]">{product.title}</h3>
                              <div className="flex flex-wrap gap-2 pt-2 text-xs font-mono tabular-nums">
                                <span className="px-2.5 py-1 rounded-lg bg-[#faf7f0] border border-[#e6dfd0] text-stone-900">Reseller: ৳{product.price}</span>
                                <span className="px-2.5 py-1 rounded-lg bg-[#faf7f0] border border-[#e6dfd0] text-[#0d5c3f] font-bold">MRP: ৳{product.mrp}</span>
                                <span className="px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-[#083b28] font-bold">Seller Profit: ৳{profit}</span>
                                <span className="px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-200 text-amber-950 font-semibold">
                                  Cost: {product.cost !== null && product.cost !== undefined ? `৳${product.cost}` : '—'}
                                </span>
                                <span className="px-2.5 py-1 rounded-lg bg-[#0d5c3f]/10 border border-[#0d5c3f]/30 text-[#083b28] font-bold">
                                  Admin Profit: {product.cost !== null && product.cost !== undefined ? `৳${Math.max(0, product.price - product.cost)}` : '—'}
                                </span>
                              </div>
                            </div>
                            <div className="flex flex-wrap gap-2">
                              <button
                                type="button"
                                onClick={() => setEditProductModal(product)}
                                className="flex-1 py-2 rounded-xl bg-[#f4efe4] hover:bg-[#ebe3d2] text-stone-900 text-xs font-semibold flex items-center justify-center gap-1 cursor-pointer"
                              >
                                <Edit3 className="w-3.5 h-3.5" /> Edit
                              </button>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => setPendingDelete({ kind: 'product', product })}
                                className="py-2 px-3 rounded-xl bg-rose-50 hover:bg-rose-100 disabled:opacity-50 text-rose-800 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" /> Delete
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* ADMIN: COURIERS (stored in site_settings key='couriers') */}
            {adminTab === 'couriers' && (
              <div className="bg-white rounded-3xl border border-[#e6dfd0] p-6 sm:p-8 shadow-sm space-y-6 max-w-3xl">
                <div>
                  <h2 className="text-xl font-bold text-[#083b28]">Courier API Settings</h2><div className="mt-4"><label className="block text-xs font-semibold text-stone-700 mb-1">Default courier for new orders</label><select value={siteSettings.defaultCourierId || 'courier-steadfast'} onChange={async (e) => { const next = { ...siteSettings, defaultCourierId: e.target.value }; setSiteSettings(next); const client = getSupabaseClient(); if (client) { try { await upsertSiteSetting(client, 'default_courier_id', e.target.value); showToast('Default courier saved.'); } catch { showToast('Could not save the default courier.'); } } }} className="w-full px-3.5 py-2.5 bg-[#faf7f0] border border-[#dfd7c5] rounded-xl text-sm">{couriers.map((c) => (<option key={c.id} value={c.id}>{c.name}</option>))}</select><p className="text-[11px] text-stone-500 mt-1">New manual orders use this courier.</p></div>
                  <p className="text-xs text-stone-600 mt-1">
                    Only Admin manages couriers. Sellers pick from this list. Saved keys stay masked at all times — replace or clear them below and click Save.
                  </p>
                </div>

                <div className="space-y-3">
                  {couriers.map((c) => {
                    const spec = getCourierCredentialSpec(c.name);
                    const draft = courierCredDrafts[c.id] || {};

                    const renderCredentialField = (
                      field: 'apiKey' | 'secretKey',
                      label: string,
                      placeholder: string
                    ) => {
                      const savedVal = (field === 'apiKey' ? c.apiKey : c.secretKey || '').trim();
                      const hasSaved = Boolean(savedVal);
                      const isEditingDraft = draft[field] !== undefined;
                      const fieldToggleKey = `${c.id}:${field}`;
                      const isRevealed = Boolean(showApiKeys[fieldToggleKey]);
                      const displayValue = isEditingDraft
                        ? draft[field] || ''
                        : hasSaved
                        ? SAVED_KEY_MASK
                        : '';

                      return (
                        <div className="space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <label className="text-xs font-semibold text-stone-800">{label}</label>
                            <div className="flex items-center gap-2">
                              {hasSaved && !isEditingDraft && (
                                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-lg bg-emerald-50 text-[#083b28] border border-emerald-200">
                                  Saved (masked)
                                </span>
                              )}
                              {isEditingDraft && (draft[field] || '') === '' && hasSaved && (
                                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-lg bg-amber-100 text-amber-950 border border-amber-300">
                                  Will clear on Save
                                </span>
                              )}
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            <input
                              type={isRevealed && isEditingDraft ? 'text' : 'password'}
                              autoComplete="new-password"
                              value={displayValue}
                              onChange={(e) => {
                                const rawVal = e.target.value;
                                const nextVal =
                                  !isEditingDraft && hasSaved
                                    ? rawVal.replace(/•/g, '')
                                    : rawVal;
                                setCourierCredDrafts((prev) => ({
                                  ...prev,
                                  [c.id]: {
                                    ...prev[c.id],
                                    [field]: nextVal
                                  }
                                }));
                              }}
                              placeholder={hasSaved && !isEditingDraft ? SAVED_KEY_MASK : placeholder}
                              className="flex-1 px-3 py-2 bg-white border border-[#dfd7c5] rounded-xl text-xs font-mono"
                            />
                            <button
                              type="button"
                              title={
                                isEditingDraft
                                  ? isRevealed
                                    ? `Hide ${label}`
                                    : `Show ${label}`
                                  : `Saved ${label} stays masked — type a new value to replace`
                              }
                              onClick={() => {
                                if (!isEditingDraft && hasSaved) {
                                  showToast(`Saved ${label} stays masked for security. Type a new key or click Clear to replace it.`);
                                  return;
                                }
                                setShowApiKeys((prev) => ({
                                  ...prev,
                                  [fieldToggleKey]: !prev[fieldToggleKey]
                                }));
                              }}
                              className="p-2 rounded-xl bg-white border border-[#dfd7c5] text-stone-600 hover:bg-[#f4efe4]"
                            >
                              {isRevealed && isEditingDraft ? (
                                <EyeOff className="w-4 h-4" />
                              ) : (
                                <Eye className="w-4 h-4" />
                              )}
                            </button>
                            {(hasSaved || isEditingDraft) && (
                              <button
                                type="button"
                                onClick={() => {
                                  setCourierCredDrafts((prev) => ({
                                    ...prev,
                                    [c.id]: {
                                      ...prev[c.id],
                                      [field]: ''
                                    }
                                  }));
                                  setShowApiKeys((prev) => ({
                                    ...prev,
                                    [fieldToggleKey]: false
                                  }));
                                }}
                                className="px-2.5 py-2 rounded-xl bg-white border border-[#dfd7c5] hover:bg-[#f4efe4] text-stone-600 text-xs font-semibold"
                              >
                                Clear
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    };

                    return (
                      <div key={c.id} className="p-4 rounded-2xl bg-[#faf7f0] border border-[#e6dfd0] space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <span className="font-bold text-stone-900 text-sm">{c.name}</span>
                            <span className="ml-2 text-xs font-mono text-stone-600">Prefix: {c.prefix}</span>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              const next = couriers.filter((item) => item.id !== c.id);
                              saveCouriersToDb(next, `Removed courier ${c.name}.`);
                            }}
                            className="px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-800 text-xs font-semibold"
                          >
                            Remove
                          </button>
                        </div>

                        {spec.mode === 'manual' ? (
                          <div className="p-3 rounded-xl bg-white border border-[#e6dfd0] text-xs text-stone-700">
                            {spec.note}
                          </div>
                        ) : (
                          <div className="space-y-3">
                            {renderCredentialField('apiKey', spec.primaryLabel, spec.primaryPlaceholder)}
                            {spec.mode === 'dual' &&
                              renderCredentialField('secretKey', spec.secondaryLabel, spec.secondaryPlaceholder)}
                            <div className="space-y-1.5">
                              <div className="flex flex-wrap items-center justify-end gap-2">
                                {c.name.toLowerCase().includes('steadfast') && (
                                  <button
                                    type="button"
                                    disabled={checkingSteadfastBalance}
                                    onClick={async () => {
                                      const savedApiKey = (c.apiKey || '').trim();
                                      const savedSecretKey = (c.secretKey || '').trim();
                                      if (!savedApiKey || !savedSecretKey) {
                                        showToast('Steadfast API keys are not saved yet.');
                                        return;
                                      }
                                      setCheckingSteadfastBalance(true);
                                      try {
                                        const res = await fetch('/api/steadfast-balance', {
                                          method: 'POST',
                                          headers: { 'Content-Type': 'application/json' },
                                          body: JSON.stringify({
                                            apiKey: savedApiKey,
                                            secretKey: savedSecretKey
                                          })
                                        });
                                        const data = await res.json().catch(() => ({}));
                                        if (data?.success && data?.balance !== undefined && data?.balance !== null) {
                                          const balanceText = String(data.balance);
                                          setSteadfastBalances((prev) => ({
                                            ...prev,
                                            [c.id]: balanceText
                                          }));
                                          showToast(`Steadfast balance: ৳${balanceText}`);
                                        } else {
                                          showToast(data?.message || 'Could not fetch Steadfast balance.');
                                        }
                                      } catch {
                                        showToast('Steadfast API unavailable — try again.');
                                      } finally {
                                        setCheckingSteadfastBalance(false);
                                      }
                                    }}
                                    className="px-4 py-2 rounded-xl bg-[#0d5c3f] hover:bg-[#09442e] disabled:opacity-50 text-white text-xs font-semibold"
                                  >
                                    {checkingSteadfastBalance ? 'Checking...' : 'Check Balance'}
                                  </button>
                                )}
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={async () => {
                                    const nextApiKey =
                                      draft.apiKey !== undefined ? draft.apiKey.trim() : (c.apiKey || '').trim();
                                    const nextSecretKey =
                                      spec.mode === 'dual'
                                        ? draft.secretKey !== undefined
                                          ? draft.secretKey.trim()
                                          : (c.secretKey || '').trim()
                                        : '';
                                    const nextCouriers = couriers.map((item) =>
                                      item.id === c.id
                                        ? { ...item, apiKey: nextApiKey, secretKey: nextSecretKey }
                                        : item
                                    );
                                    await saveCouriersToDb(nextCouriers, `Saved ${c.name} API settings to Supabase.`);
                                    setCourierCredDrafts((prev) => {
                                      const copy = { ...prev };
                                      delete copy[c.id];
                                      return copy;
                                    });
                                    setShowApiKeys((prev) => ({
                                      ...prev,
                                      [`${c.id}:apiKey`]: false,
                                      [`${c.id}:secretKey`]: false
                                    }));
                                  }}
                                  className="px-4 py-2 rounded-xl bg-[#0d5c3f] hover:bg-[#09442e] disabled:opacity-50 text-white text-xs font-semibold"
                                >
                                  Save {c.name} Settings
                                </button>
                              </div>
                              {c.name.toLowerCase().includes('steadfast') && steadfastBalances[c.id] !== undefined && (
                                <p className="text-right text-xs font-semibold text-[#083b28] font-mono tabular-nums">
                                  Steadfast balance: ৳{steadfastBalances[c.id]}
                                </p>
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!newCourierName.trim()) return;
                    const next: CourierOption[] = [
                      ...couriers,
                      {
                        id: generateUuid(),
                        name: newCourierName.trim(),
                        prefix: newCourierPrefix.trim() || 'TRK-',
                        apiKey: '',
                        secretKey: ''
                      }
                    ];
                    setNewCourierName('');
                    setNewCourierPrefix('');
                    saveCouriersToDb(next, `Added courier ${newCourierName.trim()}.`);
                  }}
                  className="pt-4 border-t border-[#ece5d5] grid grid-cols-1 sm:grid-cols-3 gap-3"
                >
                  <input
                    type="text"
                    required
                    value={newCourierName}
                    onChange={(e) => setNewCourierName(e.target.value)}
                    placeholder="New courier name"
                    className="px-3 py-2.5 bg-[#faf7f0] border border-[#dfd7c5] rounded-xl text-sm"
                  />
                  <input
                    type="text"
                    value={newCourierPrefix}
                    onChange={(e) => setNewCourierPrefix(e.target.value)}
                    placeholder="Tracking prefix (e.g. EC-)"
                    className="px-3 py-2.5 bg-[#faf7f0] border border-[#dfd7c5] rounded-xl text-sm font-mono"
                  />
                  <button
                    type="submit"
                    disabled={busy}
                    className="py-2.5 bg-[#0d5c3f] hover:bg-[#09442e] text-white font-semibold text-sm rounded-xl"
                  >
                    + Add Courier
                  </button>
                </form>
              </div>
            )}

            {/* ADMIN: ALL ORDERS */}
            {adminTab === 'orders' && (
              <div className="space-y-4">
                <div className="flex flex-wrap justify-between items-center gap-3">
                  <div>
                    <h2 className="text-2xl font-bold text-[#083b28]">All Orders ({orders.length})</h2>
                    <p className="text-xs text-stone-600">Every edit saves directly to Supabase and syncs seller wallet profit.</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setCreateOrderModalOpen(true)}
                    className="px-4 py-2.5 bg-[#0d5c3f] hover:bg-[#09442e] text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 shadow-sm cursor-pointer"
                  >
                    <Plus className="w-4 h-4" /> Create Order
                  </button>
                </div>

                <div className="bg-white rounded-3xl border border-[#e6dfd0] overflow-x-auto shadow-sm">
                  {orders.length === 0 ? (
                    <div className="p-12 text-center text-sm text-stone-600">
                      No orders in Supabase yet.
                    </div>
                  ) : (
                    <table className="w-full text-left border-collapse text-sm">
                      <thead>
                        <tr className="bg-[#faf7f0] border-b border-[#ece5d5] text-[11px] uppercase font-bold text-stone-700">
                          <th className="py-3 px-4">Order &amp; Seller</th>
                          <th className="py-3 px-4">Product</th>
                          <th className="py-3 px-4">Consignment &amp; Tracking</th>
                          <th className="py-3 px-4">Customer</th>
                          <th className="py-3 px-4">Total / COD &amp; Profit</th>
                          <th className="py-3 px-4">Status</th>
                          <th className="py-3 px-4 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#ece5d5]">
                        {orders.map((order) => {
                          const total = computeOrderTotal(order);
                          const isAdminPersonal = isAdminPersonalOrder(order);
                          const profit = isAdminPersonal
                            ? computeAdminPersonalOrderProfit(order)
                            : computeOrderProfit(order, products);
                          const sellerAdminMetrics = !isAdminPersonal
                            ? computeSellerOrderAdminCostAndProfit(order, products)
                            : null;
                          const productNames = getOrderProductNames(order, products);
                          const { consignmentId, trackingUrl } = getOrderTrackingInfo(order);
                          const { currentStage, courierEntered } = resolveOrderFulfilmentStage(
                            order,
                            liveCourierMap[order.id]
                          );
                          const isTerminal = order.status === 'Cancelled' || order.status === 'Returned';
                          const effectiveStatusLabel = isTerminal ? order.status : currentStage;
                          return (
                            <tr key={order.id} className="hover:bg-[#faf7f0]/60">
                              <td className="py-4 px-4 align-top cursor-pointer" onClick={() => setInspectedOrder(order)}>
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <span className="font-bold font-mono text-stone-900">{shortOrderCode(order.id)}</span>
                                  {isAdminPersonal && (
                                    <span className="px-2 py-0.5 rounded-md bg-amber-100 text-amber-900 border border-amber-200 text-[10px] font-bold">
                                      Admin booking
                                    </span>
                                  )}
                                </div>
                                <span className="text-xs text-[#0d5c3f] font-semibold block">
                                  {order.courier}
                                </span>
                                <span className="text-[11px] text-stone-600">
                                  {isAdminPersonal ? 'Admin (Personal)' : `Seller: ${resolveOrderSellerName(order)}`}
                                </span>
                              </td>
                              <td className="py-4 px-4 align-top cursor-pointer max-w-[220px]" onClick={() => setInspectedOrder(order)}>
                                {productNames.length > 0 ? (
                                  <div className="space-y-0.5">
                                    {productNames.map((name, idx) => (
                                      <span key={idx} className="font-semibold text-stone-900 text-xs block leading-snug">
                                        {name}
                                      </span>
                                    ))}
                                  </div>
                                ) : (
                                  <span className="text-xs text-stone-500">—</span>
                                )}
                              </td>
                              <td className="py-4 px-4 align-top">
                                {!consignmentId && !trackingUrl ? (
                                  <div className="space-y-1.5">
                                    <span className="text-xs text-stone-500 italic block">Not booked yet</span>
                                    {bookingErrors[order.id] && (
                                      <span className="text-[11px] text-rose-700 font-semibold block break-words">
                                        {bookingErrors[order.id]}
                                      </span>
                                    )}
                                    {(!order.courier || order.courier.toLowerCase().includes('steadfast')) && (
                                      <button
                                        type="button"
                                        disabled={bookingOrderId === order.id}
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          void handleBookCourier(order);
                                        }}
                                        className="px-2.5 py-1 rounded-lg bg-[#c9a227] hover:bg-[#b08d1f] disabled:opacity-60 text-white text-[11px] font-semibold inline-flex items-center gap-1"
                                      >
                                        <Truck className="w-3 h-3" />
                                        {bookingOrderId === order.id ? 'Booking...' : 'Book courier'}
                                      </button>
                                    )}
                                  </div>
                                ) : (
                                  <div className="space-y-1 text-xs">
                                    <div className="font-mono text-stone-900 font-semibold break-all">
                                      <span className="text-stone-500 font-sans font-medium">Consignment ID: </span>
                                      {consignmentId || '—'}
                                    </div>
                                    {trackingUrl ? (
                                      <div className="space-y-0.5">
                                        <a
                                          href={trackingUrl}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          onClick={(e) => e.stopPropagation()}
                                          className="inline-flex items-center gap-1 font-semibold text-[#0d5c3f] hover:text-[#083b28] underline underline-offset-2 break-all"
                                        >
                                          <span>{trackingUrl.replace(/^https?:\/\//, '')}</span>
                                          <ExternalLink className="w-3 h-3 shrink-0" />
                                        </a>
                                        <span className={`block text-[11px] ${courierEntered ? 'text-emerald-700 font-semibold' : 'text-amber-800'}`}>
                                          {courierEntered
                                            ? 'Courier entered — link active (ট্র্যাকিং লিংক সচল)'
                                            : 'Link works after courier entry (কুরিয়ার এন্ট্রির পর লিংক কাজ করবে)'}
                                        </span>
                                      </div>
                                    ) : (
                                      <span className="text-stone-500 block">No tracking link</span>
                                    )}
                                  </div>
                                )}
                              </td>
                              <td className="py-4 px-4 align-top">
                                <span className="font-semibold text-stone-900 block">{order.customerName}</span>
                                <span className="text-xs text-stone-600 font-mono">{order.customerPhone || '—'}</span>
                              </td>
                              <td className="py-4 px-4 align-top font-mono tabular-nums text-xs">
                                <span className="font-bold text-stone-900 block">
                                  Total: ৳{order.subtotal + order.delivery_charge} | COD: ৳{total}
                                </span>
                                {total === 0 && (order.advancePaid > 0 || order.subtotal + order.delivery_charge > 0) && (
                                  <span className="text-[11px] font-sans font-semibold text-emerald-700 block">
                                    Fully paid • No COD due
                                  </span>
                                )}
                                {isAdminPersonal ? (
                                  <div className="mt-0.5 space-y-0.5">
                                    <span className="text-[11px] text-stone-600 block">
                                      Cost: ৳{order.adminPersonalMeta?.sellerCost ?? 0}
                                    </span>
                                    <span className="font-bold text-[#0d5c3f] block">
                                      Admin Net Profit: ৳{profit}
                                    </span>
                                  </div>
                                ) : (
                                  <div className="mt-0.5 space-y-0.5">
                                    <span className="font-semibold text-emerald-800 block">
                                      Seller Profit: ৳{profit}
                                    </span>
                                    <span className="text-[11px] text-stone-600 block">
                                      Cost:{' '}
                                      {sellerAdminMetrics?.totalCost !== null &&
                                      sellerAdminMetrics?.totalCost !== undefined
                                        ? `৳${sellerAdminMetrics.totalCost}`
                                        : '—'}
                                    </span>
                                    <span className="font-bold text-[#083b28] block">
                                      Admin Profit:{' '}
                                      {sellerAdminMetrics?.adminProfit !== null &&
                                      sellerAdminMetrics?.adminProfit !== undefined
                                        ? `৳${sellerAdminMetrics.adminProfit}`
                                        : '—'}
                                    </span>
                                  </div>
                                )}
                              </td>
                              <td className="py-4 px-4 align-top">
                                <span className={`px-2.5 py-1 rounded-lg text-xs font-semibold inline-block ${getOrderStatusBadgeClass(effectiveStatusLabel)}`}>
                                  {effectiveStatusLabel}
                                </span>
                              </td>
                              <td className="py-4 px-4 align-top text-right">
                                <div className="inline-flex flex-wrap justify-end items-center gap-1.5">
                                  {getOrderTestReason(order, testDataRegistry, profiles) && (
                                    <span className="px-2 py-0.5 rounded-md bg-amber-100 text-amber-900 text-[10px] font-bold uppercase">
                                      TEST
                                    </span>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => setEditOrderModal(order)}
                                    className="px-3 py-1.5 rounded-lg bg-[#f4efe4] hover:bg-[#ebe3d2] text-xs font-semibold text-stone-900"
                                  >
                                    Edit
                                  </button>
                                  <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() => setPendingDelete({ kind: 'order', order })}
                                    className="px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 disabled:opacity-50 text-rose-800 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" /> Delete
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  )}
                </div>
              </div>
            )}

            {/* ADMIN: SEPARATE ADMIN COURIER BOOKING (NO CATALOG NEEDED) */}
            {adminTab === 'admin-booking' && isAdmin && (
              <div className="space-y-6">
                <div className="flex flex-wrap justify-between items-center gap-3">
                  <div>
                    <h2 className="text-2xl font-bold text-[#083b28]">Admin Courier Booking</h2>
                    <p className="text-xs text-stone-600">
                      Book couriers for any free-text item without a catalog product. Accounting stays strictly separate from seller wallets &amp; payouts.
                    </p>
                  </div>
                </div>

                {/* Separate Admin-Only Totals Summary */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div className="bg-white rounded-3xl border border-[#e6dfd0] border-t-4 border-t-[#0d5c3f] p-5 shadow-sm">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-stone-600">Admin Bookings</span>
                    <p className="text-2xl font-bold font-mono tabular-nums text-[#083b28] mt-1.5">
                      {adminPersonalTotals.totalBookings}
                    </p>
                    <p className="text-[11px] text-stone-600 mt-1">
                      {adminPersonalTotals.activeCount} active (excl. Cancelled/Returned)
                    </p>
                  </div>
                  <div className="bg-white rounded-3xl border border-[#e6dfd0] border-t-4 border-t-[#c9a227] p-5 shadow-sm">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-stone-600">Selling / COD Total</span>
                    <p className="text-2xl font-bold font-mono tabular-nums text-stone-900 mt-1.5">
                      ৳{adminPersonalTotals.totalSelling}
                    </p>
                    <p className="text-[11px] text-stone-600 mt-1 font-mono tabular-nums">
                      Total COD: ৳{adminPersonalTotals.totalCod}
                    </p>
                  </div>
                  <div className="bg-white rounded-3xl border border-[#e6dfd0] border-t-4 border-t-stone-700 p-5 shadow-sm">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-stone-600">Cost</span>
                    <p className="text-2xl font-bold font-mono tabular-nums text-stone-900 mt-1.5">
                      ৳{adminPersonalTotals.totalSellerCost}
                    </p>
                    <p className="text-[11px] text-stone-600 mt-1">
                      Item cost (excl. delivery)
                    </p>
                  </div>
                  <div className="bg-white rounded-3xl border border-[#e6dfd0] border-t-4 border-t-emerald-700 p-5 shadow-sm">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-stone-600">Admin Net Profit</span>
                    <p className="text-2xl font-bold font-mono tabular-nums text-[#0d5c3f] mt-1.5">
                      ৳{adminPersonalTotals.totalAdminProfit}
                    </p>
                    <p className="text-[11px] text-stone-600 mt-1">
                      Separate from seller balances
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                  {/* Booking Form */}
                  <div className="lg:col-span-5 bg-white rounded-3xl border border-[#e6dfd0] p-6 shadow-sm space-y-5">
                    <div>
                      <h3 className="text-lg font-bold text-[#083b28]">New Admin Courier Booking</h3>
                      <p className="text-xs text-stone-600">
                        Auto-books with Steadfast &amp; adds an Admin booking entry to All Orders.
                      </p>
                    </div>

                    {/* AI Autofill from Photo or Pasted Text (Admin Only) */}
                    <div className="p-4 rounded-2xl bg-[#faf7f0] border border-[#e5d39b] space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          <Sparkles className="w-4 h-4 text-[#c9a227]" />
                          <span className="text-xs font-bold text-[#083b28]">
                            AI দিয়ে অটো-পূরণ করুন (ছবি বা মেসেজ)
                          </span>
                        </div>
                        {aiBookingAutofilled && (
                          <span className="px-2 py-0.5 rounded-md bg-emerald-100 text-[#083b28] text-[10px] font-bold">
                            AI দিয়ে পূরণ করা হয়েছে — যাচাই করে নিন
                          </span>
                        )}
                      </div>

                      <div className="space-y-2">
                        <label className="block text-[11px] font-semibold text-stone-700">
                          ১. অর্ডারের স্ক্রিনশট / ছবি (ঐচ্ছিক, ১টি ছবি)
                        </label>
                        <div className="flex flex-wrap items-center gap-2">
                          <input
                            type="file"
                            accept="image/*"
                            onChange={async (e) => {
                              const file = e.target.files?.[0];
                              e.target.value = '';
                              if (!file) return;
                              try {
                                const compressed = await compressImageForAi(file);
                                setAiBookingPhotoDataUrl(compressed.dataUrl);
                                setAiBookingPhotoMime(compressed.mimeType);
                                setAiBookingError(null);
                              } catch (err: any) {
                                setAiBookingError(err?.message || 'Could not load selected image.');
                              }
                            }}
                            className="flex-1 min-w-0 px-2.5 py-2 bg-white border border-[#dfd7c5] rounded-xl text-xs"
                          />
                          {aiBookingPhotoDataUrl && (
                            <button
                              type="button"
                              onClick={() => {
                                setAiBookingPhotoDataUrl('');
                                setAiBookingPhotoMime('image/jpeg');
                              }}
                              className="px-2.5 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold cursor-pointer"
                            >
                              মুছুন
                            </button>
                          )}
                        </div>
                        {aiBookingPhotoDataUrl && (
                          <img
                            src={aiBookingPhotoDataUrl}
                            alt="Order reference"
                            className="max-h-28 rounded-xl border border-[#dfd7c5] object-contain bg-white"
                          />
                        )}
                      </div>

                      <div className="space-y-1">
                        <label className="block text-[11px] font-semibold text-stone-700">
                          ২. মেসেজ / অর্ডার টেক্সট পেস্ট করুন (ঐচ্ছিক)
                        </label>
                        <textarea
                          rows={3}
                          value={aiBookingText}
                          onChange={(e) => {
                            setAiBookingText(e.target.value);
                            if (aiBookingError) setAiBookingError(null);
                          }}
                          placeholder="গ্রাহকের নাম, ফোন, ঠিকানা, প্রোডাক্ট ও দামসহ মেসেজ এখানে পেস্ট করুন..."
                          className="w-full px-3 py-2 bg-white border border-[#dfd7c5] rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-[#0d5c3f]/30 focus:border-[#0d5c3f]"
                        />
                      </div>

                      {aiBookingError && (
                        <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-[11px] font-semibold text-rose-800">
                          {aiBookingError}
                        </div>
                      )}

                      <button
                        type="button"
                        disabled={aiBookingLoading || busy}
                        onClick={() => void handleAiAutofillBooking()}
                        className="w-full py-2.5 rounded-xl bg-[#c9a227] hover:bg-[#b08d1f] disabled:opacity-60 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 shadow-sm cursor-pointer"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        {aiBookingLoading ? 'AI বিশ্লেষণ করছে...' : 'AI দিয়ে পূরণ করুন'}
                      </button>
                      <p className="text-[10px] text-stone-600">
                        AI শুধুমাত্র নিশ্চিত তথ্য পূরণ করবে — Cost খালি থাকবে এবং কখনো অটো-সাবমিট করবে না।
                      </p>
                    </div>

                    <form onSubmit={handleAdminPlacePersonalBooking} className="space-y-4">
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <label className="block text-xs font-semibold text-stone-700">
                            Items (Free-text, no catalog needed)
                          </label>
                          <button
                            type="button"
                            onClick={() =>
                              setAdminBookingItems((prev) => [...prev, { name: '', qty: '1' }])
                            }
                            className="px-2.5 py-1 rounded-lg bg-[#f4efe4] hover:bg-[#ebe3d2] text-[#083b28] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" /> Add Item
                          </button>
                        </div>

                        <div className="space-y-2">
                          {adminBookingItems.map((item, idx) => (
                            <div key={idx} className="flex items-center gap-2">
                              <input
                                type="text"
                                required
                                value={item.name}
                                onChange={(e) =>
                                  setAdminBookingItems((prev) =>
                                    prev.map((row, rIdx) =>
                                      rIdx === idx ? { ...row, name: e.target.value } : row
                                    )
                                  )
                                }
                                placeholder={`Item ${idx + 1} name (e.g. Custom Gift Box)`}
                                className="flex-1 min-w-0 px-3 py-2.5 bg-[#faf7f0] border border-[#dfd7c5] rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#0d5c3f]/30 focus:border-[#0d5c3f]"
                              />
                              <input
                                type="number"
                                min={1}
                                required
                                value={item.qty}
                                onChange={(e) =>
                                  setAdminBookingItems((prev) =>
                                    prev.map((row, rIdx) =>
                                      rIdx === idx ? { ...row, qty: e.target.value } : row
                                    )
                                  )
                                }
                                title="Quantity"
                                className="w-20 px-2.5 py-2.5 bg-[#faf7f0] border border-[#dfd7c5] rounded-xl text-sm font-mono tabular-nums text-center focus:outline-none focus:ring-2 focus:ring-[#0d5c3f]/30 focus:border-[#0d5c3f]"
                              />
                              {adminBookingItems.length > 1 && (
                                <button
                                  type="button"
                                  aria-label="Remove item"
                                  onClick={() =>
                                    setAdminBookingItems((prev) =>
                                      prev.filter((_, rIdx) => rIdx !== idx)
                                    )
                                  }
                                  className="p-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 cursor-pointer shrink-0"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-[11px] font-semibold text-stone-700 mb-1">
                            Cost (৳)
                          </label>
                          <input
                            type="number"
                            min={0}
                            required
                            value={adminBookingSellerCost}
                            onChange={(e) => setAdminBookingSellerCost(e.target.value)}
                            placeholder="Enter item cost"
                            className="w-full px-3 py-2.5 bg-[#faf7f0] border border-[#dfd7c5] rounded-xl text-sm font-mono tabular-nums"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-stone-700 mb-1">
                            Selling Price (৳ — total for this line)
                          </label>
                          <input
                            type="number"
                            min={0}
                            required
                            value={adminBookingSellingPrice}
                            onChange={(e) => setAdminBookingSellingPrice(e.target.value)}
                            placeholder="Total selling price"
                            className="w-full px-3 py-2.5 bg-[#faf7f0] border border-[#dfd7c5] rounded-xl text-sm font-mono tabular-nums"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-semibold text-stone-700 mb-1">
                            Delivery Zone
                          </label>
                          <select
                            value={adminBookingZone}
                            onChange={(e) =>
                              setAdminBookingZone(e.target.value as 'inside' | 'outside' | 'free')
                            }
                            className="w-full px-3 py-2.5 bg-[#faf7f0] border border-[#dfd7c5] rounded-xl text-sm"
                          >
                            <option value="inside">Inside Dhaka (৳{siteContent.insideDhakaCost})</option>
                            <option value="outside">Outside Dhaka (৳{siteContent.outsideDhakaCost})</option>
                            <option value="free">Free Delivery (৳0)</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-stone-700 mb-1">
                            Advance Paid (৳)
                          </label>
                          <input
                            type="number"
                            min={0}
                            value={adminBookingAdvancePaid}
                            onChange={(e) => setAdminBookingAdvancePaid(e.target.value)}
                            className="w-full px-3 py-2.5 bg-[#faf7f0] border border-[#dfd7c5] rounded-xl text-sm font-mono tabular-nums"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-stone-700 mb-1">Courier</label>
                        <select
                          value={adminBookingCourier}
                          onChange={(e) => setAdminBookingCourier(e.target.value)}
                          className="w-full px-3 py-2.5 bg-[#faf7f0] border border-[#dfd7c5] rounded-xl text-sm"
                        >
                          {couriers.map((c) => (
                            <option key={c.id} value={c.name}>
                              {c.name}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="gold-hairline my-1" />

                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-semibold text-stone-700 mb-1">
                            Customer Name
                          </label>
                          <input
                            type="text"
                            required
                            value={adminBookingCustomerName}
                            onChange={(e) => setAdminBookingCustomerName(e.target.value)}
                            placeholder="Customer full name"
                            className="w-full px-3 py-2.5 bg-[#faf7f0] border border-[#dfd7c5] rounded-xl text-sm"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-stone-700 mb-1">
                            Customer Phone
                          </label>
                          <input
                            type="tel"
                            required
                            value={adminBookingCustomerPhone}
                            onChange={(e) => setAdminBookingCustomerPhone(e.target.value)}
                            placeholder="01XXXXXXXXX"
                            className="w-full px-3 py-2.5 bg-[#faf7f0] border border-[#dfd7c5] rounded-xl text-sm font-mono"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-stone-700 mb-1">
                          Delivery Address
                        </label>
                        <textarea
                          rows={2}
                          required
                          value={adminBookingCustomerAddress}
                          onChange={(e) => setAdminBookingCustomerAddress(e.target.value)}
                          placeholder="House, Road, Area, District"
                          className="w-full px-3 py-2.5 bg-[#faf7f0] border border-[#dfd7c5] rounded-xl text-sm"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-stone-700 mb-1">
                          Note (Optional)
                        </label>
                        <input
                          type="text"
                          value={adminBookingNote}
                          onChange={(e) => setAdminBookingNote(e.target.value)}
                          placeholder="Optional parcel instructions"
                          className="w-full px-3 py-2.5 bg-[#faf7f0] border border-[#dfd7c5] rounded-xl text-sm"
                        />
                      </div>

                      {(() => {
                        const del =
                          adminBookingZone === 'free'
                            ? 0
                            : adminBookingZone === 'inside'
                            ? siteContent.insideDhakaCost
                            : siteContent.outsideDhakaCost;
                        const sPrice = Math.max(0, Number(adminBookingSellingPrice) || 0);
                        const sCost = Math.max(0, Number(adminBookingSellerCost) || 0);
                        const adv = Math.max(0, Number(adminBookingAdvancePaid) || 0);
                        const cod = Math.max(0, sPrice + del - adv);
                        const netProfit = Math.max(0, sPrice - sCost);
                        return (
                          <div className="p-4 rounded-2xl bg-[#faf7f0] border border-[#e5d39b] space-y-1.5 text-xs font-mono tabular-nums">
                            <div className="flex justify-between">
                              <span className="text-stone-600 font-sans">Selling Price (Subtotal):</span>
                              <span className="font-semibold text-stone-900">৳{sPrice}</span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-stone-600 font-sans">Delivery Charge:</span>
                              <span className="font-semibold text-stone-900">৳{del}</span>
                            </div>
                            {adv > 0 && (
                              <div className="flex justify-between">
                                <span className="text-stone-600 font-sans">Advance Paid:</span>
                                <span className="font-semibold text-stone-900">-৳{adv}</span>
                              </div>
                            )}
                            <div className="flex justify-between pt-1.5 border-t border-[#e5d39b] text-sm">
                              <span className="font-bold font-sans text-[#0d5c3f]">Total / COD:</span>
                              <span className="font-bold text-[#0d5c3f]">৳{cod}</span>
                            </div>
                            <div className="flex justify-between text-stone-700 pt-1">
                              <span className="font-sans">Cost:</span>
                              <span>৳{sCost}</span>
                            </div>
                            <div className="flex justify-between text-[#083b28] font-bold">
                              <span className="font-sans">Admin Net Profit:</span>
                              <span>৳{netProfit}</span>
                            </div>
                          </div>
                        );
                      })()}

                      <button
                        type="submit"
                        disabled={busy}
                        className="w-full py-3 bg-[#0d5c3f] hover:bg-[#09442e] disabled:opacity-50 text-white font-semibold text-sm rounded-xl shadow-md cursor-pointer"
                      >
                        {busy ? 'Creating & Booking...' : 'Create & Book Courier'}
                      </button>
                    </form>
                  </div>

                  {/* Separate Admin Bookings List */}
                  <div className="lg:col-span-7 bg-white rounded-3xl border border-[#e6dfd0] overflow-x-auto shadow-sm">
                    <div className="px-5 py-4 border-b border-[#ece5d5] flex items-center justify-between gap-2">
                      <h3 className="text-base font-bold text-[#083b28]">
                        Admin Courier Bookings ({adminPersonalOrders.length})
                      </h3>
                      <span className="px-2.5 py-1 rounded-lg bg-amber-100 text-amber-900 text-[11px] font-bold">
                        Admin Only
                      </span>
                    </div>
                    {adminPersonalOrders.length === 0 ? (
                      <div className="p-10 text-center text-sm text-stone-600">
                        No separate admin courier bookings yet.
                      </div>
                    ) : (
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="bg-[#faf7f0] border-b border-[#ece5d5] text-[10px] uppercase font-bold text-stone-700">
                            <th className="py-3 px-4">Order</th>
                            <th className="py-3 px-4">Items</th>
                            <th className="py-3 px-4">Consignment</th>
                            <th className="py-3 px-4">COD &amp; Admin Profit</th>
                            <th className="py-3 px-4">Status</th>
                            <th className="py-3 px-4 text-right">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#ece5d5]">
                          {adminPersonalOrders.map((order) => {
                            const cod = computeOrderTotal(order);
                            const admProfit = computeAdminPersonalOrderProfit(order);
                            const names = getOrderProductNames(order, products);
                            const { consignmentId, trackingUrl } = getOrderTrackingInfo(order);
                            const { currentStage } = resolveOrderFulfilmentStage(
                              order,
                              liveCourierMap[order.id]
                            );
                            const isTerminal = order.status === 'Cancelled' || order.status === 'Returned';
                            const effectiveStage = isTerminal ? order.status : currentStage;
                            return (
                              <tr key={order.id} className="hover:bg-[#faf7f0]/60">
                                <td className="py-3.5 px-4 align-top cursor-pointer" onClick={() => setInspectedOrder(order)}>
                                  <span className="font-bold font-mono text-stone-900 block">
                                    {shortOrderCode(order.id)}
                                  </span>
                                  <span className="text-[11px] text-[#0d5c3f] font-semibold block">
                                    {order.courier}
                                  </span>
                                  <span className="text-[11px] text-stone-600 block">
                                    {order.customerName}
                                  </span>
                                </td>
                                <td className="py-3.5 px-4 align-top cursor-pointer" onClick={() => setInspectedOrder(order)}>
                                  {names.map((n, i) => (
                                    <span key={i} className="font-semibold text-stone-900 block">
                                      {n}
                                    </span>
                                  ))}
                                </td>
                                <td className="py-3.5 px-4 align-top">
                                  {consignmentId || trackingUrl ? (
                                    <div className="space-y-0.5 font-mono">
                                      <span className="font-bold text-stone-900 block">
                                        {consignmentId || '—'}
                                      </span>
                                      {trackingUrl && (
                                        <a
                                          href={trackingUrl}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          className="inline-flex items-center gap-1 text-[#0d5c3f] underline font-sans font-semibold"
                                        >
                                          Track <ExternalLink className="w-3 h-3" />
                                        </a>
                                      )}
                                    </div>
                                  ) : (
                                    <div className="space-y-1">
                                      <span className="text-stone-500 italic block">Not booked yet</span>
                                      {(!order.courier || order.courier.toLowerCase().includes('steadfast')) && (
                                        <button
                                          type="button"
                                          disabled={bookingOrderId === order.id}
                                          onClick={() => void handleBookCourier(order)}
                                          className="px-2 py-1 rounded-lg bg-[#c9a227] hover:bg-[#b08d1f] text-white text-[10px] font-semibold inline-flex items-center gap-1"
                                        >
                                          <Truck className="w-3 h-3" /> Book
                                        </button>
                                      )}
                                    </div>
                                  )}
                                </td>
                                <td className="py-3.5 px-4 align-top font-mono tabular-nums">
                                  <span className="font-bold text-stone-900 block">COD: ৳{cod}</span>
                                  {cod === 0 && (order.advancePaid > 0 || order.subtotal + order.delivery_charge > 0) && (
                                    <span className="text-[11px] font-sans font-semibold text-emerald-700 block">
                                      Fully paid • No COD due
                                    </span>
                                  )}
                                  <span className="text-[11px] text-stone-600 block">
                                    Cost: ৳{order.adminPersonalMeta?.sellerCost ?? 0}
                                  </span>
                                  <span className="font-bold text-[#0d5c3f] block">
                                    Admin Net Profit: ৳{admProfit}
                                  </span>
                                </td>
                                <td className="py-3.5 px-4 align-top">
                                  <span className={`px-2 py-0.5 rounded-md font-semibold inline-block ${getOrderStatusBadgeClass(effectiveStage)}`}>
                                    {effectiveStage}
                                  </span>
                                </td>
                                <td className="py-3.5 px-4 align-top text-right">
                                  <div className="inline-flex items-center gap-1">
                                    <button
                                      type="button"
                                      onClick={() => setEditOrderModal(order)}
                                      className="px-2.5 py-1 rounded-lg bg-[#f4efe4] hover:bg-[#ebe3d2] text-stone-900 font-semibold"
                                    >
                                      Edit
                                    </button>
                                    <button
                                      type="button"
                                      disabled={busy}
                                      onClick={() => setPendingDelete({ kind: 'order', order })}
                                      className="px-2 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-800 font-semibold"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* ADMIN: RESELLER APPLICATIONS */}
            {adminTab === 'resellers' && (
              <div className="bg-white rounded-3xl border border-[#e6dfd0] overflow-x-auto shadow-sm">
                <div className="px-6 py-4 border-b border-[#ece5d5] bg-[#faf7f0]/70">
                  <h2 className="text-lg font-bold text-[#083b28]">Pending Seller Applications ({pendingSellers.length})</h2>
                </div>
                {pendingSellers.length === 0 ? (
                  <div className="p-12 text-center text-sm text-stone-600">
                    No pending seller applications right now.
                  </div>
                ) : (
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="bg-[#faf7f0] border-b border-[#ece5d5] text-[11px] uppercase font-bold text-stone-700">
                        <th className="py-3 px-6">Seller</th>
                        <th className="py-3 px-6">Shop &amp; Phone</th>
                        <th className="py-3 px-6">Applied</th>
                        <th className="py-3 px-6 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#ece5d5]">
                      {pendingSellers.map((seller) => (
                        <tr key={seller.id}>
                          <td className="py-4 px-6">
                            <span className="font-bold text-stone-900 block">{seller.name}</span>
                            <span className="text-xs text-stone-600">{seller.email}</span>
                          </td>
                          <td className="py-4 px-6">
                            <span className="font-semibold text-stone-900 block">{seller.shop_name || '—'}</span>
                            <span className="text-xs font-mono text-stone-600">{seller.phone || '—'}</span>
                          </td>
                          <td className="py-4 px-6 text-xs text-stone-600 tabular-nums">
                            {new Date(seller.created_at).toLocaleDateString()}
                          </td>
                          <td className="py-4 px-6 text-right">
                            <div className="inline-flex gap-2">
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => handleSellerApproval(seller, 'approved')}
                                className="px-3.5 py-1.5 rounded-xl bg-[#0d5c3f] hover:bg-[#09442e] text-white text-xs font-semibold"
                              >
                                Approve
                              </button>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => handleSellerApproval(seller, 'rejected')}
                                className="px-3.5 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-800 text-xs font-semibold"
                              >
                                Reject
                              </button>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => setPendingDelete({ kind: 'user', profile: seller })}
                                className="px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-800 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" /> Delete
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            )}

            {/* ADMIN: PAYOUTS & SELLER WALLETS */}
            {adminTab === 'payouts' && (
              <div className="space-y-6">
                <div className="bg-white rounded-3xl border border-[#e6dfd0] overflow-x-auto shadow-sm">
                  <div className="px-6 py-4 border-b border-[#ece5d5] bg-[#faf7f0]/70">
                    <h2 className="text-lg font-bold text-[#083b28]">Withdrawal Requests ({withdrawals.length})</h2>
                  </div>
                  {withdrawals.length === 0 ? (
                    <div className="p-10 text-center text-sm text-stone-600">No withdrawal requests yet.</div>
                  ) : (
                    <table className="w-full text-left border-collapse text-sm">
                      <thead>
                        <tr className="bg-[#faf7f0] border-b border-[#ece5d5] text-[11px] uppercase font-bold text-stone-700">
                          <th className="py-3 px-6">ID &amp; Date</th>
                          <th className="py-3 px-6">Seller</th>
                          <th className="py-3 px-6">Method &amp; Number</th>
                          <th className="py-3 px-6">Amount</th>
                          <th className="py-3 px-6">Status</th>
                          <th className="py-3 px-6 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#ece5d5]">
                        {withdrawals.map((wdr) => (
                          <tr key={wdr.id}>
                            <td className="py-4 px-6">
                              <span className="font-bold font-mono text-stone-900 block">{shortWithdrawalCode(wdr.id)}</span>
                              <span className="text-xs text-stone-600 tabular-nums">
                                {new Date(wdr.created_at).toLocaleDateString()}
                              </span>
                            </td>
                            <td className="py-4 px-6 font-semibold text-stone-900">
                              {resolveSellerName(wdr.user_id)}
                            </td>
                            <td className="py-4 px-6 font-mono text-xs text-stone-800">
                              {wdr.method} — {wdr.number}
                            </td>
                            <td className="py-4 px-6 font-mono tabular-nums font-bold text-stone-900">৳{wdr.amount}</td>
                            <td className="py-4 px-6">
                              <span
                                className={`px-2.5 py-1 rounded-lg text-xs font-semibold ${
                                  wdr.status === 'Approved'
                                    ? 'bg-emerald-100 text-emerald-900'
                                    : wdr.status === 'Rejected'
                                    ? 'bg-rose-100 text-rose-900'
                                    : 'bg-amber-100 text-amber-950'
                                }`}
                              >
                                {wdr.status}
                              </span>
                            </td>
                            <td className="py-4 px-6 text-right">
                              <div className="inline-flex gap-1.5">
                                {wdr.status === 'Pending' && (
                                  <>
                                    <button
                                      type="button"
                                      disabled={busy}
                                      onClick={() => handleApproveWithdrawal(wdr)}
                                      className="px-3 py-1.5 rounded-lg bg-[#0d5c3f] hover:bg-[#09442e] text-white text-xs font-semibold"
                                    >
                                      Approve
                                    </button>
                                    <button
                                      type="button"
                                      disabled={busy}
                                      onClick={() => handleRejectWithdrawal(wdr)}
                                      className="px-3 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-800 text-xs font-semibold"
                                    >
                                      Reject
                                    </button>
                                  </>
                                )}
                                <button
                                  type="button"
                                  onClick={() => setEditWithdrawalModal(wdr)}
                                  className="px-3 py-1.5 rounded-lg bg-[#f4efe4] hover:bg-[#ebe3d2] text-stone-900 text-xs font-semibold"
                                >
                                  Edit
                                </button>
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => setPendingDelete({ kind: 'withdrawal', withdrawal: wdr })}
                                  className="px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 disabled:opacity-50 text-rose-800 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" /> Delete
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>

                <div className="bg-white rounded-3xl border border-[#e6dfd0] overflow-x-auto shadow-sm">
                  <div className="px-6 py-4 border-b border-[#ece5d5] bg-[#faf7f0]/70">
                    <h2 className="text-lg font-bold text-[#083b28]">Seller Wallet Balances</h2>
                  </div>
                  {sellers.length === 0 ? (
                    <div className="p-10 text-center text-sm text-stone-600">No seller accounts yet.</div>
                  ) : (
                    <table className="w-full text-left border-collapse text-sm">
                      <thead>
                        <tr className="bg-[#faf7f0] border-b border-[#ece5d5] text-[11px] uppercase font-bold text-stone-700">
                          <th className="py-3 px-6">Seller</th>
                          <th className="py-3 px-6">Available</th>
                          <th className="py-3 px-6">Pending Profit</th>
                          <th className="py-3 px-6">Total Withdrawn</th>
                          <th className="py-3 px-6 text-right">Adjust</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#ece5d5]">
                        {sellers.map((seller) => {
                          const w = wallets.find((item) => item.user_id === seller.id) || {
                            user_id: seller.id,
                            available_balance: 0,
                            pending_profit: 0
                          };
                          const withdrawn = computeSellerTotalWithdrawn(seller.id, withdrawals);
                          return (
                            <tr key={seller.id}>
                              <td className="py-4 px-6">
                                <span className="font-bold text-stone-900 block">{seller.name}</span>
                                <span className="text-xs text-stone-600">{seller.shop_name || seller.email}</span>
                              </td>
                              <td className="py-4 px-6 font-mono tabular-nums font-bold text-[#0d5c3f]">৳{w.available_balance}</td>
                              <td className="py-4 px-6 font-mono tabular-nums font-bold text-stone-900">৳{w.pending_profit}</td>
                              <td className="py-4 px-6 font-mono tabular-nums font-bold text-[#083b28]">৳{withdrawn}</td>
                              <td className="py-4 px-6 text-right">
                                <button
                                  type="button"
                                  onClick={() => setAdjustWalletProfile(seller)}
                                  className="px-3 py-1.5 rounded-lg bg-[#f4efe4] hover:bg-[#ebe3d2] text-xs font-semibold text-stone-900"
                                >
                                  Adjust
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
            )}

            {/* ADMIN: USERS */}
            {adminTab === 'users' && (
              <div className="bg-white rounded-3xl border border-[#e6dfd0] overflow-x-auto shadow-sm">
                <div className="px-6 py-4 border-b border-[#ece5d5] bg-[#faf7f0]/70">
                  <h2 className="text-lg font-bold text-[#083b28]">Users &amp; Seller Profiles ({profiles.length})</h2>
                </div>
                {profiles.length === 0 ? (
                  <div className="p-10 text-center text-sm text-stone-600">No profiles found.</div>
                ) : (
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="bg-[#faf7f0] border-b border-[#ece5d5] text-[11px] uppercase font-bold text-stone-700">
                        <th className="py-3 px-6">Name &amp; Email</th>
                        <th className="py-3 px-6">Shop &amp; Phone</th>
                        <th className="py-3 px-6">Role &amp; Status</th>
                        <th className="py-3 px-6 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#ece5d5]">
                      {profiles.map((p) => {
                        const isSelf = p.id === currentUser.id;
                        return (
                        <tr key={p.id}>
                          <td className="py-4 px-6">
                            <span className="font-bold text-stone-900 block">{p.name}</span>
                            <span className="text-xs text-stone-600">{p.email}</span>
                          </td>
                          <td className="py-4 px-6">
                            <span className="text-stone-900 block">{p.shop_name || '—'}</span>
                            <span className="text-xs font-mono text-stone-600">{p.phone || '—'}</span>
                          </td>
                          <td className="py-4 px-6">
                            <span className="px-2.5 py-1 rounded-lg bg-[#f4efe4] text-stone-900 text-xs font-bold uppercase mr-1.5">
                              {p.role}
                            </span>
                            <span
                              className={`px-2.5 py-1 rounded-lg text-xs font-semibold ${
                                p.status === 'approved'
                                  ? 'bg-emerald-100 text-emerald-900'
                                  : p.status === 'rejected'
                                  ? 'bg-rose-100 text-rose-900'
                                  : 'bg-amber-100 text-amber-950'
                              }`}
                            >
                              {p.status}
                            </span>
                          </td>
                          <td className="py-4 px-6 text-right">
                            <div className="inline-flex flex-wrap justify-end items-center gap-1.5">
                              {getUserTestReason(p, testDataRegistry) && (
                                <span className="px-2 py-0.5 rounded-md bg-amber-100 text-amber-900 text-[10px] font-bold uppercase">
                                  TEST
                                </span>
                              )}
                              {!isSelf && !isAdminProfile(p) && (
                                <>
                                  {p.status !== 'approved' && (
                                    <button
                                      type="button"
                                      disabled={busy}
                                      onClick={() => void handleSellerApproval(p, 'approved')}
                                      className="px-2.5 py-1.5 rounded-lg bg-emerald-100 hover:bg-emerald-200 disabled:opacity-50 text-emerald-900 text-xs font-semibold cursor-pointer"
                                    >
                                      Approve
                                    </button>
                                  )}
                                  {p.status !== 'rejected' && (
                                    <button
                                      type="button"
                                      disabled={busy}
                                      onClick={() => void handleSellerApproval(p, 'rejected')}
                                      className="px-2.5 py-1.5 rounded-lg bg-amber-100 hover:bg-amber-200 disabled:opacity-50 text-amber-950 text-xs font-semibold cursor-pointer"
                                    >
                                      Reject
                                    </button>
                                  )}
                                  {p.status !== 'pending' && (
                                    <button
                                      type="button"
                                      disabled={busy}
                                      onClick={() => void handleSellerApproval(p, 'pending')}
                                      className="px-2.5 py-1.5 rounded-lg bg-[#f4efe4] hover:bg-[#ebe3d2] disabled:opacity-50 text-stone-900 text-xs font-semibold cursor-pointer"
                                    >
                                      Pending
                                    </button>
                                  )}
                                </>
                              )}
                              <button
                                type="button"
                                disabled={busy || isSelf}
                                title={isSelf ? 'You cannot delete your own active admin account' : `Permanently delete ${p.name}`}
                                onClick={() => setPendingDelete({ kind: 'user', profile: p })}
                                className="px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 disabled:opacity-40 text-rose-800 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" /> Delete
                              </button>
                            </div>
                          </td>
                        </tr>
                        );
                      })}
                    </tbody>
                  </table>
                )}
              </div>
            )}

            {/* ADMIN: MESSAGES */}
            {adminTab === 'messages' && (
              <ChatPanel
                currentUser={currentUser}
                profiles={profiles}
                messages={visibleMessages}
                products={products}
                orders={orders}
                cloudinaryCloudName={siteSettings.cloudinaryCloudName}
                cloudinaryUploadPreset={siteSettings.cloudinaryUploadPreset}
                initialPartnerId={chatPartnerId}
                initialProductId={chatProductId}
                initialOrderId={chatOrderId}
                typingByChannel={typingByChannel}
                onTypingChange={handleTypingChange}
                onSendMessage={handleSendMessage}
                onDeleteMessageForMe={handleDeleteMessageForMe}
                onDeleteMessageForEveryone={handleDeleteMessageForEveryone}
                onEditMessage={handleEditMessage}
                onToggleReaction={handleToggleReaction}
                onMarkMessagesSeen={handleMarkMessagesSeen}
                onRefresh={() => refreshAllData()}
              />
            )}

            {/* ADMIN: SITE CONTENT */}
            {adminTab === 'content' && (
              <div className="bg-white rounded-3xl border border-[#e6dfd0] p-6 sm:p-8 shadow-sm max-w-2xl space-y-6">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="text-xl font-bold text-[#083b28]">Site Content &amp; Delivery Charges</h2>
                    <p className="text-xs text-stone-600 mt-1">
                      Edit hero subtitle, announcement banner, categories, delivery fees, and contact info. Saved to Supabase site_settings.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setAdminTab('settings')}
                    className="px-3 py-1.5 rounded-xl bg-[#f4efe4] hover:bg-[#ebe3d2] text-stone-900 text-xs font-semibold shrink-0"
                  >
                    Back to Settings
                  </button>
                </div>

                <form onSubmit={handleSaveSiteContent} className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-stone-700 mb-1">Hero Title</label>
                    <input
                      type="text"
                      value={siteContent.heroTitle}
                      onChange={(e) => setSiteContent({ ...siteContent, heroTitle: e.target.value })}
                      className="w-full px-4 py-2.5 bg-[#faf7f0] border border-[#dfd7c5] rounded-xl text-sm font-semibold"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-stone-700 mb-1">Hero Subtitle</label>
                    <textarea
                      rows={2}
                      value={siteContent.heroSubtitle}
                      onChange={(e) => setSiteContent({ ...siteContent, heroSubtitle: e.target.value })}
                      className="w-full px-4 py-2.5 bg-[#faf7f0] border border-[#dfd7c5] rounded-xl text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-stone-700 mb-1">Announcement Banner</label>
                    <input
                      type="text"
                      value={siteContent.announcementBanner}
                      onChange={(e) => setSiteContent({ ...siteContent, announcementBanner: e.target.value })}
                      placeholder="Optional notice shown inside the Hero banner"
                      className="w-full px-4 py-2.5 bg-[#faf7f0] border border-[#dfd7c5] rounded-xl text-sm"
                    />
                  </div>
                  <div className="space-y-3">
                    <label className="block text-xs font-semibold text-stone-700">
                      Catalogs / Categories ({siteContent.categories.length})
                    </label>
                    <div className="flex flex-col sm:flex-row gap-2.5">
                      <input
                        type="text"
                        value={newCatalogName}
                        onChange={(e) => setNewCatalogName(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            void handleAddCatalog();
                          }
                        }}
                        placeholder="নতুন ক্যাটালগের নাম লিখুন (যেমন: কাস্টম গিফট বক্স)"
                        className="flex-1 px-4 py-2.5 bg-[#faf7f0] border border-[#dfd7c5] rounded-xl text-sm text-stone-900 placeholder:text-stone-500"
                      />
                      <button
                        type="button"
                        disabled={busy || !newCatalogName.trim()}
                        onClick={() => void handleAddCatalog()}
                        className="px-4 py-2.5 bg-[#0d5c3f] hover:bg-[#09442e] disabled:opacity-50 text-white rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer"
                      >
                        <Plus className="w-4 h-4" /> Add Catalog
                      </button>
                    </div>
                    <div className="space-y-2.5">
                      {siteContent.categories.map((cat, idx) => {
                        const isEditing = editingCatalogIndex === idx;
                        return (
                          <div
                            key={`${cat}-${idx}`}
                            className="px-3.5 py-2.5 rounded-xl bg-[#faf7f0] border border-[#dfd7c5] flex flex-wrap items-center justify-between gap-2.5"
                          >
                            {isEditing ? (
                              <div className="flex-1 flex flex-wrap items-center gap-2">
                                <input
                                  type="text"
                                  value={editingCatalogValue}
                                  onChange={(e) => setEditingCatalogValue(e.target.value)}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter') {
                                      e.preventDefault();
                                      void handleSaveEditedCatalog(idx);
                                    } else if (e.key === 'Escape') {
                                      setEditingCatalogIndex(null);
                                      setEditingCatalogValue('');
                                    }
                                  }}
                                  className="flex-1 min-w-[160px] px-3 py-1.5 bg-white border border-[#0d5c3f] rounded-lg text-sm text-stone-900"
                                />
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => void handleSaveEditedCatalog(idx)}
                                  className="px-3 py-1.5 rounded-lg bg-[#0d5c3f] text-white text-xs font-semibold cursor-pointer"
                                >
                                  Save
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingCatalogIndex(null);
                                    setEditingCatalogValue('');
                                  }}
                                  className="px-3 py-1.5 rounded-lg bg-white border border-[#dfd7c5] text-stone-700 text-xs font-semibold cursor-pointer"
                                >
                                  Cancel
                                </button>
                              </div>
                            ) : (
                              <>
                                <span className="text-sm font-semibold text-[#083b28] whitespace-pre-wrap">
                                  {cat}
                                </span>
                                <div className="flex items-center gap-2">
                                  <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() => {
                                      setEditingCatalogIndex(idx);
                                      setEditingCatalogValue(cat);
                                    }}
                                    className="px-2.5 py-1 rounded-lg bg-white border border-[#dfd7c5] hover:bg-[#f4efe4] text-stone-800 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                                  >
                                    <Edit3 className="w-3.5 h-3.5" /> Edit
                                  </button>
                                  <button
                                    type="button"
                                    disabled={busy || siteContent.categories.length <= 1}
                                    onClick={() => void handleRemoveCatalog(idx)}
                                    className="px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 disabled:opacity-40 text-rose-800 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-stone-700 mb-1">Inside Dhaka Delivery (৳)</label>
                      <input
                        type="number"
                        min={0}
                        value={siteContent.insideDhakaCost}
                        onChange={(e) =>
                          setSiteContent({ ...siteContent, insideDhakaCost: Math.max(0, Number(e.target.value) || 0) })
                        }
                        className="w-full px-4 py-2.5 bg-[#faf7f0] border border-[#dfd7c5] rounded-xl text-sm font-mono tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-stone-700 mb-1">Outside Dhaka Delivery (৳)</label>
                      <input
                        type="number"
                        min={0}
                        value={siteContent.outsideDhakaCost}
                        onChange={(e) =>
                          setSiteContent({ ...siteContent, outsideDhakaCost: Math.max(0, Number(e.target.value) || 0) })
                        }
                        className="w-full px-4 py-2.5 bg-[#faf7f0] border border-[#dfd7c5] rounded-xl text-sm font-mono tabular-nums"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-stone-700 mb-1">Contact Email</label>
                      <input
                        type="email"
                        value={siteContent.contactEmail}
                        onChange={(e) => setSiteContent({ ...siteContent, contactEmail: e.target.value })}
                        className="w-full px-3 py-2.5 bg-[#faf7f0] border border-[#dfd7c5] rounded-xl text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-stone-700 mb-1">Support Phone</label>
                      <input
                        type="text"
                        value={siteContent.supportPhone}
                        onChange={(e) => setSiteContent({ ...siteContent, supportPhone: e.target.value })}
                        className="w-full px-3 py-2.5 bg-[#faf7f0] border border-[#dfd7c5] rounded-xl text-sm font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-stone-700 mb-1">Contact Address</label>
                      <input
                        type="text"
                        value={siteContent.contactAddress}
                        onChange={(e) => setSiteContent({ ...siteContent, contactAddress: e.target.value })}
                        className="w-full px-3 py-2.5 bg-[#faf7f0] border border-[#dfd7c5] rounded-xl text-sm"
                      />
                    </div>
                  </div>
                  <button
                    type="submit"
                    disabled={busy}
                    className="w-full py-3 bg-[#0d5c3f] hover:bg-[#09442e] disabled:opacity-50 text-white font-semibold text-sm rounded-xl shadow-md"
                  >
                    {busy ? 'Saving...' : 'Save Site Content'}
                  </button>
                </form>
              </div>
            )}

            {/* ADMIN: SITE SETTINGS */}
            {adminTab === 'settings' && (
              <div className="bg-white rounded-3xl border border-[#e6dfd0] p-6 sm:p-8 shadow-sm max-w-2xl space-y-6">
                <div>
                  <h2 className="text-xl font-bold text-[#083b28]">Site Settings &amp; Branding</h2>
                  <p className="text-xs text-stone-600 mt-1">
                    Manage branding, Hero Banner image, and Cloudinary unsigned image upload settings in Supabase <code className="font-mono text-stone-900">site_settings</code>.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setAdminTab('content')}
                  className="w-full text-left px-4 py-3 bg-[#faf7f0] hover:bg-[#f2ecdd] border border-[#c9a227]/70 text-[#083b28] rounded-xl text-sm font-bold flex items-center justify-between cursor-pointer"
                >
                  <span>Edit Site Content &amp; Delivery Charges</span>
                  <span className="text-xs font-bold text-[#0d5c3f]">Open →</span>
                </button>

                <form onSubmit={handleSaveSiteSettings} className="space-y-5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-stone-800 mb-1">Website Name</label>
                      <input
                        type="text"
                        required
                        value={siteSettings.siteName}
                        onChange={(e) => setSiteSettings({ ...siteSettings, siteName: e.target.value })}
                        className="w-full px-4 py-2.5 bg-[#faf7f0] border border-[#dfd7c5] rounded-xl text-sm font-semibold"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-stone-800 mb-1">Tagline</label>
                      <input
                        type="text"
                        value={siteSettings.tagline}
                        onChange={(e) => setSiteSettings({ ...siteSettings, tagline: e.target.value })}
                        className="w-full px-4 py-2.5 bg-[#faf7f0] border border-[#dfd7c5] rounded-xl text-sm"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-stone-800 mb-1">
                      সাইটের বিবরণ (Site Description)
                    </label>
                    <textarea
                      rows={2}
                      value={siteSettings.siteDescription || ''}
                      onChange={(e) => setSiteSettings({ ...siteSettings, siteDescription: e.target.value })}
                      placeholder="লিংক শেয়ার করলে প্রিভিউতে যে বিবরণ দেখাবে তা লিখুন (খালি রাখলে Tagline ব্যবহৃত হবে)..."
                      className="w-full px-4 py-2.5 bg-[#faf7f0] border border-[#dfd7c5] rounded-xl text-sm"
                    />
                    <p className="text-[11px] text-stone-500 mt-1">
                      WhatsApp, Facebook বা মেসেঞ্জারে লিংক শেয়ার করলে এই নাম, বিবরণ ও লোগো সরাসরি প্রিভিউ হিসেবে দেখাবে।
                    </p>
                  </div>

                  <div className="space-y-3 pt-2 border-t border-[#ece5d5]">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-[#083b28]">
                      Cloudinary Image Uploads (Unsigned)
                    </h3>
                    <p className="text-xs text-stone-600 leading-relaxed">
                      Enter your free Cloudinary Cloud Name and Unsigned Upload Preset below to enable direct image uploads for products and the hero banner. Never enter API secrets here.
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-stone-700 mb-1">
                          Cloudinary Cloud Name
                        </label>
                        <input
                          type="text"
                          value={siteSettings.cloudinaryCloudName}
                          onChange={(e) =>
                            setSiteSettings({ ...siteSettings, cloudinaryCloudName: e.target.value })
                          }
                          placeholder="e.g. your-cloud-name"
                          className="w-full px-3.5 py-2.5 bg-[#faf7f0] border border-[#dfd7c5] rounded-xl text-sm font-mono"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-stone-700 mb-1">
                          Cloudinary Upload Preset (Unsigned)
                        </label>
                        <input
                          type="text"
                          value={siteSettings.cloudinaryUploadPreset}
                          onChange={(e) =>
                            setSiteSettings({ ...siteSettings, cloudinaryUploadPreset: e.target.value })
                          }
                          placeholder="e.g. unsigned_preset"
                          className="w-full px-3.5 py-2.5 bg-[#faf7f0] border border-[#dfd7c5] rounded-xl text-sm font-mono"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="space-y-3 pt-2 border-t border-[#ece5d5]">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-[#083b28]">
                      Gemini AI Autofill (Admin Only)
                    </h3>
                    <p className="text-xs text-stone-600 leading-relaxed">
                      Enter your Gemini API key here to enable photo &amp; text AI autofill inside Admin Courier Booking. Visible only to Admin.
                    </p>
                    <div className="flex items-center gap-2">
                      <input
                        type={showGeminiApiKey ? 'text' : 'password'}
                        autoComplete="new-password"
                        value={siteSettings.geminiApiKey || ''}
                        onChange={(e) =>
                          setSiteSettings({ ...siteSettings, geminiApiKey: e.target.value })
                        }
                        placeholder="AIza..."
                        className="flex-1 px-3.5 py-2.5 bg-[#faf7f0] border border-[#dfd7c5] rounded-xl text-sm font-mono"
                      />
                      <button
                        type="button"
                        onClick={() => setShowGeminiApiKey((prev) => !prev)}
                        title={showGeminiApiKey ? 'Hide Gemini API key' : 'Show Gemini API key'}
                        className="p-2.5 rounded-xl bg-white border border-[#dfd7c5] text-stone-600 hover:bg-[#f4efe4] cursor-pointer"
                      >
                        {showGeminiApiKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                      {siteSettings.geminiApiKey && (
                        <button
                          type="button"
                          onClick={() => setSiteSettings({ ...siteSettings, geminiApiKey: '' })}
                          className="px-3 py-2.5 rounded-xl bg-white border border-[#dfd7c5] hover:bg-[#f4efe4] text-stone-600 text-xs font-semibold cursor-pointer"
                        >
                          Clear
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="pt-2 border-t border-[#ece5d5]">
                    <ImageUpload
                      label="Hero Banner Image"
                      value={siteSettings.heroBannerUrl}
                      onChange={(url) => setSiteSettings((prev) => ({ ...prev, heroBannerUrl: url }))}
                      cloudName={siteSettings.cloudinaryCloudName}
                      uploadPreset={siteSettings.cloudinaryUploadPreset}
                      helperText="Shown at the top of the Home/Catalog page for both Sellers and Admin. Leave empty to use the deep-green & gold geometric banner."
                      previewHeightClass="h-44"
                      disabled={busy}
                    />
                  </div>

                  <div className="space-y-3 pt-2 border-t border-[#ece5d5]">
                    <div>
                      <label className="block text-xs font-semibold text-stone-700 mb-1">Logo URL (Optional)</label>
                      <input
                        type="text"
                        value={siteSettings.logoUrl}
                        onChange={(e) => setSiteSettings({ ...siteSettings, logoUrl: e.target.value })}
                        placeholder="https://example.com/logo.png"
                        className="w-full px-4 py-2.5 bg-[#faf7f0] border border-[#dfd7c5] rounded-xl text-sm font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-stone-700 mb-1">Or Upload Logo Image</label>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          const reader = new FileReader();
                          reader.onload = (ev) => {
                            const dataUrl = String(ev.target?.result || '');
                            if (dataUrl.startsWith('data:image/')) {
                              setSiteSettings((prev) => ({ ...prev, logoUrl: dataUrl }));
                              showToast('Logo ready — click Save Site Settings to store in Supabase.');
                            }
                          };
                          reader.readAsDataURL(file);
                        }}
                        className="w-full px-3 py-2 bg-[#faf7f0] border border-[#dfd7c5] rounded-xl text-xs"
                      />
                    </div>
                  </div>

                  <div className="space-y-3 pt-2 border-t border-[#ece5d5]"><h3 className="text-sm font-bold text-[#083b28]">Notice Board</h3><div><label className="block text-xs font-semibold text-stone-700 mb-1">Notice Title</label><input type="text" value={siteSettings.noticeTitle || ''} onChange={(e) => setSiteSettings({ ...siteSettings, noticeTitle: e.target.value })} placeholder="Notice title" className="w-full px-3.5 py-2.5 bg-white border border-[#dfd7c5] rounded-xl text-sm" /></div><div><label className="block text-xs font-semibold text-stone-700 mb-1">Notice Text</label><textarea value={siteSettings.noticeText || ''} onChange={(e) => setSiteSettings({ ...siteSettings, noticeText: e.target.value })} placeholder="Write the notice sellers will see on the home page..." rows={3} className="w-full px-3.5 py-2.5 bg-white border border-[#dfd7c5] rounded-xl text-sm" /></div><label className="flex items-center gap-2 text-sm font-semibold text-stone-700"><input type="checkbox" checked={!!siteSettings.noticeVisible} onChange={(e) => setSiteSettings({ ...siteSettings, noticeVisible: e.target.checked })} className="w-4 h-4 accent-[#0d5c3f]" /> Show this notice on the home page</label></div>
                  <button
                    type="submit"
                    disabled={busy}
                    className="w-full py-3 bg-[#0d5c3f] hover:bg-[#09442e] disabled:opacity-50 text-white font-semibold text-sm rounded-xl shadow-md cursor-pointer"
                  >
                    {busy ? 'Saving...' : 'Save Site Settings'}
                  </button>
                </form>
              </div>
            )}
          </div>
        )}
        </main>
      </div>

      {/* MODALS */}
      {selectedProduct && (
        <ProductDetailsModal
          product={selectedProduct}
          isAdmin={isAdmin}
          canOrder={isApprovedSeller}
          onClose={() => setSelectedProduct(null)}
          onCopyCaption={copyToClipboard}
          onOrderProduct={(prod) => {
            setSelectedProduct(null);
            setSelectedOrderItems({
              [prod.id]: {
                qty: '1',
                sellingPrice: String(prod.mrp)
              }
            });
            setSellerTab('order-entry');
          }}
          onMessageAboutProduct={(prod) => {
            setSelectedProduct(null);
            setChatProductId(prod.id);
            setChatOrderId(null);
            if (isAdmin) {
              if (prod.seller_id) setChatPartnerId(prod.seller_id);
              setAdminTab('messages');
            } else {
              setSellerTab('messages');
            }
          }}
        />
      )}

      {inspectedOrder && (() => {
        const liveInspectedOrder = orders.find((o) => o.id === inspectedOrder.id) || inspectedOrder;
        const canEditInspected =
          isAdmin ||
          (!isAdminPersonalOrder(liveInspectedOrder) &&
            isOrderAssignedToSeller(liveInspectedOrder, currentUser.id, products));
        return (
        <OrderInspectionModal
          order={liveInspectedOrder}
          products={products}
          sellerName={resolveOrderSellerName(liveInspectedOrder)}
          onClose={() => setInspectedOrder(null)}
          onSyncTracking={handleSyncOrderTracking}
          onBookCourier={handleBookCourier}
          canEditOrder={canEditInspected}
          onEditOrder={(ord) => setEditOrderModal(ord)}
          onRequestDeleteOrder={!isAdmin ? handleRequestOrderDeletion : undefined}
          deletionRequested={Boolean(deletionRequestedOrders[liveInspectedOrder.id])}
          bookingError={bookingErrors[inspectedOrder.id] || null}
          isAdmin={isAdmin}
          liveCourierInfo={liveCourierMap[liveInspectedOrder.id] || null}
          couriers={couriers}
          onMessageOrder={(ord) => {
            setInspectedOrder(null);
            setChatOrderId(ord.id);
            setChatProductId(null);
            if (isAdmin) {
              const ownerId = getOrderProfitOwnerId(ord, products, profiles);
              if (ownerId) setChatPartnerId(ownerId);
              setAdminTab('messages');
            } else {
              setSellerTab('messages');
            }
          }}
        />
        );
      })()}

      {addProductModalOpen && isAdmin && (
        <ProductEditorModal
          mode="add"
          categories={siteContent.categories}
          sellers={sellers}
          cloudinaryCloudName={siteSettings.cloudinaryCloudName}
          cloudinaryUploadPreset={siteSettings.cloudinaryUploadPreset}
          busy={busy}
          onClose={() => setAddProductModalOpen(false)}
          onSave={async (data) => {
            const client = getSupabaseClient();
            if (!client) return;
            if (products.some((p) => p.title.trim().toLowerCase() === data.title.toLowerCase())) {
              showToast('A product with this title already exists.');
              return;
            }
            setBusy(true);
            try {
              await createProductInDb(client, data);
              await refreshAllData();
              setAddProductModalOpen(false);
              showToast('Product added to Supabase!');
            } catch (err: any) {
              showToast(`Add failed: ${err?.message || 'Error'}`);
            } finally {
              setBusy(false);
            }
          }}
        />
      )}

      {editProductModal && isAdmin && (
        <ProductEditorModal
          mode="edit"
          initial={editProductModal}
          categories={siteContent.categories}
          sellers={sellers}
          cloudinaryCloudName={siteSettings.cloudinaryCloudName}
          cloudinaryUploadPreset={siteSettings.cloudinaryUploadPreset}
          busy={busy}
          onClose={() => setEditProductModal(null)}
          onSave={async (data) => {
            const client = getSupabaseClient();
            if (!client) return;
            setBusy(true);
            try {
              await updateProductInDb(client, {
                ...editProductModal,
                ...data,
                profit: Math.max(0, data.mrp - data.price)
              });
              await refreshAllData();
              setEditProductModal(null);
              showToast('Product updated in Supabase!');
            } catch (err: any) {
              showToast(`Update failed: ${err?.message || 'Error'}`);
            } finally {
              setBusy(false);
            }
          }}
        />
      )}

      {createOrderModalOpen && isAdmin && (
        <AdminCreateOrderModal
          products={products}
          sellers={sellers}
          couriers={couriers}
          siteContent={siteContent}
          busy={busy}
          onClose={() => setCreateOrderModalOpen(false)}
          onCreate={async (payload) => {
            const client = getSupabaseClient();
            if (!client) return;
            const resolvedItems = payload.items
              .map((entry) => {
                const product = products.find((p) => p.id === entry.productId);
                if (!product) return null;
                const rawPrice = Number(entry.sellingPrice);
                return {
                  product,
                  qty: Math.max(1, Number(entry.qty) || 1),
                  sellingPrice: Math.max(
                    0,
                    Number.isFinite(rawPrice) ? rawPrice : Number(product.mrp) || 0
                  )
                };
              })
              .filter(
                (item): item is { product: Product; qty: number; sellingPrice: number } =>
                  Boolean(item)
              );
            if (resolvedItems.length === 0) {
              showToast('Select at least one product first.');
              return;
            }
            setBusy(true);
            try {
              const chosenCourier = (payload.courier || '').trim() || 'Steadfast';
              const firstProductSellerId =
                resolvedItems.find((item) => item.product.seller_id)?.product.seller_id || null;
              const created = await createOrderWithItemsInDb(client, {
                buyer_id: payload.sellerId || currentUser.id,
                items: resolvedItems,
                deliveryCharge: payload.deliveryCharge,
                advancePaid: payload.advancePaid,
                courier: chosenCourier,
                trackingId: payload.trackingId,
                customerName: payload.customerName,
                customerPhone: payload.customerPhone,
                customerAddress: payload.customerAddress,
                giftNote: payload.giftNote,
                profitOwnerId: payload.sellerId || firstProductSellerId
              });
              let bookingResult: { booked: boolean; updatedOrder: Order; message: string } | null = null;
              if (!(created.tracking_id || '').trim()) {
                bookingResult = await bookOrderWithCourier(created, {
                  silent: true,
                  productNote: formatOrderItemsCourierNote(created, products)
                });
              }
              const finalOrder = bookingResult?.updatedOrder || created;
              setOrders((prev) => {
                const exists = prev.some((o) => o.id === finalOrder.id);
                return exists
                  ? prev.map((o) => (o.id === finalOrder.id ? finalOrder : o))
                  : [finalOrder, ...prev];
              });
              setCreateOrderModalOpen(false);
              if (bookingResult?.booked) {
                showToast(
                  `Order ${shortOrderCode(created.id)} created & booked with ${finalOrder.courier} (${finalOrder.tracking_id})!`
                );
              } else if (bookingResult && !bookingResult.booked) {
                showToast(`Order ${shortOrderCode(created.id)} saved (Not booked yet — ${bookingResult.message})`);
              } else {
                showToast(`Order ${shortOrderCode(created.id)} created in Supabase!`);
              }
              await refreshAllData();
            } catch (err: any) {
              showToast(`Create order failed: ${err?.message || 'Error'}`);
            } finally {
              setBusy(false);
            }
          }}
        />
      )}

      {editOrderModal &&
        (isAdmin ||
          (!isAdminPersonalOrder(editOrderModal) &&
            isOrderAssignedToSeller(editOrderModal, currentUser.id, products))) && (
          <EditOrderModal
            order={editOrderModal}
            products={products}
            couriers={couriers}
            busy={busy}
            isSellerOnly={!isAdmin}
            onClose={() => setEditOrderModal(null)}
            onSave={async (updated) => {
              const client = getSupabaseClient();
              if (!client) return;
              if (
                !isAdmin &&
                (isAdminPersonalOrder(editOrderModal) ||
                  !isOrderAssignedToSeller(editOrderModal, currentUser.id, products))
              ) {
                showToast('You can only edit your own orders.');
                return;
              }
              const safeUpdated: Order = isAdmin
                ? updated
                : {
                    ...updated,
                    status: editOrderModal.status,
                    tracking_id: editOrderModal.tracking_id,
                    riderPhone: editOrderModal.riderPhone
                  };
              setBusy(true);
              try {
                await updateOrderWithWalletSync(client, editOrderModal, safeUpdated, products, profiles);
                await refreshAllData();
                setEditOrderModal(null);
                showToast('Order updated in Supabase!');
              } catch (err: any) {
                showToast(`Update failed: ${err?.message || 'Error'}`);
              } finally {
                setBusy(false);
              }
            }}
          />
        )}

      {adjustWalletProfile && isAdmin && (
        <AdjustWalletModal
          profile={adjustWalletProfile}
          wallet={
            wallets.find((w) => w.user_id === adjustWalletProfile.id) || {
              user_id: adjustWalletProfile.id,
              available_balance: 0,
              pending_profit: 0
            }
          }
          busy={busy}
          onClose={() => setAdjustWalletProfile(null)}
          onSave={async (available, pending) => {
            const client = getSupabaseClient();
            if (!client) return;
            setBusy(true);
            try {
              await setWalletRow(client, adjustWalletProfile.id, available, pending);
              await refreshAllData();
              setAdjustWalletProfile(null);
              showToast('Wallet updated in Supabase!');
            } catch (err: any) {
              showToast(`Wallet update failed: ${err?.message || 'Error'}`);
            } finally {
              setBusy(false);
            }
          }}
        />
      )}

      {editWithdrawalModal && isAdmin && (
        <EditWithdrawalModal
          withdrawal={editWithdrawalModal}
          sellerName={resolveSellerName(editWithdrawalModal.user_id)}
          busy={busy}
          onClose={() => setEditWithdrawalModal(null)}
          onSave={async (updated) => {
            const client = getSupabaseClient();
            if (!client) return;
            setBusy(true);
            try {
              await updateWithdrawalInDb(client, editWithdrawalModal, updated);
              await refreshAllData();
              setEditWithdrawalModal(null);
              showToast('Withdrawal updated in Supabase!');
            } catch (err: any) {
              showToast(`Update failed: ${err?.message || 'Error'}`);
            } finally {
              setBusy(false);
            }
          }}
        />
      )}

      {pendingDelete && isAdmin && (() => {
        const recordLines: string[] = [];
        let warningMessage: string | null = null;
        let blocked = false;

        if (pendingDelete.kind === 'user' && pendingDelete.testOnly) {
          recordLines.push(`Test User: ${pendingDelete.profile.name} (${pendingDelete.profile.email})`);
          const userConflicts = testDataImpact.blockedUserConflicts[pendingDelete.profile.id] || [];
          if (
            pendingDelete.profile.id === currentUser.id ||
            isAdminProfile(pendingDelete.profile) ||
            !isExplicitTestUser(pendingDelete.profile, testDataRegistry)
          ) {
            blocked = true;
            warningMessage = 'Deletion refused: this user does not have an explicit is_test = true flag or is an admin account.';
          } else if (userConflicts.length > 0) {
            blocked = true;
            warningMessage = `Deletion refused because non-test records would be affected: ${userConflicts.join('; ')}`;
          }
        } else if (pendingDelete.kind === 'product' && pendingDelete.testOnly) {
          recordLines.push(`Test Product: ${pendingDelete.product.title} (${pendingDelete.product.category})`);
          const prodConflicts = testDataImpact.blockedProductConflicts[pendingDelete.product.id] || [];
          if (!isExplicitTestProduct(pendingDelete.product, testDataRegistry)) {
            blocked = true;
            warningMessage = 'Deletion refused: this product does not have an explicit is_test = true flag.';
          } else if (prodConflicts.length > 0) {
            blocked = true;
            warningMessage = `Deletion refused because non-test records would be affected: ${prodConflicts.join('; ')}`;
          }
        } else if (pendingDelete.kind === 'order' && pendingDelete.testOnly) {
          recordLines.push(
            `Test Order: ${shortOrderCode(pendingDelete.order.id)} — ${pendingDelete.order.customerName} (৳${computeOrderTotal(pendingDelete.order)})`
          );
          if (!isExplicitTestOrder(pendingDelete.order, testDataRegistry)) {
            blocked = true;
            warningMessage = 'Deletion refused: this order does not have an explicit is_test = true flag.';
          }
        } else if (pendingDelete.kind === 'withdrawal' && pendingDelete.testOnly) {
          recordLines.push(
            `Test Withdrawal: ${shortWithdrawalCode(pendingDelete.withdrawal.id)} — ৳${pendingDelete.withdrawal.amount} (${pendingDelete.withdrawal.method} ${pendingDelete.withdrawal.number})`
          );
          if (!isExplicitTestWithdrawal(pendingDelete.withdrawal, testDataRegistry)) {
            blocked = true;
            warningMessage = 'Deletion refused: this withdrawal does not have an explicit is_test = true flag.';
          }
        }

        return (
        <ConfirmDeleteModal
          title={
            pendingDelete.kind === 'user'
              ? 'Permanently Delete User'
              : pendingDelete.kind === 'withdrawal'
              ? 'Permanently Delete Withdrawal Record'
              : pendingDelete.kind === 'order'
              ? 'Permanently Delete Order'
              : 'Permanently Delete Product'
          }
          itemLabel={
            pendingDelete.kind === 'user'
              ? `${pendingDelete.profile.name} (${pendingDelete.profile.email})`
              : pendingDelete.kind === 'withdrawal'
              ? `${shortWithdrawalCode(pendingDelete.withdrawal.id)} — ${resolveSellerName(pendingDelete.withdrawal.user_id) || 'Seller'} • ৳${pendingDelete.withdrawal.amount} (${pendingDelete.withdrawal.method} ${pendingDelete.withdrawal.number}, ${pendingDelete.withdrawal.status})`
              : pendingDelete.kind === 'order'
              ? `${shortOrderCode(pendingDelete.order.id)} — ${pendingDelete.order.customerName} (৳${computeOrderTotal(pendingDelete.order)})`
              : `${pendingDelete.product.title} (${pendingDelete.product.category})`
          }
          recordLines={recordLines}
          warningMessage={warningMessage}
          blocked={blocked}
          description={
            pendingDelete.kind === 'user'
              ? pendingDelete.testOnly
                ? 'This will permanently delete ONLY this explicitly flagged test user profile (and their wallet). Deletion is blocked if they own any non-test orders or non-test withdrawals.'
                : 'This will permanently delete this user profile from Supabase and clean up their wallet, withdrawal history, messages, and user orders. Any catalog products assigned to this user will be unassigned safely.'
              : pendingDelete.kind === 'withdrawal'
              ? 'This will permanently remove this withdrawal history record from Supabase. It will not come back after reloading.'
              : pendingDelete.kind === 'order'
              ? 'This will permanently delete this order and its order items from Supabase and reconcile any pending/available seller profit.'
              : 'This will permanently delete this product from Supabase so it no longer appears in the catalog.'
          }
          busy={busy}
          onCancel={() => setPendingDelete(null)}
          onConfirm={async () => {
            if (blocked) return;
            const client = getSupabaseClient();
            if (!client) return;
            setBusy(true);
            try {
              if (pendingDelete.kind === 'user') {
                if (
                  pendingDelete.testOnly &&
                  (pendingDelete.profile.id === currentUser.id ||
                    isAdminProfile(pendingDelete.profile) ||
                    !isExplicitTestUser(pendingDelete.profile, testDataRegistry))
                ) {
                  throw new Error('Safety block: this user is not explicitly flagged as test data.');
                }
                await deleteUserInDb(
                  client,
                  pendingDelete.profile.id,
                  pendingDelete.testOnly
                    ? {
                        testOnly: true,
                        allowedOrderIds: testOrdersList.map((t) => t.order.id),
                        allowedWithdrawalIds: testWithdrawalsList.map((t) => t.withdrawal.id)
                      }
                    : undefined
                );
                const nextReg = await pruneDeletedTestIdsInDb(client, testDataRegistry, {
                  users: [pendingDelete.profile.id]
                });
                setTestDataRegistry(nextReg);
                if (adjustWalletProfile?.id === pendingDelete.profile.id) setAdjustWalletProfile(null);
                showToast(`User "${pendingDelete.profile.name}" permanently deleted.`);
              } else if (pendingDelete.kind === 'withdrawal') {
                if (
                  pendingDelete.testOnly &&
                  !isExplicitTestWithdrawal(pendingDelete.withdrawal, testDataRegistry)
                ) {
                  throw new Error('Safety block: this withdrawal is not explicitly flagged as test data.');
                }
                await deleteWithdrawalInDb(client, pendingDelete.withdrawal.id);
                const nextReg = await pruneDeletedTestIdsInDb(client, testDataRegistry, {
                  withdrawals: [pendingDelete.withdrawal.id]
                });
                setTestDataRegistry(nextReg);
                if (editWithdrawalModal?.id === pendingDelete.withdrawal.id) setEditWithdrawalModal(null);
                showToast(`Withdrawal ${shortWithdrawalCode(pendingDelete.withdrawal.id)} permanently deleted.`);
              } else if (pendingDelete.kind === 'order') {
                if (
                  pendingDelete.testOnly &&
                  !isExplicitTestOrder(pendingDelete.order, testDataRegistry)
                ) {
                  throw new Error('Safety block: this order is not explicitly flagged as test data.');
                }
                await deleteOrderInDb(client, pendingDelete.order, products, profiles);
                const nextReg = await pruneDeletedTestIdsInDb(client, testDataRegistry, {
                  orders: [pendingDelete.order.id]
                });
                setTestDataRegistry(nextReg);
                if (inspectedOrder?.id === pendingDelete.order.id) setInspectedOrder(null);
                if (editOrderModal?.id === pendingDelete.order.id) setEditOrderModal(null);
                showToast(`Order ${shortOrderCode(pendingDelete.order.id)} permanently deleted.`);
              } else if (pendingDelete.kind === 'product') {
                if (
                  pendingDelete.testOnly &&
                  !isExplicitTestProduct(pendingDelete.product, testDataRegistry)
                ) {
                  throw new Error('Safety block: this product is not explicitly flagged as test data.');
                }
                await deleteProductInDb(
                  client,
                  pendingDelete.product.id,
                  pendingDelete.testOnly
                    ? {
                        testOnly: true,
                        allowedOrderIds: testOrdersList.map((t) => t.order.id)
                      }
                    : undefined
                );
                const nextReg = await pruneDeletedTestIdsInDb(client, testDataRegistry, {
                  products: [pendingDelete.product.id]
                });
                setTestDataRegistry(nextReg);
                if (selectedProduct?.id === pendingDelete.product.id) setSelectedProduct(null);
                if (editProductModal?.id === pendingDelete.product.id) setEditProductModal(null);
                showToast(`Product "${pendingDelete.product.title}" permanently deleted.`);
              }
              setPendingDelete(null);
              await refreshAllData();
            } catch (err: any) {
              showToast(`Delete failed: ${err?.message || 'Error'}`);
            } finally {
              setBusy(false);
            }
          }}
        />
        );
      })()}
    </div>
  );
}
