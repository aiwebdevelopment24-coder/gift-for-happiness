import type { SupabaseClient } from '@supabase/supabase-js';
import {
  ADMIN_EMAIL,
  DEFAULT_COURIERS,
  DEFAULT_SITE_CONTENT,
  DEFAULT_SITE_SETTINGS,
  type AdminPersonalItem,
  type AdminPersonalOrderMeta,
  type ApprovalStatus,
  type CourierOption,
  type MessageReplyQuote,
  type MessageRow,
  type Order,
  type OrderItem,
  type OrderStatus,
  type Product,
  type Profile,
  type SiteContent,
  type SiteSettings,
  type TestDataRegistry,
  type UserRole,
  type WalletRow,
  type WithdrawalRequest
} from '../types';
import {
  analyzeTestDataDeletionImpact,
  fetchTestDataRegistry,
  hasTestMarker,
  isAdminProfile,
  isExplicitTestOrder,
  isExplicitTestProduct,
  isExplicitTestUser,
  isExplicitTestWithdrawal,
  parseTestDataRegistry,
  pruneDeletedTestIdsInDb,
  registerTestIdInDb
} from './testData';

export function generateUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export function isSafeUrl(url: string): boolean {
  const trimmed = (url || '').trim();
  if (!trimmed) return true;
  if (trimmed.startsWith('data:image/')) return true;
  if (trimmed.startsWith('/')) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function isGoogleDriveUrl(url: string): boolean {
  const trimmed = (url || '').trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.hostname === 'drive.google.com' || parsed.hostname.endsWith('.drive.google.com');
  } catch {
    return false;
  }
}

export function convertDriveLinkToImageUrl(link: string): string | null {
  const trimmed = (link || '').trim();
  if (!trimmed || !isGoogleDriveUrl(trimmed)) return null;
  const byPath = trimmed.match(/\/d\/([a-zA-Z0-9_-]{10,})/);
  if (byPath) return `https://drive.google.com/thumbnail?id=${byPath[1]}&sz=w2000`;
  const byQuery = trimmed.match(/[?&]id=([a-zA-Z0-9_-]{10,})/);
  if (byQuery) return `https://drive.google.com/thumbnail?id=${byQuery[1]}&sz=w2000`;
  return null;
}

export function parseProductImages(raw: string | null | undefined): {
  uploadedUrl: string;
  driveLink: string;
  driveImageUrl: string;
  primaryUrl: string;
} {
  const trimmed = String(raw || '').trim();
  if (!trimmed) {
    return { uploadedUrl: '', driveLink: '', driveImageUrl: '', primaryUrl: '' };
  }

  if (trimmed.startsWith('{')) {
    try {
      const parsed = JSON.parse(trimmed);
      if (parsed && typeof parsed === 'object') {
        const rawUploaded = typeof parsed.uploaded === 'string' ? parsed.uploaded.trim() : '';
        const rawDrive = typeof parsed.drive === 'string' ? parsed.drive.trim() : '';
        const uploadedUrl = rawUploaded && isSafeUrl(rawUploaded) ? rawUploaded : '';
        const driveLink = rawDrive && isSafeUrl(rawDrive) ? rawDrive : '';
        const driveImageUrl = driveLink
          ? convertDriveLinkToImageUrl(driveLink) || (isGoogleDriveUrl(driveLink) ? '' : driveLink)
          : '';
        const primaryUrl = uploadedUrl || driveImageUrl;
        return { uploadedUrl, driveLink, driveImageUrl, primaryUrl };
      }
    } catch {
      // Fall through to plain URL handling
    }
  }

  if (!isSafeUrl(trimmed)) {
    return { uploadedUrl: '', driveLink: '', driveImageUrl: '', primaryUrl: '' };
  }

  if (isGoogleDriveUrl(trimmed)) {
    const driveImageUrl = convertDriveLinkToImageUrl(trimmed) || '';
    return {
      uploadedUrl: '',
      driveLink: trimmed,
      driveImageUrl,
      primaryUrl: driveImageUrl
    };
  }

  return {
    uploadedUrl: trimmed,
    driveLink: '',
    driveImageUrl: '',
    primaryUrl: trimmed
  };
}

export function serializeProductImages(uploadedUrl: string, driveLink: string): string {
  const rawUploaded = (uploadedUrl || '').trim();
  const rawDrive = (driveLink || '').trim();
  const cleanUploaded = rawUploaded && isSafeUrl(rawUploaded) ? rawUploaded : '';
  const cleanDrive = rawDrive && isSafeUrl(rawDrive) ? rawDrive : '';

  if (cleanUploaded && cleanDrive) {
    return JSON.stringify({ uploaded: cleanUploaded, drive: cleanDrive });
  }
  if (cleanUploaded) return cleanUploaded;
  if (cleanDrive) return cleanDrive;
  return '';
}

function encodeAdminPersonalMeta(meta: AdminPersonalOrderMeta): string {
  const cleanItems: AdminPersonalItem[] = (meta.items || [])
    .map((it) => ({
      name: String(it.name || '').trim(),
      qty: Math.max(1, Number(it.qty) || 1)
    }))
    .filter((it) => Boolean(it.name));
  const payload: AdminPersonalOrderMeta = {
    items: cleanItems,
    sellerCost: Math.max(0, Number(meta.sellerCost) || 0),
    sellingPrice: Math.max(0, Number(meta.sellingPrice) || 0),
    deliveryZone: meta.deliveryZone
  };
  return `AdminMeta:${encodeURIComponent(JSON.stringify(payload))}`;
}

function decodeAdminPersonalMeta(rawSegment: string): AdminPersonalOrderMeta | null {
  try {
    const encoded = rawSegment.replace(/^adminmeta:\s*/i, '').trim();
    if (!encoded) return null;
    const parsed = JSON.parse(decodeURIComponent(encoded));
    if (!parsed || typeof parsed !== 'object') return null;
    const items: AdminPersonalItem[] = Array.isArray(parsed.items)
      ? parsed.items
          .map((it: any) => ({
            name: String(it?.name || '').trim(),
            qty: Math.max(1, Number(it?.qty) || 1)
          }))
          .filter((it: AdminPersonalItem) => Boolean(it.name))
      : [];
    return {
      items,
      sellerCost: Math.max(0, Number(parsed.sellerCost) || 0),
      sellingPrice: Math.max(0, Number(parsed.sellingPrice) || 0),
      deliveryZone:
        parsed.deliveryZone === 'inside' ||
        parsed.deliveryZone === 'outside' ||
        parsed.deliveryZone === 'free'
          ? parsed.deliveryZone
          : undefined
    };
  } catch {
    return null;
  }
}

export function formatOrderAddress(
  customerName: string,
  customerPhone: string,
  customerAddress: string,
  giftNote?: string,
  riderPhone?: string,
  adminMeta?: AdminPersonalOrderMeta | null
): string {
  const parts = [
    (customerName || 'Customer').trim(),
    (customerPhone || '').trim(),
    (customerAddress || '').trim()
  ];
  const note = (giftNote || '').trim();
  if (note) {
    parts.push(`Note: ${note}`);
  }
  const rider = (riderPhone || '').trim();
  if (rider) {
    parts.push(`RiderPhone: ${rider}`);
  }
  if (adminMeta) {
    parts.push(encodeAdminPersonalMeta(adminMeta));
  }
  return parts.join(' | ');
}

export function parseOrderAddress(raw: string | null | undefined): {
  customerName: string;
  customerPhone: string;
  customerAddress: string;
  giftNote: string;
  riderPhone: string;
  adminPersonalMeta: AdminPersonalOrderMeta | null;
} {
  const str = (raw || '').trim();
  if (!str) {
    return {
      customerName: 'Customer',
      customerPhone: '',
      customerAddress: '',
      giftNote: '',
      riderPhone: '',
      adminPersonalMeta: null
    };
  }
  const parts = str.split(' | ').map((s) => s.trim());
  if (parts.length >= 3) {
    const notePart = parts.slice(3).find((p) => p.toLowerCase().startsWith('note:'));
    const riderPart = parts.slice(3).find((p) => p.toLowerCase().startsWith('riderphone:'));
    const adminMetaPart = parts.slice(3).find((p) => p.toLowerCase().startsWith('adminmeta:'));
    return {
      customerName: parts[0] || 'Customer',
      customerPhone: parts[1] || '',
      customerAddress: parts[2] || '',
      giftNote: notePart ? notePart.replace(/^note:\s*/i, '').trim() : '',
      riderPhone: riderPart ? riderPart.replace(/^riderphone:\s*/i, '').trim() : '',
      adminPersonalMeta: adminMetaPart ? decodeAdminPersonalMeta(adminMetaPart) : null
    };
  }
  return {
    customerName: 'Customer',
    customerPhone: '',
    customerAddress: str,
    giftNote: '',
    riderPhone: '',
    adminPersonalMeta: null
  };
}

export function formatPaymentMethod(advancePaid: number): string {
  const adv = Math.max(0, Number(advancePaid) || 0);
  return adv > 0 ? `COD (Advance: ${adv})` : 'COD';
}

export function parseAdvancePaid(paymentMethod: string | null | undefined): number {
  const str = (paymentMethod || '').trim();
  const match = str.match(/Advance:\s*(\d+(?:\.\d+)?)/i);
  return match ? Math.max(0, Number(match[1]) || 0) : 0;
}

export function computeOrderTotal(order: Pick<Order, 'subtotal' | 'delivery_charge' | 'advancePaid'>): number {
  const sub = Number(order.subtotal) || 0;
  const del = Number(order.delivery_charge) || 0;
  const adv = Number(order.advancePaid) || 0;
  return Math.max(0, sub + del - adv);
}

export function isAdminPersonalOrder(order: Pick<Order, 'is_admin_personal' | 'adminPersonalMeta'>): boolean {
  return Boolean(order.is_admin_personal || order.adminPersonalMeta);
}

export function computeAdminPersonalOrderProfit(order: Order): number {
  if (!isAdminPersonalOrder(order)) return 0;
  const selling = Math.max(0, Number(order.adminPersonalMeta?.sellingPrice ?? order.subtotal) || 0);
  const sellerCost = Math.max(0, Number(order.adminPersonalMeta?.sellerCost) || 0);
  return Math.max(0, selling - sellerCost);
}

export function computeOrderProfit(order: Order, products: Product[]): number {
  if (isAdminPersonalOrder(order)) return 0;
  if (!order.items || order.items.length === 0) return 0;
  return order.items.reduce((sum, item) => {
    const product = products.find((p) => p.id === item.product_id);
    if (!product) return sum;
    const rawPrice = Number(item.price);
    const sellingPrice =
      item.price !== null && item.price !== undefined && Number.isFinite(rawPrice)
        ? Math.max(0, rawPrice)
        : Number(product.mrp) || 0;
    const resellerPrice = Number(product.price) || 0;
    const qty = Math.max(1, Number(item.qty) || 1);
    return sum + Math.max(0, (sellingPrice - resellerPrice) * qty);
  }, 0);
}

export function computeSellerOrderAdminCostAndProfit(
  order: Order,
  products: Product[]
): { totalCost: number | null; adminProfit: number | null } {
  if (isAdminPersonalOrder(order) || !order.items || order.items.length === 0) {
    return { totalCost: null, adminProfit: null };
  }
  let totalCost = 0;
  let adminProfit = 0;
  for (const item of order.items) {
    const product = products.find((p) => p.id === item.product_id);
    if (
      !product ||
      product.cost === null ||
      product.cost === undefined ||
      !Number.isFinite(Number(product.cost))
    ) {
      return { totalCost: null, adminProfit: null };
    }
    const qty = Math.max(1, Number(item.qty) || 1);
    const unitCost = Math.max(0, Number(product.cost));
    const resellerPrice = Math.max(0, Number(product.price) || 0);
    totalCost += unitCost * qty;
    adminProfit += (resellerPrice - unitCost) * qty;
  }
  return { totalCost, adminProfit };
}

export interface AdminAccountingSummary {
  sellers: {
    totalOrders: number;
    activeOrders: number;
    deliveredOrders: number;
    cancelledOrReturnedOrders: number;
    totalSellers: number;
    approvedSellers: number;
    totalProducts: number;
    totalSales: number;
    totalSellerCost: number;
    totalDeliveryCharges: number;
    totalProfit: number;
    deliveredProfit: number;
    totalAdvanceReceived: number;
    totalCodDue: number;
    totalPaidOutToSellers: number;
    pendingWithdrawalsAmount: number;
    totalPendingWalletProfit: number;
    totalAvailableWalletBalance: number;
    totalPendingPayouts: number;
  };
  adminPersonal: {
    totalBookings: number;
    activeBookings: number;
    deliveredBookings: number;
    cancelledOrReturnedBookings: number;
    totalSales: number;
    totalSellingPrice: number;
    totalSellerCost: number;
    totalDeliveryCharges: number;
    totalAdvanceReceived: number;
    totalCodDue: number;
    totalAdminProfit: number;
    deliveredAdminProfit: number;
  };
  resellerAdminProfit: {
    totalAdminProfit: number;
    deliveredAdminProfit: number;
    totalProductCost: number;
    ordersWithCostCount: number;
    costNotSetCount: number;
    productsWithoutCostCount: number;
  };
}

export function computeAdminAccounting(input: {
  orders: Order[];
  products: Product[];
  withdrawals: WithdrawalRequest[];
  wallets: WalletRow[];
  profiles: Profile[];
}): AdminAccountingSummary {
  const orders = input.orders || [];
  const products = input.products || [];
  const withdrawals = input.withdrawals || [];
  const wallets = input.wallets || [];
  const profiles = input.profiles || [];

  const sellerProfiles = profiles.filter((p) => p.role === 'seller');
  const adminIds = new Set(
    profiles
      .filter(
        (p) =>
          p.role === 'admin' ||
          String(p.email || '').trim().toLowerCase() === ADMIN_EMAIL.toLowerCase()
      )
      .map((p) => p.id)
  );

  // Partition orders strictly: seller orders vs admin-personal bookings
  const sellerOrders = orders.filter((o) => !isAdminPersonalOrder(o));
  const adminPersonalOrders = orders.filter((o) => isAdminPersonalOrder(o));

  // Block 1 & Block 3 metrics computed from seller orders only
  let sellerActiveOrders = 0;
  let sellerDeliveredOrders = 0;
  let sellerCancelledOrReturnedOrders = 0;
  let sellerTotalSales = 0;
  let sellerTotalCost = 0;
  let sellerTotalDeliveryCharges = 0;
  let sellerTotalProfit = 0;
  let sellerDeliveredProfit = 0;
  let sellerTotalAdvance = 0;
  let sellerTotalCodDue = 0;

  let resellerAdminProfitTotal = 0;
  let resellerDeliveredAdminProfit = 0;
  let resellerProductCostTotal = 0;
  let ordersWithCostCount = 0;
  let costNotSetCount = 0;

  for (const o of sellerOrders) {
    const isCancelledOrReturned = o.status === 'Cancelled' || o.status === 'Returned';
    const isDelivered = o.status === 'Delivered';
    if (isCancelledOrReturned) {
      sellerCancelledOrReturnedOrders += 1;
      continue;
    }

    sellerActiveOrders += 1;
    if (isDelivered) {
      sellerDeliveredOrders += 1;
    }

    const subtotal = Math.max(0, Number(o.subtotal) || 0);
    const delivery = Math.max(0, Number(o.delivery_charge) || 0);
    const advance = Math.max(0, Number(o.advancePaid) || 0);
    const orderProfit = computeOrderProfit(o, products);

    sellerTotalSales += subtotal + delivery;
    sellerTotalDeliveryCharges += delivery;
    sellerTotalAdvance += advance;
    sellerTotalCodDue += computeOrderTotal(o);
    sellerTotalProfit += orderProfit;
    if (isDelivered) {
      sellerDeliveredProfit += orderProfit;
    }

    for (const item of o.items || []) {
      const prod = products.find((p) => p.id === item.product_id);
      const qty = Math.max(1, Number(item.qty) || 1);
      const resellerUnitPrice = Math.max(0, Number(prod?.price) || 0);
      sellerTotalCost += resellerUnitPrice * qty;
    }

    // Block 3: Admin profit from seller orders = sum of (reseller price - catalog cost) * qty
    // Orders whose product has no cost set contribute 0 and are counted in costNotSetCount
    const { totalCost, adminProfit } = computeSellerOrderAdminCostAndProfit(o, products);
    if (adminProfit !== null && totalCost !== null) {
      resellerProductCostTotal += totalCost;
      resellerAdminProfitTotal += adminProfit;
      ordersWithCostCount += 1;
      if (isDelivered) {
        resellerDeliveredAdminProfit += adminProfit;
      }
    } else {
      costNotSetCount += 1;
    }
  }

  // Payouts & seller wallet balances (strictly excluding admin IDs)
  let totalPaidOutToSellers = 0;
  let pendingWithdrawalsAmount = 0;
  for (const wdr of withdrawals) {
    if (wdr.user_id && adminIds.has(wdr.user_id)) continue;
    const amt = Math.max(0, Number(wdr.amount) || 0);
    if (wdr.status === 'Approved') {
      totalPaidOutToSellers += amt;
    } else if (wdr.status === 'Pending') {
      pendingWithdrawalsAmount += amt;
    }
  }

  let totalPendingWalletProfit = 0;
  let totalAvailableWalletBalance = 0;
  for (const wallet of wallets) {
    if (adminIds.has(wallet.user_id)) continue;
    totalPendingWalletProfit += Math.max(0, Number(wallet.pending_profit) || 0);
    totalAvailableWalletBalance += Math.max(0, Number(wallet.available_balance) || 0);
  }

  // Block 2: Admin-personal bookings (Prompt 4 — never mixed into seller totals or Block 3)
  let adminPersonalActiveBookings = 0;
  let adminPersonalDeliveredBookings = 0;
  let adminPersonalCancelledOrReturnedBookings = 0;
  let adminPersonalTotalSales = 0;
  let adminPersonalTotalSellingPrice = 0;
  let adminPersonalTotalSellerCost = 0;
  let adminPersonalTotalDeliveryCharges = 0;
  let adminPersonalTotalAdvance = 0;
  let adminPersonalTotalCodDue = 0;
  let adminPersonalTotalProfit = 0;
  let adminPersonalDeliveredProfit = 0;

  for (const o of adminPersonalOrders) {
    const isCancelledOrReturned = o.status === 'Cancelled' || o.status === 'Returned';
    const isDelivered = o.status === 'Delivered';
    if (isCancelledOrReturned) {
      adminPersonalCancelledOrReturnedBookings += 1;
      continue;
    }

    adminPersonalActiveBookings += 1;
    if (isDelivered) {
      adminPersonalDeliveredBookings += 1;
    }

    const selling = Math.max(0, Number(o.adminPersonalMeta?.sellingPrice ?? o.subtotal) || 0);
    const cost = Math.max(0, Number(o.adminPersonalMeta?.sellerCost) || 0);
    const delivery = Math.max(0, Number(o.delivery_charge) || 0);
    const advance = Math.max(0, Number(o.advancePaid) || 0);
    const netProfit = computeAdminPersonalOrderProfit(o);

    adminPersonalTotalSellingPrice += selling;
    adminPersonalTotalSellerCost += cost;
    adminPersonalTotalDeliveryCharges += delivery;
    adminPersonalTotalSales += selling + delivery;
    adminPersonalTotalAdvance += advance;
    adminPersonalTotalCodDue += computeOrderTotal(o);
    adminPersonalTotalProfit += netProfit;
    if (isDelivered) {
      adminPersonalDeliveredProfit += netProfit;
    }
  }

  const productsWithoutCostCount = products.filter(
    (p) => p.cost === null || p.cost === undefined || !Number.isFinite(Number(p.cost))
  ).length;

  return {
    sellers: {
      totalOrders: sellerOrders.length,
      activeOrders: sellerActiveOrders,
      deliveredOrders: sellerDeliveredOrders,
      cancelledOrReturnedOrders: sellerCancelledOrReturnedOrders,
      totalSellers: sellerProfiles.length,
      approvedSellers: sellerProfiles.filter((s) => s.status === 'approved').length,
      totalProducts: products.length,
      totalSales: sellerTotalSales,
      totalSellerCost: sellerTotalCost,
      totalDeliveryCharges: sellerTotalDeliveryCharges,
      totalProfit: sellerTotalProfit,
      deliveredProfit: sellerDeliveredProfit,
      totalAdvanceReceived: sellerTotalAdvance,
      totalCodDue: sellerTotalCodDue,
      totalPaidOutToSellers,
      pendingWithdrawalsAmount,
      totalPendingWalletProfit,
      totalAvailableWalletBalance,
      totalPendingPayouts: pendingWithdrawalsAmount + totalPendingWalletProfit
    },
    adminPersonal: {
      totalBookings: adminPersonalOrders.length,
      activeBookings: adminPersonalActiveBookings,
      deliveredBookings: adminPersonalDeliveredBookings,
      cancelledOrReturnedBookings: adminPersonalCancelledOrReturnedBookings,
      totalSales: adminPersonalTotalSales,
      totalSellingPrice: adminPersonalTotalSellingPrice,
      totalSellerCost: adminPersonalTotalSellerCost,
      totalDeliveryCharges: adminPersonalTotalDeliveryCharges,
      totalAdvanceReceived: adminPersonalTotalAdvance,
      totalCodDue: adminPersonalTotalCodDue,
      totalAdminProfit: adminPersonalTotalProfit,
      deliveredAdminProfit: adminPersonalDeliveredProfit
    },
    resellerAdminProfit: {
      totalAdminProfit: resellerAdminProfitTotal,
      deliveredAdminProfit: resellerDeliveredAdminProfit,
      totalProductCost: resellerProductCostTotal,
      ordersWithCostCount,
      costNotSetCount,
      productsWithoutCostCount
    }
  };
}

export function getOrderAssignedSellerIds(order: Order, products: Product[]): string[] {
  if (isAdminPersonalOrder(order)) return [];
  const ids = new Set<string>();
  for (const item of order.items || []) {
    const product = products.find((p) => p.id === item.product_id);
    if (product?.seller_id) {
      ids.add(product.seller_id);
    }
  }
  if (order.buyer_id) {
    ids.add(order.buyer_id);
  }
  return Array.from(ids);
}

export function isOrderAssignedToSeller(order: Order, sellerId: string, products: Product[]): boolean {
  if (!sellerId || isAdminPersonalOrder(order)) return false;
  if (order.buyer_id === sellerId) return true;
  return (order.items || []).some((item) => {
    const product = products.find((p) => p.id === item.product_id);
    return product?.seller_id === sellerId;
  });
}

export function getOrderProfitOwnerId(order: Order, products: Product[], profiles: Profile[]): string | null {
  if (isAdminPersonalOrder(order)) return null;
  if (order.buyer_id) {
    const buyerProfile = profiles.find((p) => p.id === order.buyer_id);
    if (!buyerProfile || buyerProfile.role === 'seller') {
      return order.buyer_id;
    }
  }
  for (const item of order.items || []) {
    const product = products.find((p) => p.id === item.product_id);
    if (product?.seller_id) {
      const sellerProfile = profiles.find((p) => p.id === product.seller_id);
      if (!sellerProfile || sellerProfile.role === 'seller') {
        return product.seller_id;
      }
    }
  }
  return order.buyer_id || null;
}

export function computeSellerTotalWithdrawn(userId: string, withdrawals: WithdrawalRequest[]): number {
  return withdrawals
    .filter((w) => w.user_id === userId && w.status === 'Approved')
    .reduce((sum, w) => sum + (Number(w.amount) || 0), 0);
}

export function computeSellerPendingHold(userId: string, withdrawals: WithdrawalRequest[]): number {
  return withdrawals
    .filter((w) => w.user_id === userId && w.status === 'Pending')
    .reduce((sum, w) => sum + (Number(w.amount) || 0), 0);
}

export function getOrderStatusBadgeClass(status: string): string {
  switch (status) {
    case 'Delivered':
      return 'bg-emerald-100 text-emerald-800';
    case 'Cancelled':
    case 'Returned':
      return 'bg-rose-100 text-rose-800';
    case 'Rider Assign':
      return 'bg-indigo-100 text-indigo-800';
    case 'In Transit':
    case 'Courier Received':
    case 'Courier Booking':
    case 'Handed Over to Courier':
      return 'bg-sky-100 text-sky-800';
    default:
      return 'bg-amber-100 text-amber-900';
  }
}

export function shortOrderCode(id: string): string {
  return `ORD-${id.replace(/-/g, '').slice(0, 6).toUpperCase()}`;
}

export function shortWithdrawalCode(id: string): string {
  return `WDR-${id.replace(/-/g, '').slice(0, 6).toUpperCase()}`;
}

export function getOrderProductNames(order: Order, products: Product[]): string[] {
  if (order.items && order.items.length > 0) {
    return order.items.map((item) => {
      const prod = products.find((p) => p.id === item.product_id);
      const title = prod?.title || 'Product';
      const qty = Math.max(1, Number(item.qty) || 1);
      return `${title} × ${qty}`;
    });
  }
  if (order.adminPersonalMeta?.items && order.adminPersonalMeta.items.length > 0) {
    return order.adminPersonalMeta.items.map((it) => {
      const title = String(it.name || '').trim() || 'Item';
      const qty = Math.max(1, Number(it.qty) || 1);
      return `${title} × ${qty}`;
    });
  }
  return [];
}

export function formatOrderItemsCourierNote(order: Order, products: Product[]): string {
  const itemsPart = getOrderProductNames(order, products).join(' — ');
  const giftNote = (order.giftNote || '').trim();
  return [itemsPart, giftNote].filter(Boolean).join(' — ');
}

// Verified Steadfast numeric consignment_id mapping for existing orders stored before #cid|code encoding
const KNOWN_STEADFAST_CONSIGNMENT_IDS: Record<string, string> = {
  SFR261203ST0ABA56CBD: '#328592522'
};

export const FULFILMENT_TIMELINE_STAGES: {
  stage: 'Order Received' | 'Courier Booking' | 'Courier Received' | 'In Transit' | 'Rider Assign' | 'Delivered';
  bengali: string;
}[] = [
  {
    stage: 'Order Received',
    bengali:
      'অর্ডারটি গ্রহণ করা হয়েছে এবং কুরিয়ারে অটো-বুকিং করা হয়েছে। কুরিয়ার পার্সেলটি রিসিভ করে এন্ট্রি দিলে ট্র্যাকিং লিংকটি কাজ করবে।'
  },
  {
    stage: 'Courier Booking',
    bengali:
      'কুরিয়ারে অটো-বুকিং সম্পন্ন হয়েছে। কুরিয়ার পার্সেলটি রিসিভ করে এন্ট্রি দিলে ট্র্যাকিং লিংকটি কাজ করবে।'
  },
  {
    stage: 'Courier Received',
    bengali:
      'কুরিয়ার পার্সেলটি রিসিভ করে এন্ট্রি সম্পন্ন করেছে। এখন ট্র্যাকিং লিংকটি সচল হয়েছে এবং কাজ করছে।'
  },
  {
    stage: 'In Transit',
    bengali: 'পার্সেলটি বর্তমানে গন্তব্যের উদ্দেশ্যে পথে রয়েছে।'
  },
  {
    stage: 'Rider Assign',
    bengali: 'পার্সেলটি ডেলিভারি রাইডারের কাছে রয়েছে এবং ডেলিভারির জন্য প্রস্তুত।'
  },
  {
    stage: 'Delivered',
    bengali: 'আলহামদুলিল্লাহ সফলভাবে পার্সেলটি ডেলিভারি হয়েছে।'
  }
];

export interface LiveCourierStatusInfo {
  status?: OrderStatus;
  rawStatus?: string;
  courierEntered?: boolean;
  riderPhone?: string;
}

export function resolveOrderFulfilmentStage(
  order: Order,
  liveInfo?: LiveCourierStatusInfo | null
): {
  stageIndex: number;
  currentStage: 'Order Received' | 'Courier Booking' | 'Courier Received' | 'In Transit' | 'Rider Assign' | 'Delivered';
  courierEntered: boolean;
  riderPhone: string;
  rawCourierStatus: string;
} {
  const hasBooking = Boolean((order.tracking_id || '').trim() || (order.consignmentId || '').trim());
  const rawCourierStatus = String(liveInfo?.rawStatus || '').trim().toLowerCase();

  const stageToIndex = (st: OrderStatus | undefined): number => {
    switch (st) {
      case 'Delivered':
        return 5;
      case 'Rider Assign':
        return 4;
      case 'In Transit':
        return 3;
      case 'Courier Received':
        return 2;
      case 'Courier Booking':
        return 1;
      case 'Handed Over to Courier':
        // Legacy status set at auto-booking time: if courier API confirms physical entry beyond in_review, stage is Courier Received (2); otherwise Courier Booking (1)
        if (liveInfo?.courierEntered === true && rawCourierStatus && rawCourierStatus !== 'in_review') {
          return 2;
        }
        return 1;
      case 'Order Received':
      case 'Crafting / Customizing':
      case 'Quality Check & Gift Packing':
      default:
        return hasBooking ? 1 : 0;
    }
  };

  let stageIndex = stageToIndex(order.status);
  if (liveInfo?.status && liveInfo.status !== 'Cancelled' && liveInfo.status !== 'Returned') {
    const liveIdx = stageToIndex(liveInfo.status);
    if (order.status === 'Handed Over to Courier' || order.status === 'Courier Booking' || order.status === 'Order Received') {
      stageIndex = Math.max(stageIndex, liveIdx);
    }
  }

  const clampedIndex = Math.max(0, Math.min(5, stageIndex));
  const currentStage = FULFILMENT_TIMELINE_STAGES[clampedIndex].stage;
  const courierEntered = clampedIndex >= 2;
  const riderPhone = (liveInfo?.riderPhone || order.riderPhone || '').trim();

  return {
    stageIndex: clampedIndex,
    currentStage,
    courierEntered,
    riderPhone,
    rawCourierStatus
  };
}

export function getOrderTrackingInfo(order: Order): {
  consignmentId: string;
  trackingCode: string;
  trackingUrl: string | null;
} {
  const rawTrackingId = String(order.tracking_id || '').trim();
  const rawConsignmentId = String(order.consignmentId || '').trim();
  const rawStoredUrl = String(order.trackingUrl || '').trim();

  const trackingIdIsUrl = /^https?:\/\//i.test(rawTrackingId);

  let trackingUrl: string | null = null;
  if (rawStoredUrl && isSafeUrl(rawStoredUrl)) {
    trackingUrl = rawStoredUrl;
  } else if (trackingIdIsUrl && isSafeUrl(rawTrackingId)) {
    trackingUrl = rawTrackingId;
  }

  let consignmentId = '';
  let trackingCode = '';

  if (rawTrackingId && !trackingIdIsUrl) {
    if (rawTrackingId.includes('|')) {
      const [left, right] = rawTrackingId.split('|').map((s) => s.trim());
      const cleanNumeric = left.replace(/^#/, '');
      consignmentId = cleanNumeric ? `#${cleanNumeric}` : left;
      trackingCode = right || cleanNumeric;
    } else if (KNOWN_STEADFAST_CONSIGNMENT_IDS[rawTrackingId]) {
      consignmentId = KNOWN_STEADFAST_CONSIGNMENT_IDS[rawTrackingId];
      trackingCode = rawTrackingId;
    } else if (/^#?\d+$/.test(rawTrackingId)) {
      const cleanNumeric = rawTrackingId.replace(/^#/, '');
      consignmentId = `#${cleanNumeric}`;
      trackingCode = cleanNumeric;
    } else {
      consignmentId = rawConsignmentId || rawTrackingId;
      trackingCode = rawTrackingId;
    }
  } else if (trackingIdIsUrl) {
    try {
      const parsed = new URL(rawTrackingId);
      const segments = parsed.pathname.split('/').filter(Boolean);
      if (segments.length > 0) {
        const extracted = decodeURIComponent(segments[segments.length - 1]);
        trackingCode = extracted;
        consignmentId = KNOWN_STEADFAST_CONSIGNMENT_IDS[extracted] || rawConsignmentId || extracted;
      }
    } catch {
      // leave empty if URL cannot be parsed
    }
  } else if (rawConsignmentId) {
    consignmentId = KNOWN_STEADFAST_CONSIGNMENT_IDS[rawConsignmentId] || rawConsignmentId;
    trackingCode = rawConsignmentId.replace(/^#/, '');
  }

  const urlCode = trackingCode || consignmentId.replace(/^#/, '');
  if (!trackingUrl && urlCode) {
    const courierLower = String(order.courier || '').toLowerCase();
    if (courierLower.includes('steadfast') || !courierLower) {
      trackingUrl = `https://steadfast.com.bd/t/${encodeURIComponent(urlCode)}`;
    } else if (courierLower.includes('pathao')) {
      trackingUrl = `https://merchant.pathao.com/tracking?consignment_id=${encodeURIComponent(urlCode)}`;
    } else if (courierLower.includes('redx')) {
      trackingUrl = `https://redx.com.bd/track-global-parcel/?trackingId=${encodeURIComponent(urlCode)}`;
    }
  }

  return { consignmentId, trackingCode, trackingUrl };
}

function normalizeProfile(row: any): Profile {
  const email = String(row.email || '').trim();
  const isAdmin = email.toLowerCase() === ADMIN_EMAIL.toLowerCase() || row.role === 'admin';
  const role: UserRole = isAdmin ? 'admin' : 'seller';
  const rawStatus = String(row.status || (isAdmin ? 'approved' : 'pending')).toLowerCase();
  const status: ApprovalStatus =
    rawStatus === 'approved' || rawStatus === 'rejected' || rawStatus === 'pending'
      ? (rawStatus as ApprovalStatus)
      : isAdmin
      ? 'approved'
      : 'pending';
  return {
    id: String(row.id),
    email,
    role,
    name: String(row.name || email.split('@')[0] || 'Seller'),
    phone: String(row.phone || ''),
    shop_name: String(row.shop_name || ''),
    address: String(row.address || ''),
    payout_method: row.payout_method === 'Nagad' ? 'Nagad' : 'Bkash',
    payout_number: String(row.payout_number || ''),
    status,
    created_at: String(row.created_at || new Date().toISOString()),
    is_test: row.is_test === true
  };
}

const PRODUCT_COSTS_SETTINGS_KEY = 'product_costs_map';
export const GEMINI_API_KEY_SETTINGS_KEY = 'gemini_api_key';

function parseProductCostsMap(raw: string | undefined): Record<string, number> {
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return {};
    const out: Record<string, number> = {};
    for (const [productId, val] of Object.entries(parsed)) {
      if (productId && val !== null && val !== undefined && val !== '') {
        const num = Number(val);
        if (Number.isFinite(num) && num >= 0) {
          out[productId] = num;
        }
      }
    }
    return out;
  } catch {
    return {};
  }
}

function normalizeProduct(
  row: any,
  fallbackCostsMap?: Record<string, number>,
  includeAdminCost = false
): Product {
  const id = String(row.id);
  const price = Number(row.price) || 0;
  const mrp = Number(row.mrp) || 0;
  const profit = row.profit !== null && row.profit !== undefined ? Number(row.profit) : Math.max(0, mrp - price);
  const parsedImages = parseProductImages(row.image_url);
  let cost: number | null = null;
  if (includeAdminCost) {
    if (row.cost !== null && row.cost !== undefined && row.cost !== '' && Number.isFinite(Number(row.cost))) {
      cost = Math.max(0, Number(row.cost));
    } else if (fallbackCostsMap && Object.prototype.hasOwnProperty.call(fallbackCostsMap, id)) {
      cost = Math.max(0, Number(fallbackCostsMap[id]));
    }
  }
  return {
    id,
    seller_id: row.seller_id ? String(row.seller_id) : null,
    title: String(row.title || 'Untitled Product'),
    category: String(row.category || 'Miniature Bookshelves'),
    condition: String(row.condition || 'Handmade'),
    price,
    mrp,
    profit: Math.max(0, profit),
    cost,
    description: String(row.description || ''),
    caption: String(row.caption || ''),
    image_url: parsedImages.primaryUrl,
    uploaded_image_url: parsedImages.uploadedUrl,
    drive_link: parsedImages.driveLink,
    drive_image_url: parsedImages.driveImageUrl,
    status: String(row.status || 'In Stock'),
    created_at: String(row.created_at || new Date().toISOString()),
    is_test: row.is_test === true
  };
}

function normalizeOrder(row: any, allItems: OrderItem[]): Order {
  const items = allItems.filter((item) => item.order_id === String(row.id));
  const parsedAddr = parseOrderAddress(row.address);
  const advancePaid = parseAdvancePaid(row.payment_method);
  const itemsSubtotal = items.reduce(
    (s, i) => s + Number(i.price || 0) * Math.max(1, Number(i.qty || 1)),
    0
  );
  const rawSubtotal = Number(row.subtotal);
  const subtotal =
    row.subtotal !== null && row.subtotal !== undefined && Number.isFinite(rawSubtotal)
      ? Math.max(0, rawSubtotal)
      : itemsSubtotal;
  const delivery_charge = Number(row.delivery_charge) || 0;
  const total = Math.max(0, subtotal + delivery_charge - advancePaid);

  const rawConsignment = String(row.consignment_id || row.consignmentId || '').trim();
  const rawTrackingUrl = String(row.tracking_url || row.tracking_link || row.trackingUrl || '').trim();
  const safeTrackingUrl = rawTrackingUrl && isSafeUrl(rawTrackingUrl) ? rawTrackingUrl : '';

  const isAdminPersonal = row.is_admin_personal === true || Boolean(parsedAddr.adminPersonalMeta);
  const baseOrder: Order = {
    id: String(row.id),
    buyer_id: row.buyer_id ? String(row.buyer_id) : null,
    total,
    subtotal,
    delivery_charge,
    courier: String(row.courier || 'Steadfast'),
    tracking_id: String(row.tracking_id || '').trim(),
    consignmentId: rawConsignment || undefined,
    trackingUrl: safeTrackingUrl || undefined,
    riderPhone: parsedAddr.riderPhone || undefined,
    status: (row.status || 'Order Received') as OrderStatus,
    payment_method: String(row.payment_method || 'COD'),
    address: String(row.address || ''),
    created_at: String(row.created_at || new Date().toISOString()),
    items,
    customerName: parsedAddr.customerName,
    customerPhone: parsedAddr.customerPhone,
    customerAddress: parsedAddr.customerAddress,
    giftNote: parsedAddr.giftNote,
    advancePaid,
    is_test: row.is_test === true,
    is_admin_personal: isAdminPersonal,
    adminPersonalMeta: parsedAddr.adminPersonalMeta || null
  };

  const resolvedTracking = getOrderTrackingInfo(baseOrder);
  return {
    ...baseOrder,
    consignmentId: resolvedTracking.consignmentId || undefined,
    trackingCode: resolvedTracking.trackingCode || undefined,
    trackingUrl: resolvedTracking.trackingUrl || undefined
  };
}

function normalizeWallet(row: any): WalletRow {
  return {
    user_id: String(row.user_id),
    available_balance: Number(row.available_balance) || 0,
    pending_profit: Number(row.pending_profit) || 0
  };
}

function normalizeWithdrawal(row: any): WithdrawalRequest {
  const rawStatus = String(row.status || 'Pending');
  const status = rawStatus === 'Approved' || rawStatus === 'Rejected' ? rawStatus : 'Pending';
  return {
    id: String(row.id),
    user_id: row.user_id ? String(row.user_id) : null,
    method: row.method === 'Nagad' ? 'Nagad' : 'Bkash',
    number: String(row.number || ''),
    amount: Number(row.amount) || 0,
    status,
    created_at: String(row.created_at || new Date().toISOString()),
    is_test: row.is_test === true
  };
}

export const REMOVED_MESSAGE_MARKER = '__GFH_MESSAGE_REMOVED__';
const DELETED_MESSAGES_SETTINGS_KEY = 'deleted_messages_map';
const CHAT_METADATA_SETTINGS_KEY = 'chat_metadata_map';

interface ChatMessageMeta {
  deleted_for_everyone?: boolean;
  edited_text?: string;
  edited_at?: string;
  image_url?: string | null;
  reply_to_id?: string | null;
  reply_to?: MessageReplyQuote | null;
  reactions?: Record<string, string[]>;
  read_by?: Record<string, string>;
}

function sanitizeReactionsMap(raw: unknown): Record<string, string[]> {
  if (!raw || typeof raw !== 'object') return {};
  const out: Record<string, string[]> = {};
  for (const [emoji, list] of Object.entries(raw as Record<string, unknown>)) {
    const cleanEmoji = String(emoji || '').trim();
    if (!cleanEmoji || !Array.isArray(list)) continue;
    const users = Array.from(new Set(list.map((u) => String(u || '').trim()).filter(Boolean)));
    if (users.length > 0) out[cleanEmoji] = users;
  }
  return out;
}

function sanitizeReadByMap(raw: unknown): Record<string, string> {
  if (!raw || typeof raw !== 'object') return {};
  const out: Record<string, string> = {};
  for (const [uid, ts] of Object.entries(raw as Record<string, unknown>)) {
    const cleanUid = String(uid || '').trim();
    const cleanTs = String(ts || '').trim();
    if (cleanUid && cleanTs) out[cleanUid] = cleanTs;
  }
  return out;
}

function sanitizeReplyQuote(raw: unknown): MessageReplyQuote | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const id = String(obj.id || '').trim();
  if (!id) return null;
  const rawQuoteImage = typeof obj.image_url === 'string' ? obj.image_url.trim() : '';
  return {
    id,
    sender_id: obj.sender_id ? String(obj.sender_id) : null,
    sender_name: String(obj.sender_name || 'Member').trim() || 'Member',
    text: String(obj.text || ''),
    image_url: rawQuoteImage && isSafeUrl(rawQuoteImage) ? rawQuoteImage : null,
    deleted_for_everyone: obj.deleted_for_everyone === true
  };
}

function parseChatMetadataMap(raw: string | undefined): Record<string, ChatMessageMeta> {
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return {};
    const out: Record<string, ChatMessageMeta> = {};
    for (const [msgId, val] of Object.entries(parsed)) {
      if (!msgId || !val || typeof val !== 'object') continue;
      const entry = val as Record<string, unknown>;
      const meta: ChatMessageMeta = {};
      if (entry.deleted_for_everyone === true) meta.deleted_for_everyone = true;
      if (typeof entry.edited_text === 'string') meta.edited_text = entry.edited_text;
      if (typeof entry.edited_at === 'string' && entry.edited_at.trim()) {
        meta.edited_at = entry.edited_at.trim();
      }
      if (typeof entry.image_url === 'string') {
        const cleanImg = entry.image_url.trim();
        if (cleanImg && isSafeUrl(cleanImg)) {
          meta.image_url = cleanImg;
        }
      }
      if (typeof entry.reply_to_id === 'string' && entry.reply_to_id.trim()) {
        meta.reply_to_id = entry.reply_to_id.trim();
      }
      const replyQuote = sanitizeReplyQuote(entry.reply_to);
      if (replyQuote) meta.reply_to = replyQuote;
      const reactions = sanitizeReactionsMap(entry.reactions);
      if (Object.keys(reactions).length > 0) meta.reactions = reactions;
      const readBy = sanitizeReadByMap(entry.read_by);
      if (Object.keys(readBy).length > 0) meta.read_by = readBy;
      out[msgId] = meta;
    }
    return out;
  } catch {
    return {};
  }
}

function parseDeletedMessagesMap(raw: string | undefined): Record<string, string[]> {
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return {};
    const out: Record<string, string[]> = {};
    for (const [msgId, list] of Object.entries(parsed)) {
      if (msgId && Array.isArray(list)) {
        const clean = list.map((u) => String(u)).filter(Boolean);
        if (clean.length > 0) out[msgId] = Array.from(new Set(clean));
      }
    }
    return out;
  } catch {
    return {};
  }
}

function normalizeMessage(
  row: any,
  fallbackDeletedForMap?: Record<string, string[]>,
  chatMetadataMap?: Record<string, ChatMessageMeta>
): MessageRow {
  const id = String(row.id);
  const colDeletedFor = Array.isArray(row?.deleted_for)
    ? row.deleted_for.map((uid: any) => String(uid)).filter(Boolean)
    : [];
  const mapDeletedFor = Array.isArray(fallbackDeletedForMap?.[id])
    ? fallbackDeletedForMap[id].map((uid) => String(uid)).filter(Boolean)
    : [];
  const mergedDeletedFor = Array.from(new Set([...colDeletedFor, ...mapDeletedFor]));

  const meta = chatMetadataMap?.[id];
  const rawText = String(row.text || '');
  const deletedForEveryone =
    row.deleted_for_everyone === true ||
    rawText === REMOVED_MESSAGE_MARKER ||
    meta?.deleted_for_everyone === true;

  const resolvedText = deletedForEveryone
    ? ''
    : meta?.edited_at && typeof meta.edited_text === 'string'
    ? meta.edited_text
    : rawText;

  const rawMetaImage = typeof meta?.image_url === 'string' ? meta.image_url.trim() : '';
  const rawRowImage = typeof row?.image_url === 'string' ? row.image_url.trim() : '';
  const resolvedImage = rawMetaImage || rawRowImage;

  return {
    id,
    sender_id: row.sender_id ? String(row.sender_id) : null,
    receiver_id: row.receiver_id ? String(row.receiver_id) : null,
    product_id: row.product_id ? String(row.product_id) : null,
    order_id: row.order_id ? String(row.order_id) : null,
    text: resolvedText,
    image_url: deletedForEveryone
      ? null
      : resolvedImage && isSafeUrl(resolvedImage)
      ? resolvedImage
      : null,
    created_at: String(row.created_at || new Date().toISOString()),
    deleted_for: mergedDeletedFor,
    deleted_for_everyone: deletedForEveryone,
    edited_at: deletedForEveryone ? null : meta?.edited_at || row.edited_at || null,
    reply_to_id: deletedForEveryone ? null : meta?.reply_to_id || row.reply_to_id || null,
    reply_to: deletedForEveryone ? null : meta?.reply_to || null,
    reactions: deletedForEveryone ? {} : meta?.reactions || {},
    read_by: meta?.read_by || {}
  };
}

export function filterMessagesVisibleToUser(
  messages: MessageRow[],
  userId?: string | null
): MessageRow[] {
  if (!userId) return messages;
  return messages.filter(
    (m) =>
      m.deleted_for_everyone === true ||
      !Array.isArray(m.deleted_for) ||
      !m.deleted_for.includes(userId) ||
      m.sender_id === userId
  );
}

export function filterCountableMessages(
  messages: MessageRow[],
  userId?: string | null
): MessageRow[] {
  if (!userId) return messages;
  return messages.filter(
    (m) =>
      m.deleted_for_everyone === true ||
      !Array.isArray(m.deleted_for) ||
      !m.deleted_for.includes(userId)
  );
}

export async function upsertSiteSetting(client: SupabaseClient, key: string, value: string): Promise<void> {
  const { data: existing, error: selectErr } = await client
    .from('site_settings')
    .select('key')
    .eq('key', key);

  if (selectErr) throw selectErr;

  if (existing && existing.length > 0) {
    const { error } = await client.from('site_settings').update({ value }).eq('key', key);
    if (error) throw error;
  } else {
    const { error } = await client.from('site_settings').insert({ key, value });
    if (error) throw error;
  }
}

export async function ensureWalletRow(client: SupabaseClient, userId: string): Promise<WalletRow> {
  const { data: existing, error: selErr } = await client
    .from('wallet')
    .select('user_id, available_balance, pending_profit')
    .eq('user_id', userId);

  if (selErr) throw selErr;
  if (existing && existing.length > 0) {
    return normalizeWallet(existing[0]);
  }

  const newRow: WalletRow = {
    user_id: userId,
    available_balance: 0,
    pending_profit: 0
  };
  const { error: insErr } = await client.from('wallet').insert(newRow);
  if (insErr) throw insErr;
  return newRow;
}

export async function setWalletRow(
  client: SupabaseClient,
  userId: string,
  available_balance: number,
  pending_profit: number
): Promise<WalletRow> {
  const safeAvail = Math.max(0, Number(available_balance) || 0);
  const safePending = Math.max(0, Number(pending_profit) || 0);
  const { data: existing, error: selErr } = await client
    .from('wallet')
    .select('user_id')
    .eq('user_id', userId);

  if (selErr) throw selErr;

  if (existing && existing.length > 0) {
    const { error } = await client
      .from('wallet')
      .update({ available_balance: safeAvail, pending_profit: safePending })
      .eq('user_id', userId);
    if (error) throw error;
  } else {
    const { error } = await client
      .from('wallet')
      .insert({ user_id: userId, available_balance: safeAvail, pending_profit: safePending });
    if (error) throw error;
  }
  return { user_id: userId, available_balance: safeAvail, pending_profit: safePending };
}

export async function fetchProfileById(client: SupabaseClient, userId: string): Promise<Profile | null> {
  const { data: rows, error } = await client
    .from('profiles')
    .select('*')
    .eq('id', userId);
  if (error) throw error;
  if (!rows || rows.length === 0) return null;
  return normalizeProfile(rows[0]);
}

export async function ensureProfileAndWallet(
  client: SupabaseClient,
  authUser: { id: string; email?: string | null; user_metadata?: Record<string, any> },
  extra?: Partial<Profile>
): Promise<Profile> {
  const email = String(authUser.email || extra?.email || '').trim().toLowerCase();
  const isAdmin = email === ADMIN_EMAIL.toLowerCase();

  const { data: existingRows, error: selErr } = await client
    .from('profiles')
    .select('*')
    .eq('id', authUser.id);

  if (selErr) throw selErr;

  if (existingRows && existingRows.length > 0) {
    const existing = normalizeProfile(existingRows[0]);
    if (isAdmin && (existing.role !== 'admin' || existing.status !== 'approved')) {
      const { error: updErr } = await client
        .from('profiles')
        .update({ role: 'admin', status: 'approved' })
        .eq('id', authUser.id);
      if (updErr) throw updErr;
      existing.role = 'admin';
      existing.status = 'approved';
    }
    await ensureWalletRow(client, authUser.id);
    return existing;
  }

  const meta = authUser.user_metadata || {};
  const newProfile = {
    id: authUser.id,
    email,
    role: isAdmin ? 'admin' : 'seller',
    name: extra?.name || meta.name || (isAdmin ? 'Gift For Happiness Admin' : email.split('@')[0] || 'Seller'),
    phone: extra?.phone || meta.phone || '',
    shop_name: extra?.shop_name || meta.shop_name || '',
    address: extra?.address || meta.address || '',
    payout_method: extra?.payout_method || 'Bkash',
    payout_number: extra?.payout_number || extra?.phone || meta.phone || '',
    status: isAdmin ? 'approved' : 'pending',
    created_at: new Date().toISOString()
  };

  const { error: insErr } = await client.from('profiles').insert(newProfile);
  if (insErr) throw insErr;

  await ensureWalletRow(client, authUser.id);
  const profile = normalizeProfile(newProfile);
  if (!isAdmin) {
    const userReason =
      extra?.is_test === true
        ? 'Created with is_test = true'
        : hasTestMarker(profile.name)
        ? 'Created with TEST in name'
        : hasTestMarker(profile.email)
        ? 'Created with TEST in email'
        : hasTestMarker(profile.phone)
        ? 'Created with TEST in phone'
        : hasTestMarker(profile.shop_name)
        ? 'Created with TEST in shop name'
        : '';
    if (userReason) {
      profile.is_test = true;
      try {
        await registerTestIdInDb(client, 'users', profile.id, userReason);
      } catch {
        // Non-fatal
      }
    }
  }
  return profile;
}

export interface FullAppData {
  profiles: Profile[];
  wallets: WalletRow[];
  products: Product[];
  orders: Order[];
  withdrawals: WithdrawalRequest[];
  messages: MessageRow[];
  siteSettings: SiteSettings;
  siteContent: SiteContent;
  couriers: CourierOption[];
  testDataRegistry: TestDataRegistry;
}

export async function fetchSitePublicConfig(client: SupabaseClient): Promise<{
  siteSettings: SiteSettings;
  siteContent: SiteContent;
  couriers: CourierOption[];
  testDataRegistry: TestDataRegistry;
  deletedMessagesMap: Record<string, string[]>;
  chatMetadataMap: Record<string, ChatMessageMeta>;
  productCostsMap: Record<string, number>;
  geminiApiKey: string;
}> {
  const { data, error } = await client.from('site_settings').select('key, value');
  if (error) throw error;

  const map = new Map<string, string>();
  for (const row of data || []) {
    if (row?.key) map.set(String(row.key), String(row.value ?? ''));
  }

  let siteContent = { ...DEFAULT_SITE_CONTENT };
  const rawContent = map.get('site_content');
  if (rawContent) {
    try {
      const parsed = JSON.parse(rawContent);
      siteContent = {
        ...DEFAULT_SITE_CONTENT,
        ...parsed,
        categories: (() => {
          const cleaned = Array.isArray(parsed.categories)
            ? parsed.categories.map((c: unknown) => String(c || '').trim()).filter(Boolean)
            : [];
          return cleaned.length > 0 ? cleaned : DEFAULT_SITE_CONTENT.categories;
        })(),
        occasions: Array.isArray(parsed.occasions) && parsed.occasions.length > 0 ? parsed.occasions : DEFAULT_SITE_CONTENT.occasions,
        insideDhakaCost: Number(parsed.insideDhakaCost) || DEFAULT_SITE_CONTENT.insideDhakaCost,
        outsideDhakaCost: Number(parsed.outsideDhakaCost) || DEFAULT_SITE_CONTENT.outsideDhakaCost
      };
    } catch {
      // Keep default siteContent
    }
  }

  let couriers = [...DEFAULT_COURIERS];
  const rawCouriers = map.get('couriers');
  if (rawCouriers) {
    try {
      const parsed = JSON.parse(rawCouriers);
      if (Array.isArray(parsed) && parsed.length > 0) {
        couriers = parsed.map((c: any) => {
          const name = String(c.name || 'Courier');
          const lower = name.toLowerCase();
          const isSundarban = lower.includes('sundarban');
          const isRedx = lower.includes('redx');
          return {
            id: String(c.id || generateUuid()),
            name,
            prefix: String(c.prefix || 'TRK-'),
            apiKey: isSundarban ? '' : String(c.apiKey ?? c.clientId ?? c.accessToken ?? ''),
            secretKey: isSundarban || isRedx ? '' : String(c.secretKey ?? c.clientSecret ?? '')
          };
        });
      }
    } catch {
      // Keep default couriers
    }
  }

  const rawLogo = map.get('logo') ?? '';
  const rawHeroBanner = map.get('hero_banner_url') ?? '';
  const siteSettings: SiteSettings = {
    siteName: map.get('site_name') || DEFAULT_SITE_SETTINGS.siteName,
    tagline: map.get('tagline') || DEFAULT_SITE_SETTINGS.tagline,
    siteDescription: (map.get('site_description') ?? '').trim(),
    logoUrl: isSafeUrl(rawLogo) ? rawLogo : '',
    supportPhone: map.get('support_phone') || siteContent.supportPhone || '',
    cloudinaryCloudName: (map.get('cloudinary_cloud_name') ?? '').trim(),
    cloudinaryUploadPreset: (map.get('cloudinary_upload_preset') ?? '').trim(),
    heroBannerUrl: isSafeUrl(rawHeroBanner) ? rawHeroBanner.trim() : '',
    noticeTitle: map.get('notice_title') || '',
    noticeText: map.get('notice_text') || '',
    noticeVisible: map.get('notice_visible') === 'true',
    defaultCourierId: map.get('default_courier_id') || DEFAULT_SITE_SETTINGS.defaultCourierId,
    geminiApiKey: ''
  };

  const testDataRegistry = parseTestDataRegistry(map.get('test_data_registry'));
  const deletedMessagesMap = parseDeletedMessagesMap(map.get(DELETED_MESSAGES_SETTINGS_KEY));
  const chatMetadataMap = parseChatMetadataMap(map.get(CHAT_METADATA_SETTINGS_KEY));
  const productCostsMap = parseProductCostsMap(map.get(PRODUCT_COSTS_SETTINGS_KEY));
  const geminiApiKey = (map.get(GEMINI_API_KEY_SETTINGS_KEY) ?? '').trim();

  return {
    siteSettings,
    siteContent,
    couriers,
    testDataRegistry,
    deletedMessagesMap,
    chatMetadataMap,
    productCostsMap,
    geminiApiKey
  };
}

export async function fetchAllAppData(
  client: SupabaseClient,
  options?: { isAdmin?: boolean; viewerUserId?: string | null }
): Promise<FullAppData> {
  const [
    publicConfig,
    profilesRes,
    walletsRes,
    productsRes,
    ordersRes,
    orderItemsRes,
    withdrawalsRes,
    messagesRes
  ] = await Promise.all([
    fetchSitePublicConfig(client),
    client.from('profiles').select('*').order('created_at', { ascending: false }),
    client.from('wallet').select('*'),
    client.from('products').select('*').order('created_at', { ascending: false }),
    client.from('orders').select('*').order('created_at', { ascending: false }),
    client.from('order_items').select('*'),
    client.from('withdrawals').select('*').order('created_at', { ascending: false }),
    client.from('messages').select('*').order('created_at', { ascending: true })
  ]);

  if (profilesRes.error) throw profilesRes.error;
  if (walletsRes.error) throw walletsRes.error;
  if (productsRes.error) throw productsRes.error;
  if (ordersRes.error) throw ordersRes.error;
  if (orderItemsRes.error) throw orderItemsRes.error;
  if (withdrawalsRes.error) throw withdrawalsRes.error;
  if (messagesRes.error) throw messagesRes.error;

  const testDataRegistry = publicConfig.testDataRegistry;

  const profiles = (profilesRes.data || [])
    .filter((r: any) => r && String(r.role || '').toLowerCase() !== 'buyer')
    .map((r: any) => {
      const p = normalizeProfile(r);
      return { ...p, is_test: isExplicitTestUser(p, testDataRegistry) };
    });

  const viewerProfile = options?.viewerUserId
    ? profiles.find((p) => p.id === options.viewerUserId)
    : undefined;
  const includeAdminOnly =
    options?.isAdmin === true || Boolean(viewerProfile && isAdminProfile(viewerProfile));

  const wallets = (walletsRes.data || []).map(normalizeWallet);
  const products = (productsRes.data || []).map((r: any) => {
    const prod = normalizeProduct(r, publicConfig.productCostsMap, includeAdminOnly);
    return { ...prod, is_test: isExplicitTestProduct(prod, testDataRegistry) };
  });

  const siteSettings: SiteSettings = {
    ...publicConfig.siteSettings,
    geminiApiKey: includeAdminOnly ? publicConfig.geminiApiKey : ''
  };

  const orderItems: OrderItem[] = (orderItemsRes.data || []).map((row: any) => ({
    id: String(row.id),
    order_id: String(row.order_id),
    product_id: row.product_id ? String(row.product_id) : null,
    qty: Math.max(1, Number(row.qty) || 1),
    price: Number(row.price) || 0
  }));

  const orders = (ordersRes.data || []).map((row: any) => {
    const ord = normalizeOrder(row, orderItems);
    return { ...ord, is_test: isExplicitTestOrder(ord, testDataRegistry) };
  });
  const withdrawals = (withdrawalsRes.data || []).map((row: any) => {
    const wdr = normalizeWithdrawal(row);
    return { ...wdr, is_test: isExplicitTestWithdrawal(wdr, testDataRegistry) };
  });
  const messages = (messagesRes.data || []).map((row: any) =>
    normalizeMessage(row, publicConfig.deletedMessagesMap, publicConfig.chatMetadataMap)
  );

  return {
    profiles,
    wallets,
    products,
    orders,
    withdrawals,
    messages,
    siteSettings,
    siteContent: publicConfig.siteContent,
    couriers: publicConfig.couriers,
    testDataRegistry
  };
}

async function persistProductCostSetting(
  client: SupabaseClient,
  productId: string,
  cost: number | null
): Promise<void> {
  const { data: settingRow, error: selErr } = await client
    .from('site_settings')
    .select('value')
    .eq('key', PRODUCT_COSTS_SETTINGS_KEY)
    .maybeSingle();
  if (selErr) throw selErr;
  const map = parseProductCostsMap(settingRow?.value);
  if (cost !== null && cost !== undefined && Number.isFinite(cost)) {
    map[productId] = Math.max(0, Number(cost));
  } else {
    delete map[productId];
  }
  await upsertSiteSetting(client, PRODUCT_COSTS_SETTINGS_KEY, JSON.stringify(map));
}

export async function createProductInDb(
  client: SupabaseClient,
  input: {
    seller_id: string | null;
    title: string;
    category: string;
    condition: string;
    price: number;
    mrp: number;
    cost?: number | null;
    description: string;
    caption: string;
    image_url: string;
    uploaded_image_url?: string;
    drive_link?: string;
    status: string;
    is_test?: boolean;
  }
): Promise<Product> {
  const price = Math.max(0, Number(input.price) || 0);
  const mrp = Math.max(0, Number(input.mrp) || 0);
  const profit = Math.max(0, mrp - price);
  const normalizedCost =
    input.cost !== null && input.cost !== undefined && Number.isFinite(Number(input.cost))
      ? Math.max(0, Number(input.cost))
      : null;
  const storedImageValue =
    input.uploaded_image_url !== undefined || input.drive_link !== undefined
      ? serializeProductImages(input.uploaded_image_url || '', input.drive_link || '')
      : isSafeUrl(input.image_url)
      ? input.image_url.trim()
      : '';
  const row = {
    id: generateUuid(),
    seller_id: input.seller_id || null,
    title: input.title.trim(),
    category: input.category || 'Miniature Bookshelves',
    condition: input.condition || 'Handmade',
    price,
    mrp,
    profit,
    description: input.description || '',
    caption: input.caption || '',
    image_url: storedImageValue,
    status: input.status || 'In Stock',
    created_at: new Date().toISOString()
  };

  let insertErr: any = null;
  if (normalizedCost !== null) {
    const { error: withCostErr } = await client
      .from('products')
      .insert({ ...row, cost: normalizedCost });
    insertErr = withCostErr;
    if (insertErr) {
      const errText = `${insertErr?.message || ''} ${insertErr?.details || ''} ${insertErr?.hint || ''}`.toLowerCase();
      if (
        errText.includes('cost') ||
        String(insertErr?.code || '') === '42703' ||
        String(insertErr?.code || '') === 'PGRST204'
      ) {
        const { error: retryErr } = await client.from('products').insert(row);
        insertErr = retryErr;
      }
    }
  } else {
    const { error } = await client.from('products').insert(row);
    insertErr = error;
  }
  if (insertErr) throw insertErr;

  if (normalizedCost !== null) {
    await persistProductCostSetting(client, row.id, normalizedCost);
  }

  const created = normalizeProduct(
    { ...row, cost: normalizedCost },
    normalizedCost !== null ? { [row.id]: normalizedCost } : undefined,
    true
  );
  const productReason =
    input.is_test === true
      ? 'Created with is_test = true'
      : hasTestMarker(created.title)
      ? 'Created with TEST in title'
      : hasTestMarker(created.description)
      ? 'Created with TEST in description'
      : '';
  if (productReason) {
    created.is_test = true;
    try {
      await registerTestIdInDb(client, 'products', created.id, productReason);
    } catch {
      // Non-fatal
    }
  }
  return created;
}

export async function updateProductInDb(client: SupabaseClient, product: Product): Promise<void> {
  const price = Math.max(0, Number(product.price) || 0);
  const mrp = Math.max(0, Number(product.mrp) || 0);
  const profit = Math.max(0, mrp - price);
  const normalizedCost =
    product.cost !== null && product.cost !== undefined && Number.isFinite(Number(product.cost))
      ? Math.max(0, Number(product.cost))
      : null;
  const storedImageValue =
    product.uploaded_image_url !== undefined || product.drive_link !== undefined
      ? serializeProductImages(product.uploaded_image_url || '', product.drive_link || '')
      : isSafeUrl(product.image_url)
      ? product.image_url.trim()
      : '';
  const baseUpdate = {
    seller_id: product.seller_id || null,
    title: product.title.trim(),
    category: product.category,
    condition: product.condition,
    price,
    mrp,
    profit,
    description: product.description,
    caption: product.caption,
    image_url: storedImageValue,
    status: product.status
  };

  let updErr: any = null;
  const { error: firstErr } = await client
    .from('products')
    .update({ ...baseUpdate, cost: normalizedCost })
    .eq('id', product.id);
  updErr = firstErr;
  if (updErr) {
    const errText = `${updErr?.message || ''} ${updErr?.details || ''} ${updErr?.hint || ''}`.toLowerCase();
    if (
      errText.includes('cost') ||
      String(updErr?.code || '') === '42703' ||
      String(updErr?.code || '') === 'PGRST204'
    ) {
      const { error: retryErr } = await client
        .from('products')
        .update(baseUpdate)
        .eq('id', product.id);
      updErr = retryErr;
    }
  }
  if (updErr) throw updErr;

  if (product.cost !== undefined) {
    await persistProductCostSetting(client, product.id, normalizedCost);
  }
}

export async function deleteProductInDb(
  client: SupabaseClient,
  productId: string,
  options?: { testOnly?: boolean; allowedOrderIds?: string[] }
): Promise<void> {
  if (options?.testOnly) {
    const allowedSet = new Set(options.allowedOrderIds || []);
    const { data: linkedItems, error: linkCheckErr } = await client
      .from('order_items')
      .select('order_id')
      .eq('product_id', productId);
    if (linkCheckErr) throw linkCheckErr;
    const protectedOrderIds = Array.from(
      new Set(
        (linkedItems || [])
          .map((row: any) => String(row.order_id || '').trim())
          .filter((oid) => oid && !allowedSet.has(oid))
      )
    );
    if (protectedOrderIds.length > 0) {
      const codes = protectedOrderIds.map((oid) => shortOrderCode(oid)).join(', ');
      throw new Error(
        `Safety block: cannot delete test product because it is referenced by non-test order(s): ${codes}`
      );
    }
  }

  await client.from('messages').update({ product_id: null }).eq('product_id', productId);
  const { error: itemErr } = await client.from('order_items').delete().eq('product_id', productId);
  if (itemErr) throw itemErr;

  const { error } = await client.from('products').delete().eq('id', productId);
  if (error) throw error;

  const { data: check } = await client.from('products').select('id').eq('id', productId).maybeSingle();
  if (check) {
    throw new Error('Product could not be permanently deleted (permission denied or still referenced).');
  }

  await persistProductCostSetting(client, productId, null).catch(() => {});
}

export async function createOrderWithItemsInDb(
  client: SupabaseClient,
  input: {
    buyer_id: string | null;
    items: Array<{
      product: Product;
      qty: number;
      sellingPrice: number;
    }>;
    deliveryCharge: number;
    advancePaid: number;
    courier: string;
    trackingId: string;
    customerName: string;
    customerPhone: string;
    customerAddress: string;
    giftNote?: string;
    status?: OrderStatus;
    profitOwnerId?: string | null;
    is_test?: boolean;
  }
): Promise<Order> {
  if (!input.items || input.items.length === 0) {
    throw new Error('Select at least one product to create an order.');
  }

  const normalizedItems = input.items.map((item) => {
    const qty = Math.max(1, Number(item.qty) || 1);
    const rawSellingPrice = Number(item.sellingPrice);
    const sellingPrice = Math.max(
      0,
      item.sellingPrice !== undefined &&
        item.sellingPrice !== null &&
        Number.isFinite(rawSellingPrice)
        ? rawSellingPrice
        : Number(item.product.mrp) || 0
    );
    return {
      product: item.product,
      qty,
      sellingPrice
    };
  });

  const subtotal = normalizedItems.reduce((sum, item) => sum + item.sellingPrice * item.qty, 0);
  const delivery_charge = Math.max(0, Number(input.deliveryCharge) || 0);
  const advancePaid = Math.max(0, Number(input.advancePaid) || 0);
  const total = Math.max(0, subtotal + delivery_charge - advancePaid);
  const status: OrderStatus = input.status || 'Order Received';
  const orderId = generateUuid();
  const createdAt = new Date().toISOString();
  const formattedAddress = formatOrderAddress(
    input.customerName,
    input.customerPhone,
    input.customerAddress,
    input.giftNote
  );
  const paymentMethod = formatPaymentMethod(advancePaid);

  const orderRow = {
    id: orderId,
    buyer_id: input.buyer_id || null,
    total,
    subtotal,
    delivery_charge,
    courier: input.courier,
    tracking_id: input.trackingId.trim(),
    status,
    payment_method: paymentMethod,
    address: formattedAddress,
    created_at: createdAt
  };

  const { error: orderErr } = await client.from('orders').insert(orderRow);
  if (orderErr) throw orderErr;

  const itemRows: OrderItem[] = normalizedItems.map((item) => ({
    id: generateUuid(),
    order_id: orderId,
    product_id: item.product.id,
    qty: item.qty,
    price: item.sellingPrice
  }));

  const { error: itemErr } = await client.from('order_items').insert(itemRows);
  if (itemErr) {
    // Clean up orphaned order header if item insert failed
    await client.from('orders').delete().eq('id', orderId);
    throw itemErr;
  }

  // Update seller wallet pending_profit (or available_balance if created directly as Delivered)
  const orderProfit = normalizedItems.reduce(
    (sum, item) => sum + Math.max(0, (item.sellingPrice - Number(item.product.price || 0)) * item.qty),
    0
  );
  const firstProductSellerId = normalizedItems.find((item) => item.product.seller_id)?.product.seller_id || null;
  const ownerId = input.profitOwnerId || input.buyer_id || firstProductSellerId;
  if (ownerId && orderProfit > 0 && status !== 'Cancelled' && status !== 'Returned') {
    const currentWallet = await ensureWalletRow(client, ownerId);
    if (status === 'Delivered') {
      await setWalletRow(client, ownerId, currentWallet.available_balance + orderProfit, currentWallet.pending_profit);
    } else {
      await setWalletRow(client, ownerId, currentWallet.available_balance, currentWallet.pending_profit + orderProfit);
    }
  }

  const createdOrder = normalizeOrder(orderRow, itemRows);
  // Explicit creation-time test flagging ONLY (never inspects tracking_id or courier)
  const orderReason =
    input.is_test === true
      ? 'Created with is_test = true'
      : hasTestMarker(createdOrder.customerName)
      ? 'Created with TEST in customer name'
      : hasTestMarker(createdOrder.customerPhone)
      ? 'Created with TEST in customer phone'
      : hasTestMarker(createdOrder.giftNote)
      ? 'Created with TEST in note'
      : '';
  if (orderReason) {
    createdOrder.is_test = true;
    try {
      await registerTestIdInDb(client, 'orders', createdOrder.id, orderReason);
    } catch {
      // Non-fatal
    }
  }
  return createdOrder;
}

export async function createOrderWithItemInDb(
  client: SupabaseClient,
  input: {
    buyer_id: string | null;
    product: Product;
    qty: number;
    sellingPrice: number;
    deliveryCharge: number;
    advancePaid: number;
    courier: string;
    trackingId: string;
    customerName: string;
    customerPhone: string;
    customerAddress: string;
    giftNote?: string;
    status?: OrderStatus;
    profitOwnerId?: string | null;
    is_test?: boolean;
  }
): Promise<Order> {
  return createOrderWithItemsInDb(client, {
    buyer_id: input.buyer_id,
    items: [
      {
        product: input.product,
        qty: input.qty,
        sellingPrice: input.sellingPrice
      }
    ],
    deliveryCharge: input.deliveryCharge,
    advancePaid: input.advancePaid,
    courier: input.courier,
    trackingId: input.trackingId,
    customerName: input.customerName,
    customerPhone: input.customerPhone,
    customerAddress: input.customerAddress,
    giftNote: input.giftNote,
    status: input.status,
    profitOwnerId: input.profitOwnerId,
    is_test: input.is_test
  });
}

export async function createAdminPersonalOrderInDb(
  client: SupabaseClient,
  input: {
    items: AdminPersonalItem[];
    sellerCost: number;
    sellingPrice: number;
    deliveryCharge: number;
    deliveryZone?: 'inside' | 'outside' | 'free';
    advancePaid: number;
    courier: string;
    trackingId?: string;
    customerName: string;
    customerPhone: string;
    customerAddress: string;
    giftNote?: string;
    status?: OrderStatus;
    is_test?: boolean;
  }
): Promise<Order> {
  const cleanItems: AdminPersonalItem[] = (input.items || [])
    .map((it) => ({
      name: String(it.name || '').trim(),
      qty: Math.max(1, Number(it.qty) || 1)
    }))
    .filter((it) => Boolean(it.name));
  if (cleanItems.length === 0) {
    throw new Error('Enter at least one item name and quantity.');
  }

  const sellerCost = Math.max(0, Number(input.sellerCost) || 0);
  const sellingPrice = Math.max(0, Number(input.sellingPrice) || 0);
  const subtotal = sellingPrice;
  const delivery_charge = Math.max(0, Number(input.deliveryCharge) || 0);
  const advancePaid = Math.max(0, Number(input.advancePaid) || 0);
  const total = Math.max(0, subtotal + delivery_charge - advancePaid);
  const status: OrderStatus = input.status || 'Order Received';
  const orderId = generateUuid();
  const createdAt = new Date().toISOString();

  const adminMeta: AdminPersonalOrderMeta = {
    items: cleanItems,
    sellerCost,
    sellingPrice,
    deliveryZone: input.deliveryZone
  };

  const formattedAddress = formatOrderAddress(
    input.customerName,
    input.customerPhone,
    input.customerAddress,
    input.giftNote,
    undefined,
    adminMeta
  );
  const paymentMethod = formatPaymentMethod(advancePaid);

  const baseRow = {
    id: orderId,
    buyer_id: null,
    total,
    subtotal,
    delivery_charge,
    courier: (input.courier || 'Steadfast').trim() || 'Steadfast',
    tracking_id: String(input.trackingId || '').trim(),
    status,
    payment_method: paymentMethod,
    address: formattedAddress,
    created_at: createdAt
  };

  // Write is_admin_personal: true if column exists; gracefully fall back if SQL migration hasn't run yet
  let insertErr: any = null;
  const { error: firstErr } = await client
    .from('orders')
    .insert({ ...baseRow, is_admin_personal: true });
  insertErr = firstErr;
  if (insertErr) {
    const errText = `${insertErr?.message || ''} ${insertErr?.details || ''} ${insertErr?.hint || ''}`.toLowerCase();
    if (errText.includes('is_admin_personal') || String(insertErr?.code || '') === 'PGRST204') {
      const { error: retryErr } = await client.from('orders').insert(baseRow);
      insertErr = retryErr;
    }
  }
  if (insertErr) throw insertErr;

  // Admin personal orders NEVER touch any seller wallet
  const createdOrder = normalizeOrder({ ...baseRow, is_admin_personal: true }, []);
  const orderReason =
    input.is_test === true
      ? 'Created with is_test = true'
      : hasTestMarker(createdOrder.customerName)
      ? 'Created with TEST in customer name'
      : hasTestMarker(createdOrder.customerPhone)
      ? 'Created with TEST in customer phone'
      : hasTestMarker(createdOrder.giftNote)
      ? 'Created with TEST in note'
      : '';
  if (orderReason) {
    createdOrder.is_test = true;
    try {
      await registerTestIdInDb(client, 'orders', createdOrder.id, orderReason);
    } catch {
      // Non-fatal
    }
  }
  return createdOrder;
}

function walletBucketForStatus(status: OrderStatus): 'available' | 'pending' | 'none' {
  if (status === 'Delivered') return 'available';
  if (status === 'Cancelled' || status === 'Returned') return 'none';
  return 'pending';
}

export async function updateOrderWithWalletSync(
  client: SupabaseClient,
  previousOrder: Order,
  updatedOrder: Order,
  products: Product[],
  profiles: Profile[]
): Promise<void> {
  const subtotal = Math.max(0, Number(updatedOrder.subtotal) || 0);
  const delivery_charge = Math.max(0, Number(updatedOrder.delivery_charge) || 0);
  const advancePaid = Math.max(0, Number(updatedOrder.advancePaid) || 0);
  const total = Math.max(0, subtotal + delivery_charge - advancePaid);
  const nextAdminMeta: AdminPersonalOrderMeta | null = isAdminPersonalOrder(updatedOrder)
    ? {
        items: updatedOrder.adminPersonalMeta?.items || previousOrder.adminPersonalMeta?.items || [],
        sellerCost: Math.max(
          0,
          Number(updatedOrder.adminPersonalMeta?.sellerCost ?? previousOrder.adminPersonalMeta?.sellerCost ?? 0) || 0
        ),
        sellingPrice: subtotal,
        deliveryZone:
          updatedOrder.adminPersonalMeta?.deliveryZone ?? previousOrder.adminPersonalMeta?.deliveryZone
      }
    : null;
  const formattedAddress = formatOrderAddress(
    updatedOrder.customerName,
    updatedOrder.customerPhone,
    updatedOrder.customerAddress,
    updatedOrder.giftNote,
    updatedOrder.riderPhone,
    nextAdminMeta
  );
  const payment_method = formatPaymentMethod(advancePaid);

  const { error: ordErr } = await client
    .from('orders')
    .update({
      subtotal,
      delivery_charge,
      total,
      courier: updatedOrder.courier,
      tracking_id: updatedOrder.tracking_id.trim(),
      status: updatedOrder.status,
      payment_method,
      address: formattedAddress
    })
    .eq('id', updatedOrder.id);

  if (ordErr) throw ordErr;

  // Keep order_items qty and prices in sync when item quantities, prices, or subtotal were edited
  const itemsChangedDirectly = updatedOrder.items.some((item) => {
    const prev = previousOrder.items.find((p) => p.id === item.id);
    return (
      prev &&
      (Number(prev.price) !== Number(item.price) ||
        Math.max(1, Number(prev.qty) || 1) !== Math.max(1, Number(item.qty) || 1))
    );
  });

  if (itemsChangedDirectly) {
    const nextItems: OrderItem[] = [];
    for (const item of updatedOrder.items) {
      const prev = previousOrder.items.find((p) => p.id === item.id);
      const nextPrice = Math.max(0, Number(item.price) || 0);
      const nextQty = Math.max(1, Number(item.qty) || 1);
      if (
        !prev ||
        Number(prev.price) !== nextPrice ||
        Math.max(1, Number(prev.qty) || 1) !== nextQty
      ) {
        const { error: itemUpdErr } = await client
          .from('order_items')
          .update({ price: nextPrice, qty: nextQty })
          .eq('id', item.id);
        if (itemUpdErr) throw itemUpdErr;
      }
      nextItems.push({ ...item, price: nextPrice, qty: nextQty });
    }
    updatedOrder = { ...updatedOrder, items: nextItems };
  } else if (updatedOrder.items.length === 1) {
    const singleItem = updatedOrder.items[0];
    const nextQty = Math.max(1, Number(singleItem.qty) || 1);
    const newUnitPrice = Math.max(0, Math.round(subtotal / nextQty));
    if (Number(singleItem.price) !== newUnitPrice || Math.max(1, Number(singleItem.qty) || 1) !== nextQty) {
      const { error: itemUpdErr } = await client
        .from('order_items')
        .update({ price: newUnitPrice, qty: nextQty })
        .eq('id', singleItem.id);
      if (itemUpdErr) throw itemUpdErr;
      updatedOrder = {
        ...updatedOrder,
        items: [{ ...singleItem, price: newUnitPrice, qty: nextQty }]
      };
    }
  } else if (updatedOrder.items.length > 1 && subtotal !== previousOrder.subtotal) {
    const oldSum = updatedOrder.items.reduce(
      (sum, it) => sum + Math.max(0, Number(it.price) || 0) * Math.max(1, Number(it.qty) || 1),
      0
    );
    const scale = oldSum > 0 ? subtotal / oldSum : 1;
    const nextItems: OrderItem[] = updatedOrder.items.map((item) => ({
      ...item,
      qty: Math.max(1, Number(item.qty) || 1),
      price:
        oldSum > 0
          ? Math.max(0, Math.round((Number(item.price) || 0) * scale))
          : Math.max(0, Math.round(subtotal / Math.max(1, updatedOrder.items.reduce((q, x) => q + Math.max(1, Number(x.qty) || 1), 0))))
    }));
    for (const item of nextItems) {
      const { error: itemUpdErr } = await client
        .from('order_items')
        .update({ price: item.price, qty: item.qty })
        .eq('id', item.id);
      if (itemUpdErr) throw itemUpdErr;
    }
    updatedOrder = { ...updatedOrder, items: nextItems };
  }

  // Reconcile seller wallet if status or profit changed
  const ownerId = getOrderProfitOwnerId(previousOrder, products, profiles);
  if (ownerId) {
    const prevProfit = computeOrderProfit(previousOrder, products);
    const nextProfit = computeOrderProfit(updatedOrder, products);
    const prevBucket = walletBucketForStatus(previousOrder.status);
    const nextBucket = walletBucketForStatus(updatedOrder.status);

    if (prevBucket !== nextBucket || prevProfit !== nextProfit) {
      const currentWallet = await ensureWalletRow(client, ownerId);
      let avail = currentWallet.available_balance;
      let pend = currentWallet.pending_profit;

      if (prevBucket === 'available') avail = Math.max(0, avail - prevProfit);
      if (prevBucket === 'pending') pend = Math.max(0, pend - prevProfit);

      if (nextBucket === 'available') avail += nextProfit;
      if (nextBucket === 'pending') pend += nextProfit;

      await setWalletRow(client, ownerId, avail, pend);
    }
  }
}

/**
 * Persists a confirmed courier booking onto the order row in Supabase and verifies
 * that the saved row contains the exact courier name, tracking_id, and status.
 * NEVER touches is_test or test_data_registry.
 */
export async function persistOrderCourierBookingInDb(
  client: SupabaseClient,
  previousOrder: Order,
  updatedOrder: Order,
  products: Product[],
  profiles: Profile[]
): Promise<{ courier: string; tracking_id: string; status: OrderStatus }> {
  const courier = (updatedOrder.courier || 'Steadfast').trim() || 'Steadfast';
  const trackingId = String(updatedOrder.tracking_id || '').trim();
  const status: OrderStatus = updatedOrder.status || 'Courier Booking';
  if (!trackingId) {
    throw new Error('Cannot save courier booking without a confirmed consignment/tracking ID.');
  }

  let primaryError: any = null;
  try {
    await updateOrderWithWalletSync(
      client,
      previousOrder,
      { ...updatedOrder, courier, tracking_id: trackingId, status },
      products,
      profiles
    );
  } catch (err) {
    primaryError = err;
    const { error: fallbackErr } = await client
      .from('orders')
      .update({
        courier,
        tracking_id: trackingId,
        status
      })
      .eq('id', updatedOrder.id);
    if (fallbackErr) {
      throw fallbackErr;
    }
  }

  // Verify the booking persisted in Supabase
  const { data: verified, error: verifyErr } = await client
    .from('orders')
    .select('id, courier, tracking_id, status')
    .eq('id', updatedOrder.id)
    .maybeSingle();

  if (verifyErr) throw verifyErr;
  if (!verified || String(verified.tracking_id || '').trim() !== trackingId) {
    throw new Error(
      primaryError?.message ||
        'Courier booking was created with Steadfast, but saving the consignment ID to Supabase failed.'
    );
  }

  return {
    courier: String(verified.courier || courier),
    tracking_id: String(verified.tracking_id || trackingId).trim(),
    status: (verified.status || status) as OrderStatus
  };
}

export async function deleteOrderInDb(
  client: SupabaseClient,
  order: Order,
  products: Product[],
  profiles: Profile[]
): Promise<void> {
  const ownerId = getOrderProfitOwnerId(order, products, profiles);
  const profit = computeOrderProfit(order, products);
  const bucket = walletBucketForStatus(order.status);

  await client.from('messages').update({ order_id: null }).eq('order_id', order.id);
  const { error: itemErr } = await client.from('order_items').delete().eq('order_id', order.id);
  if (itemErr) throw itemErr;

  const { error } = await client.from('orders').delete().eq('id', order.id);
  if (error) throw error;

  const { data: check } = await client.from('orders').select('id').eq('id', order.id).maybeSingle();
  if (check) {
    throw new Error('Order could not be permanently deleted (permission denied or still referenced).');
  }

  if (ownerId && profit > 0 && bucket !== 'none') {
    const currentWallet = await ensureWalletRow(client, ownerId);
    const nextAvail = bucket === 'available' ? Math.max(0, currentWallet.available_balance - profit) : currentWallet.available_balance;
    const nextPend = bucket === 'pending' ? Math.max(0, currentWallet.pending_profit - profit) : currentWallet.pending_profit;
    await setWalletRow(client, ownerId, nextAvail, nextPend);
  }
}

export const MIN_WITHDRAWAL_AMOUNT = 500;

export async function createWithdrawalInDb(
  client: SupabaseClient,
  input: {
    user_id: string;
    method: 'bKash' | 'Bkash' | 'Nagad';
    number: string;
    amount: number;
    is_test?: boolean;
  }
): Promise<WithdrawalRequest> {
  const cleanAmount = Math.max(0, Number(input.amount) || 0);
  if (cleanAmount < MIN_WITHDRAWAL_AMOUNT) {
    throw new Error(`Minimum withdrawal is ৳${MIN_WITHDRAWAL_AMOUNT}.`);
  }
  const row = {
    id: generateUuid(),
    user_id: input.user_id,
    method: input.method,
    number: input.number.trim(),
    amount: cleanAmount,
    status: 'Pending',
    created_at: new Date().toISOString()
  };

  const { error } = await client.from('withdrawals').insert(row);
  if (error) throw error;
  const createdWdr = normalizeWithdrawal(row);
  const wdrReason =
    input.is_test === true
      ? 'Created with is_test = true'
      : hasTestMarker(createdWdr.number)
      ? 'Created with TEST in payout number'
      : '';
  if (wdrReason) {
    createdWdr.is_test = true;
    try {
      await registerTestIdInDb(client, 'withdrawals', createdWdr.id, wdrReason);
    } catch {
      // Non-fatal
    }
  }
  return createdWdr;
}

export async function approveWithdrawalAtomic(
  client: SupabaseClient,
  wdr: WithdrawalRequest
): Promise<boolean> {
  const { data: updatedRows, error } = await client
    .from('withdrawals')
    .update({ status: 'Approved' })
    .eq('id', wdr.id)
    .eq('status', 'Pending')
    .select('id');

  if (error) throw error;
  if (!updatedRows || updatedRows.length === 0) {
    return false; // Already processed — never double-deduct
  }

  if (wdr.user_id) {
    const currentWallet = await ensureWalletRow(client, wdr.user_id);
    const nextAvail = Math.max(0, currentWallet.available_balance - (Number(wdr.amount) || 0));
    await setWalletRow(client, wdr.user_id, nextAvail, currentWallet.pending_profit);
  }
  return true;
}

export async function rejectWithdrawalInDb(client: SupabaseClient, wdrId: string): Promise<void> {
  const { error } = await client
    .from('withdrawals')
    .update({ status: 'Rejected' })
    .eq('id', wdrId)
    .eq('status', 'Pending');
  if (error) throw error;
}

export async function updateWithdrawalInDb(
  client: SupabaseClient,
  prevWdr: WithdrawalRequest,
  nextWdr: WithdrawalRequest
): Promise<void> {
  const { error } = await client
    .from('withdrawals')
    .update({
      method: nextWdr.method,
      number: nextWdr.number.trim(),
      amount: Math.max(0, Number(nextWdr.amount) || 0),
      status: nextWdr.status
    })
    .eq('id', nextWdr.id);
  if (error) throw error;

  // Reconcile wallet if approval state or approved amount changed
  if (prevWdr.user_id) {
    const prevDeducted = prevWdr.status === 'Approved' ? Number(prevWdr.amount) || 0 : 0;
    const nextDeducted = nextWdr.status === 'Approved' ? Number(nextWdr.amount) || 0 : 0;
    const diff = nextDeducted - prevDeducted;
    if (diff !== 0) {
      const currentWallet = await ensureWalletRow(client, prevWdr.user_id);
      await setWalletRow(
        client,
        prevWdr.user_id,
        Math.max(0, currentWallet.available_balance - diff),
        currentWallet.pending_profit
      );
    }
  }
}

export async function deleteWithdrawalInDb(client: SupabaseClient, withdrawalId: string): Promise<void> {
  const { error } = await client.from('withdrawals').delete().eq('id', withdrawalId);
  if (error) throw error;

  const { data: check } = await client
    .from('withdrawals')
    .select('id')
    .eq('id', withdrawalId)
    .maybeSingle();
  if (check) {
    throw new Error('Withdrawal record could not be permanently deleted (permission denied).');
  }
}

export async function deleteUserInDb(
  client: SupabaseClient,
  userId: string,
  options?: { testOnly?: boolean; allowedOrderIds?: string[]; allowedWithdrawalIds?: string[] }
): Promise<void> {
  // 0. Hard safety guard: NEVER allow deleting an admin account
  const { data: targetProfile, error: profCheckErr } = await client
    .from('profiles')
    .select('id, email, role, name')
    .eq('id', userId)
    .maybeSingle();
  if (profCheckErr) throw profCheckErr;
  if (
    targetProfile &&
    (String(targetProfile.role || '').toLowerCase() === 'admin' ||
      String(targetProfile.email || '').trim().toLowerCase() === ADMIN_EMAIL.toLowerCase())
  ) {
    throw new Error('Safety block: admin accounts cannot be deleted.');
  }

  // Fetch orders and withdrawals belonging to this user first
  const { data: userOrders, error: fetchOrdersErr } = await client
    .from('orders')
    .select('id')
    .eq('buyer_id', userId);
  if (fetchOrdersErr) throw fetchOrdersErr;

  const { data: userWithdrawals, error: fetchWdrErr } = await client
    .from('withdrawals')
    .select('id')
    .eq('user_id', userId);
  if (fetchWdrErr) throw fetchWdrErr;

  const orderIds = (userOrders || []).map((row: any) => String(row.id)).filter(Boolean);
  const withdrawalIds = (userWithdrawals || []).map((row: any) => String(row.id)).filter(Boolean);

  // In testOnly mode, NEVER cascade-delete any non-test order or non-test withdrawal!
  if (options?.testOnly) {
    const allowedOrderSet = new Set(options.allowedOrderIds || []);
    const allowedWdrSet = new Set(options.allowedWithdrawalIds || []);
    const protectedOrders = orderIds.filter((oid) => !allowedOrderSet.has(oid));
    const protectedWithdrawals = withdrawalIds.filter((wid) => !allowedWdrSet.has(wid));
    if (protectedOrders.length > 0 || protectedWithdrawals.length > 0) {
      const parts: string[] = [];
      if (protectedOrders.length > 0) {
        parts.push(
          `${protectedOrders.length} non-test order(s): ${protectedOrders.map((oid) => shortOrderCode(oid)).join(', ')}`
        );
      }
      if (protectedWithdrawals.length > 0) {
        parts.push(
          `${protectedWithdrawals.length} non-test withdrawal(s): ${protectedWithdrawals.map((wid) => shortWithdrawalCode(wid)).join(', ')}`
        );
      }
      throw new Error(
        `Safety block: cannot delete test user "${targetProfile?.name || userId}" because they own ${parts.join(' and ')}.`
      );
    }
  }

  // 1. Delete messages sent or received by this user (and prune their chat metadata)
  const { data: userMessages } = await client
    .from('messages')
    .select('id')
    .or(`sender_id.eq.${userId},receiver_id.eq.${userId}`);
  const userMessageIds = (userMessages || []).map((row: any) => String(row.id || '')).filter(Boolean);
  const { error: sentMsgErr } = await client.from('messages').delete().eq('sender_id', userId);
  if (sentMsgErr) throw sentMsgErr;
  const { error: recvMsgErr } = await client.from('messages').delete().eq('receiver_id', userId);
  if (recvMsgErr) throw recvMsgErr;
  if (userMessageIds.length > 0) {
    await pruneChatMetadataInDb(client, userMessageIds).catch(() => {});
  }

  // 2. Delete orders placed by this user (already safety-checked in testOnly mode)
  if (orderIds.length > 0) {
    await client.from('messages').update({ order_id: null }).in('order_id', orderIds);
    const { error: itemsErr } = await client.from('order_items').delete().in('order_id', orderIds);
    if (itemsErr) throw itemsErr;
    const { error: ordersErr } = await client.from('orders').delete().in('id', orderIds);
    if (ordersErr) throw ordersErr;
  }

  // 3. Unassign any catalog products referencing this user so products stay intact and FK does not block deletion
  const { error: prodErr } = await client
    .from('products')
    .update({ seller_id: null })
    .eq('seller_id', userId);
  if (prodErr) throw prodErr;

  // 4. Delete this user's withdrawal history (already safety-checked in testOnly mode)
  if (withdrawalIds.length > 0) {
    const { error: wdrErr } = await client.from('withdrawals').delete().in('id', withdrawalIds);
    if (wdrErr) throw wdrErr;
  }

  // 5. Delete this user's wallet row
  const { error: walletErr } = await client.from('wallet').delete().eq('user_id', userId);
  if (walletErr) throw walletErr;

  // 6. Permanently delete the user profile row
  const { error: profileErr } = await client.from('profiles').delete().eq('id', userId);
  if (profileErr) throw profileErr;

  const { data: check } = await client.from('profiles').select('id').eq('id', userId).maybeSingle();
  if (check) {
    throw new Error('User profile could not be permanently deleted (permission denied or still referenced).');
  }
}

export async function updateProfileInDb(
  client: SupabaseClient,
  profileId: string,
  updates: Partial<Pick<Profile, 'name' | 'phone' | 'shop_name' | 'address' | 'payout_method' | 'payout_number' | 'status' | 'role'>>
): Promise<void> {
  const { error } = await client.from('profiles').update(updates).eq('id', profileId);
  if (error) throw error;
}

async function loadChatMetadataMap(client: SupabaseClient): Promise<Record<string, ChatMessageMeta>> {
  const { data: settingRow, error } = await client
    .from('site_settings')
    .select('value')
    .eq('key', CHAT_METADATA_SETTINGS_KEY)
    .maybeSingle();
  if (error) throw error;
  return parseChatMetadataMap(settingRow?.value);
}

async function saveChatMetadataMap(
  client: SupabaseClient,
  map: Record<string, ChatMessageMeta>
): Promise<void> {
  await upsertSiteSetting(client, CHAT_METADATA_SETTINGS_KEY, JSON.stringify(map));
}

async function pruneChatMetadataInDb(
  client: SupabaseClient,
  messageIds: string[]
): Promise<void> {
  const idSet = new Set(messageIds.filter(Boolean));
  if (idSet.size === 0) return;

  const metaMap = await loadChatMetadataMap(client).catch(() => ({} as Record<string, ChatMessageMeta>));
  let metaChanged = false;
  for (const id of idSet) {
    if (Object.prototype.hasOwnProperty.call(metaMap, id)) {
      delete metaMap[id];
      metaChanged = true;
    }
  }
  if (metaChanged) {
    await saveChatMetadataMap(client, metaMap).catch(() => {});
  }

  const { data: delRow } = await client
    .from('site_settings')
    .select('value')
    .eq('key', DELETED_MESSAGES_SETTINGS_KEY)
    .maybeSingle();
  const delMap = parseDeletedMessagesMap(delRow?.value);
  let delChanged = false;
  for (const id of idSet) {
    if (Object.prototype.hasOwnProperty.call(delMap, id)) {
      delete delMap[id];
      delChanged = true;
    }
  }
  if (delChanged) {
    await upsertSiteSetting(client, DELETED_MESSAGES_SETTINGS_KEY, JSON.stringify(delMap)).catch(() => {});
  }
}

export async function sendMessageInDb(
  client: SupabaseClient,
  input: {
    sender_id: string;
    receiver_id: string | null;
    product_id?: string | null;
    order_id?: string | null;
    text?: string;
    image_url?: string | null;
    reply_to?: MessageReplyQuote | null;
  }
): Promise<MessageRow> {
  const trimmedText = String(input.text || '').trim();
  const rawImageUrl = String(input.image_url || '').trim();
  const validImageUrl = rawImageUrl && isSafeUrl(rawImageUrl) ? rawImageUrl : '';
  if (!trimmedText && !validImageUrl) {
    throw new Error('Enter a message or attach a photo before sending.');
  }

  const row = {
    id: generateUuid(),
    sender_id: input.sender_id,
    receiver_id: input.receiver_id || null,
    product_id: input.product_id || null,
    order_id: input.order_id || null,
    text: trimmedText,
    created_at: new Date().toISOString()
  };

  const { error } = await client.from('messages').insert(row);
  if (error) throw error;

  let metaMap: Record<string, ChatMessageMeta> | undefined;
  if (input.reply_to?.id || validImageUrl) {
    const map = await loadChatMetadataMap(client);
    const metaEntry: ChatMessageMeta = {};
    if (validImageUrl) {
      metaEntry.image_url = validImageUrl;
    }
    if (input.reply_to?.id) {
      const rawQuoteImage = typeof input.reply_to.image_url === 'string' ? input.reply_to.image_url.trim() : '';
      metaEntry.reply_to_id = input.reply_to.id;
      metaEntry.reply_to = {
        id: input.reply_to.id,
        sender_id: input.reply_to.sender_id,
        sender_name: input.reply_to.sender_name,
        text: String(input.reply_to.text || '').slice(0, 180),
        image_url: rawQuoteImage && isSafeUrl(rawQuoteImage) ? rawQuoteImage : null,
        deleted_for_everyone: input.reply_to.deleted_for_everyone === true
      };
    }
    map[row.id] = metaEntry;
    await saveChatMetadataMap(client, map);
    metaMap = map;
  }

  return normalizeMessage(row, undefined, metaMap);
}

export async function editMessageInDb(
  client: SupabaseClient,
  message: Pick<MessageRow, 'id' | 'sender_id' | 'deleted_for_everyone'>,
  currentUserId: string,
  nextText: string
): Promise<{ text: string; edited_at: string }> {
  if (!currentUserId) {
    throw new Error('Sign in required to edit a message.');
  }
  if (!message.sender_id || message.sender_id !== currentUserId) {
    throw new Error('You can only edit your own messages.');
  }
  if (message.deleted_for_everyone) {
    throw new Error('Removed messages cannot be edited.');
  }
  const trimmed = nextText.trim();
  if (!trimmed) {
    throw new Error('Message cannot be empty.');
  }

  const editedAt = new Date().toISOString();
  // Best-effort update on messages.text (continues to chat_metadata_map even if RLS blocks direct UPDATE)
  await client.from('messages').update({ text: trimmed }).eq('id', message.id);

  const map = await loadChatMetadataMap(client);
  map[message.id] = {
    ...(map[message.id] || {}),
    edited_text: trimmed,
    edited_at: editedAt
  };
  await saveChatMetadataMap(client, map);
  return { text: trimmed, edited_at: editedAt };
}

export async function toggleMessageReactionInDb(
  client: SupabaseClient,
  messageId: string,
  currentUserId: string,
  emoji: string
): Promise<Record<string, string[]>> {
  if (!currentUserId) {
    throw new Error('Sign in required to react to a message.');
  }
  const cleanEmoji = String(emoji || '').trim();
  if (!cleanEmoji) return {};

  const map = await loadChatMetadataMap(client);
  const entry = map[messageId] || {};
  if (entry.deleted_for_everyone) return {};

  const reactions = sanitizeReactionsMap(entry.reactions);
  const alreadyHasThisEmoji = (reactions[cleanEmoji] || []).includes(currentUserId);

  // Like Messenger, each user holds at most one reaction per message
  for (const key of Object.keys(reactions)) {
    const filtered = reactions[key].filter((uid) => uid !== currentUserId);
    if (filtered.length > 0) reactions[key] = filtered;
    else delete reactions[key];
  }
  if (!alreadyHasThisEmoji) {
    reactions[cleanEmoji] = [...(reactions[cleanEmoji] || []), currentUserId];
  }

  map[messageId] = {
    ...entry,
    reactions
  };
  await saveChatMetadataMap(client, map);
  return reactions;
}

export async function markMessagesSeenInDb(
  client: SupabaseClient,
  messageIds: string[],
  currentUserId: string
): Promise<Record<string, string>> {
  if (!currentUserId || !messageIds || messageIds.length === 0) return {};
  const uniqueIds = Array.from(new Set(messageIds.map((id) => String(id || '').trim()).filter(Boolean)));
  if (uniqueIds.length === 0) return {};

  const map = await loadChatMetadataMap(client);
  const nowIso = new Date().toISOString();
  const updated: Record<string, string> = {};
  let changed = false;

  for (const id of uniqueIds) {
    const entry = map[id] || {};
    if (entry.deleted_for_everyone) continue;
    const readBy = sanitizeReadByMap(entry.read_by);
    if (!readBy[currentUserId]) {
      readBy[currentUserId] = nowIso;
      map[id] = { ...entry, read_by: readBy };
      updated[id] = nowIso;
      changed = true;
    }
  }

  if (changed) {
    await saveChatMetadataMap(client, map);
  }
  return updated;
}

export async function deleteMessageForMeInDb(
  client: SupabaseClient,
  message: Pick<MessageRow, 'id' | 'sender_id' | 'deleted_for'>,
  currentUserId: string
): Promise<string[]> {
  if (!currentUserId) {
    throw new Error('Sign in required to delete a message.');
  }
  if (!message.sender_id || message.sender_id !== currentUserId) {
    throw new Error('You can only delete your own messages.');
  }

  // Primary path: update messages.deleted_for column if present in Supabase
  const { data: existingRow, error: selErr } = await client
    .from('messages')
    .select('id, deleted_for')
    .eq('id', message.id)
    .maybeSingle();

  const selErrText = `${selErr?.message || ''} ${selErr?.details || ''} ${selErr?.hint || ''}`.toLowerCase();
  const selMissingCol =
    Boolean(selErr) &&
    (selErrText.includes('deleted_for') ||
      String(selErr?.code || '') === '42703' ||
      String(selErr?.code || '') === 'PGRST204');

  if (!selErr && existingRow) {
    const existingList = Array.isArray(existingRow.deleted_for)
      ? existingRow.deleted_for.map((u: any) => String(u)).filter(Boolean)
      : [];
    const nextDeletedFor = Array.from(new Set([...existingList, currentUserId]));
    const { error: updErr } = await client
      .from('messages')
      .update({ deleted_for: nextDeletedFor })
      .eq('id', message.id);
    if (!updErr) {
      return nextDeletedFor;
    }
    const updErrText = `${updErr?.message || ''} ${updErr?.details || ''} ${updErr?.hint || ''}`.toLowerCase();
    const updMissingCol =
      updErrText.includes('deleted_for') ||
      String(updErr?.code || '') === '42703' ||
      String(updErr?.code || '') === 'PGRST204';
    if (!updMissingCol) {
      // Fall through to site_settings per-user hidden map if RLS blocks direct message update
    }
  } else if (selErr && !selMissingCol) {
    throw selErr;
  }

  // Fallback path when deleted_for SQL column is not yet added in Supabase: store per-user hidden marker in site_settings
  const { data: settingRow, error: setSelErr } = await client
    .from('site_settings')
    .select('value')
    .eq('key', DELETED_MESSAGES_SETTINGS_KEY)
    .maybeSingle();
  if (setSelErr) throw setSelErr;

  const map = parseDeletedMessagesMap(settingRow?.value);
  const nextList = Array.from(
    new Set([...(map[message.id] || []), ...(message.deleted_for || []), currentUserId])
  );
  map[message.id] = nextList;
  await upsertSiteSetting(client, DELETED_MESSAGES_SETTINGS_KEY, JSON.stringify(map));
  return nextList;
}

export async function deleteMessageForEveryoneInDb(
  client: SupabaseClient,
  message: Pick<MessageRow, 'id' | 'sender_id'>,
  currentUserId: string
): Promise<void> {
  if (!currentUserId) {
    throw new Error('Sign in required to delete a message.');
  }
  if (!message.sender_id || message.sender_id !== currentUserId) {
    throw new Error('You can only delete your own messages.');
  }

  // Primary persistence: update the message row itself in Supabase
  let rowUpdated = false;
  const { error: colUpdErr } = await client
    .from('messages')
    .update({ text: REMOVED_MESSAGE_MARKER, deleted_for_everyone: true } as any)
    .eq('id', message.id);

  if (!colUpdErr) {
    rowUpdated = true;
  } else {
    const errTxt = `${colUpdErr?.message || ''} ${colUpdErr?.details || ''} ${colUpdErr?.hint || ''}`.toLowerCase();
    const missingCol =
      errTxt.includes('deleted_for_everyone') ||
      String(colUpdErr?.code || '') === '42703' ||
      String(colUpdErr?.code || '') === 'PGRST204';
    if (missingCol) {
      const { error: textUpdErr } = await client
        .from('messages')
        .update({ text: REMOVED_MESSAGE_MARKER })
        .eq('id', message.id);
      if (!textUpdErr) {
        rowUpdated = true;
      }
    }
  }

  // Verify the message row text actually updated when possible
  if (rowUpdated) {
    const { data: verifyRow } = await client
      .from('messages')
      .select('id, text')
      .eq('id', message.id)
      .maybeSingle();
    if (verifyRow && verifyRow.text !== REMOVED_MESSAGE_MARKER) {
      rowUpdated = false;
    }
  }

  // Metadata persistence: mark deleted_for_everyone in chat_metadata_map
  let metaSaved = false;
  let metaErr: any = null;
  try {
    const map = await loadChatMetadataMap(client);
    const existingReadBy = map[message.id]?.read_by;
    map[message.id] = {
      deleted_for_everyone: true,
      ...(existingReadBy ? { read_by: existingReadBy } : {})
    };
    await saveChatMetadataMap(client, map);
    metaSaved = true;
  } catch (err) {
    metaErr = err;
  }

  if (!rowUpdated && !metaSaved) {
    throw metaErr || new Error('Failed to persist delete-for-everyone status in Supabase.');
  }

  // Clear sender's prior delete-for-me marker so all participants (including sender) see the deleted-for-everyone placeholder
  try {
    const { data: delRow } = await client
      .from('site_settings')
      .select('value')
      .eq('key', DELETED_MESSAGES_SETTINGS_KEY)
      .maybeSingle();
    const delMap = parseDeletedMessagesMap(delRow?.value);
    if (Object.prototype.hasOwnProperty.call(delMap, message.id)) {
      delete delMap[message.id];
      await upsertSiteSetting(client, DELETED_MESSAGES_SETTINGS_KEY, JSON.stringify(delMap));
    }
  } catch {
    // Non-fatal cleanup
  }
}

export async function deleteMessageInDb(client: SupabaseClient, messageId: string): Promise<void> {
  const { error } = await client.from('messages').delete().eq('id', messageId);
  if (error) throw error;

  const { data: check } = await client
    .from('messages')
    .select('id')
    .eq('id', messageId)
    .maybeSingle();
  if (check) {
    throw new Error('Message could not be permanently deleted (permission denied or still referenced).');
  }
  await pruneChatMetadataInDb(client, [messageId]).catch(() => {});
}

export async function deleteAllTestDataInDb(
  client: SupabaseClient,
  input: {
    orders: Order[];
    profiles: Profile[];
    withdrawals: WithdrawalRequest[];
    products: Product[];
    registry: TestDataRegistry;
    currentAdminId?: string | null;
  }
): Promise<{
  deletedOrders: number;
  deletedUsers: number;
  deletedWithdrawals: number;
  deletedProducts: number;
  nextRegistry: TestDataRegistry;
}> {
  // Always load the freshest explicit test_data_registry directly from Supabase
  const freshRegistry = await fetchTestDataRegistry(client).catch(() => input.registry);

  // Strict pre-flight audit: ONLY records with explicit is_test === true (never false/null, never admin)
  const impact = analyzeTestDataDeletionImpact({
    orders: input.orders,
    profiles: input.profiles,
    withdrawals: input.withdrawals,
    products: input.products,
    registry: freshRegistry,
    currentAdminId: input.currentAdminId
  });

  // Hard safeguard: REFUSE if deleting any flagged test user/product would affect ANY non-test record
  if (impact.allConflicts.length > 0) {
    throw new Error(
      `Safety block: Delete all test data aborted because non-test records would be affected — ${impact.allConflicts.join('; ')}`
    );
  }

  const deletedWithdrawalIds: string[] = [];
  for (const w of impact.testWithdrawals) {
    if (!isExplicitTestWithdrawal(w, freshRegistry)) continue;
    await deleteWithdrawalInDb(client, w.id);
    deletedWithdrawalIds.push(w.id);
  }

  const deletedOrderIds: string[] = [];
  for (const o of impact.testOrders) {
    if (!isExplicitTestOrder(o, freshRegistry)) continue;
    await deleteOrderInDb(client, o, input.products, input.profiles);
    deletedOrderIds.push(o.id);
  }

  const deletedProductIds: string[] = [];
  for (const p of impact.testProducts) {
    if (!isExplicitTestProduct(p, freshRegistry)) continue;
    await deleteProductInDb(client, p.id, { testOnly: true, allowedOrderIds: [] });
    deletedProductIds.push(p.id);
  }

  const deletedUserIds: string[] = [];
  for (const u of impact.testUsers) {
    if (u.id === input.currentAdminId || isAdminProfile(u) || !isExplicitTestUser(u, freshRegistry)) {
      continue;
    }
    // At this point all explicit test orders and test withdrawals have been deleted,
    // so allowedOrderIds and allowedWithdrawalIds are empty — DB verification guarantees ZERO real records are touched.
    await deleteUserInDb(client, u.id, {
      testOnly: true,
      allowedOrderIds: [],
      allowedWithdrawalIds: []
    });
    deletedUserIds.push(u.id);
  }

  const nextRegistry = await pruneDeletedTestIdsInDb(client, freshRegistry, {
    orders: deletedOrderIds,
    users: deletedUserIds,
    withdrawals: deletedWithdrawalIds,
    products: deletedProductIds
  });

  return {
    deletedOrders: deletedOrderIds.length,
    deletedUsers: deletedUserIds.length,
    deletedWithdrawals: deletedWithdrawalIds.length,
    deletedProducts: deletedProductIds.length,
    nextRegistry
  };
}

