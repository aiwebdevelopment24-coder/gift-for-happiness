import React, { useEffect, useRef, useState } from 'react';
import {
  X,
  Copy,
  RefreshCw,
  MessageCircle,
  Truck,
  Package,
  CheckCircle2,
  Clock,
  AlertCircle,
  ExternalLink
} from 'lucide-react';
import {
  ORDER_STATUSES,
  type CourierOption,
  type Order,
  type OrderStatus,
  type Product,
  type Profile,
  type SiteContent,
  type WalletRow,
  type WithdrawalRequest
} from '../types';
import {
  FULFILMENT_TIMELINE_STAGES,
  computeAdminPersonalOrderProfit,
  computeOrderProfit,
  computeOrderTotal,
  computeSellerOrderAdminCostAndProfit,
  convertDriveLinkToImageUrl,
  getOrderProductNames,
  getOrderStatusBadgeClass,
  getOrderTrackingInfo,
  isAdminPersonalOrder,
  isGoogleDriveUrl,
  resolveOrderFulfilmentStage,
  serializeProductImages,
  shortOrderCode,
  shortWithdrawalCode,
  type LiveCourierStatusInfo
} from '../lib/db';
import { ProductPhotoFields } from './ImageUpload';
import { generateBengaliCaptions } from '../lib/captions';

export function ProductDetailsModal({
  product,
  isAdmin,
  canOrder,
  onClose,
  onCopyCaption,
  onOrderProduct,
  onMessageAboutProduct
}: {
  product: Product;
  isAdmin: boolean;
  canOrder: boolean;
  onClose: () => void;
  onCopyCaption: (text: string) => void;
  onOrderProduct: (product: Product) => void;
  onMessageAboutProduct: (product: Product) => void;
}) {
  const profit = Math.max(0, Number(product.mrp) - Number(product.price));
  const [aiCaptions, setAiCaptions] = useState<string[]>([]);
  const [captionsLoading, setCaptionsLoading] = useState(false);
  const [captionAttempt, setCaptionAttempt] = useState(0);
  const [previousCaptions, setPreviousCaptions] = useState<string[]>([]);

  useEffect(() => {
    setAiCaptions([]);
    setCaptionAttempt(0);
    setPreviousCaptions([]);
    setCaptionsLoading(false);
  }, [product.id]);

  const handleGenerateCaptions = async () => {
    const nextAttempt = captionAttempt + 1;
    const history = Array.from(new Set([...previousCaptions, ...aiCaptions])).slice(-12);
    setCaptionsLoading(true);
    try {
      const list = await generateBengaliCaptions(product.title, product.description || '', {
        attempt: nextAttempt,
        previousCaptions: history
      });
      setCaptionAttempt(nextAttempt);
      setPreviousCaptions(Array.from(new Set([...history, ...list])).slice(-18));
      setAiCaptions(list);
    } finally {
      setCaptionsLoading(false);
    }
  };
  return (
    <div className="fixed inset-0 z-50 bg-stone-950/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-3xl max-w-2xl w-full p-6 sm:p-8 shadow-2xl border border-[#e6dfd0] space-y-5 max-h-[90vh] overflow-y-auto">
        <div className="flex justify-between items-start gap-3">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-stone-700">
              {product.category} • {product.condition}
            </span>
            <h3 className="text-xl font-bold text-[#083b28] mt-1">{product.title}</h3>
          </div>
          <button type="button" onClick={onClose} className="p-2 rounded-xl hover:bg-[#f4efe4] text-stone-700">
            <X className="w-5 h-5" />
          </button>
        </div>

        {(() => {
          const uploadedUrl = (
            product.uploaded_image_url ||
            (product.image_url && !isGoogleDriveUrl(product.image_url) ? product.image_url : '')
          ).trim();
          const driveLink = (
            product.drive_link ||
            (product.image_url && isGoogleDriveUrl(product.image_url) ? product.image_url : '')
          ).trim();
          const driveImageUrl = (
            product.drive_image_url ||
            (driveLink ? convertDriveLinkToImageUrl(driveLink) || '' : '')
          ).trim();
          const hasBoth = Boolean(uploadedUrl && (driveImageUrl || driveLink));

          if (!uploadedUrl && !driveImageUrl && !driveLink) return null;

          if (hasBoth) {
            return (
              <div className="space-y-3">
                <div className="rounded-2xl border border-[#e6dfd0] bg-[#faf7f0] overflow-hidden">
                  <img
                    src={uploadedUrl}
                    alt={`${product.title} — Uploaded Photo`}
                    className="block max-w-full h-auto mx-auto"
                  />
                  <div className="px-3.5 py-2 flex items-center justify-between gap-2 border-t border-[#e6dfd0] text-xs">
                    <span className="font-semibold text-stone-700">Uploaded Photo</span>
                    <a
                      href={uploadedUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-semibold text-[#0d5c3f] hover:text-[#083b28] inline-flex items-center gap-1"
                    >
                      Open <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                </div>
                <div className="rounded-2xl border border-[#e6dfd0] bg-[#faf7f0] overflow-hidden">
                  {driveImageUrl && (
                    <img
                      src={driveImageUrl}
                      alt={`${product.title} — Google Drive Photo`}
                      className="block max-w-full h-auto mx-auto"
                    />
                  )}
                  <div className="px-3.5 py-2 flex items-center justify-between gap-2 border-t border-[#e6dfd0] text-xs">
                    <span className="font-semibold text-stone-700">Google Drive Photo</span>
                    <a
                      href={driveLink || driveImageUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-semibold text-[#0d5c3f] hover:text-[#083b28] inline-flex items-center gap-1"
                    >
                      Open in Drive <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                </div>
              </div>
            );
          }

          if (uploadedUrl) {
            return (
              <div className="rounded-2xl border border-[#e6dfd0] bg-[#faf7f0] overflow-hidden">
                <img
                  src={uploadedUrl}
                  alt={product.title}
                  className="block max-w-full h-auto mx-auto"
                />
              </div>
            );
          }

          return (
            <div className="rounded-2xl border border-[#e6dfd0] bg-[#faf7f0] overflow-hidden">
              {driveImageUrl && (
                <img
                  src={driveImageUrl}
                  alt={product.title}
                  className="block max-w-full h-auto mx-auto"
                />
              )}
              {driveLink && (
                <div className="px-4 py-2.5 flex items-center justify-between gap-2 border-t border-[#e6dfd0] text-xs">
                  <span className="font-semibold text-stone-700">Google Drive Photo</span>
                  <a
                    href={driveLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-semibold text-[#0d5c3f] hover:text-[#083b28] inline-flex items-center gap-1"
                  >
                    Open in Google Drive <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              )}
            </div>
          );
        })()}

        <div className={`grid gap-3 text-center ${isAdmin ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-3'}`}>
          {isAdmin && (
            <div className="p-3 bg-[#faf7f0] rounded-2xl border border-[#e6dfd0]">
              <span className="text-[11px] font-medium text-stone-700 block">Cost (Admin Only)</span>
              <span className="text-lg font-bold font-mono tabular-nums text-stone-900">
                {product.cost !== null && product.cost !== undefined ? `৳${product.cost}` : '—'}
              </span>
            </div>
          )}
          <div className="p-3 bg-[#faf7f0] rounded-2xl border border-[#e6dfd0]">
            <span className="text-[11px] font-medium text-stone-700 block">Reseller Price</span>
            <span className="text-lg font-bold font-mono tabular-nums text-stone-900">৳{product.price}</span>
          </div>
          <div className="p-3 bg-[#faf7f0] rounded-2xl border border-[#e6dfd0]">
            <span className="text-[11px] font-medium text-stone-700 block">MRP</span>
            <span className="text-lg font-bold font-mono tabular-nums text-[#0d5c3f]">৳{product.mrp}</span>
          </div>
          <div className="p-3 bg-emerald-50 rounded-2xl border border-emerald-200">
            <span className="text-[11px] font-semibold text-[#0d5c3f] block">Profit / Unit</span>
            <span className="text-lg font-bold font-mono tabular-nums text-[#083b28]">৳{profit}</span>
          </div>
        </div>

        {product.description && (
          <div className="space-y-1">
            <h4 className="text-xs font-bold uppercase tracking-wider text-stone-700">Description</h4>
            <p className="text-sm text-stone-800 whitespace-pre-wrap leading-relaxed">{product.description}</p>
          </div>
        )}

        {!isAdmin && (
          <div className="mt-4 rounded-2xl border border-[#e6dfd0] bg-[#faf7f0] p-4">
            <div className="flex items-center justify-between gap-2">
              <h4 className="text-xs font-bold uppercase tracking-wider text-stone-700">AI Captions (Bengali)</h4>
              <button
                type="button"
                disabled={captionsLoading}
                onClick={handleGenerateCaptions}
                className="px-2.5 py-1.5 rounded-lg bg-[#0d5c3f] text-white text-xs font-semibold disabled:opacity-60"
              >
                {captionsLoading ? 'Writing...' : aiCaptions.length > 0 ? 'Regenerate' : 'Generate Captions'}
              </button>
            </div>
            <p className="mt-1 text-[11px] text-stone-500">
              Written from this product's own details only — no price, no invented details.
            </p>
            {aiCaptions.length > 0 && (
              <div className="mt-3 space-y-2">
                {aiCaptions.map((c, i) => (
                  <div key={`${captionAttempt}-${i}`} className="rounded-xl border border-[#e6dfd0] bg-white p-3">
                    <p className="text-sm leading-relaxed text-stone-800 whitespace-pre-line">{c}</p>
                    <button
                      type="button"
                      onClick={() => onCopyCaption(c)}
                      className="mt-2 px-2.5 py-1 rounded-lg bg-[#f4efe4] border border-[#e6dfd0] text-xs font-semibold text-stone-700 inline-flex items-center gap-1 hover:bg-[#ebe3d2]"
                    >
                      <Copy className="w-3.5 h-3.5" /> Copy caption {i + 1}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {product.caption && (
          <div className="p-4 rounded-2xl bg-[#faf7f0] border border-[#e6dfd0] space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-[#0d5c3f]">Bengali Selling Caption</span>
              <button
                type="button"
                onClick={() => onCopyCaption(product.caption)}
                className="px-3 py-1 rounded-lg bg-white border border-[#dfd7c5] hover:bg-[#f4efe4] text-xs font-semibold text-stone-700 flex items-center gap-1"
              >
                <Copy className="w-3.5 h-3.5" /> Copy
              </button>
            </div>
            <p className="text-sm text-stone-800 whitespace-pre-wrap leading-relaxed">{product.caption}</p>
          </div>
        )}

        <div className="flex flex-wrap justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={() => onMessageAboutProduct(product)}
            className="px-4 py-2.5 rounded-xl bg-[#f4efe4] hover:bg-[#ebe3d2] text-stone-800 text-xs font-semibold flex items-center gap-1.5"
          >
            <MessageCircle className="w-4 h-4" /> Message {isAdmin ? 'Seller' : 'Admin'}
          </button>
          {!isAdmin && canOrder && (
            <button
              type="button"
              onClick={() => onOrderProduct(product)}
              className="px-5 py-2.5 rounded-xl bg-[#0d5c3f] hover:bg-[#09442e] text-white text-xs font-semibold shadow-sm"
            >
              Create Manual Order
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export function OrderInspectionModal({
  order,
  products,
  sellerName,
  onClose,
  onSyncTracking,
  onMessageOrder,
  onBookCourier,
  onEditOrder,
  onRequestDeleteOrder,
  canEditOrder = false,
  deletionRequested = false,
  bookingError,
  isAdmin = false,
  liveCourierInfo = null,
  couriers = []
}: {
  order: Order;
  products: Product[];
  sellerName: string;
  onClose: () => void;
  onSyncTracking: (order: Order) => void;
  onMessageOrder: (order: Order) => void;
  onBookCourier?: (order: Order) => Promise<boolean>;
  onEditOrder?: (order: Order) => void;
  onRequestDeleteOrder?: (order: Order) => Promise<void> | void;
  canEditOrder?: boolean;
  deletionRequested?: boolean;
  bookingError?: string | null;
  isAdmin?: boolean;
  liveCourierInfo?: LiveCourierStatusInfo | null;
  couriers?: CourierOption[];
}) {
  const computedTotal = computeOrderTotal(order);
  const profit = computeOrderProfit(order, products);
  const { consignmentId, trackingCode, trackingUrl } = getOrderTrackingInfo(order);
  const [fetchedLiveInfo, setFetchedLiveInfo] = useState<LiveCourierStatusInfo | null>(null);
  const [bookingCourier, setBookingCourier] = useState(false);

  // Read-only live courier status check on modal open (never mutates DB)
  useEffect(() => {
    let cancelled = false;
    setFetchedLiveInfo(null);
    const trackingId = (order.tracking_id || '').trim();
    if (!trackingId || !couriers || couriers.length === 0) return;
    const courierObj =
      couriers.find((c) => c.name.toLowerCase() === (order.courier || '').toLowerCase()) ||
      couriers.find((c) => c.name.toLowerCase().includes('steadfast'));
    if (!courierObj?.apiKey) return;

    void (async () => {
      try {
        const res = await fetch('/api/track-courier', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            courierName: order.courier || courierObj.name,
            apiKey: courierObj.apiKey.trim(),
            secretKey: (courierObj.secretKey || '').trim(),
            trackingId
          })
        });
        const data = await res.json().catch(() => ({}));
        if (!cancelled && data?.success) {
          setFetchedLiveInfo({
            status: data.status,
            rawStatus: data.rawStatus,
            courierEntered: data.courierEntered,
            riderPhone: data.riderPhone
          });
        }
      } catch {
        // Ignore network errors in read-only probe
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [order.id, order.tracking_id, order.courier, couriers]);

  const effectiveLiveInfo = fetchedLiveInfo || liveCourierInfo || null;
  const { stageIndex, currentStage, courierEntered, riderPhone, rawCourierStatus } =
    resolveOrderFulfilmentStage(order, effectiveLiveInfo);
  const isTerminalNegative = order.status === 'Cancelled' || order.status === 'Returned';
  const displayStatusBadge = isTerminalNegative ? order.status : currentStage;
  const itemSummaryText = getOrderProductNames(order, products).join(' — ');
  const isAdminPersonal = isAdminPersonalOrder(order);
  const adminPersonalProfit = computeAdminPersonalOrderProfit(order);
  const sellerOrderAdminMetrics =
    isAdmin && !isAdminPersonal
      ? computeSellerOrderAdminCostAndProfit(order, products)
      : null;

  return (
    <div className="fixed inset-0 z-50 bg-stone-950/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-3xl max-w-2xl w-full p-6 sm:p-8 shadow-2xl border border-[#e6dfd0] space-y-5 max-h-[90vh] overflow-y-auto">
        <div className="flex justify-between items-start gap-3">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-xl font-bold text-[#0d5c3f] font-mono">{shortOrderCode(order.id)}</h3>
              <span className={`px-3 py-1 rounded-lg text-xs font-semibold ${getOrderStatusBadgeClass(displayStatusBadge)}`}>
                {displayStatusBadge}
              </span>
              {isAdminPersonal && (
                <span className="px-2.5 py-1 rounded-lg bg-amber-100 text-amber-900 border border-amber-200 text-xs font-bold">
                  Admin booking
                </span>
              )}
            </div>
            <p className="text-xs text-stone-600 mt-1">
              Created {new Date(order.created_at).toLocaleString()} • {isAdminPersonal ? 'Admin Personal Booking (Separate Accounting)' : `Assigned Seller: ${sellerName}`}
            </p>
          </div>
          <button type="button" onClick={onClose} className="p-2 rounded-xl hover:bg-[#f4efe4] text-stone-700">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="p-4 rounded-2xl bg-[#faf7f0] border border-[#e6dfd0] space-y-1 text-xs">
            <span className="font-bold text-stone-700 uppercase tracking-wider text-[10px]">Customer</span>
            <p className="font-bold text-sm text-stone-900">{order.customerName}</p>
            {order.customerPhone && <p className="font-mono text-stone-800">{order.customerPhone}</p>}
            <p className="text-stone-700">{order.customerAddress || order.address}</p>
            {order.giftNote && <p className="text-[#083b28] pt-1 font-semibold">Note: {order.giftNote}</p>}
          </div>

          <div className="p-4 rounded-2xl bg-[#faf7f0] border border-[#e6dfd0] space-y-1 text-xs">
            <span className="font-bold text-stone-700 uppercase tracking-wider text-[10px]">Courier & Totals</span>
            <p className="font-bold text-sm text-[#0d5c3f] flex items-center gap-1.5">
              <Truck className="w-4 h-4 shrink-0" /> {order.courier}
            </p>
            {!consignmentId && !trackingUrl ? (
              <div className="space-y-1">
                <p className="text-xs text-stone-500 italic">Not booked yet</p>
                {bookingError && (
                  <p className="text-[11px] text-rose-700 font-semibold break-words">
                    Booking error: {bookingError}
                  </p>
                )}
              </div>
            ) : (
              <div className="space-y-1 py-0.5">
                <p className="text-[11px] font-semibold text-emerald-800">
                  Booking status: Booked ({order.courier}{rawCourierStatus ? ` • ${rawCourierStatus}` : ''})
                </p>
                <p className="font-mono text-stone-900 font-bold break-all">
                  <span className="text-stone-500 font-sans font-medium">Consignment ID: </span>
                  {consignmentId || '—'}
                </p>
                {trackingCode && trackingCode !== consignmentId.replace(/^#/, '') && (
                  <p className="font-mono text-[11px] text-stone-700 break-all">
                    <span className="text-stone-500 font-sans font-medium">Tracking Code: </span>
                    {trackingCode}
                  </p>
                )}
                {trackingUrl && (
                  <div className="space-y-1 pt-0.5">
                    <a
                      href={trackingUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-semibold text-[#0d5c3f] hover:text-[#083b28] underline underline-offset-2 break-all"
                    >
                      <span>{trackingUrl.replace(/^https?:\/\//, '')}</span>
                      <ExternalLink className="w-3 h-3 shrink-0" />
                    </a>
                    {courierEntered ? (
                      <p className="text-[11px] text-emerald-800 font-semibold leading-snug">
                        Parcel entered by courier — tracking link is now working. (কুরিয়ার পার্সেলটি এন্ট্রি করেছে — ট্র্যাকিং লিংকটি এখন কাজ করছে।)
                      </p>
                    ) : (
                      <p className="text-[11px] text-amber-900 bg-amber-50 border border-amber-200 rounded-lg px-2 py-1 font-medium leading-snug">
                        Tracking link will work once the courier receives and makes their entry (Stage 3: Courier Received). / কুরিয়ার পার্সেলটি রিসিভ করে এন্ট্রি দিলে ট্র্যাকিং লিংকটি কাজ করবে।
                      </p>
                    )}
                  </div>
                )}
              </div>
            )}
            <p className="font-mono tabular-nums text-stone-800">Subtotal: ৳{order.subtotal} + Delivery: ৳{order.delivery_charge}</p>
            {order.advancePaid > 0 && <p className="font-mono tabular-nums text-stone-800">Advance Paid: -৳{order.advancePaid}</p>}
            {computedTotal === 0 ? (
              <p className="font-mono tabular-nums font-bold text-[#0d5c3f]">
                COD: ৳0 <span className="font-sans text-xs font-semibold text-emerald-700">(Fully paid — No COD due)</span>
              </p>
            ) : (
              <p className="font-mono tabular-nums font-bold text-stone-900">Total / COD: ৳{computedTotal}</p>
            )}
            {isAdminPersonal ? (
              <>
                <p className="font-mono tabular-nums text-stone-700">
                  Cost: ৳{order.adminPersonalMeta?.sellerCost ?? 0}
                </p>
                <p className="font-mono tabular-nums font-bold text-[#0d5c3f]">
                  Admin Net Profit: ৳{adminPersonalProfit}
                </p>
              </>
            ) : (
              <>
                <p className="font-mono tabular-nums font-bold text-[#0d5c3f]">Seller Profit: ৳{profit}</p>
                {isAdmin && sellerOrderAdminMetrics && (
                  <>
                    <p className="font-mono tabular-nums text-stone-700">
                      Cost:{' '}
                      {sellerOrderAdminMetrics.totalCost !== null
                        ? `৳${sellerOrderAdminMetrics.totalCost}`
                        : '—'}
                    </p>
                    <p className="font-mono tabular-nums font-bold text-[#083b28]">
                      Admin Profit:{' '}
                      {sellerOrderAdminMetrics.adminProfit !== null
                        ? `৳${sellerOrderAdminMetrics.adminProfit}`
                        : '—'}
                    </p>
                  </>
                )}
              </>
            )}
          </div>
        </div>

        <div className="space-y-2">
          <h4 className="text-xs font-bold uppercase tracking-wider text-stone-700">Order Items</h4>
          <div className="divide-y divide-[#ece5d5] border border-[#e6dfd0] rounded-2xl overflow-hidden">
            {order.items.length > 0 ? (
              order.items.map((item) => {
                const prod = products.find((p) => p.id === item.product_id);
                const qty = Math.max(1, Number(item.qty) || 1);
                const unitPrice = Math.max(0, Number(item.price) || 0);
                return (
                  <div key={item.id} className="p-3.5 flex items-center justify-between gap-3 text-sm bg-white">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Package className="w-4 h-4 text-[#c9a227] shrink-0" />
                      <div className="min-w-0">
                        <span className="font-semibold text-stone-900 block truncate">
                          {prod?.title || 'Product'} × {qty}
                        </span>
                        <span className="text-[11px] font-mono tabular-nums text-stone-600 block">
                          Unit selling price: ৳{unitPrice}
                        </span>
                      </div>
                    </div>
                    <span className="font-mono tabular-nums font-bold text-stone-900 shrink-0">৳{unitPrice * qty}</span>
                  </div>
                );
              })
            ) : order.adminPersonalMeta?.items && order.adminPersonalMeta.items.length > 0 ? (
              order.adminPersonalMeta.items.map((customItem, idx) => {
                const qty = Math.max(1, Number(customItem.qty) || 1);
                return (
                  <div key={`${customItem.name}-${idx}`} className="p-3.5 flex items-center justify-between gap-3 text-sm bg-white">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Package className="w-4 h-4 text-[#c9a227] shrink-0" />
                      <div className="min-w-0">
                        <span className="font-semibold text-stone-900 block truncate">
                          {customItem.name} × {qty}
                        </span>
                        <span className="text-[11px] text-amber-800 font-semibold block">
                          Admin booking (no catalog item)
                        </span>
                      </div>
                    </div>
                    {idx === 0 && (
                      <span className="font-mono tabular-nums font-bold text-stone-900 shrink-0">
                        ৳{order.subtotal}
                      </span>
                    )}
                  </div>
                );
              })
            ) : (
              <div className="p-4 text-xs text-stone-600">No item rows linked.</div>
            )}
          </div>
        </div>

        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <h4 className="text-xs font-bold uppercase tracking-wider text-stone-700">Fulfillment Timeline</h4>
            {consignmentId && (
              <span className="text-xs font-mono font-semibold text-[#0d5c3f]">
                Consignment ID: {consignmentId}
              </span>
            )}
          </div>

          {itemSummaryText && (
            <div className="px-3.5 py-2.5 rounded-xl bg-[#faf7f0] border border-[#e6dfd0] text-xs text-stone-800">
              <span className="font-bold text-stone-700">Parcel Items: </span>
              <span className="font-semibold text-stone-900">{itemSummaryText}</span>
            </div>
          )}

          <div className={`px-3.5 py-2 rounded-xl border text-xs flex flex-wrap items-center justify-between gap-2 ${
            computedTotal === 0
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-[#faf7f0] border-[#e6dfd0] text-stone-800'
          }`}>
            <span className="font-semibold">
              {computedTotal === 0
                ? 'Payment Status: Fully paid — No COD due'
                : order.advancePaid > 0
                ? `Payment Status: Advance ৳${order.advancePaid} paid`
                : 'Payment Status: Cash on Delivery'}
            </span>
            <span className="font-mono tabular-nums font-bold">
              COD: ৳{computedTotal}
            </span>
          </div>

          {isTerminalNegative && (
            <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-900 text-xs font-semibold space-y-1">
              <div className="flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-rose-700 shrink-0" />
                <span>This order is marked as {order.status}.</span>
              </div>
              <p className="text-rose-800 pl-6">
                {order.status === 'Cancelled'
                  ? 'দুঃখিত, এই অর্ডারটি বাতিল (Cancelled) করা হয়েছে।'
                  : 'পার্সেলটি ডেলিভারি না হয়ে রিটার্ন (Returned) এসেছে।'}
              </p>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {FULFILMENT_TIMELINE_STAGES.map((item, idx) => {
              const done = !isTerminalNegative && stageIndex >= idx;
              const isCurrent = !isTerminalNegative && stageIndex === idx;
              return (
                <div
                  key={item.stage}
                  className={`p-3 rounded-2xl border text-xs space-y-1.5 transition-colors ${
                    isCurrent
                      ? 'bg-emerald-50/90 border-[#0d5c3f] text-[#083b28] ring-1 ring-[#0d5c3f]/30'
                      : done
                      ? 'bg-emerald-50/50 border-emerald-200 text-[#083b28]'
                      : 'bg-[#faf7f0] border-[#e6dfd0] text-stone-600'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      {done ? (
                        <CheckCircle2 className="w-4 h-4 shrink-0 text-[#0d5c3f]" />
                      ) : (
                        <Clock className="w-4 h-4 shrink-0 text-stone-400" />
                      )}
                      <span className="font-bold text-stone-900">
                        {idx + 1}. {item.stage}
                      </span>
                    </div>
                    {isCurrent && (
                      <span className="px-2 py-0.5 rounded-md bg-[#0d5c3f] text-white text-[10px] font-bold uppercase shrink-0">
                        Current
                      </span>
                    )}
                  </div>

                  <p className="text-[11px] leading-relaxed text-stone-700 pl-6">
                    {item.bengali}
                  </p>

                  {item.stage === 'Courier Booking' && (
                    <div className="pl-6 pt-0.5 text-[11px] space-y-0.5">
                      {itemSummaryText && (
                        <p className="font-semibold text-stone-800">
                          Items: {itemSummaryText}
                        </p>
                      )}
                      <p className={`font-mono font-semibold ${computedTotal === 0 ? 'text-emerald-800' : 'text-stone-800'}`}>
                        {computedTotal === 0 ? 'COD: ৳0 (Fully paid — No COD due)' : `COD Due: ৳${computedTotal}`}
                      </p>
                      {consignmentId && (
                        <>
                          <p className="font-mono font-semibold text-stone-900">
                            Consignment ID: {consignmentId}
                          </p>
                          {!courierEntered && (
                            <p className="text-amber-900 font-medium">
                              Status: Auto-booked ({rawCourierStatus || 'in_review'}) — tracking link will work once courier makes entry.
                            </p>
                          )}
                        </>
                      )}
                    </div>
                  )}

                  {item.stage === 'Courier Received' && trackingUrl && (
                    <div className="pl-6 pt-0.5 text-[11px]">
                      {courierEntered ? (
                        <a
                          href={trackingUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 font-semibold text-[#0d5c3f] hover:text-[#083b28] underline underline-offset-2 break-all"
                        >
                          <span>Tracking Link Active ({trackingUrl.replace(/^https?:\/\//, '')})</span>
                          <ExternalLink className="w-3 h-3 shrink-0" />
                        </a>
                      ) : (
                        <span className="text-stone-500">
                          Tracking link activates once courier receives &amp; enters parcel.
                        </span>
                      )}
                    </div>
                  )}

                  {item.stage === 'Rider Assign' && (
                    <div className="pl-6 pt-0.5 text-[11px]">
                      <p className="font-semibold text-stone-800">
                        Rider Phone / রাইডারের ফোন নম্বর:{' '}
                        {riderPhone ? (
                          <a
                            href={`tel:${riderPhone}`}
                            className="font-mono font-bold text-[#0d5c3f] underline underline-offset-2"
                          >
                            {riderPhone}
                          </a>
                        ) : (
                          <span className="font-normal text-stone-500">
                            {stageIndex >= 4 ? 'কুরিয়ার থেকে আপডেট হবে' : 'রাইডার অ্যাসাইন হলে নম্বর যুক্ত হবে'}
                          </span>
                        )}
                      </p>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <div className="flex flex-wrap justify-end gap-2 pt-2">
          {canEditOrder && onEditOrder && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onEditOrder(order);
              }}
              className="px-4 py-2 rounded-xl bg-[#f4efe4] hover:bg-[#ebe3d2] text-stone-900 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              Edit Order
            </button>
          )}
          {!isAdmin && canEditOrder && onRequestDeleteOrder && (
            <button
              type="button"
              onClick={() => void onRequestDeleteOrder(order)}
              className={`px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer border ${
                deletionRequested
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-amber-50 hover:bg-amber-100 border-amber-200 text-amber-900'
              }`}
            >
              {deletionRequested ? 'অ্যাডমিনকে জানানো হয়েছে' : 'ডিলিটের জন্য অ্যাডমিনকে জানান'}
            </button>
          )}
          <button
            type="button"
            onClick={() => onMessageOrder(order)}
            className="px-4 py-2 rounded-xl bg-[#f4efe4] hover:bg-[#ebe3d2] text-stone-800 text-xs font-semibold flex items-center gap-1.5"
          >
            <MessageCircle className="w-3.5 h-3.5" /> Message about Order
          </button>
          {!consignmentId && !trackingUrl && (!order.courier || order.courier.toLowerCase().includes('steadfast')) && onBookCourier && (
            <button
              type="button"
              disabled={bookingCourier}
              onClick={async () => {
                setBookingCourier(true);
                try {
                  await onBookCourier(order);
                } finally {
                  setBookingCourier(false);
                }
              }}
              className="px-4 py-2 rounded-xl bg-[#c9a227] hover:bg-[#b08d1f] text-white text-xs font-semibold flex items-center gap-1.5 disabled:opacity-60"
            >
              <Truck className="w-3.5 h-3.5" />
              {bookingCourier ? 'Booking...' : 'Book Courier'}
            </button>
          )}
          <button
            type="button"
            onClick={() => onSyncTracking(order)}
            className="px-4 py-2 rounded-xl bg-[#0d5c3f] hover:bg-[#09442e] text-white text-xs font-semibold flex items-center gap-1.5"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Sync Courier Status
          </button>
        </div>
      </div>
    </div>
  );
}

export function ProductEditorModal({
  mode,
  initial,
  categories,
  sellers,
  cloudinaryCloudName,
  cloudinaryUploadPreset,
  busy,
  onClose,
  onSave
}: {
  mode: 'add' | 'edit';
  initial?: Product | null;
  categories: string[];
  sellers: Profile[];
  cloudinaryCloudName: string;
  cloudinaryUploadPreset: string;
  busy: boolean;
  onClose: () => void;
  onSave: (data: {
    id?: string;
    title: string;
    category: string;
    condition: string;
    price: number;
    mrp: number;
    cost: number | null;
    status: string;
    seller_id: string | null;
    description: string;
    caption: string;
    image_url: string;
    uploaded_image_url: string;
    drive_link: string;
  }) => Promise<void>;
}) {
  const [title, setTitle] = useState(initial?.title || '');
  const [category, setCategory] = useState(initial?.category || categories[0] || 'Miniature Bookshelves');
  const [price, setPrice] = useState(initial ? String(initial.price) : '1250');
  const [mrp, setMrp] = useState(initial ? String(initial.mrp) : '1850');
  const [cost, setCost] = useState(
    initial?.cost !== null && initial?.cost !== undefined ? String(initial.cost) : ''
  );
  const [status, setStatus] = useState(initial?.status || 'In Stock');
  const [sellerId, setSellerId] = useState(initial?.seller_id || '');
  const [description, setDescription] = useState(initial?.description || '');
  const [caption, setCaption] = useState(initial?.caption || '');
  const [uploadedImageUrl, setUploadedImageUrl] = useState(
    initial?.uploaded_image_url !== undefined
      ? initial.uploaded_image_url
      : initial?.image_url && !isGoogleDriveUrl(initial.image_url)
      ? initial.image_url
      : ''
  );
  const [driveLink, setDriveLink] = useState(
    initial?.drive_link !== undefined
      ? initial.drive_link
      : initial?.image_url && isGoogleDriveUrl(initial.image_url)
      ? initial.image_url
      : ''
  );

  const profitPreview = Math.max(0, (Number(mrp) || 0) - (Number(price) || 0));
  const parsedCost =
    cost.trim() === ''
      ? null
      : Number.isFinite(Number(cost))
      ? Math.max(0, Number(cost))
      : null;
  const adminMarginPreview =
    parsedCost !== null ? (Number(price) || 0) - parsedCost : null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanUploaded = uploadedImageUrl.trim();
    const cleanDrive = driveLink.trim();
    await onSave({
      id: initial?.id,
      title: title.trim(),
      category,
      condition: initial?.condition || 'Handmade',
      price: Math.max(0, Number(price) || 0),
      mrp: Math.max(0, Number(mrp) || 0),
      cost: parsedCost,
      status,
      seller_id: sellerId || null,
      description,
      caption,
      image_url: serializeProductImages(cleanUploaded, cleanDrive),
      uploaded_image_url: cleanUploaded,
      drive_link: cleanDrive
    });
  };

  return (
    <div className="fixed inset-0 z-50 bg-stone-950/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-3xl max-w-2xl w-full p-6 sm:p-8 shadow-2xl border border-[#e6dfd0] space-y-5 max-h-[90vh] overflow-y-auto">
        <div className="flex justify-between items-center">
          <h3 className="text-xl font-bold text-[#083b28]">
            {mode === 'add' ? 'Add New Product' : 'Edit Product'}
          </h3>
          <button type="button" onClick={onClose} className="p-2 rounded-xl hover:bg-[#f4efe4] text-stone-700">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1">Product Title</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-4 py-2.5 bg-[#faf7f0] border border-[#dfd7c5] rounded-xl text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#0d5c3f]/30 focus:border-[#0d5c3f]"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3 py-2.5 bg-[#faf7f0] border border-[#dfd7c5] rounded-xl text-sm"
              >
                {(initial?.category && !categories.includes(initial.category)
                  ? [initial.category, ...categories]
                  : categories
                ).map((cat) => (
                  <option key={cat} value={cat}>{cat}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">Stock Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="w-full px-3 py-2.5 bg-[#faf7f0] border border-[#dfd7c5] rounded-xl text-sm"
              >
                <option value="In Stock">In Stock</option>
                <option value="Low Stock">Low Stock</option>
                <option value="Made to Order">Made to Order</option>
                <option value="Out of Stock">Out of Stock</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                Cost (৳ — Admin Only)
              </label>
              <input
                type="number"
                min={0}
                value={cost}
                onChange={(e) => setCost(e.target.value)}
                placeholder="Optional"
                className="w-full px-3 py-2.5 bg-[#faf7f0] border border-[#dfd7c5] rounded-xl text-sm font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">Reseller Price (৳)</label>
              <input
                type="number"
                min={0}
                required
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                className="w-full px-3 py-2.5 bg-[#faf7f0] border border-[#dfd7c5] rounded-xl text-sm font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">MRP (৳)</label>
              <input
                type="number"
                min={0}
                required
                value={mrp}
                onChange={(e) => setMrp(e.target.value)}
                className="w-full px-3 py-2.5 bg-[#faf7f0] border border-[#dfd7c5] rounded-xl text-sm font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#0d5c3f] mb-1">Seller Profit (৳)</label>
              <div className="px-3 py-2.5 bg-emerald-50 border border-emerald-200 rounded-xl text-sm font-mono tabular-nums font-bold text-[#083b28]">
                ৳{profitPreview}
              </div>
            </div>
          </div>
          <p className="text-[11px] text-stone-600 -mt-2">
            Admin Profit per unit (Reseller − Cost):{' '}
            <strong className="font-mono text-[#083b28]">
              {adminMarginPreview !== null ? `৳${adminMarginPreview}` : '—'}
            </strong>{' '}
            • Cost is hidden from sellers.
          </p>

            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">Assigned Seller (Optional)</label>
              <select
                value={sellerId}
                onChange={(e) => setSellerId(e.target.value)}
                className="w-full px-3 py-2.5 bg-[#faf7f0] border border-[#dfd7c5] rounded-xl text-sm"
              >
                <option value="">Admin / Catalog Item</option>
                {sellers.map((s) => (
                  <option key={s.id} value={s.id}>{s.name} ({s.shop_name || s.email})</option>
                ))}
              </select>
            </div>
          
          <ProductPhotoFields
            label="Product Photo"
            uploadedUrl={uploadedImageUrl}
            onUploadedUrlChange={setUploadedImageUrl}
            driveLink={driveLink}
            onDriveLinkChange={setDriveLink}
            cloudName={cloudinaryCloudName}
            uploadPreset={cloudinaryUploadPreset}
            disabled={busy}
          />

          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1">Description</label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-4 py-2.5 bg-[#faf7f0] border border-[#dfd7c5] rounded-xl text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1">Bengali Caption (No price)</label>
            <textarea
              rows={2}
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              className="w-full px-4 py-2.5 bg-[#faf7f0] border border-[#dfd7c5] rounded-xl text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={busy}
            className="w-full py-3 bg-[#0d5c3f] hover:bg-[#09442e] disabled:opacity-50 text-white font-semibold text-sm rounded-xl shadow-md"
          >
            {busy ? 'Saving...' : mode === 'add' ? 'Save Product to Supabase' : 'Update Product'}
          </button>
        </form>
      </div>
    </div>
  );
}

export function EditOrderModal({
  order,
  products = [],
  couriers,
  busy,
  isSellerOnly = false,
  onClose,
  onSave
}: {
  order: Order;
  products?: Product[];
  couriers: CourierOption[];
  busy: boolean;
  isSellerOnly?: boolean;
  onClose: () => void;
  onSave: (updated: Order) => Promise<void>;
}) {
  const isAdminPersonal = !isSellerOnly && isAdminPersonalOrder(order);
  const [customerName, setCustomerName] = useState(order.customerName);
  const [customerPhone, setCustomerPhone] = useState(order.customerPhone);
  const [customerAddress, setCustomerAddress] = useState(order.customerAddress);
  const [giftNote, setGiftNote] = useState(order.giftNote);
  const [riderPhone, setRiderPhone] = useState(order.riderPhone || '');
  const [sellerCost, setSellerCost] = useState(String(order.adminPersonalMeta?.sellerCost ?? 0));
  const [itemQtys, setItemQtys] = useState<Record<string, string>>(() => {
    const initial: Record<string, string> = {};
    for (const item of order.items) {
      initial[item.id] = String(Math.max(1, Number(item.qty) || 1));
    }
    return initial;
  });
  const [itemPrices, setItemPrices] = useState<Record<string, string>>(() => {
    const initial: Record<string, string> = {};
    for (const item of order.items) {
      initial[item.id] = String(item.price);
    }
    return initial;
  });
  const [subtotal, setSubtotal] = useState(String(order.subtotal));
  const [deliveryCharge, setDeliveryCharge] = useState(String(order.delivery_charge));
  const [advancePaid, setAdvancePaid] = useState(String(order.advancePaid));
  const [courier, setCourier] = useState(order.courier);
  const [trackingId, setTrackingId] = useState(order.tracking_id);
  const [status, setStatus] = useState<OrderStatus>(order.status);

  const numericSubtotal = Math.max(0, Number(subtotal) || 0);
  const numericSellerCost = Math.max(0, Number(sellerCost) || 0);
  const liveTotal = Math.max(0, numericSubtotal + (Number(deliveryCharge) || 0) - (Number(advancePaid) || 0));

  const resolvedItemsForPreview = order.items.map((item) => {
    const rawQty = itemQtys[item.id];
    const parsedQty = Math.max(1, Number(rawQty) || Math.max(1, Number(item.qty) || 1));
    const raw = itemPrices[item.id];
    const parsed = raw !== undefined && raw.trim() !== '' ? Math.max(0, Number(raw) || 0) : item.price;
    return { ...item, qty: parsedQty, price: parsed };
  });

  const liveProfit = isAdminPersonal
    ? Math.max(0, numericSubtotal - numericSellerCost)
    : computeOrderProfit(
        { ...order, subtotal: numericSubtotal, items: resolvedItemsForPreview },
        products
      );
  const liveAdminMetrics =
    !isSellerOnly && !isAdminPersonal
      ? computeSellerOrderAdminCostAndProfit(
          { ...order, subtotal: numericSubtotal, items: resolvedItemsForPreview },
          products
        )
      : null;

  const handleSubtotalChange = (val: string) => {
    setSubtotal(val);
    if (order.items.length === 1) {
      const single = order.items[0];
      const nextQty = Math.max(1, Number(itemQtys[single.id]) || Math.max(1, Number(single.qty) || 1));
      const nextSub = Math.max(0, Number(val) || 0);
      const nextUnit = Math.round(nextSub / nextQty);
      setItemPrices({ [single.id]: String(nextUnit) });
    }
  };

  const recomputeSubtotalFromItems = (nextQtys: Record<string, string>, nextPrices: Record<string, string>) => {
    const nextSub = order.items.reduce((sum, item) => {
      const qtyVal = Math.max(1, Number(nextQtys[item.id]) || Math.max(1, Number(item.qty) || 1));
      const rawPrice = nextPrices[item.id];
      const unit = rawPrice !== undefined && rawPrice.trim() !== '' ? Math.max(0, Number(rawPrice) || 0) : 0;
      return sum + unit * qtyVal;
    }, 0);
    setSubtotal(String(nextSub));
  };

  const handleItemQtyChange = (itemId: string, val: string) => {
    const nextMap = { ...itemQtys, [itemId]: val };
    setItemQtys(nextMap);
    recomputeSubtotalFromItems(nextMap, itemPrices);
  };

  const handleItemUnitPriceChange = (itemId: string, val: string) => {
    const nextMap = { ...itemPrices, [itemId]: val };
    setItemPrices(nextMap);
    recomputeSubtotalFromItems(itemQtys, nextMap);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const updatedItems = order.items.map((item) => {
      const nextQty = Math.max(1, Number(itemQtys[item.id]) || Math.max(1, Number(item.qty) || 1));
      const raw = itemPrices[item.id];
      const parsed = raw !== undefined && raw.trim() !== '' ? Math.max(0, Number(raw) || 0) : item.price;
      if (order.items.length === 1) {
        const expectedSub = parsed * nextQty;
        const nextUnit =
          expectedSub === numericSubtotal
            ? parsed
            : Math.max(0, Math.round(numericSubtotal / nextQty));
        return { ...item, qty: nextQty, price: nextUnit };
      }
      return { ...item, qty: nextQty, price: parsed };
    });
    await onSave({
      ...order,
      items: updatedItems,
      adminPersonalMeta: isAdminPersonal
        ? {
            items: order.adminPersonalMeta?.items || [],
            sellerCost: numericSellerCost,
            sellingPrice: numericSubtotal,
            deliveryZone: order.adminPersonalMeta?.deliveryZone
          }
        : order.adminPersonalMeta,
      customerName: customerName.trim(),
      customerPhone: customerPhone.trim(),
      customerAddress: customerAddress.trim(),
      giftNote: giftNote.trim(),
      riderPhone: isSellerOnly ? order.riderPhone : riderPhone.trim() || undefined,
      subtotal: numericSubtotal,
      delivery_charge: Math.max(0, Number(deliveryCharge) || 0),
      advancePaid: Math.max(0, Number(advancePaid) || 0),
      total: liveTotal,
      courier,
      tracking_id: isSellerOnly ? order.tracking_id : trackingId.trim(),
      status: isSellerOnly ? order.status : status
    });
  };

  return (
    <div className="fixed inset-0 z-50 bg-stone-950/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-3xl max-w-xl w-full p-6 sm:p-8 shadow-2xl border border-[#e6dfd0] space-y-5 max-h-[90vh] overflow-y-auto">
        <div className="flex justify-between items-center">
          <h3 className="text-xl font-bold text-[#083b28]">Edit Order {shortOrderCode(order.id)}</h3>
          <button type="button" onClick={onClose} className="p-2 rounded-xl hover:bg-[#f4efe4] text-stone-700">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">Customer Name</label>
              <input
                type="text"
                required
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                className="w-full px-3 py-2.5 bg-[#faf7f0] border border-[#dfd7c5] rounded-xl text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">Customer Phone</label>
              <input
                type="text"
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                className="w-full px-3 py-2.5 bg-[#faf7f0] border border-[#dfd7c5] rounded-xl text-sm font-mono"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1">Delivery Address</label>
            <input
              type="text"
              required
              value={customerAddress}
              onChange={(e) => setCustomerAddress(e.target.value)}
              className="w-full px-3 py-2.5 bg-[#faf7f0] border border-[#dfd7c5] rounded-xl text-sm"
            />
          </div>

          {order.items.length > 0 && (
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-stone-700">Order Items (Qty &amp; Unit Selling Price ৳)</label>
              <div className="divide-y divide-[#ece5d5] border border-[#e6dfd0] rounded-2xl overflow-hidden bg-[#faf7f0]">
                {order.items.map((item) => {
                  const prod = products.find((p) => p.id === item.product_id);
                  return (
                    <div key={item.id} className="p-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-stone-900 truncate flex-1 min-w-[140px]">
                        {prod?.title || 'Product'}
                      </span>
                      <div className="flex items-center gap-2 shrink-0">
                        <label className="text-[11px] font-semibold text-stone-600">Qty</label>
                        <input
                          type="number"
                          min={1}
                          value={itemQtys[item.id] ?? String(Math.max(1, Number(item.qty) || 1))}
                          onChange={(e) => handleItemQtyChange(item.id, e.target.value)}
                          className="w-16 px-2 py-1.5 bg-white border border-[#dfd7c5] rounded-lg text-sm font-mono tabular-nums text-center"
                        />
                        <label className="text-[11px] font-semibold text-stone-600">Price</label>
                        <input
                          type="number"
                          min={0}
                          value={itemPrices[item.id] ?? String(item.price)}
                          onChange={(e) => handleItemUnitPriceChange(item.id, e.target.value)}
                          className="w-24 px-2.5 py-1.5 bg-white border border-[#dfd7c5] rounded-lg text-sm font-mono tabular-nums text-right"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">Selling Price (৳)</label>
              <input
                type="number"
                min={0}
                value={subtotal}
                onChange={(e) => handleSubtotalChange(e.target.value)}
                className="w-full px-3 py-2.5 bg-[#faf7f0] border border-[#dfd7c5] rounded-xl text-sm font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">Delivery (৳)</label>
              <input
                type="number"
                min={0}
                value={deliveryCharge}
                onChange={(e) => setDeliveryCharge(e.target.value)}
                className="w-full px-3 py-2.5 bg-[#faf7f0] border border-[#dfd7c5] rounded-xl text-sm font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">Advance (৳)</label>
              <input
                type="number"
                min={0}
                value={advancePaid}
                onChange={(e) => setAdvancePaid(e.target.value)}
                className="w-full px-3 py-2.5 bg-[#faf7f0] border border-[#dfd7c5] rounded-xl text-sm font-mono tabular-nums"
              />
            </div>
          </div>

          {isAdminPersonal && (
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">Cost (৳)</label>
              <input
                type="number"
                min={0}
                value={sellerCost}
                onChange={(e) => setSellerCost(e.target.value)}
                className="w-full px-3 py-2.5 bg-[#faf7f0] border border-[#dfd7c5] rounded-xl text-sm font-mono tabular-nums"
              />
            </div>
          )}

          <div className="p-3 rounded-xl bg-[#faf7f0] border border-[#e6dfd0] space-y-1 text-xs font-mono tabular-nums">
            <div className="flex justify-between items-center">
              <span className="text-stone-600 font-sans">Computed Total / COD:</span>
              <span className="font-bold text-base text-[#0d5c3f]">৳{liveTotal}</span>
            </div>
            {(products.length > 0 || isAdminPersonal) && (
              <div className="flex justify-between items-center">
                <span className="text-stone-600 font-sans">
                  {isAdminPersonal ? 'Admin Net Profit:' : 'Seller Profit:'}
                </span>
                <span className="font-bold text-[#083b28]">৳{liveProfit}</span>
              </div>
            )}
            {liveAdminMetrics && (
              <>
                <div className="flex justify-between items-center">
                  <span className="text-stone-600 font-sans">Cost:</span>
                  <span className="font-semibold text-stone-900">
                    {liveAdminMetrics.totalCost !== null ? `৳${liveAdminMetrics.totalCost}` : '—'}
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-stone-600 font-sans">Admin Profit:</span>
                  <span className="font-bold text-[#083b28]">
                    {liveAdminMetrics.adminProfit !== null ? `৳${liveAdminMetrics.adminProfit}` : '—'}
                  </span>
                </div>
              </>
            )}
          </div>

          {!isSellerOnly ? (
            <>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">Courier</label>
                  <select
                    value={courier}
                    onChange={(e) => setCourier(e.target.value)}
                    className="w-full px-3 py-2.5 bg-[#faf7f0] border border-[#dfd7c5] rounded-xl text-sm"
                  >
                    {couriers.map((c) => (
                      <option key={c.id} value={c.name}>{c.name}</option>
                    ))}
                    {!couriers.some((c) => c.name === courier) && (
                      <option value={courier}>{courier}</option>
                    )}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">Tracking ID</label>
                  <input
                    type="text"
                    value={trackingId}
                    onChange={(e) => setTrackingId(e.target.value)}
                    className="w-full px-3 py-2.5 bg-[#faf7f0] border border-[#dfd7c5] rounded-xl text-sm font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">Order Status</label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as OrderStatus)}
                    className="w-full px-3 py-2.5 bg-[#faf7f0] border border-[#dfd7c5] rounded-xl text-sm font-semibold"
                  >
                    {ORDER_STATUSES.map((st) => (
                      <option key={st} value={st}>{st}</option>
                    ))}
                    {!ORDER_STATUSES.includes(status) && (
                      <option value={status}>{status}</option>
                    )}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">Rider Phone (Rider Assign Stage)</label>
                  <input
                    type="text"
                    placeholder="e.g. 017XXXXXXXX"
                    value={riderPhone}
                    onChange={(e) => setRiderPhone(e.target.value)}
                    className="w-full px-3 py-2.5 bg-[#faf7f0] border border-[#dfd7c5] rounded-xl text-sm font-mono"
                  />
                </div>
              </div>
            </>
          ) : (
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">Courier</label>
              <select
                value={courier}
                onChange={(e) => setCourier(e.target.value)}
                className="w-full px-3 py-2.5 bg-[#faf7f0] border border-[#dfd7c5] rounded-xl text-sm"
              >
                {couriers.map((c) => (
                  <option key={c.id} value={c.name}>{c.name}</option>
                ))}
                {!couriers.some((c) => c.name === courier) && (
                  <option value={courier}>{courier}</option>
                )}
              </select>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1">Gift Note (Optional)</label>
            <input
              type="text"
              value={giftNote}
              onChange={(e) => setGiftNote(e.target.value)}
              className="w-full px-3 py-2.5 bg-[#faf7f0] border border-[#dfd7c5] rounded-xl text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={busy}
            className="w-full py-3 bg-[#0d5c3f] hover:bg-[#09442e] disabled:opacity-50 text-white font-semibold text-sm rounded-xl shadow-md"
          >
            {busy ? 'Saving...' : 'Save Order Changes'}
          </button>
        </form>
      </div>
    </div>
  );
}

export function AdminCreateOrderModal({
  products,
  sellers,
  couriers,
  siteContent,
  busy,
  onClose,
  onCreate
}: {
  products: Product[];
  sellers: Profile[];
  couriers: CourierOption[];
  siteContent: SiteContent;
  busy: boolean;
  onClose: () => void;
  onCreate: (payload: {
    sellerId: string;
    items: Array<{
      productId: string;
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
    giftNote: string;
  }) => Promise<void>;
}) {
  const firstCourier = couriers[0];
  const [sellerId, setSellerId] = useState(sellers[0]?.id || '');
  const [selectedItems, setSelectedItems] = useState<
    Record<string, { qty: string; sellingPrice: string }>
  >({});
  const [zone, setZone] = useState<'inside' | 'outside' | 'free'>('inside');
  const [advancePaid, setAdvancePaid] = useState('0');
  const [codZeroMode, setCodZeroMode] = useState(false);
  const savedAdvanceBeforeCodZero = useRef('0');
  const [courierName, setCourierName] = useState(
    couriers.find((c) => c.name.toLowerCase().includes('steadfast'))?.name || firstCourier?.name || 'Steadfast'
  );
  const [trackingId, setTrackingId] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerAddress, setCustomerAddress] = useState('');
  const [giftNote, setGiftNote] = useState('');

  const toggleProduct = (product: Product) => {
    setSelectedItems((prev) => {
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
  };

  const updateItemQty = (productId: string, qtyValue: string) => {
    setSelectedItems((prev) => {
      const existing = prev[productId];
      if (!existing) return prev;
      return {
        ...prev,
        [productId]: { ...existing, qty: qtyValue }
      };
    });
  };

  const updateItemPrice = (productId: string, priceValue: string) => {
    setSelectedItems((prev) => {
      const existing = prev[productId];
      if (!existing) return prev;
      return {
        ...prev,
        [productId]: { ...existing, sellingPrice: priceValue }
      };
    });
  };

  const selectedEntries = products
    .filter((p) => Boolean(selectedItems[p.id]))
    .map((prod) => {
      const draft = selectedItems[prod.id];
      const qtyNum = Math.max(1, Number(draft.qty) || 1);
      const rawPrice = String(draft.sellingPrice ?? '').trim();
      const parsedPrice = rawPrice === '' ? 0 : Number(rawPrice);
      const unitPrice = Math.max(0, Number.isFinite(parsedPrice) ? parsedPrice : 0);
      const lineSubtotal = unitPrice * qtyNum;
      const lineProfit = Math.max(0, (unitPrice - prod.price) * qtyNum);
      return { prod, qty: qtyNum, unitPrice, lineSubtotal, lineProfit };
    });

  const deliveryCharge =
    zone === 'free'
      ? 0
      : zone === 'inside'
      ? siteContent.insideDhakaCost
      : siteContent.outsideDhakaCost;
  const subtotal = selectedEntries.reduce((sum, entry) => sum + entry.lineSubtotal, 0);
  const totalQty = selectedEntries.reduce((sum, entry) => sum + entry.qty, 0);
  const fullOrderTotal = Math.max(0, subtotal + deliveryCharge);
  const adv = codZeroMode ? fullOrderTotal : Math.max(0, Number(advancePaid) || 0);
  const liveTotal = Math.max(0, fullOrderTotal - adv);
  const estProfit = selectedEntries.reduce((sum, entry) => sum + entry.lineProfit, 0);

  useEffect(() => {
    if (codZeroMode) {
      setAdvancePaid(String(fullOrderTotal));
    }
  }, [codZeroMode, fullOrderTotal]);

  const handleToggleCodZero = () => {
    if (codZeroMode) {
      setCodZeroMode(false);
      setAdvancePaid(savedAdvanceBeforeCodZero.current);
    } else {
      savedAdvanceBeforeCodZero.current = advancePaid;
      setCodZeroMode(true);
      setAdvancePaid(String(fullOrderTotal));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedEntries.length === 0) return;
    await onCreate({
      sellerId,
      items: selectedEntries.map((entry) => ({
        productId: entry.prod.id,
        qty: entry.qty,
        sellingPrice: entry.unitPrice
      })),
      deliveryCharge,
      advancePaid: adv,
      courier: courierName,
      trackingId: trackingId.trim(),
      customerName: customerName.trim(),
      customerPhone: customerPhone.trim(),
      customerAddress: customerAddress.trim(),
      giftNote: giftNote.trim()
    });
  };

  return (
    <div className="fixed inset-0 z-50 bg-stone-950/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-3xl max-w-xl w-full p-6 sm:p-8 shadow-2xl border border-[#e6dfd0] space-y-5 max-h-[90vh] overflow-y-auto">
        <div className="flex justify-between items-center">
          <h3 className="text-xl font-bold text-[#083b28]">Create Order (Admin)</h3>
          <button type="button" onClick={onClose} className="p-2 rounded-xl hover:bg-[#f4efe4] text-stone-700">
            <X className="w-5 h-5" />
          </button>
        </div>

        {products.length === 0 ? (
          <p className="text-sm text-stone-600 py-6 text-center">
            Add at least one product first before creating an order.
          </p>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">Assign to Seller</label>
              <select
                value={sellerId}
                onChange={(e) => setSellerId(e.target.value)}
                className="w-full px-3 py-2.5 bg-[#faf7f0] border border-[#dfd7c5] rounded-xl text-sm"
              >
                <option value="">Unassigned (Admin)</option>
                {sellers.map((s) => (
                  <option key={s.id} value={s.id}>{s.name} ({s.shop_name || s.email})</option>
                ))}
              </select>
            </div>

            <div>
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <label className="block text-xs font-semibold text-stone-700">
                  Products (tick one or more)
                </label>
                <span className="text-[11px] font-semibold text-[#0d5c3f]">
                  {selectedEntries.length} selected
                </span>
              </div>
              <div className="space-y-2 max-h-64 overflow-y-auto pr-0.5">
                {products.map((p) => {
                  const draft = selectedItems[p.id];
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
                          onChange={() => toggleProduct(p)}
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
                              Qty
                            </label>
                            <input
                              type="number"
                              min={1}
                              required
                              value={draft.qty}
                              onChange={(e) => updateItemQty(p.id, e.target.value)}
                              className="w-full px-3 py-2 bg-white border border-[#dfd7c5] rounded-xl text-sm font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0d5c3f]/30 focus:border-[#0d5c3f]"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-semibold text-stone-700 mb-1">
                              Unit Selling Price (৳)
                            </label>
                            <input
                              type="number"
                              min={0}
                              required
                              value={draft.sellingPrice}
                              onChange={(e) => updateItemPrice(p.id, e.target.value)}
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

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">Customer Name</label>
                <input
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  className="w-full px-3 py-2.5 bg-[#faf7f0] border border-[#dfd7c5] rounded-xl text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">Customer Phone</label>
                <input
                  type="tel"
                  required
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  className="w-full px-3 py-2.5 bg-[#faf7f0] border border-[#dfd7c5] rounded-xl text-sm font-mono"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">Delivery Address</label>
              <input
                type="text"
                required
                value={customerAddress}
                onChange={(e) => setCustomerAddress(e.target.value)}
                className="w-full px-3 py-2.5 bg-[#faf7f0] border border-[#dfd7c5] rounded-xl text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">Delivery Zone</label>
                <select
                  value={zone}
                  onChange={(e) => setZone(e.target.value as 'inside' | 'outside' | 'free')}
                  className="w-full px-3 py-2.5 bg-[#faf7f0] border border-[#dfd7c5] rounded-xl text-sm"
                >
                  <option value="inside">Inside Dhaka (৳{siteContent.insideDhakaCost})</option>
                  <option value="outside">Outside Dhaka (৳{siteContent.outsideDhakaCost})</option>
                  <option value="free">Free delivery (৳0)</option>
                </select>
              </div>
              <div>
                <div className="flex items-center justify-between gap-2 mb-1">
                  <label className="block text-xs font-semibold text-stone-700">Advance (৳)</label>
                  <button
                    type="button"
                    onClick={handleToggleCodZero}
                    aria-pressed={codZeroMode}
                    className={`px-2 py-0.5 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
                      codZeroMode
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
                  value={advancePaid}
                  onChange={(e) => {
                    const nextVal = e.target.value;
                    if (codZeroMode && nextVal !== String(fullOrderTotal)) {
                      setCodZeroMode(false);
                    }
                    setAdvancePaid(nextVal);
                  }}
                  className="w-full px-3 py-2.5 bg-[#faf7f0] border border-[#dfd7c5] rounded-xl text-sm font-mono tabular-nums"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">Courier</label>
                <select
                  value={courierName}
                  onChange={(e) => {
                    const next = e.target.value;
                    setCourierName(next);
                    const c = couriers.find((item) => item.name === next);
                    if (c) setTrackingId('');
                  }}
                  className="w-full px-3 py-2.5 bg-[#faf7f0] border border-[#dfd7c5] rounded-xl text-sm"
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
                  value={trackingId}
                  onChange={(e) => setTrackingId(e.target.value)}
                  className="w-full px-3 py-2.5 bg-[#faf7f0] border border-[#dfd7c5] rounded-xl text-sm font-mono"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">Gift Note (Optional)</label>
              <input
                type="text"
                value={giftNote}
                onChange={(e) => setGiftNote(e.target.value)}
                className="w-full px-3 py-2.5 bg-[#faf7f0] border border-[#dfd7c5] rounded-xl text-sm"
              />
            </div>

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
                <span className="font-semibold text-stone-900">৳{deliveryCharge}</span>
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
                  {liveTotal === 0 && (adv > 0 || codZeroMode) ? 'COD:' : 'Total / COD:'}
                </span>
                <span className="font-bold text-[#0d5c3f]">
                  ৳{liveTotal}
                  {liveTotal === 0 && (adv > 0 || codZeroMode) && (
                    <span className="ml-1.5 text-xs font-sans font-semibold text-emerald-700">• Fully paid</span>
                  )}
                </span>
              </div>
              <div className="flex justify-between text-[#083b28] font-bold">
                <span className="font-sans">Estimated Profit:</span>
                <span>৳{estProfit}</span>
              </div>
            </div>

            <button
              type="submit"
              disabled={busy || selectedEntries.length === 0}
              className="w-full py-3 bg-[#0d5c3f] hover:bg-[#09442e] disabled:opacity-50 text-white font-semibold text-sm rounded-xl shadow-md"
            >
              {busy ? 'Creating...' : 'Create Order'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

export function EditProfileModal({
  profile,
  busy,
  onClose,
  onSave
}: {
  profile: Profile;
  busy: boolean;
  onClose: () => void;
  onSave: (updated: Profile) => Promise<void>;
}) {
  const [name, setName] = useState(profile.name);
  const [shopName, setShopName] = useState(profile.shop_name);
  const [phone, setPhone] = useState(profile.phone);
  const [address, setAddress] = useState(profile.address);
  const [payoutMethod, setPayoutMethod] = useState<'bKash' | 'Bkash' | 'Nagad'>(
    profile.payout_method === 'Nagad' ? 'Nagad' : 'bKash'
  );
  const [payoutNumber, setPayoutNumber] = useState(profile.payout_number);
  const [status, setStatus] = useState(profile.status);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onSave({
      ...profile,
      name: name.trim(),
      shop_name: shopName.trim(),
      phone: phone.trim(),
      address: address.trim(),
      payout_method: payoutMethod,
      payout_number: payoutNumber.trim(),
      status: profile.role === 'admin' ? 'approved' : status
    });
  };

  return (
    <div className="fixed inset-0 z-50 bg-stone-950/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-3xl max-w-lg w-full p-6 sm:p-8 shadow-2xl border border-[#e6dfd0] space-y-5">
        <div className="flex justify-between items-center">
          <h3 className="text-xl font-bold text-[#083b28]">Edit User Profile</h3>
          <button type="button" onClick={onClose} className="p-2 rounded-xl hover:bg-[#f4efe4] text-stone-700">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="p-3 bg-[#faf7f0] rounded-xl border border-[#e6dfd0] text-xs text-stone-700 flex justify-between">
            <span>Email: <strong className="text-stone-900">{profile.email}</strong></span>
            <span className="uppercase font-bold text-[#0d5c3f]">{profile.role}</span>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">Full Name</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3 py-2.5 bg-[#faf7f0] border border-[#dfd7c5] rounded-xl text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">Shop Name</label>
              <input
                type="text"
                value={shopName}
                onChange={(e) => setShopName(e.target.value)}
                className="w-full px-3 py-2.5 bg-[#faf7f0] border border-[#dfd7c5] rounded-xl text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">Phone</label>
              <input
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full px-3 py-2.5 bg-[#faf7f0] border border-[#dfd7c5] rounded-xl text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">Address</label>
              <input
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="w-full px-3 py-2.5 bg-[#faf7f0] border border-[#dfd7c5] rounded-xl text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">Payout Method</label>
              <select
                value={payoutMethod}
                onChange={(e) => setPayoutMethod(e.target.value as 'bKash' | 'Bkash' | 'Nagad')}
                className="w-full px-3 py-2.5 bg-[#faf7f0] border border-[#dfd7c5] rounded-xl text-sm"
              >
                <option value="bKash">bKash</option>
                <option value="Nagad">Nagad</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">Payout Number</label>
              <input
                type="text"
                value={payoutNumber}
                onChange={(e) => setPayoutNumber(e.target.value)}
                className="w-full px-3 py-2.5 bg-[#faf7f0] border border-[#dfd7c5] rounded-xl text-sm font-mono"
              />
            </div>
          </div>

          {profile.role !== 'admin' && (
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">Approval Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as Profile['status'])}
                className="w-full px-3 py-2.5 bg-[#faf7f0] border border-[#dfd7c5] rounded-xl text-sm font-semibold"
              >
                <option value="pending">Pending</option>
                <option value="approved">Approved</option>
                <option value="rejected">Rejected</option>
              </select>
            </div>
          )}

          <button
            type="submit"
            disabled={busy}
            className="w-full py-3 bg-[#0d5c3f] hover:bg-[#09442e] disabled:opacity-50 text-white font-semibold text-sm rounded-xl shadow-md"
          >
            {busy ? 'Saving...' : 'Save Profile'}
          </button>
        </form>
      </div>
    </div>
  );
}

export function AdjustWalletModal({
  profile,
  wallet,
  busy,
  onClose,
  onSave
}: {
  profile: Profile;
  wallet: WalletRow;
  busy: boolean;
  onClose: () => void;
  onSave: (available: number, pending: number) => Promise<void>;
}) {
  const [available, setAvailable] = useState(String(wallet.available_balance));
  const [pending, setPending] = useState(String(wallet.pending_profit));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onSave(Math.max(0, Number(available) || 0), Math.max(0, Number(pending) || 0));
  };

  return (
    <div className="fixed inset-0 z-50 bg-stone-950/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl max-w-md w-full p-6 sm:p-8 shadow-2xl border border-[#e6dfd0] space-y-5">
        <div className="flex justify-between items-center">
          <div>
            <h3 className="text-lg font-bold text-[#083b28]">Adjust Seller Wallet</h3>
            <p className="text-xs text-stone-600">{profile.name} ({profile.shop_name || profile.email})</p>
          </div>
          <button type="button" onClick={onClose} className="p-2 rounded-xl hover:bg-[#f4efe4] text-stone-700">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1">Available Balance (৳)</label>
            <input
              type="number"
              min={0}
              required
              value={available}
              onChange={(e) => setAvailable(e.target.value)}
              className="w-full px-4 py-2.5 bg-[#faf7f0] border border-[#dfd7c5] rounded-xl text-sm font-mono tabular-nums font-bold"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1">Pending Profit (৳)</label>
            <input
              type="number"
              min={0}
              required
              value={pending}
              onChange={(e) => setPending(e.target.value)}
              className="w-full px-4 py-2.5 bg-[#faf7f0] border border-[#dfd7c5] rounded-xl text-sm font-mono tabular-nums font-bold"
            />
          </div>
          <button
            type="submit"
            disabled={busy}
            className="w-full py-3 bg-[#0d5c3f] hover:bg-[#09442e] disabled:opacity-50 text-white font-semibold text-sm rounded-xl shadow-md"
          >
            {busy ? 'Saving...' : 'Update Wallet in Supabase'}
          </button>
        </form>
      </div>
    </div>
  );
}

export function EditWithdrawalModal({
  withdrawal,
  sellerName,
  busy,
  onClose,
  onSave
}: {
  withdrawal: WithdrawalRequest;
  sellerName: string;
  busy: boolean;
  onClose: () => void;
  onSave: (updated: WithdrawalRequest) => Promise<void>;
}) {
  const [method, setMethod] = useState<'bKash' | 'Bkash' | 'Nagad'>(
    withdrawal.method === 'Nagad' ? 'Nagad' : 'bKash'
  );
  const [number, setNumber] = useState(withdrawal.number);
  const [amount, setAmount] = useState(String(withdrawal.amount));
  const [status, setStatus] = useState<WithdrawalRequest['status']>(withdrawal.status);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onSave({
      ...withdrawal,
      method,
      number: number.trim(),
      amount: Math.max(0, Number(amount) || 0),
      status
    });
  };

  return (
    <div className="fixed inset-0 z-50 bg-stone-950/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl max-w-md w-full p-6 sm:p-8 shadow-2xl border border-[#e6dfd0] space-y-5">
        <div className="flex justify-between items-center">
          <div>
            <h3 className="text-lg font-bold text-[#083b28]">Edit Payout {shortWithdrawalCode(withdrawal.id)}</h3>
            <p className="text-xs text-stone-600">{sellerName}</p>
          </div>
          <button type="button" onClick={onClose} className="p-2 rounded-xl hover:bg-[#f4efe4] text-stone-700">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">Method</label>
              <select
                value={method}
                onChange={(e) => setMethod(e.target.value as 'bKash' | 'Bkash' | 'Nagad')}
                className="w-full px-3 py-2.5 bg-[#faf7f0] border border-[#dfd7c5] rounded-xl text-sm"
              >
                <option value="bKash">bKash</option>
                <option value="Nagad">Nagad</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">Amount (৳)</label>
              <input
                type="number"
                min={0}
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-full px-3 py-2.5 bg-[#faf7f0] border border-[#dfd7c5] rounded-xl text-sm font-mono tabular-nums"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1">Account Number</label>
            <input
              type="text"
              required
              value={number}
              onChange={(e) => setNumber(e.target.value)}
              className="w-full px-4 py-2.5 bg-[#faf7f0] border border-[#dfd7c5] rounded-xl text-sm font-mono"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1">Status</label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as WithdrawalRequest['status'])}
              className="w-full px-3 py-2.5 bg-[#faf7f0] border border-[#dfd7c5] rounded-xl text-sm font-semibold"
            >
              <option value="Pending">Pending</option>
              <option value="Approved">Approved</option>
              <option value="Rejected">Rejected</option>
            </select>
          </div>

          <button
            type="submit"
            disabled={busy}
            className="w-full py-3 bg-[#0d5c3f] hover:bg-[#09442e] disabled:opacity-50 text-white font-semibold text-sm rounded-xl shadow-md"
          >
            {busy ? 'Saving...' : 'Save Payout Changes'}
          </button>
        </form>
      </div>
    </div>
  );
}

export function ConfirmDeleteModal({
  title,
  itemLabel,
  description,
  subtitleText = 'This action is permanent and cannot be undone.',
  confirmLabel = 'Permanently Delete',
  recordLines,
  warningMessage,
  blocked,
  busy,
  onCancel,
  onConfirm
}: {
  title: string;
  itemLabel: string;
  description: string;
  subtitleText?: string;
  confirmLabel?: string;
  recordLines?: string[];
  warningMessage?: string | null;
  blocked?: boolean;
  busy: boolean;
  onCancel: () => void;
  onConfirm: () => Promise<void>;
}) {
  return (
    <div className="fixed inset-0 z-50 bg-stone-950/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-3xl max-w-lg w-full p-6 sm:p-7 shadow-2xl border border-[#e6dfd0] space-y-5 max-h-[90vh] overflow-y-auto">
        <div className="flex justify-between items-start gap-3">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 flex items-center justify-center shrink-0">
              <AlertCircle className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-stone-900">{title}</h3>
              {subtitleText && (
                <p className="text-xs text-rose-700 font-semibold mt-0.5">{subtitleText}</p>
              )}
            </div>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            className="p-2 rounded-xl hover:bg-[#f4efe4] text-stone-700 disabled:opacity-50"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-3.5 rounded-2xl bg-[#faf7f0] border border-[#e6dfd0] space-y-2">
          <p className="text-sm font-bold text-[#083b28] break-words">{itemLabel}</p>
          {recordLines && recordLines.length > 0 && (
            <ul className="max-h-40 overflow-y-auto space-y-1 pt-1.5 border-t border-[#e6dfd0] text-xs text-stone-800">
              {recordLines.map((line, idx) => (
                <li key={idx} className="font-mono break-words">
                  • {line}
                </li>
              ))}
            </ul>
          )}
        </div>

        {warningMessage && (
          <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-300 text-rose-900 text-xs font-semibold leading-relaxed">
            {warningMessage}
          </div>
        )}

        <p className="text-xs text-stone-700 leading-relaxed">{description}</p>

        <div className="flex items-center justify-end gap-2.5 pt-1">
          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            className="px-4 py-2.5 rounded-xl bg-[#f4efe4] hover:bg-[#ebe3d2] disabled:opacity-50 text-stone-800 text-xs font-semibold cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={busy || Boolean(blocked)}
            onClick={() => void onConfirm()}
            className="px-4 py-2.5 rounded-xl bg-rose-700 hover:bg-rose-800 disabled:opacity-40 text-white text-xs font-semibold shadow-sm cursor-pointer"
          >
            {blocked ? 'Delete Blocked (Non-Test Data Protected)' : busy ? 'Deleting...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

