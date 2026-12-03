import React, { useState, useRef, useEffect, useMemo } from 'react';
import {
  useSocial,
  POST_MAX_CHARS,
  POLL_QUESTION_MAX_CHARS,
  POLL_OPTION_MAX_CHARS
} from '../context/SocialContext';
import { useSwipeDownSheet } from '../hooks/useSwipeDownSheet';
import {
  Image,
  X,
  FileEdit,
  FolderClock,
  Clock,
  Check,
  ChevronLeft,
  ChevronRight,
  Calendar,
  Loader2,
  ShieldAlert
} from 'lucide-react';
import { processAndModerateImageFile } from '../utils/imageModeration';
import {
  CommunityPollIcon,
  HashtagsIcon,
  SchedulePostIcon
} from './ComposerIcons';
import { UserAvatar } from './UserAvatar';
import {
  toLocalDateTimeInputValue,
  fromLocalDateTimeInputValue,
  getQuickSchedulePresets,
  formatScheduledDateTime,
  formatScheduleCountdown,
  getScheduledDateParts,
  setScheduleYMD,
  setScheduleHM,
  shiftScheduleDays,
  shiftScheduleMinutes,
  formatShortScheduleDay,
  formatShortScheduleTime
} from '../utils/scheduleTime';
import {
  suggestHashtagsFromPost,
  extractHashtagsFromText,
  toggleHashtagInText
} from '../utils/hashtagSuggestions';

interface CreatePostBoxProps {
  isModal?: boolean;
  onClose?: () => void;
  communityId?: string;
  defaultTag?: string;
  placeholder?: string;
}

export const CreatePostBox: React.FC<CreatePostBoxProps> = ({
  isModal,
  onClose,
  communityId,
  defaultTag,
  placeholder
}) => {
  const {
    currentUser,
    isAuthenticated,
    createPost,
    draftPosts,
    saveDraftPost,
    editingDraft,
    setEditingDraft,
    openScheduleForDraft,
    setOpenScheduleForDraft,
    setIsDraftsModalOpen,
    setPostManagerTab,
    isCreatePostModalOpen,
    setIsCreatePostModalOpen,
    openAuthModal,
    trendingTopics,
    showToast
  } = useSocial();

  const [content, setContent] = useState('');
  const [images, setImages] = useState<string[]>([]);
  const [isCheckingImages, setIsCheckingImages] = useState(false);
  const [imageModerationError, setImageModerationError] = useState<string | null>(null);
  const [isPollOpen, setIsPollOpen] = useState(false);
  const [pollQuestion, setPollQuestion] = useState('');
  const [pollOptions, setPollOptions] = useState<string[]>(['', '']);
  const [isTagsOpen, setIsTagsOpen] = useState(false);

  // Scheduling state
  const [isScheduleOpen, setIsScheduleOpen] = useState(false);
  const [scheduleInput, setScheduleInput] = useState('');
  const [scheduleError, setScheduleError] = useState<string | null>(null);
  const [scheduleSubPanel, setScheduleSubPanel] = useState<'date' | 'time' | null>(null);
  const [calendarMonth, setCalendarMonth] = useState<{ year: number; month: number }>(() => {
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() };
  });
  const [showDiscardPrompt, setShowDiscardPrompt] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Sync modal state when editing an existing draft or scheduled post
  useEffect(() => {
    if (!isModal) return;
    if (editingDraft) {
      setContent(editingDraft.content || '');
      setImages(editingDraft.images || []);
      if (editingDraft.poll) {
        setPollQuestion(editingDraft.poll.question || '');
        setPollOptions(
          editingDraft.poll.options.length >= 2
            ? editingDraft.poll.options
            : [editingDraft.poll.options[0] || '', editingDraft.poll.options[1] || '']
        );
      } else {
        setPollQuestion('');
        setPollOptions(['', '']);
      }
      if (editingDraft.scheduledForMs && editingDraft.scheduledForMs > Date.now()) {
        setIsPollOpen(false);
        setIsTagsOpen(false);
        setIsScheduleOpen(true);
        setScheduleInput(toLocalDateTimeInputValue(editingDraft.scheduledForMs));
      } else if (openScheduleForDraft) {
        setIsPollOpen(false);
        setIsTagsOpen(false);
        setIsScheduleOpen(true);
        setScheduleInput(toLocalDateTimeInputValue(Date.now() + 60 * 60 * 1000));
      } else if (editingDraft.poll) {
        setIsPollOpen(true);
        setIsTagsOpen(false);
        setIsScheduleOpen(false);
        setScheduleInput('');
      } else {
        setIsPollOpen(false);
        setIsTagsOpen(false);
        setIsScheduleOpen(false);
        setScheduleInput('');
      }
      setScheduleError(null);
      setShowDiscardPrompt(false);
    } else if (openScheduleForDraft) {
      setIsPollOpen(false);
      setIsTagsOpen(false);
      setIsScheduleOpen(true);
      setScheduleInput(toLocalDateTimeInputValue(Date.now() + 60 * 60 * 1000));
      setScheduleError(null);
    }
  }, [isModal, editingDraft, openScheduleForDraft]);

  const hasContent = Boolean(content.trim() || images.length > 0 || pollQuestion.trim());

  const resetComposer = () => {
    setContent('');
    setImages([]);
    setImageModerationError(null);
    setIsPollOpen(false);
    setPollQuestion('');
    setPollOptions(['', '']);
    setIsTagsOpen(false);
    setIsScheduleOpen(false);
    setScheduleInput('');
    setScheduleError(null);
    setScheduleSubPanel(null);
    setShowDiscardPrompt(false);
    if (isModal) {
      setEditingDraft(null);
      setOpenScheduleForDraft(false);
    }
  };

  const forceCloseModal = () => {
    resetComposer();
    if (onClose) {
      onClose();
    } else if (isCreatePostModalOpen) {
      setIsCreatePostModalOpen(false);
    }
  };

  const requestCloseModal = () => {
    if (!isModal) return;
    if (hasContent && !editingDraft) {
      setShowDiscardPrompt(true);
      return;
    }
    forceCloseModal();
  };

  const { sheetProps, handleProps, backdropProps } = useSwipeDownSheet({
    onClose: requestCloseModal,
    enabled: !!isModal
  });

  const presets = useMemo(() => getQuickSchedulePresets(), [isScheduleOpen]);

  const existingHashtags = useMemo(() => extractHashtagsFromText(content), [content]);

  const suggestedTags = useMemo(() => {
    return suggestHashtagsFromPost({
      content,
      pollQuestion: isPollOpen ? pollQuestion : '',
      pollOptions: isPollOpen ? pollOptions : [],
      hasImages: images.length > 0,
      trendingTags: trendingTopics.map(t => t.tag),
      maxSuggestions: 8
    });
  }, [content, isPollOpen, pollQuestion, pollOptions, images.length, trendingTopics]);

  const parsedScheduleMs = useMemo(
    () => (isScheduleOpen ? fromLocalDateTimeInputValue(scheduleInput) : null),
    [isScheduleOpen, scheduleInput]
  );

  const isScheduleValid = parsedScheduleMs !== null && parsedScheduleMs > Date.now() + 10_000;

  if (!isAuthenticated || !currentUser) {
    if (isModal) {
      return (
        <div
          {...backdropProps}
          onClick={forceCloseModal}
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/60 backdrop-blur-xs animate-in fade-in"
        >
          <div
            {...sheetProps}
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-md bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-t-3xl sm:rounded-3xl p-6 pb-sheet shadow-2xl text-center space-y-4"
          >
            <div {...handleProps} className="py-1 sm:hidden cursor-grab active:cursor-grabbing">
              <div className="w-11 h-1.5 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto" />
            </div>
            <div className="flex justify-end">
              <button
                onClick={forceCloseModal}
                className="min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-white">
              Join the conversation
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              Sign in or create an account to publish posts, share visual stories, and participate in discussions.
            </p>
            <div className="flex items-center justify-center gap-3 pt-2">
              <button
                onClick={() => {
                  forceCloseModal();
                  openAuthModal('signin');
                }}
                className="min-h-[44px] px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                Sign In
              </button>
              <button
                onClick={() => {
                  forceCloseModal();
                  openAuthModal('signup');
                }}
                className="min-h-[44px] px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer shadow-xs"
              >
                Create Account
              </button>
            </div>
          </div>
        </div>
      );
    }

    return (
      <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl sm:rounded-3xl p-4 sm:p-5 mb-4 sm:mb-6 shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 sm:gap-4">
        <div>
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
            Have a thought or update to share?
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Sign in or create an account to start posting in real-time.
          </p>
        </div>
        <div className="flex items-center gap-2.5 w-full sm:w-auto shrink-0">
          <button
            onClick={() => openAuthModal('signin')}
            className="flex-1 sm:flex-none min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
          >
            Sign In
          </button>
          <button
            onClick={() => openAuthModal('signup')}
            className="flex-1 sm:flex-none min-h-[44px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer shadow-xs"
          >
            Create Account
          </button>
        </div>
      </div>
    );
  }

  const handleAddOption = () => {
    if (pollOptions.length < 4) {
      setPollOptions(prev => [...prev, '']);
    }
  };

  const handleOptionChange = (index: number, val: string) => {
    setPollOptions(prev => {
      const copy = [...prev];
      copy[index] = val.slice(0, POLL_OPTION_MAX_CHARS);
      return copy;
    });
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files ? Array.from(e.target.files) : [];
    e.target.value = '';
    if (files.length === 0) return;

    setIsCheckingImages(true);
    setImageModerationError(null);
    try {
      const approved: string[] = [];
      let firstRejection: string | null = null;

      for (const file of files) {
        const result = await processAndModerateImageFile(file, {
          maxDimension: 1400,
          quality: 0.86,
          context: 'post image'
        });
        if (result.ok) {
          approved.push(result.dataUrl);
        } else if (!firstRejection) {
          firstRejection = result.error;
        }
      }

      if (approved.length > 0) {
        setImages(prev => [...prev, ...approved]);
      }
      if (firstRejection) {
        setImageModerationError(firstRejection);
        showToast(firstRejection);
      }
    } finally {
      setIsCheckingImages(false);
    }
  };

  const buildPollPayload = (): { question: string; options: string[] } | undefined => {
    if (pollQuestion.trim()) {
      const validOptions = pollOptions.map(o => o.trim()).filter(o => o.length > 0);
      if (validOptions.length >= 2) {
        return {
          question: pollQuestion.trim(),
          options: validOptions
        };
      }
    }
    return undefined;
  };

  const togglePollBuilder = () => {
    setIsPollOpen(prev => {
      const next = !prev;
      if (next) {
        setIsTagsOpen(false);
        setIsScheduleOpen(false);
      }
      return next;
    });
  };

  const toggleTagsBuilder = () => {
    setIsTagsOpen(prev => {
      const next = !prev;
      if (next) {
        setIsPollOpen(false);
        setIsScheduleOpen(false);
      }
      return next;
    });
  };

  const toggleScheduleBuilder = () => {
    setScheduleError(null);
    setScheduleSubPanel(null);
    setIsScheduleOpen(prev => {
      const next = !prev;
      if (next) {
        if (!scheduleInput) {
          setScheduleInput(toLocalDateTimeInputValue(Date.now() + 60 * 60 * 1000));
        }
        setIsPollOpen(false);
        setIsTagsOpen(false);
      }
      return next;
    });
  };

  const handleSaveAsDraft = async () => {
    if (!hasContent) return;
    await saveDraftPost({
      id: isModal ? editingDraft?.id : undefined,
      content,
      images,
      poll: buildPollPayload(),
      tags: defaultTag ? [defaultTag] : undefined,
      communityId,
      status: 'draft'
    });
    resetComposer();
    if (isModal && onClose) {
      onClose();
    } else if (isCreatePostModalOpen) {
      setIsCreatePostModalOpen(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hasContent) return;

    const pollData = buildPollPayload();

    if (isScheduleOpen) {
      const targetMs = fromLocalDateTimeInputValue(scheduleInput);
      if (!targetMs || targetMs <= Date.now() + 10_000) {
        setScheduleError('Choose a future date and time to schedule.');
        return;
      }
      await saveDraftPost({
        id: isModal ? editingDraft?.id : undefined,
        content,
        images,
        poll: pollData,
        tags: defaultTag ? [defaultTag] : undefined,
        communityId,
        status: 'scheduled',
        scheduledForMs: targetMs
      });
    } else {
      await createPost(
        content,
        images,
        pollData,
        defaultTag ? [defaultTag] : undefined,
        isModal ? editingDraft?.id : undefined,
        communityId
      );
    }

    resetComposer();

    if (isModal && onClose) {
      onClose();
    } else if (isCreatePostModalOpen) {
      setIsCreatePostModalOpen(false);
    }
  };

  const maxChars = POST_MAX_CHARS;
  const charCount = content.length;
  const remainingChars = maxChars - charCount;
  const isNearLimit = remainingChars <= 40 && remainingChars > 0;
  const isAtOrOverLimit = remainingChars <= 0;
  const progressRatio = Math.min(1, charCount / maxChars);
  const ringRadius = 9;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - progressRatio);

  const activeDraftId = isModal ? editingDraft?.id : undefined;
  const isEditingScheduled = isModal && editingDraft?.status === 'scheduled';

  const primaryButtonLabel = isScheduleOpen
    ? isEditingScheduled
      ? 'Save Schedule'
      : 'Schedule'
    : activeDraftId
      ? 'Publish Now'
      : 'Post';

  const contentBox = (
    <div
      {...(isModal ? sheetProps : {})}
      className={`bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-t-3xl sm:rounded-3xl p-4 sm:p-5 transition-colors ${!isModal ? 'rounded-2xl mb-4 sm:mb-6 shadow-xs' : 'pb-sheet'}`}
    >
      {isModal && (
        <div {...handleProps} className="flex items-center justify-center py-1 mb-3 sm:hidden cursor-grab active:cursor-grabbing">
          <div className="w-11 h-1.5 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto" />
        </div>
      )}

      {/* Editing Banner when opened from Drafts/Scheduled Queue */}
      {isModal && editingDraft && (
        <div className="flex items-center justify-between gap-2 pb-3 mb-3 border-b border-slate-100 dark:border-slate-800 text-xs">
          <div className="flex items-center gap-1.5 font-medium text-slate-700 dark:text-slate-200">
            {editingDraft.status === 'scheduled' ? (
              <SchedulePostIcon className="w-4 h-4 text-emerald-500" />
            ) : (
              <FileEdit className="w-3.5 h-3.5 text-amber-500" />
            )}
            <span>
              {editingDraft.status === 'scheduled' ? 'Editing Scheduled Post' : 'Editing Saved Draft'}
            </span>
          </div>
          <button
            type="button"
            onClick={forceCloseModal}
            className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 text-xs font-medium cursor-pointer"
          >
            Cancel
          </button>
        </div>
      )}

      {/* Unsaved Draft Confirmation Prompt (Modal) */}
      {isModal && showDiscardPrompt && (
        <div className="mb-3 p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <span className="text-xs font-medium text-slate-700 dark:text-slate-200">
            Save this post as a draft before closing?
          </span>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={forceCloseModal}
              className="min-h-[36px] px-3 py-1 rounded-xl text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
            >
              Discard
            </button>
            <button
              type="button"
              onClick={handleSaveAsDraft}
              className="min-h-[36px] px-3.5 py-1 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-semibold cursor-pointer"
            >
              Save Draft
            </button>
          </div>
        </div>
      )}

      <div className="flex gap-3">
        <UserAvatar
          src={currentUser.avatar}
          name={currentUser.name}
          className="w-9 h-9 sm:w-10 sm:h-10 rounded-full object-cover shrink-0 border border-slate-200 dark:border-slate-800"
        />

        <div className="flex-1 min-w-0">
          <textarea
            value={content}
            onChange={(e) => setContent(e.target.value.slice(0, maxChars))}
            maxLength={maxChars}
            placeholder={placeholder || 'Share an insight, question, or work-in-progress...'}
            rows={3}
            className="w-full text-base sm:text-sm placeholder-slate-400 dark:placeholder-slate-500 bg-transparent text-slate-900 dark:text-white focus:outline-hidden resize-none leading-relaxed"
          />

          {isAtOrOverLimit && (
            <div className="mt-1 flex items-center justify-between gap-2 text-[11px] text-rose-600 dark:text-rose-400 font-medium">
              <span>Post character limit reached ({maxChars} max).</span>
              {charCount > maxChars && (
                <button
                  type="button"
                  onClick={() => setContent(prev => prev.slice(0, maxChars))}
                  className="underline font-semibold cursor-pointer"
                >
                  Trim to {maxChars}
                </button>
              )}
            </div>
          )}

          {isCheckingImages && (
            <div className="my-2 px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300 flex items-center gap-2">
              <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-500 shrink-0" />
              <span>Scanning uploaded image for safety...</span>
            </div>
          )}

          {imageModerationError && (
            <div className="my-2 px-3 py-2 rounded-xl bg-rose-500/10 border border-rose-500/20 text-xs text-rose-600 dark:text-rose-400 flex items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 min-w-0">
                <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{imageModerationError}</span>
              </span>
              <button
                type="button"
                onClick={() => setImageModerationError(null)}
                className="text-rose-500 hover:text-rose-700 cursor-pointer shrink-0"
                aria-label="Dismiss image warning"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Image Previews */}
          {images.length > 0 && (
            <div className="flex gap-2.5 overflow-x-auto my-3 pb-1">
              {images.map((img, idx) => (
                <div key={idx} className="relative w-24 h-24 sm:w-28 sm:h-28 rounded-xl overflow-hidden shrink-0 border border-slate-200 dark:border-slate-700">
                  <img src={img} alt="Attachment" className="w-full h-full object-cover" />
                  <button
                    type="button"
                    onClick={() => setImages(prev => prev.filter((_, i) => i !== idx))}
                    className="absolute top-1 right-1 w-7 h-7 bg-black/70 hover:bg-black text-white rounded-full flex items-center justify-center transition-colors cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}

        </div>
      </div>

      {/* Full-Width Icon Pop-outs (spanning past the avatar) */}
      {/* Compact Poll Builder */}
      {isPollOpen && (
        <div className="mt-2.5 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700 space-y-1.5 w-full">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-700 dark:text-slate-300">
              <CommunityPollIcon className="w-3.5 h-3.5 text-emerald-500" />
              <span>Poll</span>
            </div>
            <div className="flex items-center gap-2">
              {pollOptions.length < 4 && (
                <button
                  type="button"
                  onClick={handleAddOption}
                  className="text-[11px] text-emerald-600 dark:text-emerald-400 hover:underline font-semibold cursor-pointer px-1 py-0.5"
                >
                  + Option
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setIsPollOpen(false);
                  setPollQuestion('');
                  setPollOptions(['', '']);
                }}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 text-[11px] cursor-pointer px-1 py-0.5 flex items-center gap-0.5"
                aria-label="Remove poll"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
          <div className="space-y-1">
            <input
              type="text"
              value={pollQuestion}
              onChange={(e) => setPollQuestion(e.target.value.slice(0, POLL_QUESTION_MAX_CHARS))}
              maxLength={POLL_QUESTION_MAX_CHARS}
              placeholder="Ask a question..."
              className="w-full px-2.5 py-1.5 text-base sm:text-xs rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-hidden focus:border-emerald-500"
            />
            {pollQuestion.length > 0 && (
              <div className="text-[10px] font-mono tabular-nums text-right text-slate-400">
                {pollQuestion.length}/{POLL_QUESTION_MAX_CHARS}
              </div>
            )}
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {pollOptions.map((opt, i) => (
              <div key={i} className="space-y-0.5 min-w-0">
                <input
                  type="text"
                  value={opt}
                  onChange={(e) => handleOptionChange(i, e.target.value)}
                  maxLength={POLL_OPTION_MAX_CHARS}
                  placeholder={`Option ${i + 1}`}
                  className="w-full min-w-0 px-2.5 py-1.5 text-base sm:text-xs rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-hidden focus:border-emerald-500"
                />
                {opt.length > 0 && (
                  <div className="text-[10px] font-mono tabular-nums text-right text-slate-400">
                    {opt.length}/{POLL_OPTION_MAX_CHARS}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Compact Dynamic Hashtag Strip */}
      {isTagsOpen && (
        <div className="mt-2.5 px-2.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-700/80 flex items-center gap-2 w-full">
          <HashtagsIcon className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
          {suggestedTags.length === 0 ? (
            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate flex-1">
              Type above to generate hashtags from your post.
            </p>
          ) : (
            <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none flex-1 min-w-0">
              {suggestedTags.map(tag => {
                const isAdded = existingHashtags.some(
                  existing => existing.toLowerCase() === tag.toLowerCase()
                );
                return (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => setContent(prev => toggleHashtagInText(prev, tag, maxChars))}
                    className={`shrink-0 text-[11px] px-2 py-1 rounded-md border flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
                      isAdded
                        ? 'bg-emerald-600 text-white border-emerald-600 font-semibold'
                        : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:text-emerald-600 dark:hover:text-emerald-400 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    {isAdded && <Check className="w-2.5 h-2.5 shrink-0" />}
                    <span>#{tag}</span>
                  </button>
                );
              })}
            </div>
          )}
          <button
            type="button"
            onClick={() => setIsTagsOpen(false)}
            className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer p-0.5 shrink-0"
            aria-label="Close hashtags"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Compact Post Schedule Panel (Full width past avatar, 100% bounded inside box) */}
      {isScheduleOpen && (() => {
        const parts = getScheduledDateParts(scheduleInput);
        const hour12 = parts.hours24 % 12 === 0 ? 12 : parts.hours24 % 12;
        const isPM = parts.hours24 >= 12;

        const todayStart = new Date();
        todayStart.setHours(0, 0, 0, 0);
        const todayStartMs = todayStart.getTime();

        const firstOfMonth = new Date(calendarMonth.year, calendarMonth.month, 1);
        const startWeekday = firstOfMonth.getDay();
        const daysInMonth = new Date(calendarMonth.year, calendarMonth.month + 1, 0).getDate();
        const monthLabel = firstOfMonth.toLocaleDateString([], { month: 'short', year: 'numeric' });
        const calendarCells: (number | null)[] = [
          ...Array.from({ length: startWeekday }, () => null),
          ...Array.from({ length: daysInMonth }, (_, i) => i + 1)
        ];

        return (
          <div className="mt-2.5 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700 space-y-2 w-full max-w-full overflow-hidden">
            {/* Row 1: Full-width Quick Presets + Close */}
            <div className="flex items-start sm:items-center gap-1.5 min-w-0">
              <SchedulePostIcon className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-1.5 sm:mt-0" />
              <div className="flex flex-wrap items-center gap-1.5 flex-1 min-w-0">
                {presets.map(preset => {
                  const presetValue = toLocalDateTimeInputValue(preset.ms);
                  const isSelected = scheduleInput === presetValue;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => {
                        setScheduleInput(presetValue);
                        setScheduleError(null);
                        setScheduleSubPanel(null);
                      }}
                      className={`flex-1 min-w-[82px] text-center text-[11px] px-2 py-1.5 rounded-md border transition-colors cursor-pointer whitespace-nowrap ${
                        isSelected
                          ? 'bg-emerald-600 text-white border-emerald-600 font-semibold'
                          : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-emerald-400'
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>
              <button
                type="button"
                onClick={() => {
                  setIsScheduleOpen(false);
                  setScheduleError(null);
                  setScheduleSubPanel(null);
                }}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer p-1 shrink-0"
                aria-label="Clear schedule"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Row 2: Two Full-Width Selection Bars (Date stepper + Time stepper) */}
            <div className="grid grid-cols-2 gap-2 w-full min-w-0">
              {/* Date selection bar */}
              <div className="flex items-center w-full rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 overflow-hidden min-w-0">
                <button
                  type="button"
                  onClick={() => {
                    setScheduleInput(prev => shiftScheduleDays(prev, -1));
                    setScheduleError(null);
                  }}
                  className="w-7 sm:w-8 h-8 flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
                  aria-label="Previous day"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCalendarMonth({ year: parts.year, month: parts.month });
                    setScheduleSubPanel(prev => (prev === 'date' ? null : 'date'));
                  }}
                  className={`flex-1 min-w-0 h-8 px-1.5 sm:px-2.5 flex items-center justify-center gap-1.5 text-[11px] font-semibold cursor-pointer transition-colors whitespace-nowrap ${
                    scheduleSubPanel === 'date'
                      ? 'text-emerald-600 dark:text-emerald-400 bg-emerald-50/70 dark:bg-emerald-950/40'
                      : 'text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                  }`}
                  aria-label="Choose date"
                >
                  <Calendar className="w-3 h-3 text-emerald-500 shrink-0" />
                  <span className="truncate">{formatShortScheduleDay(parts.ms)}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setScheduleInput(prev => shiftScheduleDays(prev, 1));
                    setScheduleError(null);
                  }}
                  className="w-7 sm:w-8 h-8 flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
                  aria-label="Next day"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Time selection bar */}
              <div className="flex items-center w-full rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 overflow-hidden min-w-0">
                <button
                  type="button"
                  onClick={() => {
                    setScheduleInput(prev => shiftScheduleMinutes(prev, -15));
                    setScheduleError(null);
                  }}
                  className="w-7 sm:w-8 h-8 flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
                  aria-label="15 minutes earlier"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setScheduleSubPanel(prev => (prev === 'time' ? null : 'time'))}
                  className={`flex-1 min-w-0 h-8 px-1.5 sm:px-2.5 flex items-center justify-center gap-1.5 text-[11px] font-semibold cursor-pointer transition-colors whitespace-nowrap tabular-nums ${
                    scheduleSubPanel === 'time'
                      ? 'text-emerald-600 dark:text-emerald-400 bg-emerald-50/70 dark:bg-emerald-950/40'
                      : 'text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                  }`}
                  aria-label="Choose time"
                >
                  <Clock className="w-3 h-3 text-emerald-500 shrink-0" />
                  <span className="truncate">{formatShortScheduleTime(parts.ms)}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setScheduleInput(prev => shiftScheduleMinutes(prev, 15));
                    setScheduleError(null);
                  }}
                  className="w-7 sm:w-8 h-8 flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
                  aria-label="15 minutes later"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Row 3: Date posting summary below the two selection bars */}
            <div className="flex items-center gap-1.5 min-w-0 pt-0.5">
              {scheduleError ? (
                <p className="text-[11px] text-rose-500 font-medium">{scheduleError}</p>
              ) : isScheduleValid && parsedScheduleMs ? (
                <p className="text-[11px] text-emerald-600 dark:text-emerald-400 font-medium">
                  Posting {formatScheduledDateTime(parsedScheduleMs)} · {formatScheduleCountdown(parsedScheduleMs)}
                </p>
              ) : (
                <p className="text-[11px] text-amber-600 dark:text-amber-400 font-medium">
                  Pick a future date and time to schedule
                </p>
              )}
            </div>

            {/* Expandable In-Box Mini Calendar (stays strictly inside card boundaries) */}
            {scheduleSubPanel === 'date' && (
              <div className="p-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 space-y-1.5">
                <div className="flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() =>
                      setCalendarMonth(prev => {
                        const m = prev.month - 1;
                        return m < 0 ? { year: prev.year - 1, month: 11 } : { year: prev.year, month: m };
                      })
                    }
                    className="w-7 h-7 rounded-md flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    aria-label="Previous month"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>
                  <span className="text-[11px] font-semibold text-slate-800 dark:text-slate-200">
                    {monthLabel}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setCalendarMonth(prev => {
                        const m = prev.month + 1;
                        return m > 11 ? { year: prev.year + 1, month: 0 } : { year: prev.year, month: m };
                      })
                    }
                    className="w-7 h-7 rounded-md flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    aria-label="Next month"
                  >
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="grid grid-cols-7 gap-0.5 text-center">
                  {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map(d => (
                    <div key={d} className="text-[10px] font-medium text-slate-400 py-0.5">
                      {d}
                    </div>
                  ))}
                  {calendarCells.map((dayNum, idx) => {
                    if (!dayNum) {
                      return <div key={`empty-${idx}`} className="h-7" />;
                    }
                    const cellDate = new Date(calendarMonth.year, calendarMonth.month, dayNum);
                    const isPast = cellDate.getTime() < todayStartMs;
                    const isSelected =
                      parts.year === calendarMonth.year &&
                      parts.month === calendarMonth.month &&
                      parts.day === dayNum;
                    return (
                      <button
                        key={dayNum}
                        type="button"
                        disabled={isPast}
                        onClick={() => {
                          setScheduleInput(prev =>
                            setScheduleYMD(prev, calendarMonth.year, calendarMonth.month, dayNum)
                          );
                          setScheduleError(null);
                          setScheduleSubPanel(null);
                        }}
                        className={`h-7 rounded-md text-[11px] font-medium tabular-nums transition-colors ${
                          isPast
                            ? 'text-slate-300 dark:text-slate-600 cursor-not-allowed'
                            : isSelected
                              ? 'bg-emerald-600 text-white font-semibold cursor-pointer'
                              : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer'
                        }`}
                      >
                        {dayNum}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Expandable In-Box Time Picker (stays strictly inside card boundaries) */}
            {scheduleSubPanel === 'time' && (
              <div className="p-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    Select Time
                  </span>
                  <div className="inline-flex rounded-md bg-slate-100 dark:bg-slate-800 p-0.5">
                    {(['AM', 'PM'] as const).map(period => {
                      const active = (period === 'PM') === isPM;
                      return (
                        <button
                          key={period}
                          type="button"
                          onClick={() => {
                            const targetHours24 =
                              period === 'PM'
                                ? (hour12 === 12 ? 12 : hour12 + 12)
                                : (hour12 === 12 ? 0 : hour12);
                            setScheduleInput(prev => setScheduleHM(prev, targetHours24, parts.minutes));
                            setScheduleError(null);
                          }}
                          className={`px-2 py-0.5 text-[11px] font-semibold rounded-sm cursor-pointer transition-colors ${
                            active
                              ? 'bg-emerald-600 text-white'
                              : 'text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          {period}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-6 gap-1">
                  {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(h => {
                    const active = hour12 === h;
                    return (
                      <button
                        key={h}
                        type="button"
                        onClick={() => {
                          const targetHours24 = isPM
                            ? (h === 12 ? 12 : h + 12)
                            : (h === 12 ? 0 : h);
                          setScheduleInput(prev => setScheduleHM(prev, targetHours24, parts.minutes));
                          setScheduleError(null);
                        }}
                        className={`h-7 rounded-md text-[11px] font-medium tabular-nums cursor-pointer transition-colors ${
                          active
                            ? 'bg-emerald-600 text-white font-semibold'
                            : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700'
                        }`}
                      >
                        {h}
                      </button>
                    );
                  })}
                </div>

                <div className="grid grid-cols-6 gap-1 pt-1 border-t border-slate-100 dark:border-slate-800">
                  {[0, 10, 15, 30, 45, 50].map(m => {
                    const active = parts.minutes === m;
                    return (
                      <button
                        key={m}
                        type="button"
                        onClick={() => {
                          setScheduleInput(prev => setScheduleHM(prev, parts.hours24, m));
                          setScheduleError(null);
                        }}
                        className={`h-7 rounded-md text-[11px] font-medium tabular-nums cursor-pointer transition-colors ${
                          active
                            ? 'bg-emerald-600 text-white font-semibold'
                            : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700'
                        }`}
                      >
                        :{String(m).padStart(2, '0')}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        );
      })()}

      {/* Bottom Toolbar & Publish (Full card width so left icons & right buttons stay intact) */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-slate-100 dark:border-slate-800 mt-2.5">
        <div className="flex items-center gap-0.5 sm:gap-1 shrink-0">
          <button
            type="button"
            disabled={isCheckingImages}
            onClick={() => fileInputRef.current?.click()}
            className="w-9 h-9 rounded-xl flex items-center justify-center text-slate-500 hover:text-emerald-600 dark:text-slate-400 dark:hover:text-emerald-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer shrink-0 disabled:opacity-40"
            title="Attach photo"
            aria-label="Attach photo"
          >
            {isCheckingImages ? (
              <Loader2 className="w-[18px] h-[18px] animate-spin text-emerald-500" />
            ) : (
              <Image className="w-[18px] h-[18px]" />
            )}
          </button>

          <button
            type="button"
            onClick={togglePollBuilder}
            className={`w-9 h-9 rounded-xl flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
              isPollOpen || pollQuestion.trim()
                ? 'text-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 dark:text-emerald-400'
                : 'text-slate-500 hover:text-emerald-600 dark:text-slate-400 dark:hover:text-emerald-400 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
            title="Community Poll"
            aria-label="Community Poll"
          >
            <CommunityPollIcon className="w-[18px] h-[18px]" />
          </button>

          <button
            type="button"
            onClick={toggleTagsBuilder}
            className={`w-9 h-9 rounded-xl flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
              isTagsOpen
                ? 'text-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 dark:text-emerald-400'
                : 'text-slate-500 hover:text-emerald-600 dark:text-slate-400 dark:hover:text-emerald-400 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
            title="Hashtags"
            aria-label="Hashtags"
          >
            <HashtagsIcon className="w-[18px] h-[18px]" />
          </button>

          <button
            type="button"
            onClick={toggleScheduleBuilder}
            className={`w-9 h-9 rounded-xl flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
              isScheduleOpen
                ? 'text-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 dark:text-emerald-400'
                : 'text-slate-500 hover:text-emerald-600 dark:text-slate-400 dark:hover:text-emerald-400 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
            title="Schedule post"
            aria-label="Schedule post"
          >
            <SchedulePostIcon className="w-[18px] h-[18px]" />
          </button>

          {draftPosts.length > 0 && (
            <button
              type="button"
              onClick={() => {
                if (isModal && onClose) {
                  onClose();
                }
                const hasDrafts = draftPosts.some(d => d.status === 'draft');
                setPostManagerTab(hasDrafts ? 'draft' : 'scheduled');
                setIsDraftsModalOpen(true);
              }}
              className="h-9 px-2 sm:px-2.5 rounded-xl text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:text-emerald-600 dark:hover:text-emerald-400 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              title="Open Post Manager"
            >
              <FolderClock className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
              <span className="hidden sm:inline">Drafts</span>
              <span className="tabular-nums">({draftPosts.length})</span>
            </button>
          )}
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          multiple
          onChange={handleFileChange}
          className="hidden"
        />

        <div className="flex flex-wrap items-center justify-end gap-1.5 sm:gap-2 ml-auto max-w-full">
          <div
            className="relative flex items-center justify-center w-6 h-6 shrink-0"
            title={`${charCount} of ${maxChars} characters used (${Math.max(0, remainingChars)} remaining)`}
            aria-label={`${charCount} of ${maxChars} characters used`}
          >
            <svg className="w-6 h-6 -rotate-90 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
              <circle
                cx="12"
                cy="12"
                r={ringRadius}
                fill="none"
                strokeWidth="2.4"
                className="stroke-slate-200 dark:stroke-slate-700"
              />
              <circle
                cx="12"
                cy="12"
                r={ringRadius}
                fill="none"
                strokeWidth="2.4"
                strokeDasharray={ringCircumference}
                strokeDashoffset={ringOffset}
                strokeLinecap="round"
                className={`transition-all duration-150 ${
                  isAtOrOverLimit
                    ? 'stroke-rose-500'
                    : isNearLimit
                      ? 'stroke-amber-500'
                      : 'stroke-emerald-500'
                }`}
              />
            </svg>
          </div>

          {hasContent && (
            <button
              type="button"
              onClick={handleSaveAsDraft}
              disabled={charCount > maxChars || isCheckingImages}
              className="h-9 px-2.5 sm:px-3 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold disabled:opacity-40 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <span className="sm:hidden">
                {isModal && editingDraft?.status === 'draft' ? 'Update' : 'Draft'}
              </span>
              <span className="hidden sm:inline">
                {isModal && editingDraft?.status === 'draft' ? 'Update Draft' : 'Save Draft'}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={handleSubmit}
            disabled={!hasContent || charCount > maxChars || isCheckingImages || (isScheduleOpen && !isScheduleValid)}
            className={`h-9 px-3.5 sm:px-4 rounded-xl text-xs font-semibold disabled:opacity-40 transition-colors cursor-pointer shadow-xs active:scale-[0.98] flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 ${
              isScheduleOpen
                ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                : 'bg-slate-900 hover:bg-slate-800 dark:bg-white dark:hover:bg-slate-100 text-white dark:text-slate-900'
            }`}
          >
            <span>{primaryButtonLabel}</span>
          </button>
        </div>
      </div>
    </div>
  );

  if (isModal) {
    return (
      <div
        {...backdropProps}
        onClick={requestCloseModal}
        className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/60 backdrop-blur-xs animate-in fade-in"
      >
        <div onClick={(e) => e.stopPropagation()} className="w-full sm:max-w-xl max-h-[92dvh] overflow-y-auto">
          <div className="hidden sm:flex justify-end mb-2">
            <button
              onClick={requestCloseModal}
              className="w-9 h-9 rounded-full bg-slate-800/80 text-white flex items-center justify-center hover:bg-slate-700 cursor-pointer"
              aria-label="Close composer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          {contentBox}
        </div>
      </div>
    );
  }

  return contentBox;
};
