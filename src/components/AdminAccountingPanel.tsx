import React from 'react';
import {
  Calculator,
  ClipboardList,
  RefreshCw,
  ShoppingBag,
  Wallet
} from 'lucide-react';
import type { AdminAccountingSummary } from '../lib/db';

interface AdminAccountingPanelProps {
  summary: AdminAccountingSummary;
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
  onRefresh,
  onNavigate,
  busy = false
}: AdminAccountingPanelProps) {
  const { sellers, adminPersonal, resellerAdminProfit } = summary;

  return (
    <div className="space-y-8">
      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#0d5c3f] text-[#c9a227] flex items-center justify-center shrink-0">
              <Calculator className="w-4 h-4" />
            </div>
            <h2 className="text-2xl font-bold text-[#083b28] tracking-tight">
              হিসাব ও আর্থিক সারসংক্ষেপ (Admin Accounting)
            </h2>
          </div>
          <p className="text-xs text-stone-700">
            সরাসরি Supabase অর্ডার, উইথড্রয়াল ও ওয়ালেট থেকে লাইভ হিসাব। তিনটি ব্লক সম্পূর্ণ আলাদাভাবে দেখানো হয়েছে।
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onNavigate && (
            <>
              <button
                type="button"
                onClick={() => onNavigate('orders')}
                className="px-3.5 py-2 rounded-xl bg-white border border-[#dfd7c5] hover:bg-[#faf7f0] text-stone-800 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
              >
                <ShoppingBag className="w-3.5 h-3.5 text-[#0d5c3f]" />
                All Orders
              </button>
              <button
                type="button"
                onClick={() => onNavigate('payouts')}
                className="px-3.5 py-2 rounded-xl bg-white border border-[#dfd7c5] hover:bg-[#faf7f0] text-stone-800 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
              >
                <Wallet className="w-3.5 h-3.5 text-[#0d5c3f]" />
                Payouts
              </button>
              <button
                type="button"
                onClick={() => onNavigate('admin-booking')}
                className="px-3.5 py-2 rounded-xl bg-white border border-[#dfd7c5] hover:bg-[#faf7f0] text-stone-800 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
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
            className="px-4 py-2 rounded-xl bg-[#0d5c3f] hover:bg-[#09442e] disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${busy ? 'animate-spin' : ''}`} />
            রিফ্রেশ (Refresh)
          </button>
        </div>
      </div>

      {/* ============================================================ */}
      {/* BLOCK 1: SELLERS' ORDERS, SALES & PAYOUTS (STRICTLY SEPARATE) */}
      {/* ============================================================ */}
      <section aria-labelledby="accounting-sellers-heading" className="space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2 pb-2 border-b border-[#e6dfd0]">
          <div>
            <h3 id="accounting-sellers-heading" className="text-lg font-bold text-[#083b28]">
              ১. সেলারদের অর্ডার, সেলস ও পে-আউট হিসাব (Sellers&apos; Totals)
            </h3>
            <p className="text-xs text-stone-600 mt-0.5">
              অ্যাডমিনের নিজস্ব কুরিয়ার বুকিং বাদে শুধুমাত্র সেলার অর্ডার, ওয়ালেট ও উইথড্রয়াল (বাতিল/রিটার্ন অর্ডার আর্থিক যোগে বাদ)।
            </p>
          </div>
          <span className="text-xs font-semibold text-stone-700 font-mono tabular-nums">
            সচল অর্ডার: {sellers.activeOrders} / {sellers.totalOrders}
          </span>
        </div>

        {/* Row 1: Revenue, Seller Cost, Delivery, Profit */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white rounded-3xl border border-[#e6dfd0] border-t-4 border-t-[#0d5c3f] p-5">
            <span className="text-xs font-bold text-stone-700 block">
              মোট বিক্রি (Total Sales)
            </span>
            <p className="text-2xl font-extrabold font-mono tabular-nums text-[#083b28] mt-1.5">
              {formatTaka(sellers.totalSales)}
            </p>
            <p className="text-[11px] text-stone-600 mt-1">
              সাবটোটাল + ডেলিভারি চার্জ
            </p>
          </div>

          <div className="bg-white rounded-3xl border border-[#e6dfd0] border-t-4 border-t-stone-700 p-5">
            <span className="text-xs font-bold text-stone-700 block">
              মোট সেলার খরচ (Seller Cost)
            </span>
            <p className="text-2xl font-extrabold font-mono tabular-nums text-stone-900 mt-1.5">
              {formatTaka(sellers.totalSellerCost)}
            </p>
            <p className="text-[11px] text-stone-600 mt-1">
              রিসেলার মূল্য × পরিমাণ
            </p>
          </div>

          <div className="bg-white rounded-3xl border border-[#e6dfd0] border-t-4 border-t-[#c9a227] p-5">
            <span className="text-xs font-bold text-stone-700 block">
              মোট ডেলিভারি চার্জ (Delivery Collected)
            </span>
            <p className="text-2xl font-extrabold font-mono tabular-nums text-stone-900 mt-1.5">
              {formatTaka(sellers.totalDeliveryCharges)}
            </p>
            <p className="text-[11px] text-stone-600 mt-1">
              সচল সেলার অর্ডার থেকে প্রাপ্ত
            </p>
          </div>

          <div className="bg-white rounded-3xl border border-[#e6dfd0] border-t-4 border-t-emerald-700 p-5">
            <span className="text-xs font-bold text-stone-700 block">
              মোট সেলার প্রফিট (Total Profit)
            </span>
            <p className="text-2xl font-extrabold font-mono tabular-nums text-[#0d5c3f] mt-1.5">
              {formatTaka(sellers.totalProfit)}
            </p>
            <p className="text-[11px] text-stone-600 mt-1 font-mono tabular-nums">
              ডেলিভার্ড প্রফিট: {formatTaka(sellers.deliveredProfit)}
            </p>
          </div>
        </div>

        {/* Row 2: Payouts, Pending Payouts, Advance, COD Due */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white rounded-3xl border border-[#e6dfd0] p-5">
            <span className="text-xs font-bold text-stone-700 block">
              সেলারদের পরিশোধিত (Paid Out)
            </span>
            <p className="text-2xl font-extrabold font-mono tabular-nums text-[#083b28] mt-1.5">
              {formatTaka(sellers.totalPaidOutToSellers)}
            </p>
            <p className="text-[11px] text-stone-600 mt-1">
              অনুমোদিত উইথড্রয়াল (Approved)
            </p>
          </div>

          <div className="bg-white rounded-3xl border border-[#e6dfd0] p-5">
            <span className="text-xs font-bold text-stone-700 block">
              মোট পেন্ডিং পে-আউট (Pending Payouts)
            </span>
            <p className="text-2xl font-extrabold font-mono tabular-nums text-amber-800 mt-1.5">
              {formatTaka(sellers.totalPendingPayouts)}
            </p>
            <p className="text-[11px] text-stone-600 mt-1 font-mono tabular-nums leading-relaxed">
              উইথড্র: {formatTaka(sellers.pendingWithdrawalsAmount)} · ওয়ালেট পেন্ডিং:{' '}
              {formatTaka(sellers.totalPendingWalletProfit)}
            </p>
            <p className="text-[11px] text-stone-600 font-mono tabular-nums">
              উত্তোলনযোগ্য ব্যালেন্স: {formatTaka(sellers.totalAvailableWalletBalance)}
            </p>
          </div>

          <div className="bg-white rounded-3xl border border-[#e6dfd0] p-5">
            <span className="text-xs font-bold text-stone-700 block">
              মোট অ্যাডভান্স প্রাপ্তি (Advance Received)
            </span>
            <p className="text-2xl font-extrabold font-mono tabular-nums text-stone-900 mt-1.5">
              {formatTaka(sellers.totalAdvanceReceived)}
            </p>
            <p className="text-[11px] text-stone-600 mt-1">
              অর্ডার থেকে অগ্রিম আদায়
            </p>
          </div>

          <div className="bg-white rounded-3xl border border-[#e6dfd0] p-5">
            <span className="text-xs font-bold text-stone-700 block">
              মোট বাকি COD (Total COD Due)
            </span>
            <p className="text-2xl font-extrabold font-mono tabular-nums text-[#0d5c3f] mt-1.5">
              {formatTaka(sellers.totalCodDue)}
            </p>
            <p className="text-[11px] text-stone-600 mt-1">
              কুরিয়ারে আদায়যোগ্য COD
            </p>
          </div>
        </div>

        {/* Row 3: Counts Strip */}
        <div className="bg-white rounded-3xl border border-[#e6dfd0] px-6 py-4">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4 divide-y sm:divide-y-0 sm:divide-x divide-[#ece5d5]">
            <div className="pt-2 sm:pt-0 sm:pr-4">
              <span className="text-[11px] font-bold text-stone-600 block">
                মোট সেলার অর্ডার (Total Orders)
              </span>
              <p className="text-xl font-extrabold font-mono tabular-nums text-[#083b28] mt-1">
                {sellers.totalOrders}
              </p>
            </div>
            <div className="pt-2 sm:pt-0 sm:px-4">
              <span className="text-[11px] font-bold text-stone-600 block">
                ডেলিভার্ড অর্ডার (Delivered)
              </span>
              <p className="text-xl font-extrabold font-mono tabular-nums text-emerald-700 mt-1">
                {sellers.deliveredOrders}
              </p>
            </div>
            <div className="pt-2 sm:pt-0 sm:px-4">
              <span className="text-[11px] font-bold text-stone-600 block">
                বাতিল / রিটার্ন (Cancelled/Returned)
              </span>
              <p className="text-xl font-extrabold font-mono tabular-nums text-rose-700 mt-1">
                {sellers.cancelledOrReturnedOrders}
              </p>
            </div>
            <div className="pt-2 sm:pt-0 sm:px-4">
              <span className="text-[11px] font-bold text-stone-600 block">
                মোট সেলার (Total Sellers)
              </span>
              <p className="text-xl font-extrabold font-mono tabular-nums text-stone-900 mt-1">
                {sellers.totalSellers}
                <span className="text-[11px] font-sans font-normal text-stone-600 ml-1.5">
                  ({sellers.approvedSellers} অনুমোদিত)
                </span>
              </p>
            </div>
            <div className="pt-2 sm:pt-0 sm:pl-4">
              <span className="text-[11px] font-bold text-stone-600 block">
                মোট প্রোডাক্ট (Total Products)
              </span>
              <p className="text-xl font-extrabold font-mono tabular-nums text-stone-900 mt-1">
                {sellers.totalProducts}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ============================================================ */}
      {/* BLOCK 2: ADMIN-PERSONAL BOOKINGS (PROMPT 4 — SEPARATE)       */}
      {/* ============================================================ */}
      <section aria-labelledby="accounting-admin-personal-heading" className="space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2 pb-2 border-b border-[#e6dfd0]">
          <div>
            <h3 id="accounting-admin-personal-heading" className="text-lg font-bold text-[#083b28]">
              ২. অ্যাডমিনের নিজস্ব কুরিয়ার বুকিং হিসাব (Admin-Personal Bookings)
            </h3>
            <p className="text-xs text-stone-600 mt-0.5">
              সেলারদের হিসাব এবং রিসেলার প্রফিট থেকে সম্পূর্ণ আলাদা ব্লক (Prompt 4)।
            </p>
          </div>
          <div className="text-xs font-mono tabular-nums text-stone-700 flex items-center gap-2 flex-wrap">
            <span>মোট বুকিং: {adminPersonal.totalBookings}</span>
            <span aria-hidden="true">·</span>
            <span>ডেলিভার্ড: {adminPersonal.deliveredBookings}</span>
            <span aria-hidden="true">·</span>
            <span>বাতিল/রিটার্ন: {adminPersonal.cancelledOrReturnedBookings}</span>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white rounded-3xl border border-[#e6dfd0] border-t-4 border-t-[#c9a227] p-5">
            <span className="text-xs font-bold text-stone-700 block">
              মোট বিক্রি (Personal Sales)
            </span>
            <p className="text-2xl font-extrabold font-mono tabular-nums text-[#083b28] mt-1.5">
              {formatTaka(adminPersonal.totalSales)}
            </p>
            <p className="text-[11px] text-stone-600 mt-1 font-mono tabular-nums">
              বিক্রয়মূল্য: {formatTaka(adminPersonal.totalSellingPrice)} · ডেলিভারি:{' '}
              {formatTaka(adminPersonal.totalDeliveryCharges)}
            </p>
          </div>

          <div className="bg-white rounded-3xl border border-[#e6dfd0] border-t-4 border-t-stone-700 p-5">
            <span className="text-xs font-bold text-stone-700 block">
              মোট খরচ (Seller Cost)
            </span>
            <p className="text-2xl font-extrabold font-mono tabular-nums text-stone-900 mt-1.5">
              {formatTaka(adminPersonal.totalSellerCost)}
            </p>
            <p className="text-[11px] text-stone-600 mt-1">
              নিজস্ব বুকিংয়ের পণ্যের খরচ
            </p>
          </div>

          <div className="bg-white rounded-3xl border border-[#e6dfd0] p-5">
            <span className="text-xs font-bold text-stone-700 block">
              বাকি COD ও অ্যাডভান্স (COD / Advance)
            </span>
            <p className="text-2xl font-extrabold font-mono tabular-nums text-stone-900 mt-1.5">
              {formatTaka(adminPersonal.totalCodDue)}
            </p>
            <p className="text-[11px] text-stone-600 mt-1 font-mono tabular-nums">
              অ্যাডভান্স প্রাপ্তি: {formatTaka(adminPersonal.totalAdvanceReceived)}
            </p>
          </div>

          <div className="bg-white rounded-3xl border border-[#e6dfd0] border-t-4 border-t-[#0d5c3f] p-5">
            <span className="text-xs font-bold text-stone-700 block">
              নিজস্ব বুকিং প্রফিট (Admin Personal Profit)
            </span>
            <p className="text-2xl font-extrabold font-mono tabular-nums text-[#0d5c3f] mt-1.5">
              {formatTaka(adminPersonal.totalAdminProfit)}
            </p>
            <p className="text-[11px] text-stone-600 mt-1 font-mono tabular-nums">
              ডেলিভার্ড প্রফিট: {formatTaka(adminPersonal.deliveredAdminProfit)}
            </p>
          </div>
        </div>
      </section>

      {/* ============================================================ */}
      {/* BLOCK 3: ADMIN PROFIT FROM RESELLERS / SELLER ORDERS (PROMPT 4b) */}
      {/* ============================================================ */}
      <section aria-labelledby="accounting-reseller-profit-heading" className="space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2 pb-2 border-b border-[#e6dfd0]">
          <div>
            <h3 id="accounting-reseller-profit-heading" className="text-lg font-bold text-[#083b28]">
              ৩. সেলার অর্ডার থেকে অ্যাডমিন প্রফিট (Admin Profit from Resellers)
            </h3>
            <p className="text-xs text-stone-600 mt-0.5">
              সূত্র: (রিসেলার মূল্য − প্রোডাক্ট কস্ট) × পরিমাণ · নিজস্ব কুরিয়ার বুকিংয়ের প্রফিট থেকে সম্পূর্ণ আলাদা।
            </p>
          </div>
          <span className="text-xs font-mono tabular-nums text-stone-700">
            হিসাবকৃত অর্ডার: {resellerAdminProfit.ordersWithCostCount} · কস্ট সেট নেই: {resellerAdminProfit.costNotSetCount}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white rounded-3xl border border-[#e6dfd0] border-t-4 border-t-[#0d5c3f] p-5">
            <span className="text-xs font-bold text-stone-700 block">
              সেলার অর্ডার থেকে অ্যাডমিন প্রফিট (Admin Profit from Resellers)
            </span>
            <p className="text-2xl font-extrabold font-mono tabular-nums text-[#0d5c3f] mt-1.5">
              {formatTaka(resellerAdminProfit.totalAdminProfit)}
            </p>
            <p className="text-[11px] text-stone-600 mt-1">
              সচল সেলার অর্ডার থেকে মোট আয়
            </p>
          </div>

          <div className="bg-white rounded-3xl border border-[#e6dfd0] border-t-4 border-t-emerald-700 p-5">
            <span className="text-xs font-bold text-stone-700 block">
              ডেলিভার্ড অর্ডার থেকে প্রফিট (Delivered Reseller Profit)
            </span>
            <p className="text-2xl font-extrabold font-mono tabular-nums text-emerald-800 mt-1.5">
              {formatTaka(resellerAdminProfit.deliveredAdminProfit)}
            </p>
            <p className="text-[11px] text-stone-600 mt-1">
              শুধুমাত্র ডেলিভার্ড সেলার অর্ডার
            </p>
          </div>

          <div className="bg-white rounded-3xl border border-[#e6dfd0] border-t-4 border-t-stone-700 p-5">
            <span className="text-xs font-bold text-stone-700 block">
              ক্যাটালগ কেনা খরচ (Catalog Cost)
            </span>
            <p className="text-2xl font-extrabold font-mono tabular-nums text-stone-900 mt-1.5">
              {formatTaka(resellerAdminProfit.totalProductCost)}
            </p>
            <p className="text-[11px] text-stone-600 mt-1 font-mono tabular-nums">
              হিসাবকৃত অর্ডার: {resellerAdminProfit.ordersWithCostCount} টি
            </p>
          </div>

          <div className="bg-white rounded-3xl border border-[#e6dfd0] border-t-4 border-t-amber-600 p-5">
            <span className="text-xs font-bold text-stone-700 block">
              কস্ট সেট করা নেই (Cost Not Set)
            </span>
            <p className="text-2xl font-extrabold font-mono tabular-nums text-amber-800 mt-1.5">
              {resellerAdminProfit.costNotSetCount} টি অর্ডার
            </p>
            <p className="text-[11px] text-stone-600 mt-1">
              প্রফিটে ৳0 ধরা হয়েছে (ক্যাটালগে কস্টবিহীন প্রোডাক্ট: {resellerAdminProfit.productsWithoutCostCount} টি)
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
