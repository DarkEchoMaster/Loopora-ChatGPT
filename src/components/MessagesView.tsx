import React, { useState, useEffect, useRef } from 'react';
import { useSocial } from '../context/SocialContext';
import { useSwipeDownSheet } from '../hooks/useSwipeDownSheet';
import {
  Send,
  MessageSquare,
  ArrowLeft,
  Plus,
  X,
  Search,
  Check,
  CheckCheck,
  Image as ImageIcon,
  Sparkles,
  Loader2
} from 'lucide-react';
import { UserAvatar } from './UserAvatar';
import { VerifiedBadge } from './VerifiedBadge';
import { StoryReplyReference } from '../types';
import { processAndModerateImageFile } from '../utils/imageModeration';

const STORY_FILTER_CLASSES: Record<string, string> = {
  original: '',
  warm: 'sepia-[0.28] saturate-125 brightness-105',
  vivid: 'saturate-150 contrast-110',
  bw: 'grayscale contrast-125',
  fade: 'contrast-75 brightness-110 saturate-75',
  noir: 'grayscale-[0.85] contrast-150 brightness-90',
  golden: 'sepia-[0.4] contrast-110 brightness-105 saturate-125',
  cool: 'hue-rotate-15 saturate-110 contrast-105',
};

export const MessagesView: React.FC = () => {
  const {
    conversations,
    activeConversationId,
    setActiveConversationId,
    allUsers,
    stories,
    currentUser,
    isAuthenticated,
    sendMessage,
    startConversation,
    markConversationRead,
    markStorySeen,
    setActiveStoryViewer,
    setViewingProfileUser,
    setActiveTab,
    setLightboxImage,
    showToast,
    openAuthModal
  } = useSocial();

  const [mobileShowChat, setMobileShowChat] = useState<boolean>(() => Boolean(activeConversationId));
  const [isNewChatOpen, setIsNewChatOpen] = useState(false);
  const [memberQuery, setMemberQuery] = useState('');
  const [inputText, setInputText] = useState('');
  const [pendingImages, setPendingImages] = useState<string[]>([]);
  const [isCheckingPhotos, setIsCheckingPhotos] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const prevUserIdRef = useRef<string | undefined>(currentUser?.id);

  const closeNewChat = () => setIsNewChatOpen(false);
  const { sheetProps, handleProps, backdropProps } = useSwipeDownSheet({
    onClose: closeNewChat,
    enabled: isNewChatOpen
  });

  // Reset local composer/mobile state whenever the signed-in account changes
  useEffect(() => {
    if (prevUserIdRef.current !== currentUser?.id) {
      prevUserIdRef.current = currentUser?.id;
      setMobileShowChat(false);
      setInputText('');
      setPendingImages([]);
      setIsCheckingPhotos(false);
      setIsNewChatOpen(false);
    }
  }, [currentUser?.id]);

  const activeConv = conversations.find(c => c.id === activeConversationId) || null;

  useEffect(() => {
    if (!currentUser || !activeConv) return;
    const isDesktop = typeof window !== 'undefined' && window.innerWidth >= 768;
    if (!mobileShowChat && !isDesktop) return;

    const hasUnread = activeConv.messages.some(
      m => m.receiverId === currentUser.id && !m.isRead
    );
    if (hasUnread) {
      markConversationRead(activeConv.id);
    }
  }, [activeConv, currentUser, mobileShowChat, markConversationRead]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeConv?.id, activeConv?.messages.length]);

  if (!isAuthenticated || !currentUser) {
    return (
      <div className="text-center py-16 sm:py-20 bg-white dark:bg-slate-900 rounded-2xl sm:rounded-3xl border border-slate-200/80 dark:border-slate-800 p-6 sm:p-8 shadow-xs w-full">
        <MessageSquare className="w-12 h-12 text-slate-300 dark:text-slate-600 mx-auto mb-3 stroke-1" />
        <h3 className="text-base font-semibold text-slate-900 dark:text-white">
          Sign In to Access Direct Messages
        </h3>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-sm mx-auto">
          Connect privately with creators, discuss collaborations, and reply to stories.
        </p>
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-2.5 sm:gap-3 mt-6 max-w-xs mx-auto">
          <button
            onClick={() => openAuthModal('signin')}
            className="min-h-[44px] px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            Sign In
          </button>
          <button
            onClick={() => openAuthModal('signup')}
            className="min-h-[44px] px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition-colors cursor-pointer shadow-xs"
          >
            Create Account
          </button>
        </div>
      </div>
    );
  }

  const otherUsers = allUsers.filter(u => u.id !== currentUser.id);
  const filteredMembers = otherUsers.filter(u => {
    if (!memberQuery.trim()) return true;
    const q = memberQuery.trim().toLowerCase().replace(/^@/, '');
    return u.name.toLowerCase().includes(q) || u.handle.toLowerCase().includes(q);
  });

  const handleSelectConversation = (convId: string) => {
    setActiveConversationId(convId);
    setMobileShowChat(true);
    markConversationRead(convId);
  };

  const handleStartNewChat = async (user: typeof allUsers[0]) => {
    const id = await startConversation(user);
    if (id) {
      setActiveConversationId(id);
      setMobileShowChat(true);
      setIsNewChatOpen(false);
      setMemberQuery('');
    }
  };

  const handlePhotoFiles = async (files: FileList | File[]) => {
    const fileArray = Array.from(files).filter(f => f.type.startsWith('image/'));
    if (fileArray.length === 0) return;

    const remainingSlots = Math.max(0, 4 - pendingImages.length);
    if (remainingSlots === 0) {
      showToast('Up to 4 photos per message');
      return;
    }

    const selected = fileArray.slice(0, remainingSlots);
    setIsCheckingPhotos(true);
    try {
      const results = await Promise.all(
        selected.map(file =>
          processAndModerateImageFile(file, {
            maxDimension: 1200,
            quality: 0.84,
            context: 'direct message photo'
          })
        )
      );

      const valid: string[] = [];
      let rejectedError: string | null = null;

      for (const res of results) {
        if (res.ok) {
          valid.push(res.dataUrl);
        } else if (!rejectedError) {
          rejectedError = res.error;
        }
      }

      if (valid.length > 0) {
        setPendingImages(prev => [...prev, ...valid].slice(0, 4));
      }

      if (rejectedError) {
        showToast(rejectedError);
      } else if (fileArray.length > remainingSlots) {
        showToast('Up to 4 photos per message');
      }
    } finally {
      setIsCheckingPhotos(false);
    }
  };

  const handleFileInputChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      await handlePhotoFiles(e.target.files);
    }
    e.target.value = '';
  };

  const handlePaste = async (e: React.ClipboardEvent<HTMLInputElement>) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    const imageFiles: File[] = [];
    for (const item of Array.from(items)) {
      if (item.type.startsWith('image/')) {
        const file = item.getAsFile();
        if (file) imageFiles.push(file);
      }
    }
    if (imageFiles.length > 0) {
      e.preventDefault();
      await handlePhotoFiles(imageFiles);
    }
  };

  const handleOpenStoryReference = (storyRef: StoryReplyReference) => {
    const matchedStory = stories.find(s => s.id === storyRef.storyId);
    if (matchedStory && matchedStory.slides.length > 0) {
      const slideIdx = matchedStory.slides.findIndex(sl => sl.id === storyRef.slideId);
      markStorySeen(matchedStory.id);
      setActiveStoryViewer({
        userStory: matchedStory,
        initialIndex: slideIdx >= 0 ? slideIdx : 0
      });
      return;
    }
    if (storyRef.mediaUrl) {
      setLightboxImage(storyRef.mediaUrl);
      return;
    }
    showToast('This story is no longer active');
  };

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if ((!inputText.trim() && pendingImages.length === 0) || !activeConv) return;
    sendMessage(activeConv.id, inputText.trim(), {
      images: pendingImages.length > 0 ? pendingImages : undefined
    });
    setInputText('');
    setPendingImages([]);
  };

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl sm:rounded-3xl overflow-hidden shadow-xs h-[calc(100dvh-8.25rem)] md:h-[720px] flex w-full relative">
      
      {/* Conversations Inbox List (Full width on mobile when mobileShowChat is false, left column on md+) */}
      <div
        className={`${
          mobileShowChat ? 'hidden md:flex' : 'flex'
        } w-full md:w-1/3 md:min-w-[260px] md:border-r border-slate-200/80 dark:border-slate-800 flex-col`}
      >
        <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              Messages
            </h2>
            <p className="text-[11px] text-slate-400">
              {conversations.length} {conversations.length === 1 ? 'thread' : 'threads'}
            </p>
          </div>
          {conversations.length > 0 && (
            <button
              type="button"
              onClick={() => setIsNewChatOpen(true)}
              className="min-h-[40px] px-3 py-1.5 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-slate-100 text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors shrink-0 shadow-2xs"
              aria-label="Add message"
            >
              <Plus className="w-4 h-4" />
              <span>Add Message</span>
            </button>
          )}
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/60">
          {conversations.length === 0 ? (
            <div className="p-8 text-center space-y-3">
              <MessageSquare className="w-8 h-8 mx-auto text-slate-300 dark:text-slate-700 stroke-1" />
              <div className="text-xs text-slate-400">
                No conversations yet.
              </div>
              <button
                type="button"
                onClick={() => setIsNewChatOpen(true)}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
              >
                <Plus className="w-4 h-4" />
                <span>Add Message</span>
              </button>
            </div>
          ) : (
            conversations.map((conv) => {
              const isSelected = conv.id === activeConv?.id;
              const lastMsg = conv.messages[conv.messages.length - 1];
              const lastSentByMe = !!lastMsg && lastMsg.senderId === currentUser.id;
              const unreadForMe = conv.messages.filter(
                m => m.receiverId === currentUser.id && !m.isRead
              ).length;

              return (
                <button
                  key={conv.id}
                  onClick={() => handleSelectConversation(conv.id)}
                  className={`w-full min-h-[68px] text-left px-4 py-3.5 flex items-center gap-3 transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-slate-100/80 dark:bg-slate-800/80'
                      : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                  }`}
                >
                  <UserAvatar
                    src={conv.participant.avatar}
                    name={conv.participant.name}
                    className="w-11 h-11 rounded-full object-cover shrink-0 border border-slate-200 dark:border-slate-700"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2 mb-0.5">
                      <div className="flex items-center gap-1 min-w-0">
                        <span className="text-sm md:text-xs font-semibold text-slate-900 dark:text-white truncate">
                          {conv.participant.name}
                        </span>
                        {conv.participant.isVerified && <VerifiedBadge size="xs" />}
                      </div>
                      <span className="text-[10px] text-slate-400 font-mono shrink-0">
                        {conv.lastTimestamp}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1 min-w-0">
                        {lastSentByMe && (
                          lastMsg.isRead ? (
                            <CheckCheck className="w-3.5 h-3.5 text-emerald-500 shrink-0" aria-label="Read" />
                          ) : (
                            <Check className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-label="Sent" />
                          )
                        )}
                        <p className={`text-xs truncate ${
                          unreadForMe > 0
                            ? 'text-slate-900 dark:text-white font-semibold'
                            : 'text-slate-500 dark:text-slate-400'
                        }`}>
                          {conv.lastMessage}
                        </p>
                      </div>
                      {unreadForMe > 0 && (
                        <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-emerald-600 text-white text-[10px] font-bold flex items-center justify-center shrink-0 tabular-nums">
                          {unreadForMe}
                        </span>
                      )}
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* Active Conversation Chat Pane (Full width on mobile when mobileShowChat is true) */}
      {activeConv ? (
        <div
          className={`${
            mobileShowChat ? 'flex' : 'hidden md:flex'
          } flex-1 flex-col bg-slate-50/50 dark:bg-slate-950/40 min-w-0`}
        >
          {/* Chat Header with Mobile Back Button */}
          <div className="px-3 sm:px-4 py-2.5 sm:py-3.5 border-b border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <button
                type="button"
                onClick={() => setMobileShowChat(false)}
                className="md:hidden min-w-[44px] min-h-[44px] -ml-1 rounded-xl flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
                aria-label="Back to messages list"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>

              <div
                onClick={() => {
                  setViewingProfileUser(activeConv.participant);
                  setActiveTab('profile');
                }}
                className="flex items-center gap-2.5 cursor-pointer group min-w-0"
              >
                <UserAvatar
                  src={activeConv.participant.avatar}
                  name={activeConv.participant.name}
                  className="w-9 h-9 rounded-full object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-1 min-w-0">
                    <span className="text-sm sm:text-xs font-semibold text-slate-900 dark:text-white group-hover:underline truncate">
                      {activeConv.participant.name}
                    </span>
                    {activeConv.participant.isVerified && <VerifiedBadge size="xs" />}
                  </div>
                  <span className="text-[11px] text-slate-400 block truncate">
                    @{activeConv.participant.handle}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Messages Scroll Body */}
          <div className="flex-1 overflow-y-auto p-3.5 sm:p-4 space-y-3">
            {activeConv.messages.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center text-xs text-slate-400 px-6">
                <p>Say hello to {activeConv.participant.name} to start your thread.</p>
              </div>
            ) : (
              activeConv.messages.map((msg) => {
                const isMine = msg.senderId === currentUser.id;
                const msgImages =
                  msg.images && msg.images.length > 0
                    ? msg.images
                    : msg.image
                      ? [msg.image]
                      : [];
                const activeStory = msg.storyRef
                  ? stories.find(s => s.id === msg.storyRef?.storyId)
                  : undefined;
                const storyIsLive = Boolean(
                  activeStory && activeStory.slides.some(sl => sl.id === msg.storyRef?.slideId)
                );

                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
                  >
                    {/* Referenced Story Card when replying to a story */}
                    {msg.storyRef && (
                      <div className={`mb-1.5 flex flex-col ${isMine ? 'items-end' : 'items-start'}`}>
                        <div className="flex items-center gap-1 text-[10px] text-slate-400 dark:text-slate-500 mb-1 px-1">
                          <Sparkles className="w-3 h-3 text-emerald-500 shrink-0" />
                          <span>
                            {isMine
                              ? `Replied to ${msg.storyRef.authorName.split(' ')[0]}'s story`
                              : 'Replied to your story'}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => msg.storyRef && handleOpenStoryReference(msg.storyRef)}
                          className="relative w-24 h-36 sm:w-28 sm:h-40 rounded-2xl overflow-hidden border border-slate-200/80 dark:border-slate-700/80 bg-slate-950 shadow-xs text-left group cursor-pointer focus:outline-hidden focus:ring-2 focus:ring-emerald-500/60"
                          aria-label="View referenced story"
                        >
                          {msg.storyRef.mediaUrl ? (
                            <img
                              src={msg.storyRef.mediaUrl}
                              alt="Referenced story"
                              className={`w-full h-full object-cover group-hover:scale-105 transition-transform duration-200 ${
                                STORY_FILTER_CLASSES[msg.storyRef.filter || 'original'] || ''
                              }`}
                            />
                          ) : (
                            <div className="w-full h-full bg-slate-900 flex items-center justify-center p-2.5 text-center">
                              <p className="text-[11px] font-semibold text-white/95 line-clamp-5 leading-snug break-words">
                                {msg.storyRef.text || msg.storyRef.caption || 'Story'}
                              </p>
                            </div>
                          )}
                          <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent pointer-events-none" />
                          {msg.storyRef.mediaUrl && msg.storyRef.text && (
                            <div className="absolute inset-x-2 top-1/2 -translate-y-1/2 text-center pointer-events-none">
                              <p className="text-[10px] font-bold text-white drop-shadow-sm line-clamp-3 leading-tight">
                                {msg.storyRef.text}
                              </p>
                            </div>
                          )}
                          <div className="absolute inset-x-2 bottom-2 flex items-center justify-between gap-1">
                            <span className="text-[9px] font-semibold text-white/90 truncate">
                              @{msg.storyRef.authorHandle}
                            </span>
                            <span className="text-[9px] font-medium px-1.5 py-0.5 rounded-md bg-black/55 text-white/90 shrink-0">
                              {storyIsLive ? 'Story' : 'Expired'}
                            </span>
                          </div>
                        </button>
                      </div>
                    )}

                    {/* Message Photos + Text Bubble */}
                    <div className={`max-w-[82%] sm:max-w-[75%] flex flex-col gap-1.5 ${isMine ? 'items-end' : 'items-start'}`}>
                      {msgImages.length > 0 && (
                        <div
                          className={`grid gap-1.5 rounded-2xl overflow-hidden ${
                            msgImages.length === 1 ? 'grid-cols-1 max-w-[260px]' : 'grid-cols-2 max-w-[300px]'
                          }`}
                        >
                          {msgImages.map((imgUrl, idx) => (
                            <button
                              key={`${msg.id}_img_${idx}`}
                              type="button"
                              onClick={() => setLightboxImage(imgUrl)}
                              className="block w-full overflow-hidden rounded-xl border border-slate-200/80 dark:border-slate-700/80 bg-slate-100 dark:bg-slate-800 cursor-pointer group"
                              aria-label="Open photo"
                            >
                              <img
                                src={imgUrl}
                                alt="Message attachment"
                                className={`w-full object-cover group-hover:opacity-95 transition-opacity ${
                                  msgImages.length === 1 ? 'max-h-64' : 'h-32 sm:h-36'
                                }`}
                              />
                            </button>
                          ))}
                        </div>
                      )}

                      {msg.text && (
                        <div
                          className={`rounded-2xl px-3.5 sm:px-4 py-2.5 text-sm sm:text-xs leading-relaxed break-words ${
                            isMine
                              ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 rounded-br-xs'
                              : 'bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 border border-slate-200/80 dark:border-slate-700 rounded-bl-xs'
                          }`}
                        >
                          {msg.text}
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5 mt-1 px-1">
                      <span className="text-[10px] text-slate-400 font-mono">
                        {msg.timestamp}
                      </span>
                      {isMine && (
                        msg.isRead ? (
                          <span
                            className="inline-flex items-center gap-0.5 text-[10px] font-medium text-emerald-600 dark:text-emerald-400"
                            title={msg.readAt ? `Read at ${msg.readAt}` : 'Read'}
                            aria-label="Read"
                          >
                            <CheckCheck className="w-3.5 h-3.5 stroke-[2.2]" />
                            <span>Read</span>
                          </span>
                        ) : (
                          <span
                            className="inline-flex items-center gap-0.5 text-[10px] text-slate-400 dark:text-slate-500"
                            title="Sent"
                            aria-label="Sent"
                          >
                            <Check className="w-3.5 h-3.5 stroke-[2]" />
                            <span>Sent</span>
                          </span>
                        )
                      )}
                    </div>
                  </div>
                );
              })
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Pending Photo Previews */}
          {pendingImages.length > 0 && (
            <div className="px-3 py-2 border-t border-slate-200/70 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 flex items-center gap-2.5 overflow-x-auto">
              {pendingImages.map((imgUrl, idx) => (
                <div
                  key={idx}
                  className="relative w-16 h-16 rounded-xl overflow-hidden shrink-0 border border-slate-200 dark:border-slate-700"
                >
                  <img src={imgUrl} alt="Attachment preview" className="w-full h-full object-cover" />
                  <button
                    type="button"
                    onClick={() => setPendingImages(prev => prev.filter((_, i) => i !== idx))}
                    className="absolute top-1 right-1 w-6 h-6 rounded-full bg-black/75 hover:bg-black text-white flex items-center justify-center cursor-pointer transition-colors"
                    aria-label="Remove photo"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Input Footer (16px font on mobile prevents attention zoom) */}
          <div className="p-2.5 sm:p-3 border-t border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              multiple
              onChange={handleFileInputChange}
              className="hidden"
            />
            <form onSubmit={handleSend} className="flex items-center gap-2">
              <button
                type="button"
                disabled={isCheckingPhotos}
                onClick={() => fileInputRef.current?.click()}
                className="min-h-[44px] min-w-[44px] sm:min-h-[38px] sm:min-w-[38px] rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 flex items-center justify-center transition-colors cursor-pointer shrink-0 disabled:opacity-50"
                aria-label="Attach photo"
                title={isCheckingPhotos ? 'Checking photo...' : 'Attach photo'}
              >
                {isCheckingPhotos ? (
                  <Loader2 className="w-4 h-4 animate-spin text-emerald-500" />
                ) : (
                  <ImageIcon className="w-4 h-4" />
                )}
              </button>
              <input
                type="text"
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                onPaste={handlePaste}
                placeholder={`Message ${activeConv.participant.name.split(' ')[0]}...`}
                className="flex-1 min-h-[44px] sm:min-h-[38px] px-3.5 py-2 text-base sm:text-xs rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-hidden border border-transparent focus:border-slate-300 dark:focus:border-slate-700 transition-colors"
              />
              <button
                type="submit"
                disabled={isCheckingPhotos || (!inputText.trim() && pendingImages.length === 0)}
                className="min-h-[44px] min-w-[44px] sm:min-h-[38px] sm:px-4 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-semibold flex items-center justify-center gap-1.5 disabled:opacity-40 transition-colors cursor-pointer shadow-xs active:scale-[0.98] shrink-0"
                aria-label="Send message"
              >
                <Send className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                <span className="hidden sm:inline">{isCheckingPhotos ? 'Checking...' : 'Send'}</span>
              </button>
            </form>
          </div>

        </div>
      ) : (
        <div
          className={`${
            mobileShowChat ? 'flex' : 'hidden md:flex'
          } flex-1 flex-col items-center justify-center text-slate-400 p-8 gap-3`}
        >
          <MessageSquare className="w-10 h-10 stroke-1" />
          <p className="text-sm text-center">
            {conversations.length > 0
              ? 'Select a conversation to view messages'
              : 'Your direct messages will appear here'}
          </p>
        </div>
      )}

      {/* Add Message / New Conversation Picker Overlay */}
      {isNewChatOpen && (
        <div
          {...backdropProps}
          onClick={closeNewChat}
          className="fixed sm:absolute inset-0 z-50 sm:z-20 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <div
            {...sheetProps}
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-sm bg-white dark:bg-slate-900 rounded-t-3xl sm:rounded-2xl border border-slate-200 dark:border-slate-800 p-4 pb-sheet space-y-3 max-h-[82dvh] flex flex-col shadow-2xl"
          >
            <div {...handleProps} className="py-1 sm:hidden cursor-grab active:cursor-grabbing">
              <div className="w-11 h-1.5 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto" />
            </div>
            <div {...handleProps} className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Add Message
              </h3>
              <button
                onClick={() => setIsNewChatOpen(false)}
                className="min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="relative">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={memberQuery}
                onChange={(e) => setMemberQuery(e.target.value)}
                placeholder="Search members by name or @handle..."
                className="w-full min-h-[42px] pl-9 pr-3 py-2 text-base sm:text-xs rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-hidden"
              />
            </div>

            <div className="overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 flex-1">
              {filteredMembers.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-400 px-3">
                  {otherUsers.length === 0
                    ? 'No other community members have registered yet.'
                    : `No members match "${memberQuery}".`}
                </div>
              ) : (
                filteredMembers.map((u) => (
                  <button
                    key={u.id}
                    type="button"
                    onClick={() => handleStartNewChat(u)}
                    className="w-full min-h-[56px] py-2.5 px-2 flex items-center gap-3 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-xl cursor-pointer text-left"
                  >
                    <UserAvatar
                      src={u.avatar}
                      name={u.name}
                      className="w-10 h-10 rounded-full object-cover shrink-0 border border-slate-200 dark:border-slate-700"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1 min-w-0">
                        <span className="text-xs font-semibold text-slate-900 dark:text-white truncate">{u.name}</span>
                        {u.isVerified && <VerifiedBadge size="xs" />}
                      </div>
                      <div className="text-[11px] text-slate-400 truncate">@{u.handle}</div>
                    </div>
                    <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 shrink-0">
                      Message
                    </span>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
