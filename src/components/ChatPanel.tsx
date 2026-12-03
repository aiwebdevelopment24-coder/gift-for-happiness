import React, { useMemo, useState } from 'react';
import { MessageCircle, RefreshCw, Send, Package, ShoppingBag, Trash2, Users } from 'lucide-react';
import type { MessageRow, Order, Product, Profile } from '../types';
import { shortOrderCode } from '../lib/db';
import { ConfirmDeleteModal } from './Modals';

export const GROUP_CHAT_CHANNEL_ID = '__GROUP_ALL_SELLERS__';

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

  // AUTO-JOIN: Every approved seller and the admin are automatically members of the group chat
  const groupChatSellers = useMemo(
    () => sellers.filter((s) => s.status === 'approved'),
    [sellers]
  );

  const isEligibleForGroupChat = isAdmin || (currentUser.role === 'seller' && currentUser.status === 'approved');

  const [selectedChannelId, setSelectedChannelId] = useState<string>(() => {
    if (isAdmin) {
      return initialPartnerId || GROUP_CHAT_CHANNEL_ID;
    }
    return 'DIRECT_ADMIN';
  });
  const [text, setText] = useState('');
  const [attachedProductId, setAttachedProductId] = useState<string>(initialProductId || '');
  const [attachedOrderId, setAttachedOrderId] = useState<string>(initialOrderId || '');
  const [sending, setSending] = useState(false);
  const [pendingDeleteMessage, setPendingDeleteMessage] = useState<MessageRow | null>(null);
  const [deleting, setDeleting] = useState(false);

  const isGroupChatSelected = selectedChannelId === GROUP_CHAT_CHANNEL_ID && isEligibleForGroupChat;
  const activePartnerId = isGroupChatSelected
    ? ''
    : isAdmin
    ? selectedChannelId || sellers[0]?.id || ''
    : adminProfile?.id || '';

  // Group messages have receiver_id === null and are sent by the admin or an approved seller
  const groupMemberIds = useMemo(() => {
    const ids = new Set<string>();
    if (adminProfile) ids.add(adminProfile.id);
    groupChatSellers.forEach((s) => ids.add(s.id));
    return ids;
  }, [adminProfile, groupChatSellers]);

  const groupMessages = useMemo(
    () =>
      messages.filter(
        (m) => m.receiver_id === null && (!m.sender_id || groupMemberIds.has(m.sender_id))
      ),
    [messages, groupMemberIds]
  );

  const directAdminMessagesForSeller = useMemo(
    () =>
      messages.filter(
        (m) =>
          m.receiver_id !== null &&
          (m.sender_id === currentUser.id || m.receiver_id === currentUser.id)
      ),
    [messages, currentUser.id]
  );

  const conversationMessages = useMemo(() => {
    if (isGroupChatSelected) {
      return groupMessages;
    }
    if (isAdmin) {
      if (!activePartnerId) return [];
      return messages.filter(
        (m) =>
          m.receiver_id !== null &&
          ((m.sender_id === currentUser.id && m.receiver_id === activePartnerId) ||
            (m.sender_id === activePartnerId && m.receiver_id === currentUser.id))
      );
    }
    return directAdminMessagesForSeller;
  }, [
    isGroupChatSelected,
    groupMessages,
    isAdmin,
    activePartnerId,
    messages,
    currentUser.id,
    directAdminMessagesForSeller
  ]);

  const activePartner = isGroupChatSelected
    ? null
    : profiles.find((p) => p.id === activePartnerId) || null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed) return;
    if (!isGroupChatSelected && isAdmin && !activePartnerId) return;

    setSending(true);
    try {
      await onSendMessage({
        receiver_id: isGroupChatSelected ? null : activePartnerId || null,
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
                ? 'Message all approved sellers in Group Chat or select a seller for 1-to-1 chat.'
                : 'Message the Gift For Happiness admin team (1-to-1) or join the All Sellers Group Chat.'}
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

      <div className="grid grid-cols-1 md:grid-cols-3 min-h-[460px]">
        <div className="border-b md:border-b-0 md:border-r border-[#ece5d5] bg-[#faf7f0]/60 p-3 space-y-2 max-h-[520px] overflow-y-auto">
          {isEligibleForGroupChat && (
            <div className="space-y-1.5">
              <div className="px-1.5 text-[10px] font-bold uppercase tracking-wider text-stone-600">
                Group Channel (Auto-Joined)
              </div>
              <button
                type="button"
                onClick={() => setSelectedChannelId(GROUP_CHAT_CHANNEL_ID)}
                className={`w-full text-left p-3 rounded-2xl transition-all border cursor-pointer ${
                  isGroupChatSelected
                    ? 'bg-[#0d5c3f] text-white border-[#0d5c3f] shadow-sm'
                    : 'bg-white text-stone-900 border-[#e6dfd0] hover:border-[#c9a227]/70'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-sm truncate flex items-center gap-1.5">
                    <Users className="w-4 h-4 shrink-0 text-[#c9a227]" />
                    Group Chat — All Sellers
                  </span>
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-lg tabular-nums ${
                      isGroupChatSelected ? 'bg-white/20 text-white' : 'bg-[#f4efe4] text-stone-800'
                    }`}
                  >
                    {groupMessages.length}
                  </span>
                </div>
                <p
                  className={`text-xs truncate mt-0.5 ${
                    isGroupChatSelected ? 'text-white/90' : 'text-stone-600'
                  }`}
                >
                  Admin + {groupChatSellers.length} approved seller{groupChatSellers.length === 1 ? '' : 's'}
                </p>
              </button>
            </div>
          )}

          <div className="space-y-1.5 pt-1">
            <div className="px-1.5 text-[10px] font-bold uppercase tracking-wider text-stone-600">
              1-to-1 Conversations
            </div>
            {isAdmin ? (
              sellers.length === 0 ? (
                <div className="p-6 text-center text-xs text-stone-600">
                  No seller accounts yet. Sellers will appear here once they sign up.
                </div>
              ) : (
                sellers.map((seller) => {
                  const count = messages.filter(
                    (m) =>
                      m.receiver_id !== null &&
                      (m.sender_id === seller.id || m.receiver_id === seller.id)
                  ).length;
                  const selected = !isGroupChatSelected && activePartnerId === seller.id;
                  return (
                    <button
                      key={seller.id}
                      type="button"
                      onClick={() => setSelectedChannelId(seller.id)}
                      className={`w-full text-left p-3 rounded-2xl transition-all border cursor-pointer ${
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
              )
            ) : (
              <button
                type="button"
                onClick={() => setSelectedChannelId('DIRECT_ADMIN')}
                className={`w-full text-left p-3 rounded-2xl transition-all border cursor-pointer ${
                  !isGroupChatSelected
                    ? 'bg-[#0d5c3f] text-white border-[#0d5c3f] shadow-sm'
                    : 'bg-white text-stone-900 border-[#e6dfd0] hover:border-[#c9a227]/70'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-sm truncate">
                    {adminProfile?.name || 'Admin (1-to-1)'}
                  </span>
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-lg tabular-nums ${
                      !isGroupChatSelected ? 'bg-white/20 text-white' : 'bg-[#f4efe4] text-stone-800'
                    }`}
                  >
                    {directAdminMessagesForSeller.length}
                  </span>
                </div>
                <p
                  className={`text-xs truncate mt-0.5 ${
                    !isGroupChatSelected ? 'text-white/90' : 'text-stone-600'
                  }`}
                >
                  Direct 1-to-1 chat with Admin
                </p>
              </button>
            )}
          </div>
        </div>

        <div className="md:col-span-2 flex flex-col justify-between">
          {isGroupChatSelected && (
            <div className="px-5 py-2.5 border-b border-[#ece5d5] bg-[#faf7f0]/80 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-1.5 font-bold text-[#083b28]">
                <Users className="w-3.5 h-3.5 text-[#0d5c3f]" />
                <span>Group Chat — All Sellers</span>
              </div>
              <div className="text-stone-600 truncate max-w-full">
                Auto-joined members ({groupChatSellers.length + (adminProfile ? 1 : 0)}):{' '}
                <span className="font-semibold text-stone-800">
                  {[adminProfile ? `${adminProfile.name} (Admin)` : 'Admin', ...groupChatSellers.map((s) => s.name)].join(', ')}
                </span>
              </div>
            </div>
          )}

          <div className="p-5 space-y-3 max-h-[380px] overflow-y-auto flex-1">
            {!isGroupChatSelected && isAdmin && !activePartner ? (
              <div className="py-16 text-center text-sm text-stone-600">
                Select Group Chat or a seller from the left list to start messaging.
              </div>
            ) : conversationMessages.length === 0 ? (
              <div className="py-16 text-center text-sm text-stone-600">
                {isGroupChatSelected
                  ? 'No group messages yet. Send a message below to all approved sellers.'
                  : 'No messages yet. Send the first message below.'}
              </div>
            ) : (
              conversationMessages.map((msg) => {
                const isMine = msg.sender_id === currentUser.id;
                const sender = profiles.find((p) => p.id === msg.sender_id);
                const senderRoleBadge =
                  sender?.role === 'admin' ? 'Admin' : sender?.role === 'seller' ? 'Seller' : '';
                const senderLabel = isGroupChatSelected
                  ? isMine
                    ? `You (${sender?.name || currentUser.name}${senderRoleBadge ? ` • ${senderRoleBadge}` : ''})`
                    : `${sender?.name || 'Member'}${senderRoleBadge ? ` (${senderRoleBadge})` : ''}`
                  : isMine
                  ? 'You'
                  : sender?.name || (isAdmin ? 'Seller' : 'Admin');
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
                          {senderLabel}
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
                disabled={sending || (!isGroupChatSelected && isAdmin && !activePartner)}
                placeholder={
                  isGroupChatSelected
                    ? 'Message all approved sellers in Group Chat...'
                    : isAdmin && !activePartner
                    ? 'Select a seller to message...'
                    : 'Write a message...'
                }
                className="flex-1 px-4 py-2.5 bg-white border border-[#dfd7c5] rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#0d5c3f]/30 focus:border-[#0d5c3f]"
              />
              <button
                type="submit"
                disabled={sending || !text.trim() || (!isGroupChatSelected && isAdmin && !activePartner)}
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
          itemLabel={`${pendingDeleteMessage.receiver_id === null ? 'Group message' : 'Message'} from ${
            pendingDeleteMessage.sender_id === currentUser.id
              ? `You (${currentUser.name})`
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
