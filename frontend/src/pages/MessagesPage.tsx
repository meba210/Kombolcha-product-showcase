import { useState, useEffect, useRef } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import { Send, MessageSquare, Image, Search, ArrowLeft, ShieldCheck } from 'lucide-react';
import api from '../lib/api';
import { useAuthStore } from '../store/authStore';
import { PageLoader } from '../components/LoadingSpinner';
import { useTranslation } from 'react-i18next';
import toast from 'react-hot-toast';

interface Message {
  message_id: number;
  sender_id: number;
  receiver_id: number;
  message_content: string;
  attachment_url?: string;
  product_id?: number;
  product_name?: string;
  product_image?: string;
  send_date: string;
  message_status: string;
  sender: { full_name: string; role: string };
}

interface Conversation {
  partner: { user_id: number; full_name: string; email: string; role: string };
  lastMessage: Message | null;
  unreadCount: number;
}

export default function MessagesPage() {
  const { t } = useTranslation();
  const { user } = useAuthStore();
  const [searchParams] = useSearchParams();
  const [inquiryProduct, setInquiryProduct] = useState<{
  product_id: number;
  product_name: string;
  product_image: string;
} | null>(null);
  const [selectedUserId, setSelectedUserId] = useState<number | null>(
    searchParams.get('to') ? parseInt(searchParams.get('to')!) : null
  );
  const [newMessage, setNewMessage] = useState('');
  const [conversationSearch, setConversationSearch] = useState('');
  const [sendAsProductInquiry, setSendAsProductInquiry] = useState(false);
  const productId = searchParams.get('product_id');
  const productName = searchParams.get('product_name')
    ? decodeURIComponent(searchParams.get('product_name')!)
    : null;
  const productImage = searchParams.get('product_image')
    ? decodeURIComponent(searchParams.get('product_image')!)
    : null;
  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const queryClient = useQueryClient();

  const { data: inboxData, isLoading: inboxLoading } = useQuery({
    queryKey: ['inbox'],
    queryFn: () => api.get('/messages/inbox').then((r) => r.data),
    refetchInterval: 10000,
  });

  const { data: conversationData, isLoading: convLoading } = useQuery({
    queryKey: ['conversation', selectedUserId],
    queryFn: () =>
      api.get(`/messages/conversation/${selectedUserId}`).then((r) => r.data),
    enabled: !!selectedUserId,
    refetchInterval: 5000,
  });



useEffect(() => {
  const productId = searchParams.get('product_id');
  const productName = searchParams.get('product_name');
  const productImage = searchParams.get('product_image');

  if (productId && productName) {
    setInquiryProduct({
      product_id: Number(productId),
      product_name: productName,
      product_image: productImage || '',
    });
  }
}, [searchParams]);

  const sendMutation = useMutation({
    mutationFn: (payload: {
      content: string;
      attachment_url?: string;
      product_id?: number;
      product_name?: string;
      product_image?: string;
    }) =>
      api.post('/messages', {
        receiver_id: Number(selectedUserId),
        message_content: payload.content,
        attachment_url: payload.attachment_url,
        product_id: payload.product_id,
        product_name: payload.product_name,
        product_image: payload.product_image,
      }),

    onMutate: async (payload) => {
      await queryClient.cancelQueries({
        queryKey: ['conversation', selectedUserId],
      });

      const previousData = queryClient.getQueryData<any>([
        'conversation',
        selectedUserId,
      ]);

      const tempMessage = {
        message_id: Date.now() * -1,
        sender_id: user?.user_id,
        receiver_id: selectedUserId,
        message_content: payload.content,
        attachment_url: payload.attachment_url,

       
        product_id: payload.product_id,
        product_name: payload.product_name,
        product_image: payload.product_image,

        send_date: new Date().toISOString(),
        message_status: 'SENT',
        sender: {
          full_name: user?.full_name ?? '',
          role: user?.role ?? '',
        },
      };

      queryClient.setQueryData(
        ['conversation', selectedUserId],
        (old: any) => ({
          ...old,
          messages: [...(old?.messages || []), tempMessage],
        })
      );

      return { previousData };
    },

    onError: (_err, _payload, context: any) => {
      queryClient.setQueryData(
        ['conversation', selectedUserId],
        context?.previousData
      );

      toast.error(t('failedSendMessage'));
    },

    onSettled: () => {
      setNewMessage('');

      queryClient.invalidateQueries({
        queryKey: ['conversation', selectedUserId],
      });

      queryClient.invalidateQueries({
        queryKey: ['inbox'],
      });
    },
  });

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [conversationData, selectedUserId]);

 

 const handleSend = (e: React.FormEvent) => {
   e.preventDefault();

   if (!newMessage.trim() || !selectedUserId) return;

   sendMutation.mutate({
     content: newMessage.trim(),

     ...(inquiryProduct && {
       product_id: inquiryProduct.product_id,
       product_name: inquiryProduct.product_name,
       product_image: inquiryProduct.product_image,
     }),
   });

   
   setInquiryProduct(null);
 };

  const handleAttachClick = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !selectedUserId) return;

    const formData = new FormData();
    formData.append('image', file);

    try {
      setIsUploading(true);
      const uploadResponse = await api.post('/messages/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      const attachment_url = uploadResponse.data.url;
      sendMutation.mutate({ content: newMessage.trim(), attachment_url });
    } catch {
      toast.error(t('failedUploadImage'));
    } finally {
      setIsUploading(false);
      e.target.value = '';
    }
  };

  const conversations: Conversation[] = inboxData?.conversations || [];
  const filteredConversations = conversations.filter((conversation) =>
    conversation.partner.full_name.toLowerCase().includes(conversationSearch.trim().toLowerCase())
  );
  const messages: Message[] = conversationData?.messages || [];
  const selectedPartner =
    conversations.find((c) => c.partner.user_id === selectedUserId)?.partner ??
    (selectedUserId
      ? {
          user_id: selectedUserId,
          full_name: productName || 'New chat',
          email: '',
          role: 'seller',
        }
      : null);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-10">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900">{t('messagesTitle')}</h1>
          <p className="mt-1 text-slate-500">{t('messagesDesc')}</p>
        </div>
        <div className="inline-flex items-center gap-2 rounded-full border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-900">
          <span className="h-2 w-2 animate-pulse rounded-full bg-amber-700" />
          {t('secureMessaging')}
        </div>
      </div>

      <div className="flex h-[min(760px,calc(100vh-220px))] min-h-[560px] overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xl shadow-slate-200/60">
        {/* Inbox sidebar */}
        <div className={`${selectedUserId ? 'hidden md:flex' : 'flex'} w-full flex-shrink-0 flex-col border-r border-slate-200 bg-slate-50/80 md:w-80`}>
          <div className="border-b border-slate-200 px-5 pb-4 pt-5">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <p className="text-lg font-bold text-slate-900">{t('conversations')}</p>
                <p className="mt-0.5 text-xs text-slate-500">
                  {conversations.length} {t('activeConversations')}
                </p>
              </div>
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-[#9a6b45] to-[#5c4033] text-white shadow-lg shadow-amber-900/20">
                <MessageSquare size={18} />
              </div>
            </div>
            <label className="relative block">
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                value={conversationSearch}
                onChange={(event) => setConversationSearch(event.target.value)}
                placeholder={t('searchConversations')}
                className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-9 pr-3 text-sm text-slate-800 outline-none transition focus:border-amber-700 focus:ring-4 focus:ring-amber-800/10"
              />
            </label>
          </div>
          <div className="flex-1 overflow-y-auto">
            {inboxLoading ? (
              <PageLoader />
            ) : filteredConversations.length === 0 ? (
              <div className="px-6 py-12 text-center">
                <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-200/70 text-slate-500">
                  <MessageSquare size={20} />
                </div>
                <p className="text-sm font-medium text-slate-600">
                  {conversations.length ? t('noMatchingConversations') : t('noConversations')}
                </p>
              </div>
            ) : (
              filteredConversations.map((conv) => (
                <button
                  key={conv.partner.user_id}
                  onClick={() => setSelectedUserId(conv.partner.user_id)}
                  className={`group w-full border-b border-slate-100 px-4 py-4 text-left transition-all hover:bg-white ${
                    selectedUserId === conv.partner.user_id
                      ? 'bg-white shadow-[inset_3px_0_0_0_#8b5e3c]'
                      : 'hover:shadow-sm'
                  }`}
                >
                  <div className="flex items-center gap-3.5">
                    <div className="relative flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#9a6b45] to-[#5c4033] text-base font-bold text-white shadow-md shadow-amber-900/15">
                      {conv.partner.full_name.charAt(0).toUpperCase()}
                      <span className="absolute -bottom-0.5 -right-0.5 h-3.5 w-3.5 rounded-full border-2 border-white bg-amber-500" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between">
                        <p className="truncate text-sm font-semibold text-slate-900">
                          {conv.partner.full_name}
                        </p>
                        {conv.unreadCount > 0 && (
                          <span className="ml-2 flex h-5 min-w-5 flex-shrink-0 items-center justify-center rounded-full bg-[#795548] px-1.5 text-[10px] font-bold text-white shadow-sm">
                            {conv.unreadCount}
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 truncate text-[11px] font-medium uppercase tracking-wide text-amber-900">
                        {t(conv.partner.role.toLowerCase() === 'factory' ? 'factoryRole' : conv.partner.role.toLowerCase() === 'buyer' ? 'buyerRole' : 'adminRole')}
                      </p>
                      <p className="mt-1 truncate text-xs text-slate-500">
                        {conv.lastMessage?.message_content || t('startConversation')}
                      </p>
                    </div>
                  </div>
                </button>
              ))
            )}
          </div>
        </div>

        {/* Chat area */}
        <div className={`${selectedUserId ? 'flex' : 'hidden md:flex'} min-w-0 flex-1 flex-col bg-gradient-to-br from-white via-stone-50/50 to-amber-50/40`}>
          {selectedUserId ? (
            <>
              {/* Header */}
              <div className="flex flex-col gap-3 border-b border-slate-200 bg-white/90 px-4 py-4 backdrop-blur sm:px-6">
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setSelectedUserId(null)}
                    className="mr-1 rounded-xl p-2 text-slate-500 hover:bg-slate-100 md:hidden"
                    aria-label={t('backToConversations')}
                  >
                    <ArrowLeft size={18} />
                  </button>
                  <div className="relative flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-[#9a6b45] to-[#5c4033] text-sm font-bold text-white shadow-md">
                    {selectedPartner?.full_name?.charAt(0).toUpperCase() || '?'}
                    <span className="absolute -bottom-0.5 -right-0.5 h-3.5 w-3.5 rounded-full border-2 border-white bg-amber-500" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold text-slate-900">
                      {selectedPartner?.full_name || t('user')}
                    </p>
                    <p className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-500">
                      <span className="h-1.5 w-1.5 rounded-full bg-amber-600" />
                      {selectedPartner?.role && t(selectedPartner.role.toLowerCase() === 'factory' ? 'factoryRole' : selectedPartner.role.toLowerCase() === 'buyer' ? 'buyerRole' : 'adminRole')}
                    </p>
                  </div>
                  <div className="hidden items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-900 sm:flex">
                    <ShieldCheck size={14} />
                    {t('privateChat')}
                  </div>
                </div>
                {productName && (
                  <div className="flex items-center gap-3 rounded-2xl border border-amber-200 bg-gradient-to-r from-amber-50 to-white px-3 py-2.5 text-sm text-slate-600">
                    {productImage ? (
                      <img
                        src={productImage}
                        alt={productName}
                        className="w-10 h-10 rounded-lg object-cover"
                      />
                    ) : (
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-100 text-amber-900">
                        📦
                      </div>
                    )}
                    <div>
                      <p className="text-slate-800 font-semibold">
                        {t('inquiryAbout')}
                      </p>
                      <p className="text-slate-700 truncate max-w-[240px]">
                        {productName}
                      </p>
                    </div>
                  </div>
                )}
              </div>

              {/* Messages */}
              <div
                className="flex-1 space-y-4 overflow-y-auto px-4 py-6 sm:px-7"
                style={{ backgroundImage: 'radial-gradient(circle at 1px 1px, rgba(120, 78, 45, 0.055) 1px, transparent 0)', backgroundSize: '22px 22px' }}
              >
                {convLoading ? (
                  <PageLoader />
                ) : messages.length === 0 ? (
                  <div className="flex h-full min-h-64 flex-col items-center justify-center px-6 text-center">
                    <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-3xl bg-gradient-to-br from-amber-100 to-stone-100 text-amber-900 shadow-inner">
                      <MessageSquare size={26} />
                    </div>
                    <p className="font-semibold text-slate-700">{t('startConversation')}</p>
                    <p className="mt-1 max-w-xs text-sm text-slate-500">{t('chooseConversation')}</p>
                  </div>
                ) : (
                  messages.map((msg) => {
                    const isOwn = msg.sender_id === user?.user_id;
                    return (
                      <div
                        key={msg.message_id}
                        className={`flex ${isOwn ? 'justify-end' : 'justify-start'}`}
                      >
                        <div
                          className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm shadow-sm sm:max-w-md ${
                            isOwn
                              ? 'rounded-br-md bg-gradient-to-br from-[#8b5e3c] to-[#5c4033] text-white shadow-amber-950/10'
                              : 'rounded-bl-md border border-slate-200/80 bg-white text-slate-800'
                          }`}
                        >
                         
                          {msg.product_image && (
                            <img
                              src={msg.product_image}
                              alt={msg.product_name || t('products')}
                              className="mb-2 h-36 w-56 rounded-xl object-cover"
                            />
                          )}
                          {msg.product_name && (
                            <div className={`mb-2 rounded-xl px-3 py-2 text-xs ${isOwn ? 'bg-white/15 text-white' : 'bg-amber-50 text-slate-700'}`}>
                              {t('inquiryAbout')}:{' '}
                              <span className="font-semibold">
                                {msg.product_name}
                              </span>
                            </div>
                          )}

                          {msg.message_content && <p>{msg.message_content}</p>}
                          {msg.attachment_url && (
                            <div className="mt-2">
                              <img
                                src={msg.attachment_url}
                                alt={t('messageAttachment')}
                                className="max-h-64 max-w-full rounded-xl object-cover"
                              />
                            </div>
                          )}

                          <p
                            className={`mt-2 text-[10px] ${isOwn ? 'text-amber-100' : 'text-slate-400'}`}
                          >
                            {new Date(msg.send_date).toLocaleTimeString([], {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </p>
                        </div>
                      </div>
                    );
                  })
                )}
                <div ref={messagesEndRef} />
              </div>

              {/* Input */}
              <form
                onSubmit={handleSend}
                className="flex items-center gap-2 border-t border-slate-200 bg-white p-3 sm:gap-3 sm:p-4"
              >
                <input
                  type="file"
                  accept="image/*"
                  ref={fileInputRef}
                  onChange={handleFileChange}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={handleAttachClick}
                  disabled={isUploading}
                  className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition hover:border-amber-400 hover:bg-amber-50 hover:text-amber-900 disabled:opacity-50"
                  aria-label={isUploading ? t('uploading') : t('image')}
                  title={isUploading ? t('uploading') : t('image')}
                >
                  <Image size={18} />
                </button>
                <input
                  type="text"
                  value={newMessage}
                  onChange={(e) => setNewMessage(e.target.value)}
                  placeholder={t('typeMessage')}
                  className="h-11 min-w-0 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-4 text-sm outline-none transition placeholder:text-slate-400 focus:border-amber-600 focus:bg-white focus:ring-4 focus:ring-amber-800/10"
                />
                <button
                  type="submit"
                  disabled={!newMessage.trim() || sendMutation.isPending}
                  className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#8b5e3c] to-[#5c4033] text-white shadow-lg shadow-amber-950/20 transition hover:-translate-y-0.5 hover:shadow-amber-950/30 disabled:translate-y-0 disabled:opacity-40"
                  aria-label={t('sendMessage')}
                  title={t('sendMessage')}
                >
                  <Send size={16} />
                </button>
              </form>
            </>
          ) : (
            <div className="flex flex-1 items-center justify-center p-8 text-center">
              <div className="max-w-sm">
                <div className="mx-auto mb-5 flex h-20 w-20 items-center justify-center rounded-[28px] bg-gradient-to-br from-amber-100 via-stone-50 to-orange-100 text-amber-900 shadow-inner">
                  <MessageSquare size={32} />
                </div>
                <p className="text-lg font-semibold text-slate-800">
                  {t('selectConversation')}
                </p>
                <p className="mt-2 text-sm leading-relaxed text-slate-500">
                  {t('chooseConversation')}
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
