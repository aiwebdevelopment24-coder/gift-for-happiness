import React, { useMemo, useState } from 'react';
import {
  Calculator,
  ChevronDown,
  ChevronUp,
  ClipboardList,
  RefreshCw,
  ShoppingBag,
  Wallet
} from 'lucide-react';
import {
  computeAdminPersonalOrderProfit,
  computeOrderProfit,
  computeOrderTotal,
  computeSellerOrderAdminCostAndProfit,
  computeSellerTotalWithdrawn,
  getOrderProductNames,
  getOrderProfitOwnerId,
  getOrderStatusBadgeClass,
  isAdminPersonalOrder,
  shortOrderCode,
  type AdminAccountingSummary
} from '../lib/db';
import type { Order, Product, Profile, WalletRow, WithdrawalRequest } from '../types';

interface AdminAccountingPanelProps {
  summary: AdminAccountingSummary;
  orders?: Order[];
  products?: Product[];
  profiles?: Profile[];
  wallets?: WalletRow[];
  withdrawals?: WithdrawalRequest[];
  onRefresh: () => Promise<void> | void;
  onNavigate?: (tab: 'orders' | 'payouts' | 'admin-booking' | 'catalog') => void;
  busy?: boolean;
}

function formatTaka(value: number): string {
  const num = Number(value) || 0;
  return `৳${num.toLocaleString('en-US')}`;
}

export function AdminAccountingPanel({
  summary,
  orders = [],
  products = [],
  profiles = [],
  wallets = [],
  withdrawals = [],
  onRefresh,
  onNavigate,
  busy = false
}: AdminAccountingPanelProps) {
  const { sellers, adminPersonal, resellerAdminProfit } = summary;

  const [showSellerDetails, setShowSellerDetails] = useState(false);
  const [showBookingDetails, setShowBookingDetails] = useState(false);
  const [showResellerProfitDetails, setShowResellerProfitDetails] = useState(false);

  // Top summary figures — strictly derived from existing block values only
  const totalMoneyIn = sellers.totalSales + adminPersonal.totalSales;
  const totalAdvanceIn = sellers.totalAdvanceReceived + adminPersonal.totalAdvanceReceived;
  const totalCodDue = sellers.totalCodDue + adminPersonal.totalCodDue;
  const totalProductCostOut = resellerAdminProfit.totalProductCost + adminPersonal.totalSellerCost;
  const totalMoneyOut = totalProductCostOut + sellers.totalPaidOutToSellers;
  const totalAdminProfitLeft = resellerAdminProfit.totalAdminProfit + adminPersonal.totalAdminProfit;
  const deliveredAdminProfitLeft =
    resellerAdminProfit.deliveredAdminProfit + adminPersonal.deliveredAdminProfit;

  // Per-seller breakdown (strictly seller orders & seller wallets/withdrawals only)
  const sellerRows = useMemo(() => {
    const sellerProfiles = profiles.filter((p) => p.role === 'seller');
    const sellerOrders = orders.filter((o) => !isAdminPersonalOrder(o));

    return sellerProfiles.map((seller) => {
      const wallet = wallets.find((w) => w.user_id === seller.id);
      const withdrawn = computeSellerTotalWithdrawn(seller.id, withdrawals);

      let activeOrders = 0;
      let deliveredOrders = 0;
      let totalSales = 0;
      let sellerProfit = 0;

      for (const order of sellerOrders) {
        const ownerId = getOrderProfitOwnerId(order, products, profiles);
        if (ownerId !== seller.id) continue;
        if (order.status === 'Cancelled' || order.status === 'Returned') continue;
        activeOrders += 1;
        if (order.status === 'Delivered') deliveredOrders += 1;
        totalSales += (Number(order.subtotal) || 0) + (Number(order.delivery_charge) || 0);
        sellerProfit += computeOrderProfit(order, products);
      }

      return {
        seller,
        activeOrders,
        deliveredOrders,
        totalSales,
        sellerProfit,
        availableBalance: Number(wallet?.available_balance) || 0,
        pendingProfit: Number(wallet?.pending_profit) || 0,
        withdrawn
      };
    });
  }, [profiles, orders, products, wallets, withdrawals]);

  // Per-booking breakdown (strictly admin-personal bookings only)
  const adminPersonalBookings = useMemo(
    () => orders.filter((o) => isAdminPersonalOrder(o)),
    [orders]
  );

  // Active seller orders for Block 3 collapsible margin breakdown
  const activeSellerOrders = useMemo(
    () =>
      orders.filter(
        (o) =>
          !isAdminPersonalOrder(o) && o.status !== 'Cancelled' && o.status !== 'Returned'
      ),
    [orders]
  );

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#0d5c3f] text-[#c9a227] flex items-center justify-center shrink-0">
              <Calculator className="w-4 h-4" />
            </div>
            <h2 className="text-2xl font-bold text-[#083b28] tracking-tight">
              হিসাব (Admin Accounting)
            </h2>
          </div>
          <p className="text-xs text-stone-700">
            সেলার, নিজস্ব বুকিং ও রিসেলার প্রফিট — তিনটি হিসাব সম্পূর্ণ আলাদা রাখা হয়েছে।
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onNavigate && (
            <>
              <button
                type="button"
                onClick={() => onNavigate('orders')}
                className="px-3.5 py-2 rounded-xl bg-white border border-[#dfd7c5] hover:bg-[#faf7f0] text-stone-800 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors"
              >
                <ShoppingBag className="w-3.5 h-3.5 text-[#0d5c3f]" />
                All Orders
              </button>
              <button
                type="button"
                onClick={() => onNavigate('payouts')}
                className="px-3.5 py-2 rounded-xl bg-white border border-[#dfd7c5] hover:bg-[#faf7f0] text-stone-800 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors"
              >
                <Wallet className="w-3.5 h-3.5 text-[#0d5c3f]" />
                Payouts
              </button>
              <button
                type="button"
                onClick={() => onNavigate('admin-booking')}
                className="px-3.5 py-2 rounded-xl bg-white border border-[#dfd7c5] hover:bg-[#faf7f0] text-stone-800 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors"
              >
                <ClipboardList className="w-3.5 h-3.5 text-[#c9a227]" />
                Admin Booking
              </button>
            </>
          )}
          <button
            type="button"
            disabled={busy}
            onClick={() => void onRefresh()}
            className="px-4 py-2 rounded-xl bg-[#0d5c3f] hover:bg-[#09442e] disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${busy ? 'animate-spin' : ''}`} />
            রিফ্রেশ
          </button>
        </div>
      </div>

      {/* ============================================================ */}
      {/* TOP SUMMARY BAND: MONEY IN / MONEY OUT / WHAT IS LEFT        */}
      {/* ============================================================ */}
      <section
        aria-label="আর্থিক সারসংক্ষেপ"
        className="rounded-2xl bg-[#083b28] text-white border border-[#0d5c3f] overflow-hidden shadow-sm"
      >
        <div className="px-6 py-3.5 border-b border-white/15 flex flex-wrap items-center justify-between gap-2">
          <span className="text-sm font-bold text-[#f3d371]">
            এক নজরে মোট হিসাব
          </span>
          <span className="text-xs text-[#dfd8c8]">
            নিচের তিনটি আলাদা হিসাব থেকেই সংক্ষেপ করা হয়েছে
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-white/15">
          <div className="p-6">
            <span className="text-xs font-semibold text-[#dfd8c8] block">
              মোট টাকা এসেছে (মোট বিক্রি)
            </span>
            <p className="text-3xl font-extrabold font-mono tabular-nums text-white mt-1.5">
              {formatTaka(totalMoneyIn)}
            </p>
            <p className="text-xs text-[#dfd8c8] mt-2 font-mono tabular-nums">
              অ্যাডভান্স {formatTaka(totalAdvanceIn)} · বাকি COD {formatTaka(totalCodDue)}
            </p>
          </div>

          <div className="p-6">
            <span className="text-xs font-semibold text-[#dfd8c8] block">
              মোট খরচ ও সেলার পরিশোধ (টাকা গেছে)
            </span>
            <p className="text-3xl font-extrabold font-mono tabular-nums text-white mt-1.5">
              {formatTaka(totalMoneyOut)}
            </p>
            <p className="text-xs text-[#dfd8c8] mt-2 font-mono tabular-nums">
              পণ্য খরচ {formatTaka(totalProductCostOut)} · পরিশোধিত {formatTaka(sellers.totalPaidOutToSellers)}
            </p>
          </div>

          <div className="p-6">
            <span className="text-xs font-semibold text-[#f3d371] block">
              বাকি লাভ (অ্যাডমিনের মোট প্রফিট)
            </span>
            <p className="text-3xl font-extrabold font-mono tabular-nums text-[#f3d371] mt-1.5">
              {formatTaka(totalAdminProfitLeft)}
            </p>
            <p className="text-xs text-[#dfd8c8] mt-2 font-mono tabular-nums">
              ডেলিভার্ড লাভ {formatTaka(deliveredAdminProfitLeft)} · পেন্ডিং পে-আউট {formatTaka(sellers.totalPendingPayouts)}
            </p>
          </div>
        </div>
      </section>

      {/* ============================================================ */}
      {/* BLOCK 1: SELLERS' TOTALS (STRICTLY SEPARATE)                 */}
      {/* ============================================================ */}
      <section
        aria-labelledby="accounting-sellers-heading"
        className="bg-white rounded-2xl border border-[#e6dfd0] overflow-hidden"
      >
        <div className="px-6 py-4 bg-[#faf7f0]/80 border-b border-[#ece5d5] flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h3 id="accounting-sellers-heading" className="text-lg font-bold text-[#083b28]">
              ১. সেলারদের হিসাব
            </h3>
            <p className="text-xs text-stone-600 mt-0.5">
              শুধু সেলারদের অর্ডার, ওয়ালেট ও পে-আউট হিসাব (বাতিল/রিটার্ন অর্ডার বাদ)
            </p>
          </div>
          <div className="text-xs font-semibold text-stone-700 font-mono tabular-nums flex flex-wrap items-center gap-2">
            <span>সচল অর্ডার {sellers.activeOrders}/{sellers.totalOrders}</span>
            <span aria-hidden="true">·</span>
            <span>মোট সেলার {sellers.totalSellers} ({sellers.approvedSellers} অনুমোদিত)</span>
            <span aria-hidden="true">·</span>
            <span>মোট প্রোডাক্ট {sellers.totalProducts}</span>
          </div>
        </div>

        {/* Row 1: Primary sales, cost, delivery, seller profit */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[#ece5d5]">
          <div className="p-5 sm:p-6">
            <span className="text-xs font-semibold text-stone-600 block">
              মোট বিক্রি
            </span>
            <p className="text-2xl sm:text-[28px] font-extrabold font-mono tabular-nums text-[#083b28] mt-1.5">
              {formatTaka(sellers.totalSales)}
            </p>
            <p className="text-xs text-stone-600 mt-1">
              পণ্যের দাম + ডেলিভারি চার্জ
            </p>
          </div>

          <div className="p-5 sm:p-6">
            <span className="text-xs font-semibold text-stone-600 block">
              মোট সেলার খরচ
            </span>
            <p className="text-2xl sm:text-[28px] font-extrabold font-mono tabular-nums text-stone-900 mt-1.5">
              {formatTaka(sellers.totalSellerCost)}
            </p>
            <p className="text-xs text-stone-600 mt-1">
              রিসেলার মূল্য × পরিমাণ
            </p>
          </div>

          <div className="p-5 sm:p-6">
            <span className="text-xs font-semibold text-stone-600 block">
              মোট ডেলিভারি চার্জ
            </span>
            <p className="text-2xl sm:text-[28px] font-extrabold font-mono tabular-nums text-stone-900 mt-1.5">
              {formatTaka(sellers.totalDeliveryCharges)}
            </p>
            <p className="text-xs text-stone-600 mt-1">
              সচল সেলার অর্ডার থেকে
            </p>
          </div>

          <div className="p-5 sm:p-6">
            <span className="text-xs font-semibold text-stone-600 block">
              মোট সেলার প্রফিট
            </span>
            <p className="text-2xl sm:text-[28px] font-extrabold font-mono tabular-nums text-[#0d5c3f] mt-1.5">
              {formatTaka(sellers.totalProfit)}
            </p>
            <p className="text-xs text-stone-600 mt-1 font-mono tabular-nums">
              ডেলিভার্ড প্রফিট {formatTaka(sellers.deliveredProfit)}
            </p>
          </div>
        </div>

        {/* Row 2: Payouts, Pending Payouts, Advance, COD Due */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[#ece5d5] border-t border-[#ece5d5]">
          <div className="p-5 sm:p-6">
            <span className="text-xs font-semibold text-stone-600 block">
              সেলারদের পরিশোধিত
            </span>
            <p className="text-2xl sm:text-[28px] font-extrabold font-mono tabular-nums text-[#083b28] mt-1.5">
              {formatTaka(sellers.totalPaidOutToSellers)}
            </p>
            <p className="text-xs text-stone-600 mt-1">
              অনুমোদিত উইথড্রয়াল
            </p>
          </div>

          <div className="p-5 sm:p-6">
            <span className="text-xs font-semibold text-stone-600 block">
              মোট পেন্ডিং পে-আউট
            </span>
            <p className="text-2xl sm:text-[28px] font-extrabold font-mono tabular-nums text-amber-800 mt-1.5">
              {formatTaka(sellers.totalPendingPayouts)}
            </p>
            <p className="text-xs text-stone-600 mt-1 font-mono tabular-nums leading-relaxed">
              উইথড্র {formatTaka(sellers.pendingWithdrawalsAmount)} · ওয়ালেট পেন্ডিং {formatTaka(sellers.totalPendingWalletProfit)}
            </p>
            <p className="text-xs text-stone-600 font-mono tabular-nums">
              উত্তোলনযোগ্য ব্যালেন্স {formatTaka(sellers.totalAvailableWalletBalance)}
            </p>
          </div>

          <div className="p-5 sm:p-6">
            <span className="text-xs font-semibold text-stone-600 block">
              মোট অ্যাডভান্স প্রাপ্তি
            </span>
            <p className="text-2xl sm:text-[28px] font-extrabold font-mono tabular-nums text-stone-900 mt-1.5">
              {formatTaka(sellers.totalAdvanceReceived)}
            </p>
            <p className="text-xs text-stone-600 mt-1">
              অর্ডার থেকে অগ্রিম পাওয়া
            </p>
          </div>

          <div className="p-5 sm:p-6">
            <span className="text-xs font-semibold text-stone-600 block">
              মোট বাকি COD
            </span>
            <p className="text-2xl sm:text-[28px] font-extrabold font-mono tabular-nums text-[#0d5c3f] mt-1.5">
              {formatTaka(sellers.totalCodDue)}
            </p>
            <p className="text-xs text-stone-600 mt-1">
              কুরিয়ারে আদায়যোগ্য
            </p>
          </div>
        </div>

        {/* Secondary status strip */}
        <div className="border-t border-[#ece5d5] bg-[#faf7f0]/50 px-6 py-3 flex flex-wrap items-center justify-between gap-3 text-xs text-stone-700 font-mono tabular-nums">
          <span>
            মোট সেলার অর্ডার {sellers.totalOrders} (ডেলিভার্ড {sellers.deliveredOrders}, বাতিল/রিটার্ন {sellers.cancelledOrReturnedOrders})
          </span>
          <span>
            মোট সেলার {sellers.totalSellers} ({sellers.approvedSellers} অনুমোদিত) · মোট প্রোডাক্ট {sellers.totalProducts}
          </span>
        </div>

        {/* Collapsible Per-Seller Totals */}
        <div className="border-t border-[#ece5d5]">
          <button
            type="button"
            onClick={() => setShowSellerDetails((prev) => !prev)}
            className="w-full px-6 py-3 flex items-center justify-between text-xs font-semibold text-[#083b28] hover:bg-[#faf7f0] cursor-pointer transition-colors"
          >
            <span>সেলারভিত্তিক হিসাব দেখুন ({sellerRows.length} জন)</span>
            {showSellerDetails ? (
              <ChevronUp className="w-4 h-4 text-[#0d5c3f]" />
            ) : (
              <ChevronDown className="w-4 h-4 text-[#0d5c3f]" />
            )}
          </button>

          {showSellerDetails && (
            <div className="border-t border-[#ece5d5] overflow-x-auto">
              {sellerRows.length === 0 ? (
                <div className="px-6 py-6 text-center text-xs text-stone-600">
                  এখনও কোনো সেলার অ্যাকাউন্ট নেই।
                </div>
              ) : (
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-[#faf7f0] border-b border-[#ece5d5] text-stone-700 font-bold">
                      <th className="py-2.5 px-6">সেলার</th>
                      <th className="py-2.5 px-4">অবস্থা</th>
                      <th className="py-2.5 px-4 text-right">সচল অর্ডার</th>
                      <th className="py-2.5 px-4 text-right">মোট বিক্রি</th>
                      <th className="py-2.5 px-4 text-right">সেলার প্রফিট</th>
                      <th className="py-2.5 px-4 text-right">উত্তোলনযোগ্য</th>
                      <th className="py-2.5 px-4 text-right">পেন্ডিং প্রফিট</th>
                      <th className="py-2.5 px-6 text-right">পরিশোধিত</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#ece5d5]">
                    {sellerRows.map((row) => (
                      <tr key={row.seller.id} className="hover:bg-[#faf7f0]/60">
                        <td className="py-3 px-6">
                          <span className="font-semibold text-stone-900 block">
                            {row.seller.name}
                          </span>
                          <span className="text-[11px] text-stone-600">
                            {row.seller.shop_name || row.seller.email}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-stone-700">
                          {row.seller.status === 'approved'
                            ? 'অনুমোদিত'
                            : row.seller.status === 'pending'
                            ? 'অপেক্ষমাণ'
                            : 'বাতিল'}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-stone-900">
                          {row.activeOrders} (ডেলিভার্ড {row.deliveredOrders})
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-stone-900">
                          {formatTaka(row.totalSales)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-[#0d5c3f]">
                          {formatTaka(row.sellerProfit)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-stone-900">
                          {formatTaka(row.availableBalance)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-amber-800">
                          {formatTaka(row.pendingProfit)}
                        </td>
                        <td className="py-3 px-6 text-right font-mono tabular-nums font-semibold text-[#083b28]">
                          {formatTaka(row.withdrawn)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )}
        </div>
      </section>

      {/* ============================================================ */}
      {/* BLOCK 2: ADMIN-PERSONAL BOOKINGS (STRICTLY SEPARATE)         */}
      {/* ============================================================ */}
      <section
        aria-labelledby="accounting-admin-personal-heading"
        className="bg-white rounded-2xl border border-[#e6dfd0] overflow-hidden"
      >
        <div className="px-6 py-4 bg-[#faf7f0]/80 border-b border-[#ece5d5] flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h3 id="accounting-admin-personal-heading" className="text-lg font-bold text-[#083b28]">
              ২. অ্যাডমিনের নিজস্ব কুরিয়ার বুকিং
            </h3>
            <p className="text-xs text-stone-600 mt-0.5">
              সেলারদের হিসাব ও রিসেলার প্রফিট থেকে সম্পূর্ণ আলাদা
            </p>
          </div>
          <div className="text-xs font-semibold font-mono tabular-nums text-stone-700 flex items-center gap-2 flex-wrap">
            <span>মোট বুকিং {adminPersonal.totalBookings}</span>
            <span aria-hidden="true">·</span>
            <span>ডেলিভার্ড {adminPersonal.deliveredBookings}</span>
            <span aria-hidden="true">·</span>
            <span>বাতিল/রিটার্ন {adminPersonal.cancelledOrReturnedBookings}</span>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[#ece5d5]">
          <div className="p-5 sm:p-6">
            <span className="text-xs font-semibold text-stone-600 block">
              মোট বিক্রি
            </span>
            <p className="text-2xl sm:text-[28px] font-extrabold font-mono tabular-nums text-[#083b28] mt-1.5">
              {formatTaka(adminPersonal.totalSales)}
            </p>
            <p className="text-xs text-stone-600 mt-1 font-mono tabular-nums">
              বিক্রয়মূল্য {formatTaka(adminPersonal.totalSellingPrice)} · ডেলিভারি {formatTaka(adminPersonal.totalDeliveryCharges)}
            </p>
          </div>

          <div className="p-5 sm:p-6">
            <span className="text-xs font-semibold text-stone-600 block">
              মোট খরচ
            </span>
            <p className="text-2xl sm:text-[28px] font-extrabold font-mono tabular-nums text-stone-900 mt-1.5">
              {formatTaka(adminPersonal.totalSellerCost)}
            </p>
            <p className="text-xs text-stone-600 mt-1">
              নিজস্ব বুকিংয়ের পণ্যের খরচ
            </p>
          </div>

          <div className="p-5 sm:p-6">
            <span className="text-xs font-semibold text-stone-600 block">
              বাকি COD ও অ্যাডভান্স
            </span>
            <p className="text-2xl sm:text-[28px] font-extrabold font-mono tabular-nums text-stone-900 mt-1.5">
              {formatTaka(adminPersonal.totalCodDue)}
            </p>
            <p className="text-xs text-stone-600 mt-1 font-mono tabular-nums">
              অ্যাডভান্স প্রাপ্তি {formatTaka(adminPersonal.totalAdvanceReceived)}
            </p>
          </div>

          <div className="p-5 sm:p-6">
            <span className="text-xs font-semibold text-stone-600 block">
              নিজস্ব বুকিং প্রফিট
            </span>
            <p className="text-2xl sm:text-[28px] font-extrabold font-mono tabular-nums text-[#0d5c3f] mt-1.5">
              {formatTaka(adminPersonal.totalAdminProfit)}
            </p>
            <p className="text-xs text-stone-600 mt-1 font-mono tabular-nums">
              ডেলিভার্ড প্রফিট {formatTaka(adminPersonal.deliveredAdminProfit)}
            </p>
          </div>
        </div>

        {/* Collapsible Per-Booking Rows */}
        <div className="border-t border-[#ece5d5]">
          <button
            type="button"
            onClick={() => setShowBookingDetails((prev) => !prev)}
            className="w-full px-6 py-3 flex items-center justify-between text-xs font-semibold text-[#083b28] hover:bg-[#faf7f0] cursor-pointer transition-colors"
          >
            <span>বুকিংভিত্তিক তালিকা দেখুন ({adminPersonalBookings.length}টি)</span>
            {showBookingDetails ? (
              <ChevronUp className="w-4 h-4 text-[#0d5c3f]" />
            ) : (
              <ChevronDown className="w-4 h-4 text-[#0d5c3f]" />
            )}
          </button>

          {showBookingDetails && (
            <div className="border-t border-[#ece5d5] overflow-x-auto">
              {adminPersonalBookings.length === 0 ? (
                <div className="px-6 py-6 text-center text-xs text-stone-600">
                  এখনও কোনো নিজস্ব কুরিয়ার বুকিং নেই।
                </div>
              ) : (
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-[#faf7f0] border-b border-[#ece5d5] text-stone-700 font-bold">
                      <th className="py-2.5 px-6">বুকিং</th>
                      <th className="py-2.5 px-4">ক্রেতা ও পণ্য</th>
                      <th className="py-2.5 px-4 text-right">বিক্রয়মূল্য</th>
                      <th className="py-2.5 px-4 text-right">খরচ</th>
                      <th className="py-2.5 px-4 text-right">বাকি COD</th>
                      <th className="py-2.5 px-4 text-right">নিজস্ব প্রফিট</th>
                      <th className="py-2.5 px-6 text-right">অবস্থা</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#ece5d5]">
                    {adminPersonalBookings.map((booking) => {
                      const selling = Math.max(
                        0,
                        Number(booking.adminPersonalMeta?.sellingPrice ?? booking.subtotal) || 0
                      );
                      const cost = Math.max(0, Number(booking.adminPersonalMeta?.sellerCost) || 0);
                      const cod = computeOrderTotal(booking);
                      const profit = computeAdminPersonalOrderProfit(booking);
                      const itemNames = getOrderProductNames(booking, products);

                      return (
                        <tr key={booking.id} className="hover:bg-[#faf7f0]/60">
                          <td className="py-3 px-6">
                            <span className="font-bold font-mono text-stone-900 block">
                              {shortOrderCode(booking.id)}
                            </span>
                            <span className="text-[11px] text-stone-600 tabular-nums">
                              {new Date(booking.created_at).toLocaleDateString()}
                            </span>
                          </td>
                          <td className="py-3 px-4">
                            <span className="font-semibold text-stone-900 block">
                              {booking.customerName}
                            </span>
                            <span className="text-[11px] text-stone-600">
                              {itemNames.join(', ') || 'নিজস্ব আইটেম'}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums text-stone-900">
                            {formatTaka(selling)}
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums text-stone-700">
                            {formatTaka(cost)}
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums text-stone-900">
                            {formatTaka(cod)}
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums font-bold text-[#0d5c3f]">
                            {formatTaka(profit)}
                          </td>
                          <td className="py-3 px-6 text-right">
                            <span
                              className={`text-xs font-semibold ${
                                booking.status === 'Delivered'
                                  ? 'text-emerald-700'
                                  : booking.status === 'Cancelled' || booking.status === 'Returned'
                                  ? 'text-rose-700'
                                  : getOrderStatusBadgeClass(booking.status).includes('amber')
                                  ? 'text-amber-800'
                                  : 'text-stone-700'
                              }`}
                            >
                              {booking.status}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>
          )}
        </div>
      </section>

      {/* ============================================================ */}
      {/* BLOCK 3: ADMIN PROFIT FROM RESELLERS (STRICTLY SEPARATE)     */}
      {/* ============================================================ */}
      <section
        aria-labelledby="accounting-reseller-profit-heading"
        className="bg-white rounded-2xl border border-[#e6dfd0] overflow-hidden"
      >
        <div className="px-6 py-4 bg-[#faf7f0]/80 border-b border-[#ece5d5] flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h3 id="accounting-reseller-profit-heading" className="text-lg font-bold text-[#083b28]">
              ৩. সেলার অর্ডার থেকে অ্যাডমিন প্রফিট
            </h3>
            <p className="text-xs text-stone-600 mt-0.5">
              হিসাব: (রিসেলার মূল্য − কেনা খরচ) × পরিমাণ · নিজস্ব বুকিং থেকে সম্পূর্ণ আলাদা
            </p>
          </div>
          <div className="text-xs font-semibold font-mono tabular-nums text-stone-700 flex items-center gap-2 flex-wrap">
            <span>হিসাবকৃত অর্ডার {resellerAdminProfit.ordersWithCostCount}</span>
            <span aria-hidden="true">·</span>
            <span>কস্ট সেট নেই {resellerAdminProfit.costNotSetCount}</span>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[#ece5d5]">
          <div className="p-5 sm:p-6">
            <span className="text-xs font-semibold text-stone-600 block">
              মোট আয়
            </span>
            <p className="text-2xl sm:text-[28px] font-extrabold font-mono tabular-nums text-[#0d5c3f] mt-1.5">
              {formatTaka(resellerAdminProfit.totalAdminProfit)}
            </p>
            <p className="text-xs text-stone-600 mt-1">
              সচল সেলার অর্ডার থেকে
            </p>
          </div>

          <div className="p-5 sm:p-6">
            <span className="text-xs font-semibold text-stone-600 block">
              ডেলিভার্ড অর্ডার থেকে প্রফিট
            </span>
            <p className="text-2xl sm:text-[28px] font-extrabold font-mono tabular-nums text-[#083b28] mt-1.5">
              {formatTaka(resellerAdminProfit.deliveredAdminProfit)}
            </p>
            <p className="text-xs text-stone-600 mt-1">
              শুধুমাত্র ডেলিভার্ড অর্ডার
            </p>
          </div>

          <div className="p-5 sm:p-6">
            <span className="text-xs font-semibold text-stone-600 block">
              ক্যাটালগ কেনা খরচ
            </span>
            <p className="text-2xl sm:text-[28px] font-extrabold font-mono tabular-nums text-stone-900 mt-1.5">
              {formatTaka(resellerAdminProfit.totalProductCost)}
            </p>
            <p className="text-xs text-stone-600 mt-1 font-mono tabular-nums">
              হিসাবকৃত অর্ডার {resellerAdminProfit.ordersWithCostCount}টি
            </p>
          </div>

          <div className="p-5 sm:p-6">
            <span className="text-xs font-semibold text-stone-600 block">
              কস্ট সেট করা নেই
            </span>
            <p className="text-2xl sm:text-[28px] font-extrabold font-mono tabular-nums text-amber-800 mt-1.5">
              {resellerAdminProfit.costNotSetCount}টি অর্ডার
            </p>
            <p className="text-xs text-stone-600 mt-1 font-mono tabular-nums leading-relaxed">
              প্রফিটে ৳0 ধরা হয়েছে (ক্যাটালগে কস্টবিহীন প্রোডাক্ট {resellerAdminProfit.productsWithoutCostCount}টি)
            </p>
          </div>
        </div>

        {/* Collapsible Product Cost & Order Margin Details */}
        <div className="border-t border-[#ece5d5]">
          <button
            type="button"
            onClick={() => setShowResellerProfitDetails((prev) => !prev)}
            className="w-full px-6 py-3 flex items-center justify-between text-xs font-semibold text-[#083b28] hover:bg-[#faf7f0] cursor-pointer transition-colors"
          >
            <span>
              প্রোডাক্ট কেনা খরচ ও অর্ডারভিত্তিক লাভ দেখুন ({products.length}টি প্রোডাক্ট ·{' '}
              {activeSellerOrders.length}টি সচল অর্ডার)
            </span>
            {showResellerProfitDetails ? (
              <ChevronUp className="w-4 h-4 text-[#0d5c3f]" />
            ) : (
              <ChevronDown className="w-4 h-4 text-[#0d5c3f]" />
            )}
          </button>

          {showResellerProfitDetails && (
            <div className="border-t border-[#ece5d5] divide-y divide-[#ece5d5]">
              {/* Catalog product unit margins */}
              <div className="overflow-x-auto">
                {products.length === 0 ? (
                  <div className="px-6 py-5 text-center text-xs text-stone-600">
                    ক্যাটালগে কোনো প্রোডাক্ট নেই।
                  </div>
                ) : (
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-[#faf7f0] border-b border-[#ece5d5] text-stone-700 font-bold">
                        <th className="py-2.5 px-6">প্রোডাক্ট</th>
                        <th className="py-2.5 px-4 text-right">রিসেলার মূল্য</th>
                        <th className="py-2.5 px-4 text-right">MRP</th>
                        <th className="py-2.5 px-4 text-right">সেলার লাভ (MRP − রিসেলার)</th>
                        <th className="py-2.5 px-4 text-right">কেনা খরচ (Cost)</th>
                        <th className="py-2.5 px-6 text-right">অ্যাডমিন লাভ (রিসেলার − Cost)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#ece5d5]">
                      {products.map((prod) => {
                        const hasCost =
                          prod.cost !== null &&
                          prod.cost !== undefined &&
                          Number.isFinite(Number(prod.cost));
                        const unitCost = hasCost ? Math.max(0, Number(prod.cost)) : null;
                        const sellerProfitUnit = Math.max(0, (Number(prod.mrp) || 0) - (Number(prod.price) || 0));
                        const adminProfitUnit =
                          unitCost !== null ? (Number(prod.price) || 0) - unitCost : null;
                        return (
                          <tr key={prod.id} className="hover:bg-[#faf7f0]/60">
                            <td className="py-3 px-6 font-semibold text-stone-900">
                              {prod.title}
                            </td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums text-stone-900">
                              {formatTaka(prod.price)}
                            </td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums text-stone-700">
                              {formatTaka(prod.mrp)}
                            </td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums text-stone-900">
                              {formatTaka(sellerProfitUnit)}
                            </td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums text-stone-900">
                              {unitCost !== null ? formatTaka(unitCost) : 'সেট নেই'}
                            </td>
                            <td className="py-3 px-6 text-right font-mono tabular-nums font-bold text-[#0d5c3f]">
                              {adminProfitUnit !== null ? formatTaka(adminProfitUnit) : '৳0'}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                )}
              </div>

              {/* Per-order reseller admin profit table when orders exist */}
              {activeSellerOrders.length > 0 && (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-[#faf7f0] border-b border-[#ece5d5] text-stone-700 font-bold">
                        <th className="py-2.5 px-6">অর্ডার</th>
                        <th className="py-2.5 px-4">পণ্য</th>
                        <th className="py-2.5 px-4 text-right">কেনা খরচ</th>
                        <th className="py-2.5 px-4 text-right">অ্যাডমিন প্রফিট</th>
                        <th className="py-2.5 px-6 text-right">অবস্থা</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#ece5d5]">
                      {activeSellerOrders.map((order) => {
                        const { totalCost, adminProfit } = computeSellerOrderAdminCostAndProfit(
                          order,
                          products
                        );
                        return (
                          <tr key={order.id} className="hover:bg-[#faf7f0]/60">
                            <td className="py-3 px-6 font-mono font-bold text-stone-900">
                              {shortOrderCode(order.id)}
                            </td>
                            <td className="py-3 px-4 text-stone-800">
                              {getOrderProductNames(order, products).join(', ') || '—'}
                            </td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums text-stone-900">
                              {totalCost !== null ? formatTaka(totalCost) : 'কস্ট সেট নেই'}
                            </td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums font-bold text-[#0d5c3f]">
                              {adminProfit !== null ? formatTaka(adminProfit) : '৳0'}
                            </td>
                            <td className="py-3 px-6 text-right text-stone-700">
                              {order.status}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
