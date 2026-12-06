import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCheck,
  ImagePlus,
  MessageCircle,
  Package,
  Pencil,
  RefreshCw,
  Reply,
  Send,
  ShoppingBag,
  Smile,
  Trash2,
  Users,
  X,
  ZoomIn
} from 'lucide-react';
import type { MessageReplyQuote, MessageRow, Order, Product, Profile } from '../types';
import {
  filterCountableMessages,
  filterMessagesVisibleToUser,
  isSafeUrl,
  shortOrderCode
} from '../lib/db';
import { CLOUDINARY_SETUP_HINT, uploadImageToCloudinary } from '../lib/cloudinary';

export const GROUP_CHAT_CHANNEL_ID = '__GROUP_ALL_SELLERS__';
export const CHAT_REACTION_EMOJIS = ['👍', '❤️', '😂', '😮', '😢', '🙏'] as const;

export function getChatChannelKey(
  userId: string,
  partnerId?: string | null,
  isGroup?: boolean
): string {
  if (isGroup || !partnerId) return 'GROUP';
  return [userId, partnerId].sort().join(':');
}

function formatMessageTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function formatDateSeparatorLabel(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const now = new Date();
  const todayKey = now.toDateString();
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  const msgKey = d.toDateString();
  if (msgKey === todayKey) return 'Today · আজ';
  if (msgKey === yesterday.toDateString()) return 'Yesterday · গতকাল';
  return d.toLocaleDateString([], { year: 'numeric', month: 'short', day: 'numeric' });
}

export interface TypingParticipant {
  userId: string;
  userName: string;
  expiresAt: number;
}

interface ChatPanelProps {
  currentUser: Profile;
  profiles: Profile[];
  messages: MessageRow[];
  products: Product[];
  orders: Order[];
  cloudinaryCloudName?: string;
  cloudinaryUploadPreset?: string;
  initialPartnerId?: string | null;
  initialProductId?: string | null;
  initialOrderId?: string | null;
  typingByChannel?: Record<string, TypingParticipant[]>;
  onTypingChange?: (channelKey: string, isTyping: boolean) => void;
  onSendMessage: (payload: {
    receiver_id: string | null;
    product_id?: string | null;
    order_id?: string | null;
    text: string;
    image_url?: string | null;
    reply_to?: MessageReplyQuote | null;
  }) => Promise<void>;
  onDeleteMessageForMe?: (message: MessageRow) => Promise<void>;
  onDeleteMessageForEveryone?: (message: MessageRow) => Promise<void>;
  onEditMessage?: (message: MessageRow, nextText: string) => Promise<void>;
  onToggleReaction?: (message: MessageRow, emoji: string) => Promise<void>;
  onMarkMessagesSeen?: (messageIds: string[]) => Promise<void>;
  onRefresh: () => Promise<void>;
}

export function ChatPanel({
  currentUser,
  profiles,
  messages,
  products,
  orders,
  cloudinaryCloudName = '',
  cloudinaryUploadPreset = '',
  initialPartnerId,
  initialProductId,
  initialOrderId,
  typingByChannel,
  onTypingChange,
  onSendMessage,
  onDeleteMessageForMe,
  onDeleteMessageForEveryone,
  onEditMessage,
  onToggleReaction,
  onMarkMessagesSeen,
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

  const isEligibleForGroupChat =
    isAdmin || (currentUser.role === 'seller' && currentUser.status === 'approved');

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

  // Photo attachment + Lightbox state
  const [pendingImageUrl, setPendingImageUrl] = useState<string | null>(null);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [lightboxImage, setLightboxImage] = useState<{
    url: string;
    caption?: string;
    senderLabel?: string;
  } | null>(null);

  // Delete modal (2 modes: Delete for me / Delete for everyone)
  const [pendingDeleteMessage, setPendingDeleteMessage] = useState<MessageRow | null>(null);
  const [deleteBusyMode, setDeleteBusyMode] = useState<'me' | 'everyone' | null>(null);

  // Reply, Edit, Reaction state
  const [replyingTo, setReplyingTo] = useState<MessageRow | null>(null);
  const [editingMessageId, setEditingMessageId] = useState<string | null>(null);
  const [editingDraft, setEditingDraft] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);
  const [openReactionPickerId, setOpenReactionPickerId] = useState<string | null>(null);

  const inputRef = useRef<HTMLInputElement | null>(null);
  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const typingStopTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastTypingEmitRef = useRef<number>(0);
  const seenSentRef = useRef<Set<string>>(new Set());

  const isGroupChatSelected = selectedChannelId === GROUP_CHAT_CHANNEL_ID && isEligibleForGroupChat;
  const activePartnerId = isGroupChatSelected
    ? ''
    : isAdmin
    ? selectedChannelId || sellers[0]?.id || ''
    : adminProfile?.id || '';

  const activeChannelKey = getChatChannelKey(
    currentUser.id,
    activePartnerId,
    isGroupChatSelected
  );

  // Filter out messages deleted for the current user only (retains deleted-for-everyone placeholders)
  const visibleMessages = useMemo(
    () => filterMessagesVisibleToUser(messages, currentUser.id),
    [messages, currentUser.id]
  );

  // Active countable messages (excludes deleted_for AND deleted_for_everyone) for badges
  const countableMessages = useMemo(
    () => filterCountableMessages(messages, currentUser.id),
    [messages, currentUser.id]
  );

  // Group messages have receiver_id === null and are sent by the admin or an approved seller
  const groupMemberIds = useMemo(() => {
    const ids = new Set<string>();
    if (adminProfile) ids.add(adminProfile.id);
    groupChatSellers.forEach((s) => ids.add(s.id));
    return ids;
  }, [adminProfile, groupChatSellers]);

  const groupMessages = useMemo(
    () =>
      visibleMessages.filter(
        (m) => m.receiver_id === null && (!m.sender_id || groupMemberIds.has(m.sender_id))
      ),
    [visibleMessages, groupMemberIds]
  );

  const countableGroupCount = useMemo(
    () =>
      countableMessages.filter(
        (m) => m.receiver_id === null && (!m.sender_id || groupMemberIds.has(m.sender_id))
      ).length,
    [countableMessages, groupMemberIds]
  );

  const directAdminMessagesForSeller = useMemo(
    () =>
      visibleMessages.filter(
        (m) =>
          m.receiver_id !== null &&
          (m.sender_id === currentUser.id || m.receiver_id === currentUser.id)
      ),
    [visibleMessages, currentUser.id]
  );

  const countableDirectAdminForSellerCount = useMemo(
    () =>
      countableMessages.filter(
        (m) =>
          m.receiver_id !== null &&
          (m.sender_id === currentUser.id || m.receiver_id === currentUser.id)
      ).length,
    [countableMessages, currentUser.id]
  );

  const conversationMessages = useMemo(() => {
    if (isGroupChatSelected) {
      return groupMessages;
    }
    if (isAdmin) {
      if (!activePartnerId) return [];
      return visibleMessages.filter(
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
    visibleMessages,
    currentUser.id,
    directAdminMessagesForSeller
  ]);

  const activePartner = isGroupChatSelected
    ? null
    : profiles.find((p) => p.id === activePartnerId) || null;

  const activeTypingUsers = useMemo(() => {
    const raw = typingByChannel?.[activeChannelKey] || [];
    const now = Date.now();
    return raw.filter((t) => t.userId !== currentUser.id && t.expiresAt > now);
  }, [typingByChannel, activeChannelKey, currentUser.id]);

  // Mark incoming visible non-removed messages in active conversation as seen
  useEffect(() => {
    if (!onMarkMessagesSeen) return;
    if (!isGroupChatSelected && isAdmin && !activePartnerId) return;
    const unseenIds = conversationMessages
      .filter(
        (m) =>
          m.sender_id &&
          m.sender_id !== currentUser.id &&
          !m.deleted_for_everyone &&
          !m.read_by?.[currentUser.id] &&
          !seenSentRef.current.has(`${currentUser.id}:${m.id}`)
      )
      .map((m) => m.id);
    if (unseenIds.length > 0) {
      unseenIds.forEach((id) => seenSentRef.current.add(`${currentUser.id}:${id}`));
      void onMarkMessagesSeen(unseenIds);
    }
  }, [
    conversationMessages,
    currentUser.id,
    onMarkMessagesSeen,
    isGroupChatSelected,
    isAdmin,
    activePartnerId
  ]);

  // Scroll to bottom when conversation changes or new messages arrive
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [conversationMessages.length, selectedChannelId]);

  // Clear typing signal on unmount or channel change
  useEffect(() => {
    return () => {
      if (typingStopTimerRef.current) {
        clearTimeout(typingStopTimerRef.current);
      }
      if (onTypingChange) {
        onTypingChange(activeChannelKey, false);
      }
    };
  }, [activeChannelKey, onTypingChange]);

  const handleComposerChange = (value: string) => {
    setText(value);
    if (!onTypingChange) return;
    if (!value.trim()) {
      if (typingStopTimerRef.current) clearTimeout(typingStopTimerRef.current);
      onTypingChange(activeChannelKey, false);
      return;
    }
    const now = Date.now();
    if (now - lastTypingEmitRef.current > 1200) {
      lastTypingEmitRef.current = now;
      onTypingChange(activeChannelKey, true);
    }
    if (typingStopTimerRef.current) clearTimeout(typingStopTimerRef.current);
    typingStopTimerRef.current = setTimeout(() => {
      onTypingChange(activeChannelKey, false);
    }, 2500);
  };

  const resolveSenderName = (senderId: string | null): string => {
    if (!senderId) return 'Member';
    if (senderId === currentUser.id) return currentUser.name || 'You';
    const p = profiles.find((prof) => prof.id === senderId);
    return p?.name || 'Member';
  };

  // Close lightbox with Escape
  useEffect(() => {
    if (!lightboxImage) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxImage(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lightboxImage]);

  const cloudinaryConfigured = Boolean(
    cloudinaryCloudName.trim() && cloudinaryUploadPreset.trim()
  );

  const handleOpenPhotoPicker = () => {
    if (sending || uploadingImage || (!isGroupChatSelected && isAdmin && !activePartner)) {
      return;
    }
    setUploadError(null);
    if (!cloudinaryConfigured) {
      setUploadError(
        isAdmin
          ? CLOUDINARY_SETUP_HINT
          : 'ফটো পাঠাতে Admin-কে Site Settings এ Cloudinary Cloud Name ও Upload Preset সেটআপ করতে বলুন।'
      );
      return;
    }
    photoInputRef.current?.click();
  };

  const handlePhotoSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setUploadError(null);
    setUploadingImage(true);
    setUploadProgress(5);
    try {
      const uploadedUrl = await uploadImageToCloudinary(
        file,
        cloudinaryCloudName,
        cloudinaryUploadPreset,
        (pct) => setUploadProgress(pct)
      );
      setPendingImageUrl(uploadedUrl);
      setTimeout(() => inputRef.current?.focus(), 0);
    } catch (err: any) {
      setUploadError(err?.message || 'Image upload failed. Please try again.');
    } finally {
      setUploadingImage(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = text.trim();
    if ((!trimmed && !pendingImageUrl) || uploadingImage) return;
    if (!isGroupChatSelected && isAdmin && !activePartnerId) return;

    if (typingStopTimerRef.current) clearTimeout(typingStopTimerRef.current);
    onTypingChange?.(activeChannelKey, false);

    const replyQuote: MessageReplyQuote | null = replyingTo
      ? {
          id: replyingTo.id,
          sender_id: replyingTo.sender_id,
          sender_name: resolveSenderName(replyingTo.sender_id),
          text: (replyingTo.text || (replyingTo.image_url ? '📷 ছবি (Photo)' : '')).slice(0, 180),
          image_url: replyingTo.deleted_for_everyone ? null : replyingTo.image_url || null,
          deleted_for_everyone: replyingTo.deleted_for_everyone === true
        }
      : null;

    setSending(true);
    try {
      await onSendMessage({
        receiver_id: isGroupChatSelected ? null : activePartnerId || null,
        product_id: attachedProductId || null,
        order_id: attachedOrderId || null,
        text: trimmed,
        image_url: pendingImageUrl || null,
        reply_to: replyQuote
      });
      setText('');
      setPendingImageUrl(null);
      setUploadError(null);
      setAttachedProductId('');
      setAttachedOrderId('');
      setReplyingTo(null);
    } finally {
      setSending(false);
    }
  };

  const startEditingMessage = (msg: MessageRow) => {
    if (msg.sender_id !== currentUser.id || msg.deleted_for_everyone) return;
    setEditingMessageId(msg.id);
    setEditingDraft(msg.text);
    setOpenReactionPickerId(null);
  };

  const handleSaveEdit = async (msg: MessageRow) => {
    if (!onEditMessage) return;
    const trimmed = editingDraft.trim();
    if (!trimmed) return;
    setSavingEdit(true);
    try {
      await onEditMessage(msg, trimmed);
      setEditingMessageId(null);
      setEditingDraft('');
    } finally {
      setSavingEdit(false);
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
          className="px-3 py-1.5 rounded-xl bg-white border border-[#dfd7c5] hover:bg-[#f4efe4] text-xs font-semibold text-stone-800 flex items-center gap-1.5 cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" /> Refresh
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 min-h-[500px]">
        <div className="border-b md:border-b-0 md:border-r border-[#ece5d5] bg-[#faf7f0]/60 p-3 space-y-2 max-h-[580px] overflow-y-auto">
          {isEligibleForGroupChat && (
            <div className="space-y-1.5">
              <div className="px-1.5 text-[10px] font-bold uppercase tracking-wider text-stone-600">
                Group Channel (Auto-Joined)
              </div>
              <button
                type="button"
                onClick={() => {
                  setSelectedChannelId(GROUP_CHAT_CHANNEL_ID);
                  setReplyingTo(null);
                  setEditingMessageId(null);
                }}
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
                    {countableGroupCount}
                  </span>
                </div>
                <p
                  className={`text-xs truncate mt-0.5 ${
                    isGroupChatSelected ? 'text-white/90' : 'text-stone-600'
                  }`}
                >
                  Admin + {groupChatSellers.length} approved seller
                  {groupChatSellers.length === 1 ? '' : 's'}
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
                  const count = countableMessages.filter(
                    (m) =>
                      m.receiver_id !== null &&
                      (m.sender_id === seller.id || m.receiver_id === seller.id)
                  ).length;
                  const selected = !isGroupChatSelected && activePartnerId === seller.id;
                  return (
                    <button
                      key={seller.id}
                      type="button"
                      onClick={() => {
                        setSelectedChannelId(seller.id);
                        setReplyingTo(null);
                        setEditingMessageId(null);
                      }}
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
                onClick={() => {
                  setSelectedChannelId('DIRECT_ADMIN');
                  setReplyingTo(null);
                  setEditingMessageId(null);
                }}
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
                    {countableDirectAdminForSellerCount}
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
          {isGroupChatSelected ? (
            <div className="px-5 py-2.5 border-b border-[#ece5d5] bg-[#faf7f0]/80 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-1.5 font-bold text-[#083b28]">
                <Users className="w-3.5 h-3.5 text-[#0d5c3f]" />
                <span>Group Chat — All Sellers</span>
              </div>
              <div className="text-stone-600 truncate max-w-full">
                Auto-joined members ({groupChatSellers.length + (adminProfile ? 1 : 0)}):{' '}
                <span className="font-semibold text-stone-800">
                  {[
                    adminProfile ? `${adminProfile.name} (Admin)` : 'Admin',
                    ...groupChatSellers.map((s) => s.name)
                  ].join(', ')}
                </span>
              </div>
            </div>
          ) : activePartner ? (
            <div className="px-5 py-2.5 border-b border-[#ece5d5] bg-[#faf7f0]/80 flex items-center justify-between gap-2 text-xs">
              <div className="font-bold text-[#083b28] truncate">
                {activePartner.name}
                {activePartner.shop_name ? ` — ${activePartner.shop_name}` : ''}
              </div>
              <span className="text-[11px] text-stone-600">1-to-1 Messenger Chat</span>
            </div>
          ) : null}

          <div
            className="p-5 space-y-3 max-h-[420px] overflow-y-auto flex-1"
            onClick={() => {
              if (openReactionPickerId) setOpenReactionPickerId(null);
            }}
          >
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
              conversationMessages.map((msg, idx) => {
                const isMine = msg.sender_id === currentUser.id;
                const isRemoved = msg.deleted_for_everyone === true;
                const isDeletedForMeByMe =
                  !isRemoved &&
                  isMine &&
                  Array.isArray(msg.deleted_for) &&
                  msg.deleted_for.includes(currentUser.id);
                const sender = profiles.find((p) => p.id === msg.sender_id);
                const senderRoleBadge =
                  sender?.role === 'admin' ? 'Admin' : sender?.role === 'seller' ? 'Seller' : '';
                const senderLabel = isGroupChatSelected
                  ? isMine
                    ? `You (${sender?.name || currentUser.name}${
                        senderRoleBadge ? ` • ${senderRoleBadge}` : ''
                      })`
                    : `${sender?.name || 'Member'}${senderRoleBadge ? ` (${senderRoleBadge})` : ''}`
                  : isMine
                  ? 'You'
                  : sender?.name || (isAdmin ? 'Seller' : 'Admin');
                const linkedProduct = msg.product_id
                  ? products.find((p) => p.id === msg.product_id)
                  : null;
                const linkedOrder = msg.order_id ? orders.find((o) => o.id === msg.order_id) : null;

                // Date separator when calendar day changes
                const prevMsg = idx > 0 ? conversationMessages[idx - 1] : null;
                const showDateSeparator =
                  !prevMsg ||
                  new Date(prevMsg.created_at).toDateString() !==
                    new Date(msg.created_at).toDateString();

                // Live reply quote lookup (shows removed note if quoted message was deleted for everyone)
                const quotedLive = msg.reply_to_id
                  ? messages.find((m) => m.id === msg.reply_to_id)
                  : null;
                const replyQuote = msg.reply_to || (quotedLive
                  ? {
                      id: quotedLive.id,
                      sender_id: quotedLive.sender_id,
                      sender_name: resolveSenderName(quotedLive.sender_id),
                      text: quotedLive.text || (quotedLive.image_url ? '📷 ছবি (Photo)' : ''),
                      image_url: quotedLive.deleted_for_everyone ? null : quotedLive.image_url || null,
                      deleted_for_everyone: quotedLive.deleted_for_everyone
                    }
                  : null);
                const replyQuoteRemoved =
                  quotedLive?.deleted_for_everyone === true ||
                  replyQuote?.deleted_for_everyone === true;

                const msgImageUrl =
                  !isRemoved && msg.image_url && isSafeUrl(msg.image_url)
                    ? msg.image_url
                    : null;

                // Reactions list
                const reactionEntries = Object.entries(msg.reactions || {}).filter(
                  ([, uids]) => Array.isArray(uids) && uids.length > 0
                );

                // Seen / Delivered calculation (sender messages only)
                const readByOtherIds = Object.keys(msg.read_by || {}).filter(
                  (uid) => uid !== msg.sender_id
                );
                const isSeen = isGroupChatSelected
                  ? readByOtherIds.length > 0
                  : Boolean(activePartnerId && msg.read_by?.[activePartnerId]);
                const seenNames = readByOtherIds
                  .map((uid) => profiles.find((p) => p.id === uid)?.name || 'Member')
                  .join(', ');

                const isEditingThis = editingMessageId === msg.id;

                return (
                  <React.Fragment key={msg.id}>
                    {showDateSeparator && (
                      <div className="flex items-center justify-center py-1.5">
                        <span className="px-3 py-1 rounded-full bg-[#faf7f0] border border-[#e6dfd0] text-[10px] font-bold text-stone-600 shadow-xs">
                          {formatDateSeparatorLabel(msg.created_at)}
                        </span>
                      </div>
                    )}

                    <div className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}>
                      <div className={`max-w-[85%] space-y-1 ${isMine ? 'items-end' : 'items-start'} flex flex-col`}>
                        {isRemoved ? (
                          <div
                            className={`rounded-2xl px-4 py-2.5 text-xs italic border ${
                              isMine
                                ? 'bg-[#0d5c3f]/10 text-stone-600 border-[#0d5c3f]/25 rounded-br-sm'
                                : 'bg-[#faf7f0] text-stone-500 border-[#e6dfd0] rounded-bl-sm'
                            }`}
                          >
                            <div className="flex items-center gap-2">
                              <span>এই মেসেজটি মুছে ফেলা হয়েছে</span>
                              <span className="text-[10px] not-italic text-stone-400 tabular-nums">
                                {formatMessageTime(msg.created_at)}
                              </span>
                            </div>
                          </div>
                        ) : isDeletedForMeByMe ? (
                          <div className="rounded-2xl rounded-br-sm px-4 py-2.5 text-xs border bg-[#faf7f0] text-stone-600 border-[#dfd7c5]">
                            <div className="flex flex-wrap items-center gap-2.5">
                              <span className="italic">আপনি নিজের দিক থেকে মেসেজটি মুছে ফেলেছেন</span>
                              <span className="text-[10px] text-stone-400 tabular-nums">
                                {formatMessageTime(msg.created_at)}
                              </span>
                              {onDeleteMessageForEveryone && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setPendingDeleteMessage(msg);
                                    setOpenReactionPickerId(null);
                                  }}
                                  className="px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-[11px] font-bold transition-colors cursor-pointer"
                                >
                                  সবার জন্য মুছুন
                                </button>
                              )}
                            </div>
                          </div>
                        ) : (
                          <div
                            className={`relative rounded-2xl px-4 py-2.5 text-sm space-y-1.5 shadow-xs ${
                              isMine
                                ? 'bg-[#0d5c3f] text-white rounded-br-sm'
                                : 'bg-[#faf7f0] text-stone-900 rounded-bl-sm border border-[#e6dfd0]'
                            }`}
                          >
                            {/* Header: sender + action toolbar */}
                            <div
                              className={`flex items-center justify-between gap-3 text-[10px] ${
                                isMine ? 'text-white/90' : 'text-stone-600'
                              }`}
                            >
                              <span className="font-bold">{senderLabel}</span>
                              <div className="flex items-center gap-1">
                                {onToggleReaction && (
                                  <button
                                    type="button"
                                    title="React"
                                    aria-label="React to message"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setOpenReactionPickerId((prev) =>
                                        prev === msg.id ? null : msg.id
                                      );
                                    }}
                                    className={`p-1 rounded-lg transition-colors cursor-pointer inline-flex items-center justify-center ${
                                      isMine
                                        ? 'text-white/80 hover:text-white hover:bg-white/20'
                                        : 'text-stone-500 hover:text-[#0d5c3f] hover:bg-[#ece5d5]'
                                    }`}
                                  >
                                    <Smile className="w-3.5 h-3.5" />
                                  </button>
                                )}
                                <button
                                  type="button"
                                  title="Reply"
                                  aria-label="Reply to message"
                                  onClick={() => {
                                    setReplyingTo(msg);
                                    setOpenReactionPickerId(null);
                                    setTimeout(() => inputRef.current?.focus(), 0);
                                  }}
                                  className={`p-1 rounded-lg transition-colors cursor-pointer inline-flex items-center justify-center ${
                                    isMine
                                      ? 'text-white/80 hover:text-white hover:bg-white/20'
                                      : 'text-stone-500 hover:text-[#0d5c3f] hover:bg-[#ece5d5]'
                                  }`}
                                >
                                  <Reply className="w-3.5 h-3.5" />
                                </button>
                                {isMine && onEditMessage && (
                                  <button
                                    type="button"
                                    title="Edit message"
                                    aria-label="Edit message"
                                    onClick={() => startEditingMessage(msg)}
                                    className="p-1 rounded-lg transition-colors cursor-pointer inline-flex items-center justify-center text-white/80 hover:text-white hover:bg-white/20"
                                  >
                                    <Pencil className="w-3.5 h-3.5" />
                                  </button>
                                )}
                                {isMine && (onDeleteMessageForMe || onDeleteMessageForEveryone) && (
                                  <button
                                    type="button"
                                    title="Delete message"
                                    aria-label="Delete message"
                                    onClick={() => {
                                      setPendingDeleteMessage(msg);
                                      setOpenReactionPickerId(null);
                                    }}
                                    className="p-1 rounded-lg transition-colors cursor-pointer inline-flex items-center justify-center text-white/80 hover:text-white hover:bg-white/20"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            </div>

                            {/* Floating reaction picker */}
                            {openReactionPickerId === msg.id && onToggleReaction && (
                              <div
                                onClick={(e) => e.stopPropagation()}
                                className={`flex items-center gap-1 px-2 py-1 rounded-full bg-white border border-[#dfd7c5] shadow-md z-10 w-fit ${
                                  isMine ? 'ml-auto' : ''
                                }`}
                              >
                                {CHAT_REACTION_EMOJIS.map((emoji) => {
                                  const reactedByMe = (msg.reactions?.[emoji] || []).includes(
                                    currentUser.id
                                  );
                                  return (
                                    <button
                                      key={emoji}
                                      type="button"
                                      onClick={() => {
                                        setOpenReactionPickerId(null);
                                        void onToggleReaction(msg, emoji);
                                      }}
                                      className={`w-7 h-7 rounded-full text-sm flex items-center justify-center transition-transform hover:scale-115 cursor-pointer ${
                                        reactedByMe ? 'bg-[#faf7f0] ring-1 ring-[#c9a227]' : 'hover:bg-[#faf7f0]'
                                      }`}
                                    >
                                      {emoji}
                                    </button>
                                  );
                                })}
                              </div>
                            )}

                            {/* Quoted reply snippet */}
                            {replyQuote && (
                              <div
                                className={`px-2.5 py-1.5 rounded-xl border-l-2 border-[#c9a227] text-[11px] flex items-center gap-2 ${
                                  isMine
                                    ? 'bg-white/15 text-white/95'
                                    : 'bg-white text-stone-700 border border-[#e6dfd0]'
                                }`}
                              >
                                {!replyQuoteRemoved &&
                                  replyQuote.image_url &&
                                  isSafeUrl(replyQuote.image_url) && (
                                    <img
                                      src={replyQuote.image_url}
                                      alt="Quoted photo"
                                      className="w-8 h-8 rounded-lg object-cover shrink-0 border border-black/10"
                                    />
                                  )}
                                <div className="min-w-0 flex-1 space-y-0.5">
                                  <span className="font-bold block truncate">
                                    {replyQuote.sender_name}
                                  </span>
                                  <span className="block truncate opacity-90 italic">
                                    {replyQuoteRemoved
                                      ? 'এই মেসেজটি মুছে ফেলা হয়েছে'
                                      : replyQuote.text || '📷 ছবি (Photo)'}
                                  </span>
                                </div>
                              </div>
                            )}

                            {/* Attached product or order */}
                            {(linkedProduct || linkedOrder) && (
                              <div className="flex flex-wrap gap-1.5 pt-0.5">
                                {linkedProduct && (
                                  <span
                                    className={`inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-lg ${
                                      isMine
                                        ? 'bg-white/20 text-white'
                                        : 'bg-white text-[#0d5c3f] border border-[#e6dfd0]'
                                    }`}
                                  >
                                    <Package className="w-3.5 h-3.5" /> {linkedProduct.title}
                                  </span>
                                )}
                                {linkedOrder && (
                                  <span
                                    className={`inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-lg ${
                                      isMine
                                        ? 'bg-white/20 text-white'
                                        : 'bg-white text-[#0d5c3f] border border-[#e6dfd0]'
                                    }`}
                                  >
                                    <ShoppingBag className="w-3.5 h-3.5" />{' '}
                                    {shortOrderCode(linkedOrder.id)}
                                  </span>
                                )}
                              </div>
                            )}

                            {/* Inline image thumbnail (tap to open full-size lightbox) */}
                            {msgImageUrl && (
                              <button
                                type="button"
                                onClick={() =>
                                  setLightboxImage({
                                    url: msgImageUrl,
                                    caption: msg.text || undefined,
                                    senderLabel
                                  })
                                }
                                aria-label="View full-size photo"
                                className="group relative block overflow-hidden rounded-xl border border-black/10 bg-black/5 focus:outline-none focus:ring-2 focus:ring-[#c9a227] cursor-zoom-in"
                              >
                                <img
                                  src={msgImageUrl}
                                  alt={
                                    msg.text
                                      ? `Photo message: ${msg.text.slice(0, 60)}`
                                      : 'Chat photo'
                                  }
                                  className="max-h-64 w-auto max-w-full rounded-xl object-cover block"
                                />
                                <span className="absolute bottom-1.5 right-1.5 px-1.5 py-0.5 rounded-md bg-black/55 text-white text-[10px] font-medium opacity-85 group-hover:opacity-100 inline-flex items-center gap-1">
                                  <ZoomIn className="w-3 h-3" /> দেখুন
                                </span>
                              </button>
                            )}

                            {/* Inline edit form or message caption / text body */}
                            {isEditingThis ? (
                              <div className="space-y-2 pt-1">
                                <textarea
                                  rows={2}
                                  value={editingDraft}
                                  onChange={(e) => setEditingDraft(e.target.value)}
                                  placeholder={msgImageUrl ? 'ছবির ক্যাপশন লিখুন...' : 'Edit message...'}
                                  className="w-full px-3 py-2 rounded-xl bg-white text-stone-900 border border-[#dfd7c5] text-sm focus:outline-none focus:ring-2 focus:ring-[#c9a227]"
                                />
                                <div className="flex items-center justify-end gap-1.5">
                                  <button
                                    type="button"
                                    disabled={savingEdit}
                                    onClick={() => {
                                      setEditingMessageId(null);
                                      setEditingDraft('');
                                    }}
                                    className="px-2.5 py-1 rounded-lg bg-white/20 hover:bg-white/30 text-white text-[11px] font-semibold cursor-pointer"
                                  >
                                    Cancel
                                  </button>
                                  <button
                                    type="button"
                                    disabled={savingEdit || !editingDraft.trim()}
                                    onClick={() => void handleSaveEdit(msg)}
                                    className="px-3 py-1 rounded-lg bg-[#c9a227] hover:bg-[#b08d1f] disabled:opacity-60 text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                                  >
                                    <Check className="w-3 h-3" /> {savingEdit ? 'Saving...' : 'Save'}
                                  </button>
                                </div>
                              </div>
                            ) : (
                              msg.text && (
                                <p className="whitespace-pre-wrap leading-relaxed break-words">
                                  {msg.text}
                                </p>
                              )
                            )}

                            {/* Footer: Timestamp + Edited tag + Delivered/Seen ticks */}
                            <div
                              className={`flex items-center justify-end gap-2 text-[10px] pt-0.5 ${
                                isMine ? 'text-white/80' : 'text-stone-500'
                              }`}
                            >
                              {msg.edited_at && (
                                <span className="italic font-semibold opacity-95">Edited</span>
                              )}
                              <span
                                className="tabular-nums"
                                title={new Date(msg.created_at).toLocaleString()}
                              >
                                {formatMessageTime(msg.created_at)}
                              </span>
                              {isMine && (
                                <span
                                  className={`inline-flex items-center gap-0.5 font-semibold ${
                                    isSeen ? 'text-[#f5d56e]' : 'text-white/75'
                                  }`}
                                  title={
                                    isSeen
                                      ? isGroupChatSelected
                                        ? `Seen by ${seenNames}`
                                        : 'Seen'
                                      : 'Delivered'
                                  }
                                >
                                  <CheckCheck className="w-3.5 h-3.5" />
                                  <span>{isSeen ? 'Seen' : 'Delivered'}</span>
                                </span>
                              )}
                            </div>
                          </div>
                        )}

                        {/* Reaction summary badges below bubble */}
                        {!isRemoved && reactionEntries.length > 0 && (
                          <div className={`flex flex-wrap gap-1 px-1 ${isMine ? 'justify-end' : 'justify-start'}`}>
                            {reactionEntries.map(([emoji, uids]) => {
                              const reactedByMe = uids.includes(currentUser.id);
                              const reactorNames = uids
                                .map((uid) =>
                                  uid === currentUser.id
                                    ? 'You'
                                    : profiles.find((p) => p.id === uid)?.name || 'Member'
                                )
                                .join(', ');
                              return (
                                <button
                                  key={emoji}
                                  type="button"
                                  title={reactorNames}
                                  onClick={() => void onToggleReaction?.(msg, emoji)}
                                  className={`px-2 py-0.5 rounded-full text-[11px] font-semibold inline-flex items-center gap-1 border shadow-2xs cursor-pointer ${
                                    reactedByMe
                                      ? 'bg-[#faf7f0] border-[#c9a227] text-[#083b28]'
                                      : 'bg-white border-[#e6dfd0] text-stone-700 hover:bg-[#faf7f0]'
                                  }`}
                                >
                                  <span>{emoji}</span>
                                  <span className="tabular-nums text-[10px]">{uids.length}</span>
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    </div>
                  </React.Fragment>
                );
              })
            )}

            {/* Live typing indicator */}
            {activeTypingUsers.length > 0 && (
              <div className="flex justify-start">
                <div className="px-3.5 py-2 rounded-2xl rounded-bl-sm bg-[#faf7f0] border border-[#e6dfd0] text-xs text-stone-700 inline-flex items-center gap-2">
                  <span className="inline-flex items-center gap-0.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#0d5c3f] animate-bounce" />
                    <span
                      className="w-1.5 h-1.5 rounded-full bg-[#0d5c3f] animate-bounce"
                      style={{ animationDelay: '150ms' }}
                    />
                    <span
                      className="w-1.5 h-1.5 rounded-full bg-[#0d5c3f] animate-bounce"
                      style={{ animationDelay: '300ms' }}
                    />
                  </span>
                  <span className="font-medium">
                    {activeTypingUsers.map((t) => t.userName).join(', ')} is typing…
                  </span>
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          <form onSubmit={handleSubmit} className="p-4 border-t border-[#ece5d5] bg-[#faf7f0] space-y-2.5">
            {replyingTo && (
              <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white border border-[#dfd7c5] border-l-4 border-l-[#c9a227] text-xs">
                <div className="min-w-0 flex items-center gap-2">
                  {!replyingTo.deleted_for_everyone &&
                    replyingTo.image_url &&
                    isSafeUrl(replyingTo.image_url) && (
                      <img
                        src={replyingTo.image_url}
                        alt="Replying to photo"
                        className="w-8 h-8 rounded-lg object-cover shrink-0 border border-[#dfd7c5]"
                      />
                    )}
                  <div className="min-w-0">
                    <span className="font-bold text-[#083b28] block truncate">
                      Replying to {resolveSenderName(replyingTo.sender_id)}
                    </span>
                    <span className="text-stone-600 block truncate">
                      {replyingTo.deleted_for_everyone
                        ? 'এই মেসেজটি মুছে ফেলা হয়েছে'
                        : replyingTo.text || '📷 ছবি (Photo)'}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  aria-label="Cancel reply"
                  onClick={() => setReplyingTo(null)}
                  className="p-1 rounded-lg hover:bg-[#f4efe4] text-stone-500 cursor-pointer shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {uploadError && (
              <div className="flex items-start justify-between gap-2 px-3 py-2 rounded-xl bg-rose-50 border border-rose-200 text-rose-900 text-xs">
                <div className="flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 text-rose-700 shrink-0 mt-0.5" />
                  <span>{uploadError}</span>
                </div>
                <button
                  type="button"
                  aria-label="Dismiss photo upload error"
                  onClick={() => setUploadError(null)}
                  className="p-0.5 rounded-lg hover:bg-rose-100 text-rose-700 cursor-pointer shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {uploadingImage && (
              <div className="px-3 py-2 rounded-xl bg-white border border-[#dfd7c5] space-y-1.5">
                <div className="flex items-center justify-between text-xs font-semibold text-[#083b28]">
                  <span>ছবি আপলোড হচ্ছে... (Uploading photo)</span>
                  <span className="tabular-nums">{uploadProgress}%</span>
                </div>
                <div className="w-full h-1.5 rounded-full bg-stone-200 overflow-hidden">
                  <div
                    className="h-full bg-[#0d5c3f] transition-all duration-150"
                    style={{ width: `${uploadProgress}%` }}
                  />
                </div>
              </div>
            )}

            {pendingImageUrl && isSafeUrl(pendingImageUrl) && (
              <div className="flex items-center justify-between gap-3 px-3 py-2 rounded-xl bg-white border border-[#dfd7c5]">
                <div className="flex items-center gap-3 min-w-0">
                  <img
                    src={pendingImageUrl}
                    alt="Pending photo preview"
                    className="w-14 h-14 rounded-xl object-cover border border-[#e5d39b]/80 shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#083b28] truncate">
                      ছবি সংযুক্ত করা হয়েছে (Photo attached)
                    </p>
                    <p className="text-[11px] text-stone-600 truncate">
                      চাইলে নিচে ক্যাপশন লিখুন বা সরাসরি Send চাপুন
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  aria-label="Remove attached photo"
                  disabled={sending}
                  onClick={() => setPendingImageUrl(null)}
                  className="p-1.5 rounded-lg hover:bg-rose-50 text-rose-700 cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}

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
            <div className="flex items-center gap-2">
              <input
                ref={photoInputRef}
                type="file"
                accept="image/*"
                disabled={sending || uploadingImage || (!isGroupChatSelected && isAdmin && !activePartner)}
                onChange={handlePhotoSelected}
                className="hidden"
              />
              <button
                type="button"
                onClick={handleOpenPhotoPicker}
                disabled={sending || uploadingImage || (!isGroupChatSelected && isAdmin && !activePartner)}
                title="ছবি পাঠান (Send photo)"
                aria-label="Attach photo"
                className="px-3 py-2.5 rounded-xl bg-white border border-[#dfd7c5] hover:bg-[#f2ecdd] hover:border-[#c9a227] disabled:opacity-50 text-[#0d5c3f] flex items-center justify-center shrink-0 cursor-pointer transition-colors"
              >
                <ImagePlus className="w-4 h-4" />
              </button>
              <input
                ref={inputRef}
                type="text"
                value={text}
                onChange={(e) => handleComposerChange(e.target.value)}
                disabled={sending || (!isGroupChatSelected && isAdmin && !activePartner)}
                placeholder={
                  pendingImageUrl
                    ? 'ছবির ক্যাপশন লিখুন (ঐচ্ছিক)...'
                    : isGroupChatSelected
                    ? 'Message all approved sellers in Group Chat...'
                    : isAdmin && !activePartner
                    ? 'Select a seller to message...'
                    : 'Write a message...'
                }
                className="flex-1 min-w-0 px-4 py-2.5 bg-white border border-[#dfd7c5] rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#0d5c3f]/30 focus:border-[#0d5c3f]"
              />
              <button
                type="submit"
                disabled={
                  sending ||
                  uploadingImage ||
                  (!text.trim() && !pendingImageUrl) ||
                  (!isGroupChatSelected && isAdmin && !activePartner)
                }
                className="px-5 py-2.5 bg-[#0d5c3f] hover:bg-[#09442e] disabled:opacity-50 text-white font-semibold text-sm rounded-xl flex items-center gap-1.5 shadow-sm cursor-pointer shrink-0"
              >
                <Send className="w-4 h-4" /> Send
              </button>
            </div>
          </form>
        </div>
      </div>

      {/* Messenger-style Two-Option Delete Modal (Own messages only) */}
      {pendingDeleteMessage && pendingDeleteMessage.sender_id === currentUser.id && (
        <div
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={() => !deleteBusyMode && setPendingDeleteMessage(null)}
        >
          <div
            className="w-full max-w-md bg-white rounded-3xl border border-[#e6dfd0] shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 bg-[#faf7f0] border-b border-[#ece5d5] flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-rose-50 text-rose-700 flex items-center justify-center">
                  <Trash2 className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="text-base font-bold text-[#083b28]">মেসেজ মুছুন (Delete Message)</h4>
                  <p className="text-[11px] text-stone-600">
                    কোনভাবে মুছতে চান তা নির্বাচন করুন
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={Boolean(deleteBusyMode)}
                onClick={() => setPendingDeleteMessage(null)}
                className="p-1.5 rounded-xl hover:bg-[#ebe3d2] text-stone-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div className="p-3 rounded-2xl bg-[#faf7f0] border border-[#e6dfd0] text-xs text-stone-800 flex items-center gap-3">
                {pendingDeleteMessage.image_url && isSafeUrl(pendingDeleteMessage.image_url) && (
                  <img
                    src={pendingDeleteMessage.image_url}
                    alt="Photo to delete"
                    className="w-12 h-12 rounded-xl object-cover border border-[#dfd7c5] shrink-0"
                  />
                )}
                <div className="min-w-0 flex-1">
                  <span className="font-bold text-[#083b28] block mb-0.5">
                    {pendingDeleteMessage.receiver_id === null ? 'Group message' : 'Direct message'}:
                  </span>
                  <span className="italic break-words">
                    {Array.isArray(pendingDeleteMessage.deleted_for) &&
                    pendingDeleteMessage.deleted_for.includes(currentUser.id) ? (
                      'আপনি নিজের দিক থেকে মেসেজটি মুছে ফেলেছেন'
                    ) : pendingDeleteMessage.text ? (
                      <>
                        &ldquo;
                        {pendingDeleteMessage.text.length > 100
                          ? pendingDeleteMessage.text.slice(0, 100) + '…'
                          : pendingDeleteMessage.text}
                        &rdquo;
                      </>
                    ) : (
                      '📷 ছবি (Photo)'
                    )}
                  </span>
                </div>
              </div>

              <div className="space-y-2.5">
                {onDeleteMessageForEveryone && (
                  <button
                    type="button"
                    disabled={Boolean(deleteBusyMode)}
                    onClick={async () => {
                      setDeleteBusyMode('everyone');
                      try {
                        await onDeleteMessageForEveryone(pendingDeleteMessage);
                        setPendingDeleteMessage(null);
                      } finally {
                        setDeleteBusyMode(null);
                      }
                    }}
                    className="w-full text-left px-4 py-3 rounded-2xl bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white transition-colors cursor-pointer"
                  >
                    <span className="text-sm font-bold block">
                      {deleteBusyMode === 'everyone'
                        ? 'মুছে ফেলা হচ্ছে...'
                        : 'সবার জন্য মুছুন (Delete for everyone)'}
                    </span>
                    <span className="text-[11px] text-white/90 block mt-0.5">
                      সবার চ্যাট থেকে মেসেজটি মুছে যাবে এবং &ldquo;এই মেসেজটি মুছে ফেলা হয়েছে&rdquo; দেখাবে।
                    </span>
                  </button>
                )}

                {onDeleteMessageForMe &&
                  !(
                    Array.isArray(pendingDeleteMessage.deleted_for) &&
                    pendingDeleteMessage.deleted_for.includes(currentUser.id)
                  ) && (
                    <button
                      type="button"
                      disabled={Boolean(deleteBusyMode)}
                      onClick={async () => {
                        setDeleteBusyMode('me');
                        try {
                          await onDeleteMessageForMe(pendingDeleteMessage);
                          setPendingDeleteMessage(null);
                        } finally {
                          setDeleteBusyMode(null);
                        }
                      }}
                      className="w-full text-left px-4 py-3 rounded-2xl bg-[#faf7f0] hover:bg-[#f1eadc] border border-[#dfd7c5] disabled:opacity-60 text-stone-900 transition-colors cursor-pointer"
                    >
                      <span className="text-sm font-bold block text-[#083b28]">
                        {deleteBusyMode === 'me'
                          ? 'মুছে ফেলা হচ্ছে...'
                          : 'আমার জন্য মুছুন (Delete for me)'}
                      </span>
                      <span className="text-[11px] text-stone-600 block mt-0.5">
                        শুধুমাত্র আপনার দিক থেকে মুছে যাবে; অন্য পক্ষের চ্যাটে মেসেজটি থেকে যাবে।
                      </span>
                    </button>
                  )}
              </div>

              <button
                type="button"
                disabled={Boolean(deleteBusyMode)}
                onClick={() => setPendingDeleteMessage(null)}
                className="w-full py-2.5 rounded-xl bg-white border border-[#dfd7c5] hover:bg-[#faf7f0] text-xs font-semibold text-stone-700 cursor-pointer"
              >
                বাতিল (Cancel)
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Full-Size Photo Lightbox Modal */}
      {lightboxImage && isSafeUrl(lightboxImage.url) && (
        <div
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-xs flex flex-col items-center justify-center p-4"
          onClick={() => setLightboxImage(null)}
        >
          <div
            className="w-full max-w-4xl flex items-center justify-between gap-3 mb-3 px-2"
            onClick={(e) => e.stopPropagation()}
          >
            <span className="text-xs font-semibold text-white/90 truncate">
              {lightboxImage.senderLabel || 'Photo'}
            </span>
            <button
              type="button"
              onClick={() => setLightboxImage(null)}
              aria-label="Close photo preview"
              className="px-3 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <X className="w-4 h-4" /> বন্ধ করুন (Close)
            </button>
          </div>
          <div
            className="flex flex-col items-center gap-3 max-w-full"
            onClick={(e) => e.stopPropagation()}
          >
            <img
              src={lightboxImage.url}
              alt={lightboxImage.caption || 'Full-size chat photo'}
              className="max-h-[80vh] max-w-[92vw] object-contain rounded-2xl shadow-2xl border border-white/15 bg-black/40"
            />
            {lightboxImage.caption && (
              <p className="px-4 py-2 rounded-xl bg-black/65 text-white text-sm max-w-2xl text-center whitespace-pre-wrap break-words">
                {lightboxImage.caption}
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
