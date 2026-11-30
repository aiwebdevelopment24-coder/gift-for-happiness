/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Edit3,
  Eye,
  EyeOff,
  Layers,
  LogOut,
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
  Wallet
} from 'lucide-react';
import { initSupabase, getSupabaseClient } from './lib/supabase';
import {
  approveWithdrawalAtomic,
  computeOrderProfit,
  computeOrderTotal,
  computeSellerPendingHold,
  computeSellerTotalWithdrawn,
  createOrderWithItemInDb,
  createProductInDb,
  createWithdrawalInDb,
  deleteOrderInDb,
  deleteProductInDb,
  ensureProfileAndWallet,
  fetchAllAppData,
  fetchSitePublicConfig,
  generateUuid,
  getOrderProfitOwnerId,
  getOrderStatusBadgeClass,
  isOrderAssignedToSeller,
  isSafeUrl,
  rejectWithdrawalInDb,
  sendMessageInDb,
  setWalletRow,
  shortOrderCode,
  shortWithdrawalCode,
  updateOrderWithWalletSync,
  updateProductInDb,
  updateProfileInDb,
  updateWithdrawalInDb,
  upsertSiteSetting
} from './lib/db';
import { generateBengaliCaptions } from './lib/captions';
import { AuthScreen } from './components/AuthScreen';
import { ChatPanel } from './components/ChatPanel';
import {
  AdjustWalletModal,
  AdminCreateOrderModal,
  EditOrderModal,
  EditProfileModal,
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
  ORDER_STATUSES,
  type CourierOption,
  type MessageRow,
  type Order,
  type OrderStatus,
  type Product,
  type Profile,
  type SiteContent,
  type SiteSettings,
  type WalletRow,
  type WithdrawalRequest
} from './types';

type SellerTab = 'catalog' | 'sell-item' | 'order-entry' | 'orders' | 'wallet' | 'messages' | 'profile';
type AdminTab =
  | 'catalog'
  | 'couriers'
  | 'queue'
  | 'orders'
  | 'resellers'
  | 'payouts'
  | 'users'
  | 'messages'
  | 'content'
  | 'settings';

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
  const [siteContent, setSiteContent] = useState<SiteContent>(DEFAULT_SITE_CONTENT);
  const [couriers, setCouriers] = useState<CourierOption[]>(DEFAULT_COURIERS);

  // Navigation
  const [sellerTab, setSellerTab] = useState<SellerTab>('catalog');
  const [adminTab, setAdminTab] = useState<AdminTab>('catalog');

  // Chat context
  const [chatPartnerId, setChatPartnerId] = useState<string | null>(null);
  const [chatProductId, setChatProductId] = useState<string | null>(null);
  const [chatOrderId, setChatOrderId] = useState<string | null>(null);

  // Catalog filters
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');

  // Seller: Sell an item form
  const [sellTitle, setSellTitle] = useState('');
  const [sellCategory, setSellCategory] = useState(DEFAULT_SITE_CONTENT.categories[0]);
  const [sellCondition, setSellCondition] = useState('Handmade');
  const [sellResellerPrice, setSellResellerPrice] = useState('');
  const [sellMrp, setSellMrp] = useState('');
  const [sellStockStatus, setSellStockStatus] = useState('In Stock');
  const [sellImageUrl, setSellImageUrl] = useState('');
  const [sellDetails, setSellDetails] = useState('');
  const [sellCaption, setSellCaption] = useState('');
  const [captionOptions, setCaptionOptions] = useState<string[]>([]);
  const [generatingCaptions, setGeneratingCaptions] = useState(false);

  // Seller: Manual Order form
  const [orderProductId, setOrderProductId] = useState('');
  const [orderSellingPrice, setOrderSellingPrice] = useState('');
  const [orderQty, setOrderQty] = useState('1');
  const [orderCustomerName, setOrderCustomerName] = useState('');
  const [orderCustomerPhone, setOrderCustomerPhone] = useState('');
  const [orderCustomerAddress, setOrderCustomerAddress] = useState('');
  const [orderZone, setOrderZone] = useState<'inside' | 'outside'>('inside');
  const [orderCourierName, setOrderCourierName] = useState(DEFAULT_COURIERS[0].name);
  const [orderTrackingId, setOrderTrackingId] = useState(`SF-${Math.floor(100000 + Math.random() * 900000)}`);
  const [orderAdvancePaid, setOrderAdvancePaid] = useState('0');
  const [orderGiftNote, setOrderGiftNote] = useState('');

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

  // Modals
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [inspectedOrder, setInspectedOrder] = useState<Order | null>(null);
  const [addProductModalOpen, setAddProductModalOpen] = useState(false);
  const [editProductModal, setEditProductModal] = useState<Product | null>(null);
  const [createOrderModalOpen, setCreateOrderModalOpen] = useState(false);
  const [editOrderModal, setEditOrderModal] = useState<Order | null>(null);
  const [editProfileModal, setEditProfileModal] = useState<Profile | null>(null);
  const [adjustWalletProfile, setAdjustWalletProfile] = useState<Profile | null>(null);
  const [editWithdrawalModal, setEditWithdrawalModal] = useState<WithdrawalRequest | null>(null);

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
    setEditProfileModal(null);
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
      const data = await fetchAllAppData(client);
      setProfiles(data.profiles);
      setWallets(data.wallets);
      setProducts(data.products);
      setOrders(data.orders);
      setWithdrawals(data.withdrawals);
      setMessages(data.messages);
      setSiteSettings(data.siteSettings);
      setSiteContent(data.siteContent);
      setCouriers(data.couriers);

      if (data.couriers.length > 0) {
        setOrderCourierName((prev) =>
          data.couriers.some((c) => c.name === prev) ? prev : data.couriers[0].name
        );
      }
      if (data.products.length > 0) {
        setOrderProductId((prev) => {
          if (prev && data.products.some((p) => p.id === prev)) return prev;
          setOrderSellingPrice(String(data.products[0].mrp));
          return data.products[0].id;
        });
      }

      const targetId = activeUserId || currentUser?.id;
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

  // Sync page title with live siteSettings.siteName
  useEffect(() => {
    document.title = siteSettings.siteName
      ? `${siteSettings.siteName} — ${siteSettings.tagline}`
      : 'Gift For Happiness';
  }, [siteSettings.siteName, siteSettings.tagline]);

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
            setSiteContent(publicCfg.siteContent);
            setCouriers(publicCfg.couriers);
          }
        } catch (err) {
          console.error('Failed to load site_settings:', err);
        }

        const { data: sessionData } = await client.auth.getSession();
        if (sessionData?.session?.user && mounted) {
          const profile = await ensureProfileAndWallet(client, sessionData.session.user);
          if (mounted) {
            setCurrentUser(profile);
            syncProfileForm(profile);
            await refreshAllData(profile.id);
          }
        }

        const { data: authListener } = client.auth.onAuthStateChange(async (event, session) => {
          if (!mounted) return;
          if (event === 'SIGNED_OUT' || !session?.user) {
            setCurrentUser(null);
            return;
          }
          if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED') {
            try {
              const profile = await ensureProfileAndWallet(client, session.user);
              if (mounted) {
                setCurrentUser(profile);
                syncProfileForm(profile);
                await refreshAllData(profile.id);
              }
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

  const activeQueueOrders = useMemo(
    () => orders.filter((o) => o.status !== 'Delivered' && o.status !== 'Cancelled' && o.status !== 'Returned'),
    [orders]
  );

  const resolveSellerName = useCallback(
    (userId: string | null) => {
      if (!userId) return 'Admin Catalog';
      const p = profiles.find((u) => u.id === userId);
      return p ? p.name : 'Unknown Seller';
    },
    [profiles]
  );

  const resolveOrderSellerName = useCallback(
    (order: Order) => {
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
    setBusy(true);
    setAuthError(null);
    setAuthNotice(null);
    try {
      const { data, error } = await client.auth.signInWithPassword({ email, password });
      if (error) throw error;
      if (!data.user) throw new Error('Sign in did not return a user.');
      const profile = await ensureProfileAndWallet(client, data.user);
      setCurrentUser(profile);
      syncProfileForm(profile);
      await refreshAllData(profile.id);
      if (profile.role === 'admin') {
        setAdminTab('catalog');
      } else {
        setSellerTab('catalog');
      }
      showToast(`Signed in as ${profile.name}`);
    } catch (err: any) {
      setAuthError(err?.message || 'Sign in failed. Please check your email and password.');
    } finally {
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

      const profile = await ensureProfileAndWallet(client, data.user, {
        email: payload.email,
        name: payload.name,
        phone: payload.phone,
        shop_name: payload.shopName,
        payout_number: payload.phone
      });

      if (data.session) {
        setCurrentUser(profile);
        syncProfileForm(profile);
        await refreshAllData(profile.id);
        setSellerTab('profile');
        showToast('Seller account created! Status: Pending Admin Approval.');
      } else {
        setAuthNotice(
          'Seller account created and saved as Pending Approval. Please confirm your email if required, then sign in.'
        );
      }
    } catch (err: any) {
      setAuthError(err?.message || 'Could not create seller account.');
    } finally {
      setBusy(false);
    }
  };

  const handleSignOut = async () => {
    const client = getSupabaseClient();
    closeAllModals();
    if (client) {
      await client.auth.signOut();
    }
    setCurrentUser(null);
    setAuthError(null);
    setAuthNotice(null);
  };

  // Seller: Generate Bengali AI captions (Gemini when configured, built-in fallback otherwise)
  const handleGenerateCaptions = async () => {
    if (!sellTitle.trim()) {
      showToast('Enter a product title first.');
      return;
    }
    setGeneratingCaptions(true);
    try {
      const options = await generateBengaliCaptions(sellTitle.trim(), sellDetails.trim());
      setCaptionOptions(options);
      if (!sellCaption.trim() && options[0]) {
        setSellCaption(options[0]);
      }
      showToast('3 Bengali caption options ready (no price mentioned).');
    } finally {
      setGeneratingCaptions(false);
    }
  };

  // Seller: Submit new product listing
  const handleSellerCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    const client = getSupabaseClient();
    if (!client || !currentUser || !isApprovedSeller) return;

    const cleanTitle = sellTitle.trim();
    if (!cleanTitle) return;
    if (products.some((p) => p.title.trim().toLowerCase() === cleanTitle.toLowerCase())) {
      showToast('A product with this exact title already exists.');
      return;
    }

    const mrpVal = Math.max(0, Number(sellMrp) || 0);
    const resellerVal = sellResellerPrice.trim()
      ? Math.max(0, Number(sellResellerPrice) || 0)
      : Math.round(mrpVal * 0.7);

    if (sellImageUrl.trim() && !isSafeUrl(sellImageUrl.trim())) {
      showToast('Please enter a valid http(s) image URL.');
      return;
    }

    setBusy(true);
    try {
      await createProductInDb(client, {
        seller_id: currentUser.id,
        title: cleanTitle,
        category: sellCategory,
        condition: sellCondition,
        price: resellerVal,
        mrp: mrpVal,
        description: sellDetails.trim(),
        caption: sellCaption.trim(),
        image_url: sellImageUrl.trim(),
        status: sellStockStatus
      });
      await refreshAllData();
      setSellTitle('');
      setSellResellerPrice('');
      setSellMrp('');
      setSellDetails('');
      setSellCaption('');
      setSellImageUrl('');
      setCaptionOptions([]);
      setSellerTab('catalog');
      showToast('Product published to Supabase catalog!');
    } catch (err: any) {
      showToast(`Failed to publish product: ${err?.message || 'Error'}`);
    } finally {
      setBusy(false);
    }
  };

  // Seller: Submit Manual Order
  const handleSellerPlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    const client = getSupabaseClient();
    if (!client || !currentUser || !isApprovedSeller) return;
    const product = products.find((p) => p.id === orderProductId);
    if (!product) {
      showToast('Select a product first.');
      return;
    }

    const deliveryCharge =
      orderZone === 'inside' ? siteContent.insideDhakaCost : siteContent.outsideDhakaCost;
    const sellingPrice = Math.max(0, Number(orderSellingPrice) || product.mrp);
    const qty = Math.max(1, Number(orderQty) || 1);
    const advancePaid = Math.max(0, Number(orderAdvancePaid) || 0);

    setBusy(true);
    try {
      const created = await createOrderWithItemInDb(client, {
        buyer_id: currentUser.id,
        product,
        qty,
        sellingPrice,
        deliveryCharge,
        advancePaid,
        courier: orderCourierName,
        trackingId: orderTrackingId,
        customerName: orderCustomerName,
        customerPhone: orderCustomerPhone,
        customerAddress: orderCustomerAddress,
        giftNote: orderGiftNote,
        profitOwnerId: currentUser.id
      });
      await refreshAllData();
      setOrderCustomerName('');
      setOrderCustomerPhone('');
      setOrderCustomerAddress('');
      setOrderAdvancePaid('0');
      setOrderGiftNote('');
      const selectedCourier = couriers.find((c) => c.name === orderCourierName);
      setOrderTrackingId(`${selectedCourier?.prefix || 'TRK-'}${Math.floor(100000 + Math.random() * 900000)}`);
      setSellerTab('orders');
      setInspectedOrder(created);
      showToast(`Order ${shortOrderCode(created.id)} saved to Supabase!`);
    } catch (err: any) {
      showToast(`Failed to create order: ${err?.message || 'Error'}`);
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

  // Sync Courier Tracking
  const handleSyncOrderTracking = async (order: Order) => {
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
        await handleQuickOrderStatusChange(order, data.status as OrderStatus);
        showToast(data?.statusNote || `Synced ${order.courier} status: ${data.status}`);
      } else {
        showToast(data?.message || `No live courier update for ${order.courier}.`);
      }
    } catch {
      showToast('Courier API unavailable — update status manually.');
    }
  };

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

  // Admin: Approve/Reject Seller
  const handleSellerApproval = async (seller: Profile, nextStatus: 'approved' | 'rejected') => {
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

  // Admin: Save Site Content to site_settings
  const handleSaveSiteContent = async (e: React.FormEvent) => {
    e.preventDefault();
    const client = getSupabaseClient();
    if (!client) return;
    setBusy(true);
    try {
      await upsertSiteSetting(client, 'site_content', JSON.stringify(siteContent));
      if (siteContent.supportPhone) {
        await upsertSiteSetting(client, 'support_phone', siteContent.supportPhone);
      }
      await refreshAllData();
      showToast('Site content saved to Supabase!');
    } catch (err: any) {
      showToast(`Failed to save site content: ${err?.message || 'Error'}`);
    } finally {
      setBusy(false);
    }
  };

  // Admin: Save Site Settings (site_name, logo, tagline, support_phone) to site_settings
  const handleSaveSiteSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    const client = getSupabaseClient();
    if (!client) return;
    if (siteSettings.logoUrl.trim() && !isSafeUrl(siteSettings.logoUrl.trim())) {
      showToast('Please enter a valid http(s) logo URL or upload an image file.');
      return;
    }
    setBusy(true);
    try {
      await Promise.all([
        upsertSiteSetting(client, 'site_name', siteSettings.siteName.trim() || 'Gift For Happiness'),
        upsertSiteSetting(client, 'logo', siteSettings.logoUrl.trim()),
        upsertSiteSetting(client, 'tagline', siteSettings.tagline.trim()),
        upsertSiteSetting(client, 'support_phone', siteSettings.supportPhone.trim())
      ]);
      await refreshAllData();
      showToast('Site settings saved to Supabase!');
    } catch (err: any) {
      showToast(`Failed to save site settings: ${err?.message || 'Error'}`);
    } finally {
      setBusy(false);
    }
  };

  // Messaging handler
  const handleSendMessage = async (payload: {
    receiver_id: string | null;
    product_id?: string | null;
    order_id?: string | null;
    text: string;
  }) => {
    const client = getSupabaseClient();
    if (!client || !currentUser) return;
    try {
      await sendMessageInDb(client, {
        sender_id: currentUser.id,
        receiver_id: payload.receiver_id,
        product_id: payload.product_id || null,
        order_id: payload.order_id || null,
        text: payload.text
      });
      await refreshAllData();
    } catch (err: any) {
      showToast(`Could not send message: ${err?.message || 'Error'}`);
    }
  };

  if (booting) {
    return (
      <div className="min-h-screen bg-[#f8f7f4] flex items-center justify-center text-stone-600 text-sm font-medium">
        Loading {siteSettings.siteName}...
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

  return (
    <div className="min-h-screen bg-[#f8f7f4] text-stone-900 pb-16">
      {/* Toast */}
      {toastMessage && (
        <div className="fixed bottom-5 right-5 z-[60] max-w-sm bg-[#022448] text-white text-xs font-semibold px-4 py-3 rounded-2xl shadow-xl border border-white/10">
          {toastMessage}
        </div>
      )}

      {/* Header */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-stone-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => {
              closeAllModals();
              if (isAdmin) setAdminTab('catalog');
              else setSellerTab('catalog');
            }}
            className="flex items-center gap-3 text-left shrink-0 cursor-pointer"
          >
            <div className="w-10 h-10 rounded-xl bg-[#022448] text-white flex items-center justify-center shadow-sm overflow-hidden">
              {siteSettings.logoUrl ? (
                <img src={siteSettings.logoUrl} alt={siteSettings.siteName} className="w-full h-full object-cover" />
              ) : (
                <Layers className="w-5 h-5" />
              )}
            </div>
            <div>
              <span className="text-base font-bold text-[#022448] block leading-tight">{siteSettings.siteName}</span>
              <span className="hidden sm:block text-[11px] text-stone-500 leading-tight">{siteSettings.tagline}</span>
            </div>
          </button>

          {/* Desktop Navigation */}
          <nav className="hidden lg:flex items-center gap-1 bg-stone-100 p-1 rounded-xl text-xs font-semibold overflow-x-auto max-w-2xl">
            {isAdmin ? (
              <>
                {(
                  [
                    ['catalog', 'Products'],
                    ['couriers', 'Couriers'],
                    ['queue', 'Queue'],
                    ['orders', 'All Orders'],
                    ['resellers', 'Applications'],
                    ['payouts', 'Payouts'],
                    ['users', 'Users'],
                    ['messages', 'Messages'],
                    
                    ['settings', 'Site Settings']
                  ] as [AdminTab, string][]
                ).map(([tab, label]) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => {
                      closeAllModals();
                      setAdminTab(tab);
                    }}
                    className={`px-3 py-1.5 rounded-lg whitespace-nowrap shrink-0 cursor-pointer transition-all ${
                      adminTab === tab ? 'bg-white text-[#022448] shadow-sm' : 'text-stone-600 hover:text-stone-900'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </>
            ) : (
              <>
                {(
                  [
                    ['catalog', 'Catalog'],
                    ['sell-item', 'Sell an item'],
                    ['order-entry', 'Manual Order'],
                    ['orders', `My Orders (${mySellerOrders.length})`],
                    ['wallet', 'Wallet'],
                    ['messages', 'Messages'],
                    ['profile', 'Profile']
                  ] as [SellerTab, string][]
                ).map(([tab, label]) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => {
                      closeAllModals();
                      setSellerTab(tab);
                    }}
                    className={`px-3 py-1.5 rounded-lg whitespace-nowrap shrink-0 cursor-pointer transition-all ${
                      sellerTab === tab ? 'bg-white text-[#022448] shadow-sm' : 'text-stone-600 hover:text-stone-900'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </>
            )}
          </nav>

          {/* User Controls */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => refreshAllData()}
              title="Refresh data from Supabase"
              className="p-2 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
            <div className="hidden sm:flex flex-col text-right">
              <span className="text-xs font-bold text-stone-900 leading-tight">{currentUser.name}</span>
              <span className="text-[10px] font-semibold uppercase tracking-wider text-stone-500">
                {isAdmin ? 'Admin' : `Seller • ${currentUser.status}`}
              </span>
            </div>
            <button
              type="button"
              onClick={handleSignOut}
              className="px-3 py-2 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-800 text-xs font-semibold flex items-center gap-1.5"
            >
              <LogOut className="w-3.5 h-3.5" /> Sign Out
            </button>
          </div>
        </div>

        {/* Mobile Nav Bar */}
        <div className="lg:hidden border-t border-stone-200 px-4 py-3 flex flex-wrap items-center gap-2 bg-white">
          {isAdmin
            ? (
                [
                  ['catalog', `Products (${products.length})`],
                  ['couriers', `Couriers (${couriers.length})`],
                  ['queue', `Queue (${activeQueueOrders.length})`],
                  ['orders', `Orders (${orders.length})`],
                  ['resellers', `Apps (${pendingSellers.length})`],
                  ['payouts', `Payouts (${withdrawals.length})`],
                  ['users', `Users (${profiles.length})`],
                  ['messages', `Messages (${messages.length})`],
                  
                  ['settings', 'Settings']
                ] as [AdminTab, string][]
              ).map(([tab, label]) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => {
                    closeAllModals();
                    setAdminTab(tab);
                  }}
                  className={`px-3 py-2.5 rounded-xl text-sm font-bold ${
                    adminTab === tab ? 'bg-[#022448] text-white' : 'bg-stone-100 text-stone-700'
                  }`}
                >
                  {label}
                </button>
              ))
            : (
                [
                  ['catalog', 'Catalog'],
                  ['sell-item', 'Sell an item'],
                  ['order-entry', 'Manual Order'],
                  ['orders', `My Orders (${mySellerOrders.length})`],
                  ['wallet', 'Wallet'],
                  ['messages', 'Messages'],
                  ['profile', 'Profile']
                ] as [SellerTab, string][]
              ).map(([tab, label]) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => {
                    closeAllModals();
                    setSellerTab(tab);
                  }}
                  className={`px-3 py-2.5 rounded-xl text-sm font-bold ${
                    sellerTab === tab ? 'bg-[#022448] text-white' : 'bg-stone-100 text-stone-700'
                  }`}
                >
                  {label}
                </button>
              ))}
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
        {/* ============================================================ */}
        {/* SELLER PORTAL (Sellers NEVER see Admin panel)                */}
        {/* ============================================================ */}
        {!isAdmin && (
          <div className="space-y-6">
            {currentUser.status === 'pending' && (
              <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-sm flex items-start gap-3">
                <Clock className="w-5 h-5 shrink-0 mt-0.5 text-amber-700" />
                <div>
                  <p className="font-bold">Seller Account Pending Admin Approval</p>
                  <p className="text-xs text-amber-800 mt-0.5">
                    You can browse the catalog and complete your Profile details now. Listing items and submitting orders will unlock as soon as Admin approves your account.
                  </p>
                </div>
              </div>
            )}

            {currentUser.status === 'rejected' && (
              <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-900 text-sm flex items-start gap-3">
                <AlertCircle className="w-5 h-5 shrink-0 mt-0.5 text-rose-700" />
                <div>
                  <p className="font-bold">Seller Application Rejected</p>
                  <p className="text-xs text-rose-800 mt-0.5">
                    Please update your Profile details or message Admin in the Messages tab.
                  </p>
                </div>
              </div>
            )}

            {/* SELLER: CATALOG */}
            {sellerTab === 'catalog' && (
              <div className="space-y-6">
                {siteContent.announcementBanner && (
                  <div className="p-4 rounded-2xl bg-[#022448] text-white text-xs sm:text-sm font-medium">
                    {siteContent.announcementBanner}
                  </div>
                )}

                <div className="bg-white rounded-3xl border border-stone-200 p-6 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-sm">
                  <div>
                    <h1 className="text-2xl font-bold text-[#022448]">{siteContent.heroTitle}</h1>
                    <p className="text-xs sm:text-sm text-stone-500 mt-1">{siteContent.heroSubtitle}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="relative">
                      <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Search products..."
                        className="pl-9 pr-4 py-2 bg-stone-50 border border-stone-200 rounded-xl text-xs w-52"
                      />
                    </div>
                    <select
                      value={categoryFilter}
                      onChange={(e) => setCategoryFilter(e.target.value)}
                      className="px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl text-xs font-semibold text-stone-700"
                    >
                      <option value="All">All Categories</option>
                      {siteContent.categories.map((cat) => (
                        <option key={cat} value={cat}>{cat}</option>
                      ))}
                    </select>
                  </div>
                </div>

                {filteredProducts.length === 0 ? (
                  <div className="bg-white rounded-3xl border border-stone-200 p-12 text-center space-y-3 shadow-sm">
                    <Package className="w-10 h-10 text-stone-300 mx-auto" />
                    <h3 className="text-lg font-bold text-[#022448]">No Products in Catalog Yet</h3>
                    <p className="text-xs text-stone-500 max-w-md mx-auto">
                      {products.length === 0
                        ? 'Your live Supabase catalog is empty. Approved sellers or Admin can add products to get started.'
                        : 'No products match your current search filter.'}
                    </p>
                    {isApprovedSeller && (
                      <button
                        type="button"
                        onClick={() => setSellerTab('sell-item')}
                        className="px-4 py-2.5 bg-[#022448] text-white rounded-xl text-xs font-semibold inline-flex items-center gap-1.5"
                      >
                        <Plus className="w-4 h-4" /> List First Product
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                    {filteredProducts.map((product) => {
                      const profit = Math.max(0, Number(product.mrp) - Number(product.price));
                      return (
                        <div
                          key={product.id}
                          className="bg-white rounded-3xl border border-stone-200 overflow-hidden shadow-sm hover:shadow-md transition-all flex flex-col"
                        >
                          <div className="h-48 bg-stone-100 relative overflow-hidden">
                            {product.image_url ? (
                              <img
                                src={product.image_url}
                                alt={product.title}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center text-stone-400 text-xs font-semibold">
                                No Image
                              </div>
                            )}
                            <span className="absolute top-3 right-3 px-2.5 py-1 rounded-full bg-white/95 text-[10px] font-bold text-[#022448] shadow-sm">
                              {product.status}
                            </span>
                          </div>
                          <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                            <div className="space-y-1.5">
                              <span className="text-[10px] font-bold uppercase tracking-wider text-stone-500">
                                {product.category}
                              </span>
                              <h3 className="text-base font-bold text-[#022448] leading-snug">{product.title}</h3>
                              <div className="grid grid-cols-3 gap-2 pt-2 text-center font-mono">
                                <div className="p-2 rounded-xl bg-stone-50 border border-stone-200">
                                  <span className="text-[10px] text-stone-500 block font-sans">Reseller</span>
                                  <span className="text-xs font-bold text-stone-900">৳{product.price}</span>
                                </div>
                                <div className="p-2 rounded-xl bg-stone-50 border border-stone-200">
                                  <span className="text-[10px] text-stone-500 block font-sans">MRP</span>
                                  <span className="text-xs font-bold text-[#022448]">৳{product.mrp}</span>
                                </div>
                                <div className="p-2 rounded-xl bg-emerald-50 border border-emerald-200">
                                  <span className="text-[10px] text-emerald-700 block font-sans">Profit</span>
                                  <span className="text-xs font-bold text-emerald-800">৳{profit}</span>
                                </div>
                              </div>
                            </div>

                            <div className="flex flex-wrap gap-2">
                              <button
                                type="button"
                                onClick={() => setSelectedProduct(product)}
                                className="flex-1 py-2 px-3 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-800 text-xs font-semibold"
                              >
                                Details
                              </button>
                              {product.caption && (
                                <button
                                  type="button"
                                  onClick={() => copyToClipboard(product.caption)}
                                  className="py-2 px-3 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-800 text-xs font-semibold flex items-center gap-1"
                                >
                                  <Copy className="w-3.5 h-3.5" /> Caption
                                </button>
                              )}
                              {isApprovedSeller && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOrderProductId(product.id);
                                    setOrderSellingPrice(String(product.mrp));
                                    setSellerTab('order-entry');
                                  }}
                                  className="flex-1 py-2 px-3 rounded-xl bg-[#022448] hover:bg-[#021c38] text-white text-xs font-semibold"
                                >
                                  Order Entry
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

            {/* SELLER: SELL AN ITEM */}
            {sellerTab === 'sell-item' && (
              <div className="max-w-2xl mx-auto bg-white rounded-3xl border border-stone-200 p-6 sm:p-8 shadow-sm space-y-6">
                <div>
                  <h2 className="text-2xl font-bold text-[#022448]">Sell an Item</h2>
                  <p className="text-xs text-stone-500 mt-1">
                    List a product directly into the live Supabase catalog with natural Bengali captions.
                  </p>
                </div>

                {!isApprovedSeller ? (
                  <div className="p-6 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-sm">
                    Your seller account must be <strong>Approved</strong> by Admin before you can list products.
                  </div>
                ) : (
                  <form onSubmit={handleSellerCreateProduct} className="space-y-4">
                    <div>
                      <label className="block text-xs font-semibold text-stone-700 mb-1">Product Title</label>
                      <input
                        type="text"
                        required
                        value={sellTitle}
                        onChange={(e) => setSellTitle(e.target.value)}
                        placeholder="e.g. Miniature Reading Corner Shelf"
                        className="w-full px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm font-semibold"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-stone-700 mb-1">Category</label>
                        <select
                          value={sellCategory}
                          onChange={(e) => setSellCategory(e.target.value)}
                          className="w-full px-3 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm"
                        >
                          {siteContent.categories.map((cat) => (
                            <option key={cat} value={cat}>{cat}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-stone-700 mb-1">Condition</label>
                        <select
                          value={sellCondition}
                          onChange={(e) => setSellCondition(e.target.value)}
                          className="w-full px-3 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm"
                        >
                          <option value="Handmade">Handmade</option>
                          <option value="New">New</option>
                          <option value="Custom">Custom</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-stone-700 mb-1">Stock Status</label>
                        <select
                          value={sellStockStatus}
                          onChange={(e) => setSellStockStatus(e.target.value)}
                          className="w-full px-3 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm"
                        >
                          <option value="In Stock">In Stock</option>
                          <option value="Low Stock">Low Stock</option>
                          <option value="Made to Order">Made to Order</option>
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-stone-700 mb-1">Reseller Price (৳)</label>
                        <input
                          type="number"
                          min={0}
                          required
                          value={sellResellerPrice}
                          onChange={(e) => setSellResellerPrice(e.target.value)}
                          placeholder="1250"
                          className="w-full px-3 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm font-mono"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-stone-700 mb-1">MRP (৳)</label>
                        <input
                          type="number"
                          min={0}
                          required
                          value={sellMrp}
                          onChange={(e) => setSellMrp(e.target.value)}
                          placeholder="1850"
                          className="w-full px-3 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm font-mono"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-emerald-700 mb-1">Profit (৳)</label>
                        <div className="px-3 py-2.5 bg-emerald-50 border border-emerald-200 rounded-xl text-sm font-mono font-bold text-emerald-800">
                          ৳{Math.max(0, (Number(sellMrp) || 0) - (Number(sellResellerPrice) || 0))}
                        </div>
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-stone-700 mb-1">Image URL (Optional)</label>
                      <input
                        type="text"
                        value={sellImageUrl}
                        onChange={(e) => setSellImageUrl(e.target.value)}
                        placeholder="https://..."
                        className="w-full px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm font-mono"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-stone-700 mb-1">Product Details</label>
                      <textarea
                        rows={2}
                        value={sellDetails}
                        onChange={(e) => setSellDetails(e.target.value)}
                        placeholder="Material, tiny books, warm LED lights, size..."
                        className="w-full px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm"
                      />
                    </div>

                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <label className="text-xs font-semibold text-stone-700">Bengali Selling Caption (No Price)</label>
                        <button
                          type="button"
                          disabled={generatingCaptions}
                          onClick={handleGenerateCaptions}
                          className="px-3 py-1.5 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-950 text-xs font-bold flex items-center gap-1.5"
                        >
                          <Sparkles className="w-3.5 h-3.5" />
                          {generatingCaptions ? 'Generating...' : 'Generate Bengali Captions'}
                        </button>
                      </div>

                      {captionOptions.length > 0 && (
                        <div className="space-y-1.5">
                          {captionOptions.map((opt, idx) => (
                            <button
                              key={idx}
                              type="button"
                              onClick={() => setSellCaption(opt)}
                              className={`w-full text-left p-3 rounded-xl border text-xs transition-all ${
                                sellCaption === opt
                                  ? 'bg-[#022448] text-white border-[#022448]'
                                  : 'bg-stone-50 hover:bg-stone-100 text-stone-800 border-stone-200'
                              }`}
                            >
                              {opt}
                            </button>
                          ))}
                        </div>
                      )}

                      <textarea
                        rows={3}
                        value={sellCaption}
                        onChange={(e) => setSellCaption(e.target.value)}
                        placeholder="Write or pick a natural Bengali caption..."
                        className="w-full px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={busy}
                      className="w-full py-3 bg-[#022448] hover:bg-[#021c38] disabled:opacity-50 text-white font-semibold text-sm rounded-xl shadow-md"
                    >
                      {busy ? 'Publishing...' : 'Publish Listing'}
                    </button>
                  </form>
                )}
              </div>
            )}

            {/* SELLER: MANUAL ORDER ENTRY */}
            {sellerTab === 'order-entry' && (
              <div className="max-w-2xl mx-auto bg-white rounded-3xl border border-stone-200 p-6 sm:p-8 shadow-sm space-y-6">
                <div>
                  <h2 className="text-2xl font-bold text-[#022448]">Manual Order Entry</h2>
                  <p className="text-xs text-stone-500 mt-1">
                    Enter customer orders using Admin&apos;s courier list. Profit is added to Pending Profit until Delivered.
                  </p>
                </div>

                {!isApprovedSeller ? (
                  <div className="p-6 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-sm">
                    Your seller account must be <strong>Approved</strong> by Admin before submitting orders.
                  </div>
                ) : products.length === 0 ? (
                  <div className="p-8 text-center text-sm text-stone-500 bg-stone-50 rounded-2xl border border-stone-200">
                    No products available yet. Add a product in <strong>Sell an item</strong> or ask Admin to add catalog items first.
                  </div>
                ) : (
                  <form onSubmit={handleSellerPlaceOrder} className="space-y-4">
                    <div>
                      <label className="block text-xs font-semibold text-stone-700 mb-1">Select Product</label>
                      <select
                        required
                        value={orderProductId}
                        onChange={(e) => {
                          const nextId = e.target.value;
                          setOrderProductId(nextId);
                          const p = products.find((item) => item.id === nextId);
                          if (p) setOrderSellingPrice(String(p.mrp));
                        }}
                        className="w-full px-3 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm font-semibold"
                      >
                        <option value="">Choose a product...</option>
                        {products.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.title} (Reseller ৳{p.price} / MRP ৳{p.mrp})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-stone-700 mb-1">Customer Name</label>
                        <input
                          type="text"
                          required
                          value={orderCustomerName}
                          onChange={(e) => setOrderCustomerName(e.target.value)}
                          placeholder="Customer full name"
                          className="w-full px-3 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm"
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
                          className="w-full px-3 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm font-mono"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-stone-700 mb-1">Full Delivery Address</label>
                      <input
                        type="text"
                        required
                        value={orderCustomerAddress}
                        onChange={(e) => setOrderCustomerAddress(e.target.value)}
                        placeholder="House, Road, Area, District"
                        className="w-full px-3 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm"
                      />
                    </div>

                    <div className="grid grid-cols-3 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-stone-700 mb-1">Selling Price (৳)</label>
                        <input
                          type="number"
                          min={0}
                          required
                          value={orderSellingPrice}
                          onChange={(e) => setOrderSellingPrice(e.target.value)}
                          className="w-full px-3 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm font-mono"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-stone-700 mb-1">Quantity</label>
                        <input
                          type="number"
                          min={1}
                          required
                          value={orderQty}
                          onChange={(e) => setOrderQty(e.target.value)}
                          className="w-full px-3 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm font-mono"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-stone-700 mb-1">Advance Paid (৳)</label>
                        <input
                          type="number"
                          min={0}
                          value={orderAdvancePaid}
                          onChange={(e) => setOrderAdvancePaid(e.target.value)}
                          className="w-full px-3 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm font-mono"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-stone-700 mb-1">Delivery Zone</label>
                        <select
                          value={orderZone}
                          onChange={(e) => setOrderZone(e.target.value as 'inside' | 'outside')}
                          className="w-full px-3 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm"
                        >
                          <option value="inside">Inside Dhaka (৳{siteContent.insideDhakaCost})</option>
                          <option value="outside">Outside Dhaka (৳{siteContent.outsideDhakaCost})</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-stone-700 mb-1">Courier (Admin List)</label>
                        <select
                          value={orderCourierName}
                          onChange={(e) => {
                            const nextName = e.target.value;
                            setOrderCourierName(nextName);
                            const c = couriers.find((item) => item.name === nextName);
                            if (c) setOrderTrackingId(`${c.prefix}${Math.floor(100000 + Math.random() * 900000)}`);
                          }}
                          className="w-full px-3 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm"
                        >
                          {couriers.map((c) => (
                            <option key={c.id} value={c.name}>{c.name}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-stone-700 mb-1">Tracking ID</label>
                        <input
                          type="text"
                          required
                          value={orderTrackingId}
                          onChange={(e) => setOrderTrackingId(e.target.value)}
                          className="w-full px-3 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm font-mono"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-stone-700 mb-1">Gift Note (Optional)</label>
                      <input
                        type="text"
                        value={orderGiftNote}
                        onChange={(e) => setOrderGiftNote(e.target.value)}
                        placeholder="Optional message card note"
                        className="w-full px-3 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm"
                      />
                    </div>

                    {(() => {
                      const prod = products.find((p) => p.id === orderProductId);
                      const qty = Math.max(1, Number(orderQty) || 1);
                      const unitPrice = Math.max(0, Number(orderSellingPrice) || prod?.mrp || 0);
                      const subtotal = unitPrice * qty;
                      const delivery = orderZone === 'inside' ? siteContent.insideDhakaCost : siteContent.outsideDhakaCost;
                      const adv = Math.max(0, Number(orderAdvancePaid) || 0);
                      const total = Math.max(0, subtotal + delivery - adv);
                      const estProfit = prod ? Math.max(0, (unitPrice - prod.price) * qty) : 0;

                      return (
                        <div className="p-4 rounded-2xl bg-stone-50 border border-stone-200 space-y-1.5 text-xs font-mono">
                          <div className="flex justify-between">
                            <span className="text-stone-500">Subtotal ({qty} × ৳{unitPrice}):</span>
                            <span className="font-semibold">৳{subtotal}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-stone-500">Delivery Charge:</span>
                            <span className="font-semibold">৳{delivery}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-stone-500">Advance Paid:</span>
                            <span className="font-semibold">-৳{adv}</span>
                          </div>
                          <div className="flex justify-between pt-2 border-t border-stone-200 text-sm">
                            <span className="font-bold text-[#022448]">Total / COD:</span>
                            <span className="font-bold text-[#022448]">৳{total}</span>
                          </div>
                          <div className="flex justify-between text-emerald-700 font-bold">
                            <span>Your Estimated Profit:</span>
                            <span>৳{estProfit}</span>
                          </div>
                        </div>
                      );
                    })()}

                    <button
                      type="submit"
                      disabled={busy}
                      className="w-full py-3 bg-[#022448] hover:bg-[#021c38] disabled:opacity-50 text-white font-semibold text-sm rounded-xl shadow-md"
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
                    <h2 className="text-2xl font-bold text-[#022448]">My Orders ({mySellerOrders.length})</h2>
                    <p className="text-xs text-stone-500">
                      Shows all orders placed by you or linked to your listed products.
                    </p>
                  </div>
                  {isApprovedSeller && (
                    <button
                      type="button"
                      onClick={() => setSellerTab('order-entry')}
                      className="px-4 py-2 bg-[#022448] text-white rounded-xl text-xs font-semibold flex items-center gap-1.5"
                    >
                      <Plus className="w-4 h-4" /> New Manual Order
                    </button>
                  )}
                </div>

                <div className="bg-white rounded-3xl border border-stone-200 overflow-x-auto shadow-sm">
                  {mySellerOrders.length === 0 ? (
                    <div className="p-12 text-center text-sm text-stone-500">
                      No orders assigned to your account yet.
                    </div>
                  ) : (
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="bg-stone-50 border-b border-stone-200 text-stone-500 text-[11px] uppercase tracking-wider font-semibold">
                          <th className="py-3 px-6">Order & Courier</th>
                          <th className="py-3 px-6">Customer</th>
                          <th className="py-3 px-6">Total / COD & Profit</th>
                          <th className="py-3 px-6">Status</th>
                          <th className="py-3 px-6 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-stone-200 text-sm">
                        {mySellerOrders.map((order) => {
                          const total = computeOrderTotal(order);
                          const profit = computeOrderProfit(order, products);
                          return (
                            <tr
                              key={order.id}
                              onClick={() => setInspectedOrder(order)}
                              className="hover:bg-stone-50/60 cursor-pointer"
                            >
                              <td className="py-4 px-6">
                                <span className="font-bold text-stone-900 block">{shortOrderCode(order.id)}</span>
                                <span className="text-xs text-[#022448] font-semibold">
                                  {order.courier} {order.tracking_id ? `(${order.tracking_id})` : ''}
                                </span>
                              </td>
                              <td className="py-4 px-6">
                                <span className="font-semibold text-stone-900 block">{order.customerName}</span>
                                <span className="text-xs text-stone-500 font-mono">{order.customerPhone || '—'}</span>
                              </td>
                              <td className="py-4 px-6 font-mono text-xs">
                                <span className="font-bold text-stone-900 block">
                                  Total: ৳{total} | COD: ৳{total}
                                </span>
                                <span className="font-bold text-emerald-700 block">Profit: ৳{profit}</span>
                              </td>
                              <td className="py-4 px-6">
                                <span className={`px-3 py-1 rounded-full text-xs font-semibold ${getOrderStatusBadgeClass(order.status)}`}>
                                  {order.status}
                                </span>
                              </td>
                              <td className="py-4 px-6 text-right" onClick={(e) => e.stopPropagation()}>
                                <button
                                  type="button"
                                  onClick={() => handleSyncOrderTracking(order)}
                                  className="px-3 py-1.5 rounded-lg bg-stone-100 hover:bg-stone-200 text-xs font-semibold text-stone-700 inline-flex items-center gap-1"
                                >
                                  <RefreshCw className="w-3.5 h-3.5" /> Sync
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

            {/* SELLER: WALLET */}
            {sellerTab === 'wallet' && (
              <div className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="bg-white rounded-3xl border border-stone-200 p-6 shadow-sm">
                    <span className="text-xs font-semibold text-stone-500 uppercase tracking-wider">Available Balance</span>
                    <p className="text-3xl font-bold font-mono text-[#022448] mt-2">৳{myWithdrawableBalance}</p>
                    {myPendingHold > 0 && (
                      <p className="text-xs text-amber-700 mt-1 font-medium">
                        ৳{myPendingHold} held in pending withdrawal (Wallet total: ৳{currentWallet.available_balance})
                      </p>
                    )}
                  </div>
                  <div className="bg-white rounded-3xl border border-stone-200 p-6 shadow-sm">
                    <span className="text-xs font-semibold text-stone-500 uppercase tracking-wider">Pending Profit</span>
                    <p className="text-3xl font-bold font-mono text-amber-700 mt-2">৳{currentWallet.pending_profit}</p>
                    <p className="text-xs text-stone-500 mt-1">Moves to Available when orders are Delivered</p>
                  </div>
                  <div className="bg-white rounded-3xl border border-stone-200 p-6 shadow-sm">
                    <span className="text-xs font-semibold text-stone-500 uppercase tracking-wider">Total Withdrawn</span>
                    <p className="text-3xl font-bold font-mono text-emerald-700 mt-2">৳{myTotalWithdrawn}</p>
                    <p className="text-xs text-stone-500 mt-1">Sum of Approved payouts</p>
                  </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                  <div className="bg-white rounded-3xl border border-stone-200 p-6 shadow-sm space-y-4">
                    <h3 className="text-lg font-bold text-[#022448]">Request Payout</h3>
                    <form onSubmit={handleRequestWithdrawal} className="space-y-3">
                      <div>
                        <label className="block text-xs font-semibold text-stone-700 mb-1">Method</label>
                        <select
                          value={wdrMethod}
                          onChange={(e) => setWdrMethod(e.target.value as 'bKash' | 'Nagad')}
                          className="w-full px-3 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm"
                        >
                          <option value="bKash">bKash</option>
                          <option value="Nagad">Nagad</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-stone-700 mb-1">Account Number</label>
                        <input
                          type="tel"
                          required
                          value={wdrNumber}
                          onChange={(e) => setWdrNumber(e.target.value)}
                          placeholder="01XXXXXXXXX"
                          className="w-full px-3 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm font-mono"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-stone-700 mb-1">Amount (৳)</label>
                        <input
                          type="number"
                          min={1}
                          max={myWithdrawableBalance || undefined}
                          required
                          value={wdrAmount}
                          onChange={(e) => setWdrAmount(e.target.value)}
                          placeholder={`Max ৳${myWithdrawableBalance}`}
                          className="w-full px-3 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm font-mono"
                        />
                      </div>
                      <button
                        type="submit"
                        disabled={busy || myWithdrawableBalance <= 0}
                        className="w-full py-2.5 bg-[#022448] hover:bg-[#021c38] disabled:opacity-50 text-white font-semibold text-sm rounded-xl"
                      >
                        Submit Withdrawal Request
                      </button>
                    </form>
                  </div>

                  <div className="lg:col-span-2 bg-white rounded-3xl border border-stone-200 overflow-x-auto shadow-sm">
                    <div className="px-6 py-4 border-b border-stone-200">
                      <h3 className="text-base font-bold text-[#022448]">Withdrawal History</h3>
                    </div>
                    {myWithdrawals.length === 0 ? (
                      <div className="p-10 text-center text-sm text-stone-500">
                        No withdrawal requests submitted yet.
                      </div>
                    ) : (
                      <table className="w-full text-left border-collapse text-sm">
                        <thead>
                          <tr className="bg-stone-50 border-b border-stone-200 text-[11px] uppercase text-stone-500">
                            <th className="py-3 px-6">ID & Date</th>
                            <th className="py-3 px-6">Method & Number</th>
                            <th className="py-3 px-6">Amount</th>
                            <th className="py-3 px-6">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-stone-200">
                          {myWithdrawals.map((w) => (
                            <tr key={w.id}>
                              <td className="py-3.5 px-6">
                                <span className="font-bold text-stone-900 block">{shortWithdrawalCode(w.id)}</span>
                                <span className="text-xs text-stone-500">
                                  {new Date(w.created_at).toLocaleDateString()}
                                </span>
                              </td>
                              <td className="py-3.5 px-6 font-mono text-xs">
                                {w.method} — {w.number}
                              </td>
                              <td className="py-3.5 px-6 font-mono font-bold text-stone-900">৳{w.amount}</td>
                              <td className="py-3.5 px-6">
                                <span
                                  className={`px-2.5 py-1 rounded-full text-xs font-semibold ${
                                    w.status === 'Approved'
                                      ? 'bg-emerald-100 text-emerald-800'
                                      : w.status === 'Rejected'
                                      ? 'bg-rose-100 text-rose-800'
                                      : 'bg-amber-100 text-amber-900'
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
                messages={messages}
                products={products}
                orders={mySellerOrders}
                initialProductId={chatProductId}
                initialOrderId={chatOrderId}
                onSendMessage={handleSendMessage}
                onRefresh={() => refreshAllData()}
              />
            )}

            {/* SELLER: PROFILE */}
            {sellerTab === 'profile' && (
              <div className="max-w-xl mx-auto bg-white rounded-3xl border border-stone-200 p-6 sm:p-8 shadow-sm space-y-6">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h2 className="text-2xl font-bold text-[#022448]">Seller Profile</h2>
                    <p className="text-xs text-stone-500">{currentUser.email}</p>
                  </div>
                  <span
                    className={`px-3 py-1 rounded-full text-xs font-bold uppercase ${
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
                        className="w-full px-3 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-stone-700 mb-1">Shop Name</label>
                      <input
                        type="text"
                        value={profileShopName}
                        onChange={(e) => setProfileShopName(e.target.value)}
                        placeholder="Your shop name"
                        className="w-full px-3 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm"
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
                        className="w-full px-3 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-stone-700 mb-1">Address</label>
                      <input
                        type="text"
                        value={profileAddress}
                        onChange={(e) => setProfileAddress(e.target.value)}
                        placeholder="Area, City"
                        className="w-full px-3 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-stone-700 mb-1">Payout Method</label>
                      <select
                        value={profilePayoutMethod}
                        onChange={(e) => setProfilePayoutMethod(e.target.value as 'bKash' | 'Nagad')}
                        className="w-full px-3 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm"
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
                        className="w-full px-3 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm font-mono"
                      />
                    </div>
                  </div>
                  <button
                    type="submit"
                    disabled={busy}
                    className="w-full py-3 bg-[#022448] hover:bg-[#021c38] disabled:opacity-50 text-white font-semibold text-sm rounded-xl shadow-md"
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

            {/* ADMIN: PRODUCTS */}
            {adminTab === 'catalog' && (
              <div className="space-y-4">
                <div className="flex flex-wrap justify-between items-center gap-3">
                  <div>
                    <h2 className="text-2xl font-bold text-[#022448]">Products Catalog ({products.length})</h2>
                    <p className="text-xs text-stone-500">Add, edit, or delete products directly in Supabase.</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setAddProductModalOpen(true)}
                    className="px-4 py-2.5 bg-[#022448] text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 shadow-sm"
                  >
                    <Plus className="w-4 h-4" /> Add Product
                  </button>
                </div>

                {products.length === 0 ? (
                  <div className="bg-white rounded-3xl border border-stone-200 p-12 text-center text-sm text-stone-500">
                    No products in Supabase yet. Click <strong>Add Product</strong> to create your first item.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                    {products.map((product) => {
                      const profit = Math.max(0, Number(product.mrp) - Number(product.price));
                      return (
                        <div key={product.id} className="bg-white rounded-3xl border border-stone-200 overflow-hidden shadow-sm flex flex-col">
                          <div className="h-44 bg-stone-100 relative">
                            {product.image_url ? (
                              <img src={product.image_url} alt={product.title} className="w-full h-full object-cover" />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center text-stone-400 text-xs">
                                No Image
                              </div>
                            )}
                            <span className="absolute top-3 right-3 px-2.5 py-1 rounded-full bg-white text-[10px] font-bold text-[#022448] shadow-sm">
                              {product.status}
                            </span>
                          </div>
                          <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                            <div className="space-y-1">
                              <span className="text-[10px] font-bold uppercase text-stone-500">
                                {product.category} • {resolveSellerName(product.seller_id)}
                              </span>
                              <h3 className="text-base font-bold text-[#022448]">{product.title}</h3>
                              <div className="flex flex-wrap gap-2 pt-2 text-xs font-mono">
                                <span className="px-2.5 py-1 rounded-lg bg-stone-100 text-stone-800">Reseller: ৳{product.price}</span>
                                <span className="px-2.5 py-1 rounded-lg bg-stone-100 text-[#022448] font-bold">MRP: ৳{product.mrp}</span>
                                <span className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-800 font-bold">Profit: ৳{profit}</span>
                              </div>
                            </div>
                            <div className="flex gap-2">
                              <button
                                type="button"
                                onClick={() => setEditProductModal(product)}
                                className="flex-1 py-2 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-800 text-xs font-semibold flex items-center justify-center gap-1"
                              >
                                <Edit3 className="w-3.5 h-3.5" /> Edit
                              </button>
                              <button
                                type="button"
                                onClick={async () => {
                                  const client = getSupabaseClient();
                                  if (!client) return;
                                  setBusy(true);
                                  try {
                                    await deleteProductInDb(client, product.id);
                                    await refreshAllData();
                                    showToast('Product deleted.');
                                  } catch (err: any) {
                                    showToast(`Delete failed: ${err?.message || 'Error'}`);
                                  } finally {
                                    setBusy(false);
                                  }
                                }}
                                className="py-2 px-3 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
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
              <div className="bg-white rounded-3xl border border-stone-200 p-6 sm:p-8 shadow-sm space-y-6 max-w-3xl">
                <div>
                  <h2 className="text-xl font-bold text-[#022448]">Courier API Settings</h2>
                  <p className="text-xs text-stone-500 mt-1">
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
                            <label className="text-xs font-semibold text-stone-700">{label}</label>
                            <div className="flex items-center gap-2">
                              {hasSaved && !isEditingDraft && (
                                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                                  Saved (masked)
                                </span>
                              )}
                              {isEditingDraft && (draft[field] || '') === '' && hasSaved && (
                                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200">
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
                              className="flex-1 px-3 py-2 bg-white border border-stone-200 rounded-xl text-xs font-mono"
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
                              className="p-2 rounded-xl bg-white border border-stone-200 text-stone-600 hover:bg-stone-100"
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
                                className="px-2.5 py-2 rounded-xl bg-white border border-stone-200 hover:bg-stone-100 text-stone-600 text-xs font-semibold"
                              >
                                Clear
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    };

                    return (
                      <div key={c.id} className="p-4 rounded-2xl bg-stone-50 border border-stone-200 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <span className="font-bold text-stone-900 text-sm">{c.name}</span>
                            <span className="ml-2 text-xs font-mono text-stone-500">Prefix: {c.prefix}</span>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              const next = couriers.filter((item) => item.id !== c.id);
                              saveCouriersToDb(next, `Removed courier ${c.name}.`);
                            }}
                            className="px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold"
                          >
                            Remove
                          </button>
                        </div>

                        {spec.mode === 'manual' ? (
                          <div className="p-3 rounded-xl bg-white border border-stone-200 text-xs text-stone-600">
                            {spec.note}
                          </div>
                        ) : (
                          <div className="space-y-3">
                            {renderCredentialField('apiKey', spec.primaryLabel, spec.primaryPlaceholder)}
                            {spec.mode === 'dual' &&
                              renderCredentialField('secretKey', spec.secondaryLabel, spec.secondaryPlaceholder)}
                            <div className="flex justify-end">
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
                                className="px-4 py-2 rounded-xl bg-[#022448] hover:bg-[#021c38] disabled:opacity-50 text-white text-xs font-semibold"
                              >
                                Save {c.name} Settings
                              </button>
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
                  className="pt-4 border-t border-stone-200 grid grid-cols-1 sm:grid-cols-3 gap-3"
                >
                  <input
                    type="text"
                    required
                    value={newCourierName}
                    onChange={(e) => setNewCourierName(e.target.value)}
                    placeholder="New courier name"
                    className="px-3 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm"
                  />
                  <input
                    type="text"
                    value={newCourierPrefix}
                    onChange={(e) => setNewCourierPrefix(e.target.value)}
                    placeholder="Tracking prefix (e.g. EC-)"
                    className="px-3 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm font-mono"
                  />
                  <button
                    type="submit"
                    disabled={busy}
                    className="py-2.5 bg-[#022448] text-white font-semibold text-sm rounded-xl"
                  >
                    + Add Courier
                  </button>
                </form>
              </div>
            )}

            {/* ADMIN: CRAFTING QUEUE */}
            {adminTab === 'queue' && (
              <div className="bg-white rounded-3xl border border-stone-200 overflow-x-auto shadow-sm">
                <div className="px-6 py-4 border-b border-stone-200">
                  <h2 className="text-lg font-bold text-[#022448]">Active Crafting & Dispatch Queue ({activeQueueOrders.length})</h2>
                </div>
                {activeQueueOrders.length === 0 ? (
                  <div className="p-12 text-center text-sm text-stone-500">
                    No active orders in the queue right now.
                  </div>
                ) : (
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="bg-stone-50 border-b border-stone-200 text-[11px] uppercase text-stone-500">
                        <th className="py-3 px-6">Order & Seller</th>
                        <th className="py-3 px-6">Customer</th>
                        <th className="py-3 px-6">Courier & Tracking</th>
                        <th className="py-3 px-6">Update Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-stone-200">
                      {activeQueueOrders.map((order) => (
                        <tr key={order.id} className="hover:bg-stone-50/50">
                          <td className="py-4 px-6 cursor-pointer" onClick={() => setInspectedOrder(order)}>
                            <span className="font-bold text-stone-900 block">{shortOrderCode(order.id)}</span>
                            <span className="text-xs text-stone-500">{resolveOrderSellerName(order)}</span>
                          </td>
                          <td className="py-4 px-6">
                            <span className="font-semibold text-stone-900 block">{order.customerName}</span>
                            <span className="text-xs text-stone-500">{order.customerAddress}</span>
                          </td>
                          <td className="py-4 px-6 font-mono text-xs">
                            {order.courier} ({order.tracking_id || '—'})
                          </td>
                          <td className="py-4 px-6">
                            <select
                              value={order.status}
                              disabled={busy}
                              onChange={(e) => handleQuickOrderStatusChange(order, e.target.value as OrderStatus)}
                              className="px-3 py-1.5 bg-stone-50 border border-stone-200 rounded-xl text-xs font-semibold"
                            >
                              {ORDER_STATUSES.map((st) => (
                                <option key={st} value={st}>{st}</option>
                              ))}
                            </select>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            )}

            {/* ADMIN: ALL ORDERS */}
            {adminTab === 'orders' && (
              <div className="space-y-4">
                <div className="flex flex-wrap justify-between items-center gap-3">
                  <div>
                    <h2 className="text-2xl font-bold text-[#022448]">All Orders ({orders.length})</h2>
                    <p className="text-xs text-stone-500">Every edit saves directly to Supabase and syncs seller wallet profit.</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setCreateOrderModalOpen(true)}
                    className="px-4 py-2.5 bg-[#022448] text-white rounded-xl text-xs font-semibold flex items-center gap-1.5"
                  >
                    <Plus className="w-4 h-4" /> Create Order
                  </button>
                </div>

                <div className="bg-white rounded-3xl border border-stone-200 overflow-x-auto shadow-sm">
                  {orders.length === 0 ? (
                    <div className="p-12 text-center text-sm text-stone-500">
                      No orders in Supabase yet.
                    </div>
                  ) : (
                    <table className="w-full text-left border-collapse text-sm">
                      <thead>
                        <tr className="bg-stone-50 border-b border-stone-200 text-[11px] uppercase text-stone-500">
                          <th className="py-3 px-6">Order & Seller</th>
                          <th className="py-3 px-6">Customer</th>
                          <th className="py-3 px-6">Total / COD & Profit</th>
                          <th className="py-3 px-6">Status</th>
                          <th className="py-3 px-6 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-stone-200">
                        {orders.map((order) => {
                          const total = computeOrderTotal(order);
                          const profit = computeOrderProfit(order, products);
                          return (
                            <tr key={order.id} className="hover:bg-stone-50/50">
                              <td className="py-4 px-6 cursor-pointer" onClick={() => setInspectedOrder(order)}>
                                <span className="font-bold text-stone-900 block">{shortOrderCode(order.id)}</span>
                                <span className="text-xs text-[#022448] font-semibold block">
                                  {order.courier} ({order.tracking_id || '—'})
                                </span>
                                <span className="text-[11px] text-stone-500">Seller: {resolveOrderSellerName(order)}</span>
                              </td>
                              <td className="py-4 px-6">
                                <span className="font-semibold text-stone-900 block">{order.customerName}</span>
                                <span className="text-xs text-stone-500 font-mono">{order.customerPhone || '—'}</span>
                              </td>
                              <td className="py-4 px-6 font-mono text-xs">
                                <span className="font-bold text-stone-900 block">
                                  Total: ৳{total} | COD: ৳{total}
                                </span>
                                <span className="font-bold text-emerald-700 block">Profit: ৳{profit}</span>
                              </td>
                              <td className="py-4 px-6">
                                <span className={`px-3 py-1 rounded-full text-xs font-semibold ${getOrderStatusBadgeClass(order.status)}`}>
                                  {order.status}
                                </span>
                              </td>
                              <td className="py-4 px-6 text-right">
                                <div className="inline-flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => setEditOrderModal(order)}
                                    className="px-3 py-1.5 rounded-lg bg-stone-100 hover:bg-stone-200 text-xs font-semibold text-stone-800"
                                  >
                                    Edit
                                  </button>
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      const client = getSupabaseClient();
                                      if (!client) return;
                                      setBusy(true);
                                      try {
                                        await deleteOrderInDb(client, order, products, profiles);
                                        await refreshAllData();
                                        showToast('Order deleted.');
                                      } catch (err: any) {
                                        showToast(`Delete failed: ${err?.message || 'Error'}`);
                                      } finally {
                                        setBusy(false);
                                      }
                                    }}
                                    className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700"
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
            )}

            {/* ADMIN: RESELLER APPLICATIONS */}
            {adminTab === 'resellers' && (
              <div className="bg-white rounded-3xl border border-stone-200 overflow-x-auto shadow-sm">
                <div className="px-6 py-4 border-b border-stone-200">
                  <h2 className="text-lg font-bold text-[#022448]">Pending Seller Applications ({pendingSellers.length})</h2>
                </div>
                {pendingSellers.length === 0 ? (
                  <div className="p-12 text-center text-sm text-stone-500">
                    No pending seller applications right now.
                  </div>
                ) : (
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="bg-stone-50 border-b border-stone-200 text-[11px] uppercase text-stone-500">
                        <th className="py-3 px-6">Seller</th>
                        <th className="py-3 px-6">Shop & Phone</th>
                        <th className="py-3 px-6">Applied</th>
                        <th className="py-3 px-6 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-stone-200">
                      {pendingSellers.map((seller) => (
                        <tr key={seller.id}>
                          <td className="py-4 px-6">
                            <span className="font-bold text-stone-900 block">{seller.name}</span>
                            <span className="text-xs text-stone-500">{seller.email}</span>
                          </td>
                          <td className="py-4 px-6">
                            <span className="font-semibold text-stone-800 block">{seller.shop_name || '—'}</span>
                            <span className="text-xs font-mono text-stone-500">{seller.phone || '—'}</span>
                          </td>
                          <td className="py-4 px-6 text-xs text-stone-500">
                            {new Date(seller.created_at).toLocaleDateString()}
                          </td>
                          <td className="py-4 px-6 text-right">
                            <div className="inline-flex gap-2">
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => handleSellerApproval(seller, 'approved')}
                                className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                              >
                                Approve
                              </button>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => handleSellerApproval(seller, 'rejected')}
                                className="px-3.5 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold"
                              >
                                Reject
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
                <div className="bg-white rounded-3xl border border-stone-200 overflow-x-auto shadow-sm">
                  <div className="px-6 py-4 border-b border-stone-200">
                    <h2 className="text-lg font-bold text-[#022448]">Withdrawal Requests ({withdrawals.length})</h2>
                  </div>
                  {withdrawals.length === 0 ? (
                    <div className="p-10 text-center text-sm text-stone-500">No withdrawal requests yet.</div>
                  ) : (
                    <table className="w-full text-left border-collapse text-sm">
                      <thead>
                        <tr className="bg-stone-50 border-b border-stone-200 text-[11px] uppercase text-stone-500">
                          <th className="py-3 px-6">ID & Date</th>
                          <th className="py-3 px-6">Seller</th>
                          <th className="py-3 px-6">Method & Number</th>
                          <th className="py-3 px-6">Amount</th>
                          <th className="py-3 px-6">Status</th>
                          <th className="py-3 px-6 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-stone-200">
                        {withdrawals.map((wdr) => (
                          <tr key={wdr.id}>
                            <td className="py-4 px-6">
                              <span className="font-bold text-stone-900 block">{shortWithdrawalCode(wdr.id)}</span>
                              <span className="text-xs text-stone-500">
                                {new Date(wdr.created_at).toLocaleDateString()}
                              </span>
                            </td>
                            <td className="py-4 px-6 font-semibold text-stone-900">
                              {resolveSellerName(wdr.user_id)}
                            </td>
                            <td className="py-4 px-6 font-mono text-xs">
                              {wdr.method} — {wdr.number}
                            </td>
                            <td className="py-4 px-6 font-mono font-bold text-stone-900">৳{wdr.amount}</td>
                            <td className="py-4 px-6">
                              <span
                                className={`px-2.5 py-1 rounded-full text-xs font-semibold ${
                                  wdr.status === 'Approved'
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : wdr.status === 'Rejected'
                                    ? 'bg-rose-100 text-rose-800'
                                    : 'bg-amber-100 text-amber-900'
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
                                      className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                                    >
                                      Approve
                                    </button>
                                    <button
                                      type="button"
                                      disabled={busy}
                                      onClick={() => handleRejectWithdrawal(wdr)}
                                      className="px-3 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold"
                                    >
                                      Reject
                                    </button>
                                  </>
                                )}
                                <button
                                  type="button"
                                  onClick={() => setEditWithdrawalModal(wdr)}
                                  className="px-3 py-1.5 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-800 text-xs font-semibold"
                                >
                                  Edit
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>

                <div className="bg-white rounded-3xl border border-stone-200 overflow-x-auto shadow-sm">
                  <div className="px-6 py-4 border-b border-stone-200">
                    <h2 className="text-lg font-bold text-[#022448]">Seller Wallet Balances</h2>
                  </div>
                  {sellers.length === 0 ? (
                    <div className="p-10 text-center text-sm text-stone-500">No seller accounts yet.</div>
                  ) : (
                    <table className="w-full text-left border-collapse text-sm">
                      <thead>
                        <tr className="bg-stone-50 border-b border-stone-200 text-[11px] uppercase text-stone-500">
                          <th className="py-3 px-6">Seller</th>
                          <th className="py-3 px-6">Available</th>
                          <th className="py-3 px-6">Pending Profit</th>
                          <th className="py-3 px-6">Total Withdrawn</th>
                          <th className="py-3 px-6 text-right">Adjust</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-stone-200">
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
                                <span className="text-xs text-stone-500">{seller.shop_name || seller.email}</span>
                              </td>
                              <td className="py-4 px-6 font-mono font-bold text-[#022448]">৳{w.available_balance}</td>
                              <td className="py-4 px-6 font-mono font-bold text-amber-700">৳{w.pending_profit}</td>
                              <td className="py-4 px-6 font-mono font-bold text-emerald-700">৳{withdrawn}</td>
                              <td className="py-4 px-6 text-right">
                                <button
                                  type="button"
                                  onClick={() => setAdjustWalletProfile(seller)}
                                  className="px-3 py-1.5 rounded-lg bg-stone-100 hover:bg-stone-200 text-xs font-semibold text-stone-800"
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
              <div className="bg-white rounded-3xl border border-stone-200 overflow-x-auto shadow-sm">
                <div className="px-6 py-4 border-b border-stone-200">
                  <h2 className="text-lg font-bold text-[#022448]">Users & Seller Profiles ({profiles.length})</h2>
                </div>
                {profiles.length === 0 ? (
                  <div className="p-10 text-center text-sm text-stone-500">No profiles found.</div>
                ) : (
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="bg-stone-50 border-b border-stone-200 text-[11px] uppercase text-stone-500">
                        <th className="py-3 px-6">Name & Email</th>
                        <th className="py-3 px-6">Shop & Phone</th>
                        <th className="py-3 px-6">Role & Status</th>
                        <th className="py-3 px-6 text-right">Edit</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-stone-200">
                      {profiles.map((p) => (
                        <tr key={p.id}>
                          <td className="py-4 px-6">
                            <span className="font-bold text-stone-900 block">{p.name}</span>
                            <span className="text-xs text-stone-500">{p.email}</span>
                          </td>
                          <td className="py-4 px-6">
                            <span className="text-stone-800 block">{p.shop_name || '—'}</span>
                            <span className="text-xs font-mono text-stone-500">{p.phone || '—'}</span>
                          </td>
                          <td className="py-4 px-6">
                            <span className="px-2.5 py-1 rounded-full bg-stone-100 text-stone-800 text-xs font-bold uppercase mr-1.5">
                              {p.role}
                            </span>
                            <span
                              className={`px-2.5 py-1 rounded-full text-xs font-semibold ${
                                p.status === 'approved'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : p.status === 'rejected'
                                  ? 'bg-rose-100 text-rose-800'
                                  : 'bg-amber-100 text-amber-900'
                              }`}
                            >
                              {p.status}
                            </span>
                          </td>
                          <td className="py-4 px-6 text-right">
                            <button
                              type="button"
                              onClick={() => setEditProfileModal(p)}
                              className="px-3 py-1.5 rounded-lg bg-stone-100 hover:bg-stone-200 text-xs font-semibold text-stone-800"
                            >
                              Edit Profile
                            </button>
                          </td>
                        </tr>
                      ))}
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
                messages={messages}
                products={products}
                orders={orders}
                initialPartnerId={chatPartnerId}
                initialProductId={chatProductId}
                initialOrderId={chatOrderId}
                onSendMessage={handleSendMessage}
                onRefresh={() => refreshAllData()}
              />
            )}

            {/* ADMIN: SITE CONTENT */}
            {adminTab === 'content' && (
              <div className="bg-white rounded-3xl border border-stone-200 p-6 sm:p-8 shadow-sm max-w-2xl space-y-6">
                <div>
                  <h2 className="text-xl font-bold text-[#022448]">Site Content & Delivery Charges</h2>
                  <p className="text-xs text-stone-500 mt-1">
                    Edit hero text, announcement banner, categories, delivery fees, and contact info. Saved to Supabase site_settings.
                  </p>
                </div>

                <form onSubmit={handleSaveSiteContent} className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-stone-700 mb-1">Hero Title</label>
                    <input
                      type="text"
                      value={siteContent.heroTitle}
                      onChange={(e) => setSiteContent({ ...siteContent, heroTitle: e.target.value })}
                      className="w-full px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm font-semibold"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-stone-700 mb-1">Hero Subtitle</label>
                    <textarea
                      rows={2}
                      value={siteContent.heroSubtitle}
                      onChange={(e) => setSiteContent({ ...siteContent, heroSubtitle: e.target.value })}
                      className="w-full px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-stone-700 mb-1">Announcement Banner</label>
                    <input
                      type="text"
                      value={siteContent.announcementBanner}
                      onChange={(e) => setSiteContent({ ...siteContent, announcementBanner: e.target.value })}
                      placeholder="Optional notice shown on Seller Catalog"
                      className="w-full px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-stone-700 mb-1">Categories (comma separated)</label>
                    <input
                      type="text"
                      value={siteContent.categories.join(', ')}
                      onChange={(e) =>
                        setSiteContent({
                          ...siteContent,
                          categories: e.target.value
                            .split(',')
                            .map((s) => s.trim())
                            .filter(Boolean)
                        })
                      }
                      className="w-full px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm"
                    />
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
                        className="w-full px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm font-mono"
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
                        className="w-full px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm font-mono"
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
                        className="w-full px-3 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-stone-700 mb-1">Support Phone</label>
                      <input
                        type="text"
                        value={siteContent.supportPhone}
                        onChange={(e) => setSiteContent({ ...siteContent, supportPhone: e.target.value })}
                        className="w-full px-3 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-stone-700 mb-1">Contact Address</label>
                      <input
                        type="text"
                        value={siteContent.contactAddress}
                        onChange={(e) => setSiteContent({ ...siteContent, contactAddress: e.target.value })}
                        className="w-full px-3 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm"
                      />
                    </div>
                  </div>
                  <button
                    type="submit"
                    disabled={busy}
                    className="w-full py-3 bg-[#022448] hover:bg-[#021c38] disabled:opacity-50 text-white font-semibold text-sm rounded-xl shadow-md"
                  >
                    {busy ? 'Saving...' : 'Save Site Content'}
                  </button>
                </form>
              </div>
            )}

            {/* ADMIN: SITE SETTINGS */}
            {adminTab === 'settings' && (
              <div className="bg-white rounded-3xl border border-stone-200 p-6 sm:p-8 shadow-sm max-w-xl space-y-6">
                <div>
                  <h2 className="text-xl font-bold text-[#022448]">Site Settings & Branding</h2>
                  <p className="text-xs text-stone-500 mt-1">
                    Updates <code className="font-mono">site_name</code> and <code className="font-mono">logo</code> directly in the Supabase <code className="font-mono">site_settings</code> table.
                  </p>
                </div>

                <button type="button" onClick={() => setAdminTab('content')} className="w-full text-left px-4 py-3 bg-[#022448] text-white rounded-xl text-sm font-bold">Edit Site Content & Delivery Charges</button><form onSubmit={handleSaveSiteSettings} className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-stone-700 mb-1">Website Name</label>
                    <input
                      type="text"
                      required
                      value={siteSettings.siteName}
                      onChange={(e) => setSiteSettings({ ...siteSettings, siteName: e.target.value })}
                      className="w-full px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm font-semibold"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-stone-700 mb-1">Tagline</label>
                    <input
                      type="text"
                      value={siteSettings.tagline}
                      onChange={(e) => setSiteSettings({ ...siteSettings, tagline: e.target.value })}
                      className="w-full px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-stone-700 mb-1">Logo URL</label>
                    <input
                      type="text"
                      value={siteSettings.logoUrl}
                      onChange={(e) => setSiteSettings({ ...siteSettings, logoUrl: e.target.value })}
                      placeholder="https://example.com/logo.png"
                      className="w-full px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm font-mono"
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
                      className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl text-xs"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={busy}
                    className="w-full py-3 bg-[#022448] hover:bg-[#021c38] disabled:opacity-50 text-white font-semibold text-sm rounded-xl shadow-md"
                  >
                    {busy ? 'Saving...' : 'Save Site Settings'}
                  </button>
                </form>
              </div>
            )}
          </div>
        )}
      </main>

      {/* MODALS */}
      {selectedProduct && (
        <ProductDetailsModal
          product={selectedProduct}
          sellerName={resolveSellerName(selectedProduct.seller_id)}
          isAdmin={isAdmin}
          canOrder={isApprovedSeller}
          onClose={() => setSelectedProduct(null)}
          onCopyCaption={copyToClipboard}
          onOrderProduct={(prod) => {
            setSelectedProduct(null);
            setOrderProductId(prod.id);
            setOrderSellingPrice(String(prod.mrp));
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

      {inspectedOrder && (
        <OrderInspectionModal
          order={inspectedOrder}
          products={products}
          sellerName={resolveOrderSellerName(inspectedOrder)}
          onClose={() => setInspectedOrder(null)}
          onSyncTracking={handleSyncOrderTracking}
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
      )}

      {addProductModalOpen && isAdmin && (
        <ProductEditorModal
          mode="add"
          categories={siteContent.categories}
          sellers={sellers}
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
            const product = products.find((p) => p.id === payload.productId);
            if (!product) return;
            setBusy(true);
            try {
              await createOrderWithItemInDb(client, {
                buyer_id: payload.sellerId || currentUser.id,
                product,
                qty: payload.qty,
                sellingPrice: payload.sellingPrice,
                deliveryCharge: payload.deliveryCharge,
                advancePaid: payload.advancePaid,
                courier: payload.courier,
                trackingId: payload.trackingId,
                customerName: payload.customerName,
                customerPhone: payload.customerPhone,
                customerAddress: payload.customerAddress,
                giftNote: payload.giftNote,
                profitOwnerId: payload.sellerId || product.seller_id || null
              });
              await refreshAllData();
              setCreateOrderModalOpen(false);
              showToast('Order created in Supabase!');
            } catch (err: any) {
              showToast(`Create order failed: ${err?.message || 'Error'}`);
            } finally {
              setBusy(false);
            }
          }}
        />
      )}

      {editOrderModal && isAdmin && (
        <EditOrderModal
          order={editOrderModal}
          couriers={couriers}
          busy={busy}
          onClose={() => setEditOrderModal(null)}
          onSave={async (updated) => {
            const client = getSupabaseClient();
            if (!client) return;
            setBusy(true);
            try {
              await updateOrderWithWalletSync(client, editOrderModal, updated, products, profiles);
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

      {editProfileModal && isAdmin && (
        <EditProfileModal
          profile={editProfileModal}
          busy={busy}
          onClose={() => setEditProfileModal(null)}
          onSave={async (updated) => {
            const client = getSupabaseClient();
            if (!client) return;
            setBusy(true);
            try {
              await updateProfileInDb(client, updated.id, {
                name: updated.name,
                shop_name: updated.shop_name,
                phone: updated.phone,
                address: updated.address,
                payout_method: updated.payout_method,
                payout_number: updated.payout_number,
                status: updated.status
              });
              await refreshAllData();
              setEditProfileModal(null);
              showToast('User profile updated in Supabase!');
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
    </div>
  );
}
