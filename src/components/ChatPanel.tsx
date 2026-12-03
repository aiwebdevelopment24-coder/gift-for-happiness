import React, { useMemo, useState } from 'react';
import { MessageCircle, RefreshCw, Send, Package, ShoppingBag, Trash2 } from 'lucide-react';
import type { MessageRow, Order, Product, Profile } from '../types';
import { shortOrderCode } from '../lib/db';
import { ConfirmDeleteModal } from './Modals';

interface ChatPanelProps {
  currentUser: Profile;
  profiles: Profile[];
  messages: MessageRow[];
  products: Product[];
  orders: Order[];
  initialPartnerId?: string | null;
  initialProductId?: string | null;
  initialOrderId?: string | null;
  onSendMessage: (payload: {
    receiver_id: string | null;
    product_id?: string | null;
    order_id?: string | null;
    text: string;
  }) => Promise<void>;
  onDeleteMessage?: (message: MessageRow) => Promise<void>;
  onRefresh: () => Promise<void>;
}

export function ChatPanel({
  currentUser,
  profiles,
  messages,
  products,
  orders,
  initialPartnerId,
  initialProductId,
  initialOrderId,
  onSendMessage,
  onDeleteMessage,
  onRefresh
}: ChatPanelProps) {
  const isAdmin = currentUser.role === 'admin';
  const adminProfile = useMemo(
    () => profiles.find((p) => p.role === 'admin') || null,
    [profiles]
  );

  const sellers = useMemo(
    () => profiles.filter((p) => p.role === 'seller'),
    [profiles]
  );

  const [selectedSellerId, setSelectedSellerId] = useState<string>(
    () => initialPartnerId || sellers[0]?.id || ''
  );
  const [text, setText] = useState('');
  const [attachedProductId, setAttachedProductId] = useState<string>(initialProductId || '');
  const [attachedOrderId, setAttachedOrderId] = useState<string>(initialOrderId || '');
  const [sending, setSending] = useState(false);
  const [pendingDeleteMessage, setPendingDeleteMessage] = useState<MessageRow | null>(null);
  const [deleting, setDeleting] = useState(false);

  const activePartnerId = isAdmin ? selectedSellerId || sellers[0]?.id || '' : adminProfile?.id || '';

  const conversationMessages = useMemo(() => {
    if (isAdmin) {
      if (!activePartnerId) return [];
      return messages.filter(
        (m) =>
          (m.sender_id === currentUser.id && m.receiver_id === activePartnerId) ||
          (m.sender_id === activePartnerId && (m.receiver_id === currentUser.id || !m.receiver_id))
      );
    }
    return messages.filter(
      (m) => m.sender_id === currentUser.id || m.receiver_id === currentUser.id
    );
  }, [isAdmin, activePartnerId, messages, currentUser.id]);

  const activePartner = profiles.find((p) => p.id === activePartnerId) || null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed) return;
    if (isAdmin && !activePartnerId) return;

    setSending(true);
    try {
      await onSendMessage({
        receiver_id: activePartnerId || null,
        product_id: attachedProductId || null,
        order_id: attachedOrderId || null,
        text: trimmed
      });
      setText('');
      setAttachedProductId('');
      setAttachedOrderId('');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="bg-white rounded-3xl border border-[#e6dfd0] shadow-sm overflow-hidden">
      <div className="px-6 py-4 border-b border-[#ece5d5] flex items-center justify-between gap-3 bg-[#faf7f0] islamic-pattern-light">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-[#0d5c3f] text-[#c9a227] flex items-center justify-center shrink-0">
            <MessageCircle className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-base font-bold text-[#083b28]">
              {isAdmin ? 'Seller Messages' : 'Chat with Admin'}
            </h3>
            <p className="text-xs text-stone-700">
              {isAdmin
                ? 'Select a seller to view messages and reply directly.'
                : 'Message the Gift For Happiness admin team about products, orders, or payouts.'}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onRefresh}
          className="px-3 py-1.5 rounded-xl bg-white border border-[#dfd7c5] hover:bg-[#f4efe4] text-xs font-semibold text-stone-800 flex items-center gap-1.5"
        >
          <RefreshCw className="w-3.5 h-3.5" /> Refresh
        </button>
      </div>

      <div className={`grid ${isAdmin ? 'grid-cols-1 md:grid-cols-3' : 'grid-cols-1'} min-h-[460px]`}>
        {isAdmin && (
          <div className="border-b md:border-b-0 md:border-r border-[#ece5d5] bg-[#faf7f0]/60 p-3 space-y-1.5 max-h-[520px] overflow-y-auto">
            {sellers.length === 0 ? (
              <div className="p-6 text-center text-xs text-stone-600">
                No seller accounts yet. Sellers will appear here once they sign up.
              </div>
            ) : (
              sellers.map((seller) => {
                const count = messages.filter(
                  (m) => m.sender_id === seller.id || m.receiver_id === seller.id
                ).length;
                const selected = activePartnerId === seller.id;
                return (
                  <button
                    key={seller.id}
                    type="button"
                    onClick={() => setSelectedSellerId(seller.id)}
                    className={`w-full text-left p-3 rounded-2xl transition-all border ${
                      selected
                        ? 'bg-[#0d5c3f] text-white border-[#0d5c3f] shadow-sm'
                        : 'bg-white text-stone-900 border-[#e6dfd0] hover:border-[#c9a227]/70'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-sm truncate">{seller.name}</span>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-lg tabular-nums ${
                          selected ? 'bg-white/20 text-white' : 'bg-[#f4efe4] text-stone-800'
                        }`}
                      >
                        {count}
                      </span>
                    </div>
                    <p className={`text-xs truncate mt-0.5 ${selected ? 'text-white/90' : 'text-stone-600'}`}>
                      {seller.shop_name || seller.email}
                    </p>
                  </button>
                );
              })
            )}
          </div>
        )}

        <div className={`${isAdmin ? 'md:col-span-2' : ''} flex flex-col justify-between`}>
          <div className="p-5 space-y-3 max-h-[380px] overflow-y-auto flex-1">
            {isAdmin && !activePartner ? (
              <div className="py-16 text-center text-sm text-stone-600">
                Select a seller from the left list to start messaging.
              </div>
            ) : conversationMessages.length === 0 ? (
              <div className="py-16 text-center text-sm text-stone-600">
                No messages yet. Send the first message below.
              </div>
            ) : (
              conversationMessages.map((msg) => {
                const isMine = msg.sender_id === currentUser.id;
                const sender = profiles.find((p) => p.id === msg.sender_id);
                const linkedProduct = msg.product_id ? products.find((p) => p.id === msg.product_id) : null;
                const linkedOrder = msg.order_id ? orders.find((o) => o.id === msg.order_id) : null;

                return (
                  <div key={msg.id} className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}>
                    <div
                      className={`max-w-[82%] rounded-2xl px-4 py-3 text-sm space-y-1.5 ${
                        isMine
                          ? 'bg-[#0d5c3f] text-white rounded-br-sm'
                          : 'bg-[#faf7f0] text-stone-900 rounded-bl-sm border border-[#e6dfd0]'
                      }`}
                    >
                      <div className={`flex items-center justify-between gap-3 text-[10px] ${isMine ? 'text-white/90' : 'text-stone-600'}`}>
                        <span className="font-bold">
                          {isMine ? 'You' : sender?.name || (isAdmin ? 'Seller' : 'Admin')}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <span className="tabular-nums">{new Date(msg.created_at).toLocaleString()}</span>
                          {onDeleteMessage && (
                            <button
                              type="button"
                              title="Delete this message"
                              aria-label="Delete this message"
                              onClick={() => setPendingDeleteMessage(msg)}
                              className={`p-1 rounded-lg transition-colors cursor-pointer inline-flex items-center justify-center ${
                                isMine
                                  ? 'text-white/80 hover:text-white hover:bg-white/20 active:bg-white/30'
                                  : 'text-stone-400 hover:text-rose-700 hover:bg-rose-50 active:bg-rose-100'
                              }`}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                      {(linkedProduct || linkedOrder) && (
                        <div className="flex flex-wrap gap-1.5 pt-0.5">
                          {linkedProduct && (
                            <span
                              className={`inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-lg ${
                                isMine ? 'bg-white/20 text-white' : 'bg-white text-[#0d5c3f] border border-[#e6dfd0]'
                              }`}
                            >
                              <Package className="w-3.5 h-3.5" /> {linkedProduct.title}
                            </span>
                          )}
                          {linkedOrder && (
                            <span
                              className={`inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-lg ${
                                isMine ? 'bg-white/20 text-white' : 'bg-white text-[#0d5c3f] border border-[#e6dfd0]'
                              }`}
                            >
                              <ShoppingBag className="w-3.5 h-3.5" /> {shortOrderCode(linkedOrder.id)}
                            </span>
                          )}
                        </div>
                      )}
                      <p className="whitespace-pre-wrap leading-relaxed">{msg.text}</p>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <form onSubmit={handleSubmit} className="p-4 border-t border-[#ece5d5] bg-[#faf7f0] space-y-2.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <select
                value={attachedProductId}
                onChange={(e) => setAttachedProductId(e.target.value)}
                className="px-3 py-1.5 bg-white border border-[#dfd7c5] rounded-xl text-xs text-stone-700"
              >
                <option value="">Attach product (optional)</option>
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title}
                  </option>
                ))}
              </select>
              <select
                value={attachedOrderId}
                onChange={(e) => setAttachedOrderId(e.target.value)}
                className="px-3 py-1.5 bg-white border border-[#dfd7c5] rounded-xl text-xs text-stone-700"
              >
                <option value="">Attach order (optional)</option>
                {orders.map((o) => (
                  <option key={o.id} value={o.id}>
                    {shortOrderCode(o.id)} — {o.customerName}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={text}
                onChange={(e) => setText(e.target.value)}
                disabled={sending || (isAdmin && !activePartner)}
                placeholder={
                  isAdmin && !activePartner
                    ? 'Select a seller to message...'
                    : 'Write a message...'
                }
                className="flex-1 px-4 py-2.5 bg-white border border-[#dfd7c5] rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#0d5c3f]/30 focus:border-[#0d5c3f]"
              />
              <button
                type="submit"
                disabled={sending || !text.trim() || (isAdmin && !activePartner)}
                className="px-5 py-2.5 bg-[#0d5c3f] hover:bg-[#09442e] disabled:opacity-50 text-white font-semibold text-sm rounded-xl flex items-center gap-1.5 shadow-sm"
              >
                <Send className="w-4 h-4" /> Send
              </button>
            </div>
          </form>
        </div>
      </div>

      {pendingDeleteMessage && (
        <ConfirmDeleteModal
          title="Permanently Delete Message"
          itemLabel={`Message from ${
            pendingDeleteMessage.sender_id === currentUser.id
              ? 'You'
              : profiles.find((p) => p.id === pendingDeleteMessage.sender_id)?.name ||
                (isAdmin ? 'Seller' : 'Admin')
          }: "${
            pendingDeleteMessage.text.length > 90
              ? pendingDeleteMessage.text.slice(0, 90) + '…'
              : pendingDeleteMessage.text
          }"`}
          description="This will permanently delete this message from Supabase. Other messages in this conversation will remain untouched."
          busy={deleting}
          onCancel={() => setPendingDeleteMessage(null)}
          onConfirm={async () => {
            if (!onDeleteMessage) return;
            setDeleting(true);
            try {
              await onDeleteMessage(pendingDeleteMessage);
              setPendingDeleteMessage(null);
            } finally {
              setDeleting(false);
            }
          }}
        />
      )}
    </div>
  );
}
