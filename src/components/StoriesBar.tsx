import React, { useState, useEffect, useRef } from 'react';
import { useSocial } from '../context/SocialContext';
import { useSwipeDownSheet } from '../hooks/useSwipeDownSheet';
import { UserAvatar } from './UserAvatar';
import { VerifiedBadge } from './VerifiedBadge';
import {
  Plus,
  X,
  Send,
  Image as ImageIcon,
  User as UserIcon,
  Trash2,
  Pause,
  Play,
  Sliders,
  Smile,
  Upload,
  Music,
  Sparkles,
  Sticker,
  Clock,
  Type,
  RotateCcw,
  RotateCw,
  Star,
  Heart,
  Flame,
  Zap,
  Crown,
  Sun,
  Moon,
  MapPin,
  Camera,
  Coffee,
  Compass,
  Check,
  Undo2,
  Redo2,
  Magnet,
  Volume2,
  VolumeX,
  Link2,
  ExternalLink,
  Loader2
} from 'lucide-react';
import { UserStory, StorySlide, StorySticker, StoryMusic, StoryReplyReference } from '../types';
import { storyAudio } from '../utils/storyAudio';
import { processImageFile } from '../utils/imageProcessing';

type OverlayTool = 'music' | 'icons' | 'stickers' | 'emojis' | 'filters' | 'time' | 'link' | null;

type SelectedTarget =
  | { type: 'text' }
  | { type: 'sticker'; id: string }
  | { type: 'music' }
  | null;

interface EditorSnapshot {
  newStoryMedia: string;
  selectedFilter: string;
  isTextVisible: boolean;
  storyText: string;
  textPosition: { x: number; y: number };
  textScale: number;
  textRotation: number;
  stickers: StorySticker[];
  selectedMusic?: StoryMusic;
  displayDurationSec: number;
}

const INITIAL_EDITOR_SNAPSHOT: EditorSnapshot = {
  newStoryMedia: '',
  selectedFilter: 'original',
  isTextVisible: false,
  storyText: '',
  textPosition: { x: 50, y: 45 },
  textScale: 1,
  textRotation: 0,
  stickers: [],
  selectedMusic: undefined,
  displayDurationSec: 5,
};

const POST_TIME_OPTIONS = [
  { label: '3s', sec: 3 },
  { label: '5s', sec: 5 },
  { label: '10s', sec: 10 },
  { label: '15s', sec: 15 },
];

const FILTER_PRESETS = [
  { id: 'original', label: 'Original', className: '' },
  { id: 'warm', label: 'Warm', className: 'sepia-[0.28] saturate-125 brightness-105' },
  { id: 'vivid', label: 'Vivid', className: 'saturate-150 contrast-110' },
  { id: 'bw', label: 'B&W', className: 'grayscale contrast-125' },
  { id: 'fade', label: 'Fade', className: 'contrast-75 brightness-110 saturate-75' },
  { id: 'noir', label: 'Noir', className: 'grayscale-[0.85] contrast-150 brightness-90' },
  { id: 'golden', label: 'Golden', className: 'sepia-[0.4] contrast-110 brightness-105 saturate-125' },
  { id: 'cool', label: 'Cool', className: 'hue-rotate-15 saturate-110 contrast-105' },
];

const EMOJI_PALETTE = [
  '🔥', '✨', '💚', '😍', '🥳', '🙌',
  '☕', '🎧', '🌿', '⚡', '💯', '🫶',
  '😂', '🥹', '🤩', '😎', '🚀', '🌈',
  '🌙', '🎉', '💫', '📸', '🎶', '🤍'
];

const STICKER_BADGES = [
  { label: 'VIBE', bgColor: 'bg-emerald-500 text-white' },
  { label: 'MOOD', bgColor: 'bg-amber-400 text-slate-950' },
  { label: 'NEW', bgColor: 'bg-rose-500 text-white' },
  { label: 'LIVE', bgColor: 'bg-red-600 text-white' },
  { label: 'LOOP', bgColor: 'bg-white text-slate-950' },
  { label: '100%', bgColor: 'bg-indigo-500 text-white' },
  { label: 'CHILL', bgColor: 'bg-teal-400 text-slate-950' },
  { label: 'GOALS', bgColor: 'bg-fuchsia-500 text-white' },
  { label: 'TODAY', bgColor: 'bg-sky-500 text-white' },
  { label: 'ON AIR', bgColor: 'bg-orange-500 text-white' },
  { label: 'GOOD', bgColor: 'bg-lime-400 text-slate-950' },
  { label: 'ICONIC', bgColor: 'bg-violet-500 text-white' },
];

const ICON_PRESETS = [
  { name: 'Star', colorClass: 'text-amber-400', pickerColorClass: 'text-amber-500' },
  { name: 'Heart', colorClass: 'text-rose-500', pickerColorClass: 'text-rose-500' },
  { name: 'Flame', colorClass: 'text-orange-500', pickerColorClass: 'text-orange-500' },
  { name: 'Zap', colorClass: 'text-yellow-400', pickerColorClass: 'text-amber-500' },
  { name: 'Crown', colorClass: 'text-amber-400', pickerColorClass: 'text-amber-500' },
  { name: 'Sparkles', colorClass: 'text-emerald-400', pickerColorClass: 'text-emerald-500' },
  { name: 'Sun', colorClass: 'text-amber-300', pickerColorClass: 'text-amber-500' },
  { name: 'Moon', colorClass: 'text-indigo-400', pickerColorClass: 'text-indigo-500' },
  { name: 'MapPin', colorClass: 'text-sky-400', pickerColorClass: 'text-sky-500' },
  { name: 'Camera', colorClass: 'text-white', pickerColorClass: 'text-slate-700 dark:text-slate-100' },
  { name: 'Coffee', colorClass: 'text-amber-200', pickerColorClass: 'text-amber-700 dark:text-amber-300' },
  { name: 'Compass', colorClass: 'text-teal-400', pickerColorClass: 'text-teal-500' },
];

const MUSIC_TRACKS = [
  { title: 'Midnight Loop', artist: 'Lo-Fi Beats' },
  { title: 'Emerald Skies', artist: 'Synthwave Club' },
  { title: 'Morning Espresso', artist: 'Acoustic Tape' },
  { title: 'Golden Hour', artist: 'Chillhop Collective' },
  { title: 'City Lights', artist: 'Indie Pulse' },
  { title: 'Night Drive', artist: 'Dreamwave' },
  { title: 'Velvet Horizon', artist: 'Ambient Drift' },
];

const renderStoryIcon = (iconName?: string, className = 'w-6 h-6') => {
  switch (iconName) {
    case 'Star':
      return <Star className={`${className} fill-current`} />;
    case 'Heart':
      return <Heart className={`${className} fill-current`} />;
    case 'Flame':
      return <Flame className={`${className} fill-current`} />;
    case 'Zap':
      return <Zap className={`${className} fill-current`} />;
    case 'Crown':
      return <Crown className={className} />;
    case 'Sun':
      return <Sun className={className} />;
    case 'Moon':
      return <Moon className={`${className} fill-current`} />;
    case 'MapPin':
      return <MapPin className={className} />;
    case 'Camera':
      return <Camera className={className} />;
    case 'Coffee':
      return <Coffee className={className} />;
    case 'Compass':
      return <Compass className={className} />;
    case 'Sparkles':
    default:
      return <Sparkles className={className} />;
  }
};

const renderCanvasStickerItem = (sticker: StorySticker) => {
  if (sticker.kind === 'sticker') {
    return (
      <span
        className={`inline-flex items-center px-3.5 py-1.5 rounded-xl text-sm font-extrabold tracking-wide uppercase shadow-lg ${
          sticker.bgColor || 'bg-emerald-500 text-white'
        }`}
      >
        {sticker.label || sticker.emoji}
      </span>
    );
  }
  if (sticker.kind === 'icon') {
    const fallbackColor = ICON_PRESETS.find(ic => ic.name === sticker.iconName)?.colorClass || 'text-white';
    const rawColor = sticker.bgColor || fallbackColor;
    const textOnlyColor = rawColor.startsWith('text-')
      ? rawColor
      : fallbackColor;
    return (
      <span
        className={`inline-flex items-center justify-center drop-shadow-[0_2px_8px_rgba(0,0,0,0.65)] ${textOnlyColor}`}
      >
        {renderStoryIcon(sticker.iconName, 'w-10 h-10')}
      </span>
    );
  }
  return (
    <span className="text-4xl sm:text-5xl leading-none block drop-shadow-lg">
      {sticker.emoji}
    </span>
  );
};

const getFilterClass = (filterId?: string): string => {
  return FILTER_PRESETS.find(f => f.id === filterId)?.className || '';
};

const clampPercent = (val: number, min = 8, max = 92) => Math.min(max, Math.max(min, val));
const clampScale = (val: number) => Math.min(3.0, Math.max(0.5, Number(val.toFixed(2))));
const normalizeAngle = (deg: number) => {
  const wrapped = ((deg + 180) % 360 + 360) % 360 - 180;
  return Math.round(wrapped);
};

export const StoriesBar: React.FC = () => {
  const {
    stories,
    currentUser,
    allUsers,
    followingIds,
    isAuthenticated,
    openAuthModal,
    markStorySeen,
    addStory,
    setActiveStoryViewer,
    showToast
  } = useSocial();

  const [isAddStoryOpen, setIsAddStoryOpen] = useState(false);
  const [activeTool, setActiveTool] = useState<OverlayTool>(null);

  const [newStoryMedia, setNewStoryMedia] = useState<string>('');
  const [isProcessingStoryMedia, setIsProcessingStoryMedia] = useState(false);
  const [selectedFilter, setSelectedFilter] = useState<string>('original');

  // Text overlay state (on-canvas contentEditable, zero <input>/<textarea> fields)
  const [isTextVisible, setIsTextVisible] = useState(false);
  const [isEditingText, setIsEditingText] = useState(false);
  const [storyText, setStoryText] = useState('');
  const [textPosition, setTextPosition] = useState<{ x: number; y: number }>({ x: 50, y: 45 });
  const [textScale, setTextScale] = useState<number>(1);
  const [textRotation, setTextRotation] = useState<number>(0);

  const [stickers, setStickers] = useState<StorySticker[]>([]);
  const [selectedMusic, setSelectedMusic] = useState<StoryMusic | undefined>(undefined);
  const [storyLinkUrl, setStoryLinkUrl] = useState('');
  const [storyLinkLabel, setStoryLinkLabel] = useState('');
  const [previewingTrack, setPreviewingTrack] = useState<string | null>(null);
  const [selectedTarget, setSelectedTarget] = useState<SelectedTarget>(null);
  const [draggingItemId, setDraggingItemId] = useState<string | null>(null);
  const [isOverTrash, setIsOverTrash] = useState(false);
  const [isFileDragOver, setIsFileDragOver] = useState(false);
  const [displayDurationSec, setDisplayDurationSec] = useState<number>(5);

  // Center alignment snap toggle & active drag guide lines
  const [snapEnabled, setSnapEnabled] = useState<boolean>(true);
  const [snapGuides, setSnapGuides] = useState<{ horizontal: boolean; vertical: boolean }>({
    horizontal: false,
    vertical: false,
  });

  // Undo / Redo history stack
  const [historyState, setHistoryState] = useState<{ stack: EditorSnapshot[]; index: number }>({
    stack: [INITIAL_EDITOR_SNAPSHOT],
    index: 0,
  });

  const fileInputRef = useRef<HTMLInputElement>(null);
  const canvasRef = useRef<HTMLDivElement>(null);
  const textEditableRef = useRef<HTMLDivElement>(null);

  const snapEnabledRef = useRef<boolean>(snapEnabled);
  snapEnabledRef.current = snapEnabled;

  const activePointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const didGestureMoveRef = useRef<boolean>(false);
  const gestureSessionRef = useRef<{
    target: Exclude<SelectedTarget, null>;
    mode: 'single' | 'pinch';
    initialTransform: { x: number; y: number; scale: number; rotation: number };
    singlePointerId?: number;
    singleStartClientX?: number;
    singleStartClientY?: number;
    grabOffsetX?: number;
    grabOffsetY?: number;
    pinchIds?: [number, number];
    startDist?: number;
    startAngle?: number;
    startMidX?: number;
    startMidY?: number;
    pinchStartTransform?: { x: number; y: number; scale: number; rotation: number };
    latestTransform: { x: number; y: number; scale: number; rotation: number };
    lastPointerY?: number;
    cleanup?: () => void;
  } | null>(null);

  const latestSnapshotRef = useRef<EditorSnapshot>(INITIAL_EDITOR_SNAPSHOT);
  latestSnapshotRef.current = {
    newStoryMedia,
    selectedFilter,
    isTextVisible,
    storyText,
    textPosition,
    textScale,
    textRotation,
    stickers,
    selectedMusic,
    displayDurationSec,
  };

  const pushHistory = (overrides: Partial<EditorSnapshot>) => {
    const nextSnap: EditorSnapshot = {
      ...latestSnapshotRef.current,
      ...overrides,
      stickers: (overrides.stickers ?? latestSnapshotRef.current.stickers).map(s => ({ ...s })),
      textPosition: { ...(overrides.textPosition ?? latestSnapshotRef.current.textPosition) },
      selectedMusic:
        overrides.selectedMusic !== undefined
          ? overrides.selectedMusic
            ? { ...overrides.selectedMusic }
            : undefined
          : latestSnapshotRef.current.selectedMusic
            ? { ...latestSnapshotRef.current.selectedMusic }
            : undefined,
    };

    setHistoryState(prev => {
      const current = prev.stack[prev.index];
      if (current && JSON.stringify(current) === JSON.stringify(nextSnap)) {
        return prev;
      }
      const trimmed = prev.stack.slice(0, prev.index + 1);
      const nextStack = [...trimmed, nextSnap].slice(-40);
      return {
        stack: nextStack,
        index: nextStack.length - 1,
      };
    });
  };

  const applySnapshot = (snap: EditorSnapshot) => {
    setIsEditingText(false);
    setNewStoryMedia(snap.newStoryMedia);
    setSelectedFilter(snap.selectedFilter);
    setIsTextVisible(snap.isTextVisible);
    setStoryText(snap.storyText);
    setTextPosition(snap.textPosition);
    setTextScale(snap.textScale);
    setTextRotation(snap.textRotation);
    setStickers(snap.stickers.map(s => ({ ...s })));
    setSelectedMusic(snap.selectedMusic ? { ...snap.selectedMusic } : undefined);
    setDisplayDurationSec(snap.displayDurationSec);
    setSelectedTarget(prev => {
      if (!prev) return null;
      if (prev.type === 'text' && !snap.isTextVisible) return null;
      if (prev.type === 'music' && !snap.selectedMusic) return null;
      if (prev.type === 'sticker' && !snap.stickers.some(s => s.id === prev.id)) return null;
      return prev;
    });
  };

  const canUndo = historyState.index > 0;
  const canRedo = historyState.index < historyState.stack.length - 1;

  const handleUndo = () => {
    if (historyState.index <= 0) return;
    const nextIdx = historyState.index - 1;
    const targetSnap = historyState.stack[nextIdx];
    if (!targetSnap) return;
    applySnapshot(targetSnap);
    setHistoryState(prev => ({ ...prev, index: nextIdx }));
  };

  const handleRedo = () => {
    if (historyState.index >= historyState.stack.length - 1) return;
    const nextIdx = historyState.index + 1;
    const targetSnap = historyState.stack[nextIdx];
    if (!targetSnap) return;
    applySnapshot(targetSnap);
    setHistoryState(prev => ({ ...prev, index: nextIdx }));
  };

  // Ref-counted scroll lock for fullscreen story creator
  useSwipeDownSheet({ enabled: isAddStoryOpen });

  // Swipe-down bottom sheet hook for Music / Emojis / Stickers / Icons / Filters / Post Time popups
  const { sheetProps, handleProps, backdropProps } = useSwipeDownSheet({
    onClose: () => setActiveTool(null),
    enabled: !!activeTool,
  });

  // Stop music preview whenever Add Music closes or another tool is opened in Story Creator
  useEffect(() => {
    if (isAddStoryOpen && activeTool !== 'music') {
      storyAudio.stop();
      setPreviewingTrack(null);
    }
  }, [isAddStoryOpen, activeTool]);

  // Keyboard Undo/Redo shortcuts while story creator is open
  useEffect(() => {
    if (!isAddStoryOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (isEditingText) return;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) {
          handleRedo();
        } else {
          handleUndo();
        }
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  // Focus and populate inline contentEditable node cleanly when entering text edit mode
  useEffect(() => {
    if (!isEditingText || !textEditableRef.current) return;
    const el = textEditableRef.current;
    el.textContent = storyText;
    el.focus();

    const range = document.createRange();
    range.selectNodeContents(el);
    range.collapse(false);
    const sel = window.getSelection();
    if (sel) {
      sel.removeAllRanges();
      sel.addRange(range);
    }
  }, [isEditingText]);

  useEffect(() => {
    return () => {
      gestureSessionRef.current?.cleanup?.();
      gestureSessionRef.current = null;
      activePointersRef.current.clear();
    };
  }, []);

  const closeAddStory = () => {
    gestureSessionRef.current?.cleanup?.();
    gestureSessionRef.current = null;
    activePointersRef.current.clear();
    didGestureMoveRef.current = false;
    setDraggingItemId(null);
    setIsOverTrash(false);
    setIsAddStoryOpen(false);
    setActiveTool(null);
    setIsEditingText(false);
    setSnapGuides({ horizontal: false, vertical: false });
    storyAudio.stop();
    setPreviewingTrack(null);
  };

  const handleOpenStory = (userStory: UserStory) => {
    void storyAudio.unlock();
    markStorySeen(userStory.id);
    setActiveStoryViewer({ userStory, initialIndex: 0 });
  };

  const handleAddClick = () => {
    if (!isAuthenticated || !currentUser) {
      openAuthModal('signin');
      return;
    }
    setIsAddStoryOpen(true);
  };

  const loadImageFile = async (file?: File | null) => {
    if (!file || !file.type.startsWith('image/')) return;
    setIsProcessingStoryMedia(true);
    try {
      const result = await processImageFile(file, {
        maxDimension: 1400,
        quality: 0.86,
      });
      if (result.ok) {
        setNewStoryMedia(result.dataUrl);
        pushHistory({ newStoryMedia: result.dataUrl });
      } else {
        showToast(result.error);
      }
    } finally {
      setIsProcessingStoryMedia(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    void loadImageFile(e.target.files?.[0]);
    e.target.value = '';
  };

  const addCanvasItem = (
    item: Omit<StorySticker, 'id' | 'x' | 'y' | 'scale' | 'rotation'>,
    x?: number,
    y?: number
  ) => {
    const offset = (stickers.length % 5) * 4 - 8;
    const created: StorySticker = {
      ...item,
      id: `stk_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      x: clampPercent(x ?? 50 + offset),
      y: clampPercent(y ?? 42 + offset),
      scale: 1,
      rotation: 0,
    };
    const nextStickers = [...stickers, created];
    setStickers(nextStickers);
    pushHistory({ stickers: nextStickers });
    setSelectedTarget({ type: 'sticker', id: created.id });
    setActiveTool(null);
  };

  const handleOpenTextOverlay = () => {
    setActiveTool(null);
    if (!isTextVisible) {
      setIsTextVisible(true);
      setTextPosition({ x: 50, y: 45 });
      setTextScale(1);
      setTextRotation(0);
    }
    setSelectedTarget({ type: 'text' });
    setIsEditingText(true);
  };

  const updateSelectedScale = (delta: number) => {
    if (!selectedTarget) return;
    if (selectedTarget.type === 'text') {
      const next = clampScale(textScale + delta);
      setTextScale(next);
      pushHistory({ textScale: next });
    } else if (selectedTarget.type === 'sticker') {
      const nextStickers = stickers.map(st =>
        st.id === selectedTarget.id
          ? { ...st, scale: clampScale((st.scale || 1) + delta) }
          : st
      );
      setStickers(nextStickers);
      pushHistory({ stickers: nextStickers });
    } else if (selectedTarget.type === 'music' && selectedMusic) {
      const nextMusic = {
        ...selectedMusic,
        scale: clampScale((selectedMusic.scale || 1) + delta),
      };
      setSelectedMusic(nextMusic);
      pushHistory({ selectedMusic: nextMusic });
    }
  };

  const updateSelectedRotation = (deltaDeg: number) => {
    if (!selectedTarget) return;
    if (selectedTarget.type === 'text') {
      const next = normalizeAngle(textRotation + deltaDeg);
      setTextRotation(next);
      pushHistory({ textRotation: next });
    } else if (selectedTarget.type === 'sticker') {
      const nextStickers = stickers.map(st =>
        st.id === selectedTarget.id
          ? { ...st, rotation: normalizeAngle((st.rotation || 0) + deltaDeg) }
          : st
      );
      setStickers(nextStickers);
      pushHistory({ stickers: nextStickers });
    } else if (selectedTarget.type === 'music' && selectedMusic) {
      const nextMusic = {
        ...selectedMusic,
        rotation: normalizeAngle((selectedMusic.rotation || 0) + deltaDeg),
      };
      setSelectedMusic(nextMusic);
      pushHistory({ selectedMusic: nextMusic });
    }
  };

  const resetSelectedRotation = () => {
    if (!selectedTarget) return;
    if (selectedTarget.type === 'text') {
      setTextRotation(0);
      pushHistory({ textRotation: 0 });
    } else if (selectedTarget.type === 'sticker') {
      const nextStickers = stickers.map(st =>
        st.id === selectedTarget.id ? { ...st, rotation: 0 } : st
      );
      setStickers(nextStickers);
      pushHistory({ stickers: nextStickers });
    } else if (selectedTarget.type === 'music' && selectedMusic) {
      const nextMusic = { ...selectedMusic, rotation: 0 };
      setSelectedMusic(nextMusic);
      pushHistory({ selectedMusic: nextMusic });
    }
  };

  const removeSelectedItem = () => {
    if (!selectedTarget) return;
    if (selectedTarget.type === 'text') {
      setIsTextVisible(false);
      setIsEditingText(false);
      setStoryText('');
      setTextScale(1);
      setTextRotation(0);
      pushHistory({ isTextVisible: false, storyText: '', textScale: 1, textRotation: 0 });
    } else if (selectedTarget.type === 'sticker') {
      const nextStickers = stickers.filter(st => st.id !== selectedTarget.id);
      setStickers(nextStickers);
      pushHistory({ stickers: nextStickers });
    } else if (selectedTarget.type === 'music') {
      setSelectedMusic(undefined);
      pushHistory({ selectedMusic: undefined });
    }
    setSelectedTarget(null);
  };

  const getTargetTransform = (target: Exclude<SelectedTarget, null>) => {
    const snap = latestSnapshotRef.current;
    if (target.type === 'text') {
      return {
        x: snap.textPosition.x,
        y: snap.textPosition.y,
        scale: snap.textScale,
        rotation: snap.textRotation,
      };
    }
    if (target.type === 'sticker') {
      const found = snap.stickers.find(st => st.id === target.id);
      return {
        x: found?.x ?? 50,
        y: found?.y ?? 50,
        scale: found?.scale ?? 1,
        rotation: found?.rotation ?? 0,
      };
    }
    return {
      x: snap.selectedMusic?.x ?? 50,
      y: snap.selectedMusic?.y ?? 78,
      scale: snap.selectedMusic?.scale ?? 1,
      rotation: snap.selectedMusic?.rotation ?? 0,
    };
  };

  const applyTargetTransform = (
    target: Exclude<SelectedTarget, null>,
    next: { x: number; y: number; scale: number; rotation: number }
  ) => {
    if (target.type === 'text') {
      setTextPosition({ x: next.x, y: next.y });
      setTextScale(next.scale);
      setTextRotation(next.rotation);
    } else if (target.type === 'sticker') {
      setStickers(prev =>
        prev.map(st =>
          st.id === target.id
            ? { ...st, x: next.x, y: next.y, scale: next.scale, rotation: next.rotation }
            : st
        )
      );
    } else if (target.type === 'music') {
      setSelectedMusic(prev =>
        prev
          ? { ...prev, x: next.x, y: next.y, scale: next.scale, rotation: next.rotation }
          : prev
      );
    }
  };

  const startGestureSession = (
    target: Exclude<SelectedTarget, null>,
    initialMode: 'single' | 'pinch',
    primaryPointer?: { id: number; x: number; y: number }
  ) => {
    const canvasEl = canvasRef.current;
    if (!canvasEl) return;

    const dragKey =
      target.type === 'sticker'
        ? target.id
        : target.type === 'text'
          ? 'story-text'
          : 'music-badge';
    setDraggingItemId(dragKey);
    setSelectedTarget(target);

    const initialTransform = getTargetTransform(target);
    const SNAP_THRESHOLD_PERCENT = 2.6;

    const session: NonNullable<typeof gestureSessionRef.current> = {
      target,
      mode: initialMode,
      initialTransform: { ...initialTransform },
      latestTransform: { ...initialTransform },
    };

    const initSinglePhase = (ptrId: number, clientX: number, clientY: number) => {
      const rect = canvasEl.getBoundingClientRect();
      const cur = getTargetTransform(target);
      const ptrPctX = rect.width > 0 ? ((clientX - rect.left) / rect.width) * 100 : cur.x;
      const ptrPctY = rect.height > 0 ? ((clientY - rect.top) / rect.height) * 100 : cur.y;
      session.mode = 'single';
      session.singlePointerId = ptrId;
      session.singleStartClientX = clientX;
      session.singleStartClientY = clientY;
      session.grabOffsetX = cur.x - ptrPctX;
      session.grabOffsetY = cur.y - ptrPctY;
      session.latestTransform = { ...cur };
    };

    const initPinchPhase = () => {
      const entries = Array.from(activePointersRef.current.entries()).slice(0, 2);
      if (entries.length < 2) return;
      const [[id1, p1], [id2, p2]] = entries;
      const cur = getTargetTransform(target);
      session.mode = 'pinch';
      session.pinchIds = [id1, id2];
      session.startDist = Math.max(12, Math.hypot(p2.x - p1.x, p2.y - p1.y));
      session.startAngle = Math.atan2(p2.y - p1.y, p2.x - p1.x) * (180 / Math.PI);
      session.startMidX = (p1.x + p2.x) / 2;
      session.startMidY = (p1.y + p2.y) / 2;
      session.pinchStartTransform = { ...cur };
      session.latestTransform = { ...cur };
      setIsOverTrash(false);
      didGestureMoveRef.current = true;
    };

    if (initialMode === 'pinch') {
      initPinchPhase();
    } else if (primaryPointer) {
      initSinglePhase(primaryPointer.id, primaryPointer.x, primaryPointer.y);
    }

    const applySnaps = (rawX: number, rawY: number) => {
      let x = clampPercent(rawX, 8, 92);
      let y = clampPercent(rawY, 12, 88);
      let snappedVertical = false;
      let snappedHorizontal = false;
      if (snapEnabledRef.current) {
        if (Math.abs(x - 50) <= SNAP_THRESHOLD_PERCENT) {
          x = 50;
          snappedVertical = true;
        }
        if (Math.abs(y - 50) <= SNAP_THRESHOLD_PERCENT) {
          y = 50;
          snappedHorizontal = true;
        }
      }
      setSnapGuides({ vertical: snappedVertical, horizontal: snappedHorizontal });
      return { x, y };
    };

    const onMove = (ev: PointerEvent) => {
      if (!activePointersRef.current.has(ev.pointerId)) return;
      activePointersRef.current.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });

      const rect = canvasEl.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;

      if (session.mode === 'single' && activePointersRef.current.size >= 2) {
        initPinchPhase();
      }

      if (session.mode === 'pinch' && session.pinchIds && session.pinchStartTransform) {
        const p1 = activePointersRef.current.get(session.pinchIds[0]);
        const p2 = activePointersRef.current.get(session.pinchIds[1]);
        if (!p1 || !p2) return;

        const dist = Math.max(12, Math.hypot(p2.x - p1.x, p2.y - p1.y));
        const angle = Math.atan2(p2.y - p1.y, p2.x - p1.x) * (180 / Math.PI);
        const midX = (p1.x + p2.x) / 2;
        const midY = (p1.y + p2.y) / 2;

        const nextScale = clampScale(
          session.pinchStartTransform.scale * (dist / (session.startDist || 1))
        );
        const nextRotation = normalizeAngle(
          session.pinchStartTransform.rotation + (angle - (session.startAngle || 0))
        );
        const dxPct = ((midX - (session.startMidX || midX)) / rect.width) * 100;
        const dyPct = ((midY - (session.startMidY || midY)) / rect.height) * 100;
        const { x, y } = applySnaps(
          session.pinchStartTransform.x + dxPct,
          session.pinchStartTransform.y + dyPct
        );

        const next = { x, y, scale: nextScale, rotation: nextRotation };
        session.latestTransform = next;
        applyTargetTransform(target, next);
        return;
      }

      if (session.mode === 'single' && ev.pointerId === session.singlePointerId) {
        if (
          Math.hypot(
            ev.clientX - (session.singleStartClientX ?? ev.clientX),
            ev.clientY - (session.singleStartClientY ?? ev.clientY)
          ) > 4
        ) {
          didGestureMoveRef.current = true;
        }

        const ptrPctX = ((ev.clientX - rect.left) / rect.width) * 100;
        const ptrPctY = ((ev.clientY - rect.top) / rect.height) * 100;
        session.lastPointerY = ptrPctY;
        setIsOverTrash(ptrPctY > 85);

        const { x, y } = applySnaps(
          ptrPctX + (session.grabOffsetX ?? 0),
          ptrPctY + (session.grabOffsetY ?? 0)
        );
        const next = {
          ...session.latestTransform,
          x,
          y,
        };
        session.latestTransform = next;
        applyTargetTransform(target, next);
      }
    };

    const cleanup = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
    session.cleanup = cleanup;

    const onUp = (ev: PointerEvent) => {
      activePointersRef.current.delete(ev.pointerId);

      // If lifting 1 finger out of a 2-finger pinch, transition smoothly to 1-finger drag
      if (session.mode === 'pinch' && activePointersRef.current.size === 1) {
        const remaining = Array.from(activePointersRef.current.entries())[0];
        if (remaining) {
          const [remId, remPt] = remaining;
          initSinglePhase(remId, remPt.x, remPt.y);
          return;
        }
      }

      if (activePointersRef.current.size > 0) return;

      cleanup();
      gestureSessionRef.current = null;

      const rect = canvasEl.getBoundingClientRect();
      const rawPtrY =
        rect.height > 0 ? ((ev.clientY - rect.top) / rect.height) * 100 : (session.lastPointerY ?? 50);

      if (session.mode === 'single' && didGestureMoveRef.current && rawPtrY > 85) {
        if (target.type === 'sticker') {
          const nextStickers = latestSnapshotRef.current.stickers.filter(st => st.id !== target.id);
          setStickers(nextStickers);
          setSelectedTarget(null);
          pushHistory({ stickers: nextStickers });
        } else if (target.type === 'text') {
          setIsTextVisible(false);
          setIsEditingText(false);
          setStoryText('');
          setSelectedTarget(null);
          pushHistory({ isTextVisible: false, storyText: '' });
        } else if (target.type === 'music') {
          setSelectedMusic(undefined);
          setSelectedTarget(null);
          pushHistory({ selectedMusic: undefined });
        }
      } else {
        const init = session.initialTransform;
        const fin = session.latestTransform;
        const changed =
          init.x !== fin.x ||
          init.y !== fin.y ||
          init.scale !== fin.scale ||
          init.rotation !== fin.rotation;

        if (changed) {
          if (target.type === 'sticker') {
            const nextStickers = latestSnapshotRef.current.stickers.map(st =>
              st.id === target.id
                ? { ...st, x: fin.x, y: fin.y, scale: fin.scale, rotation: fin.rotation }
                : st
            );
            pushHistory({ stickers: nextStickers });
          } else if (target.type === 'text') {
            pushHistory({
              textPosition: { x: fin.x, y: fin.y },
              textScale: fin.scale,
              textRotation: fin.rotation,
            });
          } else if (target.type === 'music' && latestSnapshotRef.current.selectedMusic) {
            pushHistory({
              selectedMusic: {
                ...latestSnapshotRef.current.selectedMusic,
                x: fin.x,
                y: fin.y,
                scale: fin.scale,
                rotation: fin.rotation,
              },
            });
          }
        }
      }

      setDraggingItemId(null);
      setIsOverTrash(false);
      setSnapGuides({ horizontal: false, vertical: false });
      setTimeout(() => {
        didGestureMoveRef.current = false;
      }, 60);
    };

    gestureSessionRef.current = session;
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  };

  const startCanvasItemDrag = (
    e: React.PointerEvent,
    itemType: 'sticker' | 'music' | 'text',
    stickerId?: string
  ) => {
    if (itemType === 'text' && isEditingText) return;
    e.preventDefault();
    e.stopPropagation();

    activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    const target: Exclude<SelectedTarget, null> =
      itemType === 'sticker' && stickerId
        ? { type: 'sticker', id: stickerId }
        : itemType === 'text'
          ? { type: 'text' }
          : { type: 'music' };

    if (!gestureSessionRef.current) {
      didGestureMoveRef.current = false;
      const mode = activePointersRef.current.size >= 2 ? 'pinch' : 'single';
      startGestureSession(target, mode, { id: e.pointerId, x: e.clientX, y: e.clientY });
    } else if (activePointersRef.current.size >= 2) {
      // Second finger landed directly on an item while another finger was already down
      const prevSession = gestureSessionRef.current;
      prevSession.cleanup?.();
      gestureSessionRef.current = null;
      startGestureSession(prevSession.target, 'pinch');
    }
  };

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isEditingText || activeTool) return;
    activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (activePointersRef.current.size >= 2) {
      const target = gestureSessionRef.current?.target ?? selectedTarget;
      if (!target) return;
      e.preventDefault();
      if (gestureSessionRef.current) {
        gestureSessionRef.current.cleanup?.();
        gestureSessionRef.current = null;
      }
      startGestureSession(target, 'pinch');
      return;
    }

    // Track single stray canvas finger only so a 2nd finger can trigger two-finger pinch/rotate
    const pointerId = e.pointerId;
    const clearStrayPointer = (ev: PointerEvent) => {
      if (ev.pointerId !== pointerId) return;
      window.removeEventListener('pointermove', moveStrayPointer);
      window.removeEventListener('pointerup', clearStrayPointer);
      window.removeEventListener('pointercancel', clearStrayPointer);
      if (!gestureSessionRef.current) {
        activePointersRef.current.delete(pointerId);
      }
    };
    const moveStrayPointer = (ev: PointerEvent) => {
      if (ev.pointerId === pointerId && activePointersRef.current.has(pointerId)) {
        activePointersRef.current.set(pointerId, { x: ev.clientX, y: ev.clientY });
      }
    };
    window.addEventListener('pointermove', moveStrayPointer);
    window.addEventListener('pointerup', clearStrayPointer);
    window.addEventListener('pointercancel', clearStrayPointer);
  };

  // Corner handle to smoothly rotate and scale text, stickers, icons, emojis, or music in one gesture
  const startRotateResizeDrag = (
    e: React.PointerEvent,
    target: { type: 'text' } | { type: 'sticker'; id: string } | { type: 'music' },
    centerPercent: { x: number; y: number },
    initialScale: number,
    initialRotation: number
  ) => {
    e.preventDefault();
    e.stopPropagation();
    const canvasEl = canvasRef.current;
    if (!canvasEl) return;

    const rect = canvasEl.getBoundingClientRect();
    const cx = rect.left + (centerPercent.x / 100) * rect.width;
    const cy = rect.top + (centerPercent.y / 100) * rect.height;

    const startDist = Math.max(16, Math.hypot(e.clientX - cx, e.clientY - cy));
    const startAngle = Math.atan2(e.clientY - cy, e.clientX - cx) * (180 / Math.PI);
    let latestScale = initialScale;
    let latestRot = initialRotation;

    const onMove = (ev: PointerEvent) => {
      const dist = Math.max(16, Math.hypot(ev.clientX - cx, ev.clientY - cy));
      const angle = Math.atan2(ev.clientY - cy, ev.clientX - cx) * (180 / Math.PI);
      const nextScale = clampScale(initialScale * (dist / startDist));
      const nextRotation = normalizeAngle(initialRotation + (angle - startAngle));
      latestScale = nextScale;
      latestRot = nextRotation;

      if (target.type === 'text') {
        setTextScale(nextScale);
        setTextRotation(nextRotation);
      } else if (target.type === 'sticker') {
        setStickers(prev =>
          prev.map(st =>
            st.id === target.id
              ? { ...st, scale: nextScale, rotation: nextRotation }
              : st
          )
        );
      } else if (target.type === 'music') {
        setSelectedMusic(prev =>
          prev ? { ...prev, scale: nextScale, rotation: nextRotation } : prev
        );
      }
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      if (latestScale !== initialScale || latestRot !== initialRotation) {
        if (target.type === 'text') {
          pushHistory({ textScale: latestScale, textRotation: latestRot });
        } else if (target.type === 'sticker') {
          const nextStickers = latestSnapshotRef.current.stickers.map(st =>
            st.id === target.id
              ? { ...st, scale: latestScale, rotation: latestRot }
              : st
          );
          pushHistory({ stickers: nextStickers });
        } else if (target.type === 'music' && latestSnapshotRef.current.selectedMusic) {
          pushHistory({
            selectedMusic: {
              ...latestSnapshotRef.current.selectedMusic,
              scale: latestScale,
              rotation: latestRot,
            },
          });
        }
      }
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  };

  const handleCanvasDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.dataTransfer.types.includes('Files')) {
      setIsFileDragOver(true);
    }
  };

  const handleCanvasDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsFileDragOver(false);
  };

  const handleCanvasDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsFileDragOver(false);

    const droppedFile = e.dataTransfer.files?.[0];
    if (droppedFile && droppedFile.type.startsWith('image/')) {
      void loadImageFile(droppedFile);
      return;
    }

    const payloadRaw = e.dataTransfer.getData('application/x-loopora-item');
    if (payloadRaw && canvasRef.current) {
      try {
        const parsed = JSON.parse(payloadRaw) as Omit<StorySticker, 'id' | 'x' | 'y' | 'scale' | 'rotation'>;
        const rect = canvasRef.current.getBoundingClientRect();
        const x = ((e.clientX - rect.left) / rect.width) * 100;
        const y = ((e.clientY - rect.top) / rect.height) * 100;
        addCanvasItem(parsed, x, y);
      } catch {
        // Ignore malformed drag data
      }
    }
  };

  const handleSelectMusicTrack = (title: string, artist: string) => {
    const nextMusic: StoryMusic = {
      title,
      artist,
      x: selectedMusic?.x ?? 50,
      y: selectedMusic?.y ?? 78,
      scale: selectedMusic?.scale ?? 1,
      rotation: selectedMusic?.rotation ?? 0,
    };
    setSelectedMusic(nextMusic);
    pushHistory({ selectedMusic: nextMusic });
    setSelectedTarget({ type: 'music' });
    setActiveTool(null);
  };

  const handleTogglePreviewTrack = async (title: string) => {
    if (previewingTrack === title) {
      storyAudio.stop();
      setPreviewingTrack(null);
      return;
    }
    setPreviewingTrack(title);
    await storyAudio.play(title);
  };

  const resetCreatorState = () => {
    gestureSessionRef.current?.cleanup?.();
    gestureSessionRef.current = null;
    activePointersRef.current.clear();
    didGestureMoveRef.current = false;
    setDraggingItemId(null);
    setIsOverTrash(false);
    setNewStoryMedia('');
    setIsProcessingStoryMedia(false);
    setSelectedFilter('original');
    setIsTextVisible(false);
    setIsEditingText(false);
    setStoryText('');
    setTextPosition({ x: 50, y: 45 });
    setTextScale(1);
    setTextRotation(0);
    setStickers([]);
    setSelectedMusic(undefined);
    setStoryLinkUrl('');
    setStoryLinkLabel('');
    setPreviewingTrack(null);
    storyAudio.stop();
    setSelectedTarget(null);
    setDisplayDurationSec(5);
    setActiveTool(null);
    setSnapGuides({ horizontal: false, vertical: false });
    setHistoryState({ stack: [INITIAL_EDITOR_SNAPSHOT], index: 0 });
  };

  const handlePublishStory = () => {
    const trimmedText = storyText.trim();
    if (!newStoryMedia && !trimmedText && stickers.length === 0 && !selectedMusic) return;
    addStory(
      newStoryMedia || undefined,
      trimmedText || undefined,
      undefined,
      24,
      displayDurationSec,
      {
        filter: newStoryMedia ? selectedFilter : undefined,
        stickers,
        music: selectedMusic,
        linkUrl: storyLinkUrl.trim() || undefined,
        linkLabel: storyLinkLabel.trim() || undefined,
        textPosition: trimmedText ? textPosition : undefined,
        textScale: trimmedText ? textScale : undefined,
        textRotation: trimmedText ? textRotation : undefined,
      }
    );
    resetCreatorState();
    setIsAddStoryOpen(false);
  };

  const canPublish = Boolean(
    !isProcessingStoryMedia &&
    (newStoryMedia || storyText.trim() || stickers.length > 0 || selectedMusic || storyLinkUrl.trim())
  );

  const toggleSideTool = (tool: Exclude<OverlayTool, null>) => {
    setIsEditingText(false);
    setActiveTool(prev => (prev === tool ? null : tool));
  };

  const sideOverlayTools: { id: Exclude<OverlayTool, null>; label: string; icon: React.ElementType }[] = [
    { id: 'music', label: 'Music', icon: Music },
    { id: 'icons', label: 'Icons', icon: Sparkles },
    { id: 'stickers', label: 'Stickers', icon: Sticker },
    { id: 'emojis', label: 'Emojis', icon: Smile },
    { id: 'filters', label: 'Filters', icon: Sliders },
    { id: 'time', label: 'Post Time', icon: Clock },
    { id: 'link', label: 'Add Link', icon: Link2 },
  ];

  const activeSticker =
    selectedTarget?.type === 'sticker'
      ? stickers.find(s => s.id === selectedTarget.id) || null
      : null;

  const activeScale =
    selectedTarget?.type === 'text'
      ? textScale
      : activeSticker
        ? activeSticker.scale || 1
        : selectedTarget?.type === 'music' && selectedMusic
          ? selectedMusic.scale || 1
          : 1;

  const activeRotation =
    selectedTarget?.type === 'text'
      ? textRotation
      : activeSticker
        ? activeSticker.rotation || 0
        : selectedTarget?.type === 'music' && selectedMusic
          ? selectedMusic.rotation || 0
          : 0;

  const showTransformToolbar =
    !draggingItemId &&
    !isEditingText &&
    (selectedTarget?.type === 'text' ||
      (selectedTarget?.type === 'sticker' && !!activeSticker) ||
      (selectedTarget?.type === 'music' && !!selectedMusic));

  const getPopupTitle = (tool: Exclude<OverlayTool, null>) => {
    switch (tool) {
      case 'music':
        return 'Add Music';
      case 'emojis':
        return 'Add Emoji';
      case 'stickers':
        return 'Add Sticker';
      case 'icons':
        return 'Add Icon';
      case 'filters':
        return 'Image Filters';
      case 'time':
        return 'Post Time';
      case 'link':
        return 'Add Website Link';
    }
  };

  return (
    <div className="mb-4 sm:mb-6 w-full">
      {/* Horizontal Story Scroller */}
      <div className="flex items-center gap-3.5 sm:gap-4 overflow-x-auto pb-2 pt-1 scrollbar-none w-full">
        
        {/* Add My Story Button */}
        <div className="flex flex-col items-center gap-1.5 shrink-0">
          <button
            onClick={handleAddClick}
            className="relative w-16 h-16 rounded-full p-0.5 border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-emerald-500 transition-colors cursor-pointer group flex items-center justify-center bg-slate-100 dark:bg-slate-900"
            aria-label="Add to your story"
          >
            {currentUser?.avatar ? (
              <img
                src={currentUser.avatar}
                alt={currentUser.name}
                className="w-full h-full rounded-full object-cover group-hover:scale-105 transition-transform"
              />
            ) : (
              <UserIcon className="w-6 h-6 text-slate-400 group-hover:scale-105 transition-transform" />
            )}
            <div className="absolute -bottom-0.5 -right-0.5 w-6 h-6 rounded-full bg-emerald-500 text-white flex items-center justify-center border-2 border-white dark:border-slate-950 shadow-xs">
              <Plus className="w-3.5 h-3.5 stroke-[3]" />
            </div>
          </button>
          <span className="text-[11px] font-medium text-slate-700 dark:text-slate-300 truncate w-16 text-center">
            {currentUser ? 'Your Story' : 'New Story'}
          </span>
        </div>

        {/* Stories list from Database (strictly active within 24h) */}
        {(currentUser
          ? stories.filter(story =>
              story.user.id === currentUser.id ||
              followingIds.includes(story.user.id) ||
              allUsers.some(user =>
                user.id === story.user.id &&
                Array.isArray(user.followingIds) &&
                user.followingIds.includes(currentUser.id)
              )
            )
          : [])
          .map((story) => {
            const now = Date.now();
            const ttlMs = 24 * 60 * 60 * 1000;
            const activeSlides = story.slides.filter((slide) => {
              const idTs = Number(slide.id.split('_')[1]);
              const createdMs =
                typeof slide.createdAtMs === 'number' && slide.createdAtMs > 0
                  ? slide.createdAtMs
                  : Number.isFinite(idTs) && idTs > 0
                    ? idTs
                    : 0;
              const ttlDeadline = createdMs > 0 ? createdMs + ttlMs : 0;
              const expiresAt =
                typeof slide.expiresAtMs === 'number' && slide.expiresAtMs > 0
                  ? ttlDeadline > 0
                    ? Math.min(slide.expiresAtMs, ttlDeadline)
                    : slide.expiresAtMs
                  : ttlDeadline;
              return expiresAt > now;
            });
            return activeSlides.length > 0 ? { ...story, slides: activeSlides } : null;
          })
          .filter((story): story is UserStory => story !== null)
          .map((story) => {
            const isUnseen = currentUser
              ? story.seenBy
                ? !story.seenBy.includes(currentUser.id)
                : story.hasUnseen
              : story.hasUnseen;
            return (
              <div key={story.id} className="flex flex-col items-center gap-1.5 shrink-0">
                <button
                  onClick={() => handleOpenStory(story)}
                  className={`relative w-16 h-16 rounded-full p-0.5 transition-transform hover:scale-105 cursor-pointer ${
                    isUnseen
                      ? 'ring-[2.5px] ring-emerald-500 ring-offset-2 ring-offset-white dark:ring-offset-slate-950'
                      : 'ring-2 ring-slate-300 dark:ring-slate-600 ring-offset-2 ring-offset-white dark:ring-offset-slate-950'
                  }`}
                  aria-label={`View story by ${story.user.name}`}
                >
                  <UserAvatar
                    src={story.user.avatar}
                    name={story.user.name}
                    className="w-full h-full rounded-full object-cover"
                  />
                </button>
                <span className="text-[11px] font-medium text-slate-700 dark:text-slate-300 truncate w-16 text-center">
                  {story.user.name.split(' ')[0]}
                </span>
              </div>
            );
          })}
      </div>

      {/* Fullscreen Width & Height Drag-and-Drop Story Editor (Overlay Icons Only, Zero Input Fields) */}
      {isAddStoryOpen && (
        <div
          ref={canvasRef}
          onPointerDown={handleCanvasPointerDown}
          onClick={() => {
            if (didGestureMoveRef.current) return;
            setSelectedTarget(null);
            setIsEditingText(false);
          }}
          onDragOver={handleCanvasDragOver}
          onDragLeave={handleCanvasDragLeave}
          onDrop={handleCanvasDrop}
          style={{ touchAction: isEditingText ? 'auto' : 'none' }}
          className="fixed inset-0 z-50 w-screen h-[100dvh] bg-slate-950 overflow-hidden select-none"
        >
          {/* Hidden OS File Picker Trigger */}
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleFileChange}
            className="hidden"
          />

          {/* Neutral Dark Canvas OR Added Image with Filter (No Background Colors) */}
          {newStoryMedia ? (
            <img
              src={newStoryMedia}
              alt="Story canvas"
              draggable={false}
              className={`absolute inset-0 w-full h-full object-cover transition-all duration-200 pointer-events-none ${getFilterClass(selectedFilter)}`}
            />
          ) : (
            <div className="absolute inset-0 bg-slate-950 pointer-events-none" />
          )}

          {/* Subtle Top/Bottom Edge Scrims for Overlay Legibility */}
          <div className="absolute inset-0 bg-gradient-to-b from-black/50 via-transparent to-black/60 pointer-events-none" />

          {/* Center Tap / Drag-and-Drop Prompt when no image or overlays yet */}
          {!newStoryMedia && !isTextVisible && stickers.length === 0 && !selectedMusic && (
            <div className="absolute inset-0 z-10 flex items-center justify-center pl-5 pr-20 sm:px-24 py-24 pointer-events-none">
              <button
                type="button"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation();
                  fileInputRef.current?.click();
                }}
                className="pointer-events-auto max-w-[220px] sm:max-w-xs flex flex-col items-center justify-center gap-2 p-4 rounded-3xl text-center cursor-pointer group"
              >
                <div className="w-11 h-11 flex items-center justify-center text-white drop-shadow-[0_2px_8px_rgba(0,0,0,0.85)] transition-transform group-hover:scale-110">
                  <Upload className="w-6 h-6" />
                </div>
                <span className="text-xs sm:text-sm font-semibold text-white drop-shadow-sm leading-snug">
                  Tap or drop an image
                </span>
                <span className="text-[11px] text-white/70 drop-shadow-xs leading-snug">
                  Add text, music, stickers, emojis, or filters from the side menu
                </span>
              </button>
            </div>
          )}

          {/* File Drag-Over Indicator */}
          {isFileDragOver && (
            <div className="absolute inset-0 z-40 bg-emerald-950/80 backdrop-blur-sm flex flex-col items-center justify-center gap-2 pointer-events-none">
              <Upload className="w-10 h-10 text-emerald-300" />
              <span className="text-sm font-semibold text-white">Drop image onto story</span>
            </div>
          )}

          {/* Story image processing indicator */}
          {isProcessingStoryMedia && (
            <div className="absolute inset-0 z-40 bg-black/70 backdrop-blur-xs flex flex-col items-center justify-center gap-2.5 pointer-events-auto">
              <Loader2 className="w-8 h-8 text-emerald-400 animate-spin" />
              <span className="text-xs sm:text-sm font-semibold text-white">
                Preparing image...
              </span>
            </div>
          )}

          {/* Center Horizontal & Vertical Alignment Snap Guide Lines */}
          {snapEnabled && draggingItemId && snapGuides.vertical && (
            <div
              aria-hidden="true"
              className="absolute inset-y-0 left-1/2 -translate-x-1/2 w-[1.5px] bg-emerald-400/90 shadow-[0_0_8px_rgba(52,211,153,0.85)] z-[25] pointer-events-none"
            />
          )}
          {snapEnabled && draggingItemId && snapGuides.horizontal && (
            <div
              aria-hidden="true"
              className="absolute inset-x-0 top-1/2 -translate-y-1/2 h-[1.5px] bg-emerald-400/90 shadow-[0_0_8px_rgba(52,211,153,0.85)] z-[25] pointer-events-none"
            />
          )}

          {/* Top Overlay Controls with Generous Top Spacing */}
          <div
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => e.stopPropagation()}
            className="absolute top-0 inset-x-0 z-30 pt-8 sm:pt-10 px-4 sm:px-6 pb-3 flex items-center justify-between gap-2 pointer-events-none"
          >
            <div className="pointer-events-auto flex items-center gap-1 sm:gap-1.5">
              <button
                type="button"
                onClick={closeAddStory}
                className="min-w-[38px] min-h-[38px] sm:min-w-[44px] sm:min-h-[44px] rounded-full text-white hover:text-white/80 drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)] flex items-center justify-center cursor-pointer transition-transform active:scale-95"
                aria-label="Close story creator"
              >
                <X className="w-5 h-5 sm:w-6 sm:h-6" />
              </button>

              <button
                type="button"
                onClick={handleUndo}
                disabled={!canUndo}
                className="min-w-[38px] min-h-[38px] sm:min-w-[44px] sm:min-h-[44px] rounded-full text-white hover:text-white/80 disabled:opacity-35 drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)] flex items-center justify-center cursor-pointer disabled:cursor-not-allowed transition-transform active:scale-95"
                aria-label="Undo"
                title="Undo"
              >
                <Undo2 className="w-4 h-4 sm:w-5 sm:h-5" />
              </button>

              <button
                type="button"
                onClick={handleRedo}
                disabled={!canRedo}
                className="min-w-[38px] min-h-[38px] sm:min-w-[44px] sm:min-h-[44px] rounded-full text-white hover:text-white/80 disabled:opacity-35 drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)] flex items-center justify-center cursor-pointer disabled:cursor-not-allowed transition-transform active:scale-95"
                aria-label="Redo"
                title="Redo"
              >
                <Redo2 className="w-4 h-4 sm:w-5 sm:h-5" />
              </button>

              <button
                type="button"
                onClick={() => setSnapEnabled(prev => !prev)}
                aria-pressed={snapEnabled}
                className={`min-h-[38px] sm:min-h-[44px] px-2 sm:px-2.5 rounded-full text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)] ${
                  snapEnabled
                    ? 'text-emerald-400 hover:text-emerald-300'
                    : 'text-white/65 hover:text-white'
                }`}
                aria-label={snapEnabled ? 'Disable center alignment snaps' : 'Enable center alignment snaps'}
                title={snapEnabled ? 'Center alignment snaps on' : 'Center alignment snaps off'}
              >
                <Magnet className="w-4 h-4" />
                <span className="hidden sm:inline">Snap</span>
              </button>
            </div>

            <div className="pointer-events-auto flex items-center gap-1.5 sm:gap-2">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="min-h-[38px] sm:min-h-[44px] px-2 sm:px-3 py-1.5 rounded-full text-white hover:text-emerald-300 text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)]"
                aria-label={newStoryMedia ? 'Change image' : 'Add image'}
              >
                <ImageIcon className="w-4 h-4 text-emerald-400" />
                <span className="hidden sm:inline">{newStoryMedia ? 'Change Image' : 'Add Image'}</span>
                <span className="sm:hidden">{newStoryMedia ? 'Change' : 'Image'}</span>
              </button>

              {newStoryMedia && (
                <button
                  type="button"
                  onClick={() => {
                    setNewStoryMedia('');
                    setSelectedFilter('original');
                    pushHistory({ newStoryMedia: '', selectedFilter: 'original' });
                  }}
                  className="min-w-[38px] min-h-[38px] sm:min-w-[44px] sm:min-h-[44px] rounded-full text-white hover:text-rose-400 drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)] flex items-center justify-center cursor-pointer transition-colors"
                  aria-label="Remove image"
                  title="Remove image"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>

          {/* Right-Side Floating Overlay Icons */}
          <div
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => e.stopPropagation()}
            className="absolute right-3 sm:right-5 top-1/2 -translate-y-1/2 z-30 flex flex-col gap-2.5"
          >
            <button
              type="button"
              onClick={handleOpenTextOverlay}
              className={`relative w-12 h-12 sm:w-13 sm:h-13 flex flex-col items-center justify-center gap-1 cursor-pointer transition-transform drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)] ${
                isEditingText || selectedTarget?.type === 'text'
                  ? 'text-emerald-400 scale-110'
                  : 'text-white hover:scale-105'
              }`}
              aria-label="Add text"
              title="Text"
            >
              <Type className="w-5 h-5" />
              <span className="text-[10px] font-semibold leading-none tracking-tight">Text</span>
              {isTextVisible && storyText.trim() && !isEditingText && selectedTarget?.type !== 'text' && (
                <span className="absolute top-1.5 right-2 w-1.5 h-1.5 rounded-full bg-emerald-400" />
              )}
            </button>

            {sideOverlayTools.map((tool) => {
              const Icon = tool.icon;
              const isOpen = activeTool === tool.id;
              const hasActive =
                (tool.id === 'music' && !!selectedMusic) ||
                (tool.id === 'filters' && selectedFilter !== 'original') ||
                (tool.id === 'link' && !!storyLinkUrl.trim());
              return (
                <button
                  key={tool.id}
                  type="button"
                  onClick={() => toggleSideTool(tool.id)}
                  className={`relative w-12 h-12 sm:w-13 sm:h-13 flex flex-col items-center justify-center gap-1 cursor-pointer transition-transform drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)] ${
                    isOpen
                      ? 'text-emerald-400 scale-110'
                      : 'text-white hover:scale-105'
                  }`}
                  aria-label={tool.label}
                  title={tool.label}
                >
                  <Icon className="w-5 h-5" />
                  <span className="text-[10px] font-semibold leading-none tracking-tight">
                    {tool.label}
                  </span>
                  {hasActive && !isOpen && (
                    <span className="absolute top-1.5 right-2 w-1.5 h-1.5 rounded-full bg-emerald-400" />
                  )}
                </button>
              );
            })}
          </div>

          {/* Draggable / Rotatable / Resizable Canvas Text Overlay (No <input>/<textarea>) */}
          {isTextVisible && (
            <div
              onPointerDown={(e) => {
                if (!isEditingText) {
                  startCanvasItemDrag(e, 'text');
                }
              }}
              onClick={(e) => {
                e.stopPropagation();
                if (didGestureMoveRef.current) return;
                if (selectedTarget?.type === 'text' && !isEditingText) {
                  setIsEditingText(true);
                } else {
                  setSelectedTarget({ type: 'text' });
                }
              }}
              style={{
                left: `${textPosition.x}%`,
                top: `${textPosition.y}%`,
                transform: `translate(-50%, -50%) scale(${textScale}) rotate(${textRotation}deg)`,
                touchAction: isEditingText ? 'auto' : 'none'
              }}
              className={`absolute z-20 max-w-[78vw] sm:max-w-lg min-w-[120px] px-4 py-2.5 rounded-2xl transition-shadow ${
                isEditingText
                  ? 'ring-2 ring-emerald-400 bg-black/55 backdrop-blur-md cursor-text select-text'
                  : selectedTarget?.type === 'text' || draggingItemId === 'story-text'
                    ? 'ring-2 ring-emerald-400 bg-black/35 cursor-grab active:cursor-grabbing select-none'
                    : 'hover:ring-1 hover:ring-white/40 cursor-grab active:cursor-grabbing select-none'
              }`}
            >
              {isEditingText ? (
                <div
                  ref={textEditableRef}
                  role="textbox"
                  aria-label="Story text overlay"
                  contentEditable
                  suppressContentEditableWarning
                  data-no-sheet-drag="true"
                  onPointerDown={(e) => e.stopPropagation()}
                  onInput={(e) => setStoryText(e.currentTarget.textContent || '')}
                  onBlur={(e) => {
                    const nextVal = e.currentTarget.textContent || '';
                    setStoryText(nextVal);
                    setIsEditingText(false);
                    if (!nextVal.trim()) {
                      setIsTextVisible(false);
                      setSelectedTarget(null);
                      pushHistory({ isTextVisible: false, storyText: '' });
                    } else {
                      pushHistory({ isTextVisible: true, storyText: nextVal });
                    }
                  }}
                  className="min-w-[100px] min-h-[32px] text-center text-white text-xl sm:text-2xl font-bold leading-snug focus:outline-hidden whitespace-pre-wrap break-words drop-shadow-md"
                />
              ) : (
                <p className="text-center text-white text-xl sm:text-2xl font-bold leading-snug whitespace-pre-wrap break-words drop-shadow-md">
                  {storyText || 'Tap to type...'}
                </p>
              )}

              {selectedTarget?.type === 'text' && !isEditingText && !draggingItemId && (
                <button
                  type="button"
                  onPointerDown={(e) =>
                    startRotateResizeDrag(e, { type: 'text' }, textPosition, textScale, textRotation)
                  }
                  onClick={(e) => e.stopPropagation()}
                  className="absolute -bottom-3.5 -right-3.5 w-8 h-8 rounded-full bg-emerald-500 hover:bg-emerald-400 text-white border-2 border-white shadow-lg flex items-center justify-center cursor-nwse-resize"
                  style={{ touchAction: 'none' }}
                  aria-label="Drag to rotate and enlarge text"
                  title="Drag to rotate & enlarge"
                >
                  <RotateCw className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          )}

          {/* Draggable / Rotatable / Resizable Canvas Items (Stickers, Icons, Emojis) */}
          {stickers.map((sticker) => {
            const isSelected = selectedTarget?.type === 'sticker' && selectedTarget.id === sticker.id;
            const isBeingDragged = draggingItemId === sticker.id;
            return (
              <div
                key={sticker.id}
                onPointerDown={(e) => startCanvasItemDrag(e, 'sticker', sticker.id)}
                onClick={(e) => {
                  e.stopPropagation();
                  if (didGestureMoveRef.current) return;
                  setIsEditingText(false);
                  setSelectedTarget({ type: 'sticker', id: sticker.id });
                }}
                style={{
                  left: `${sticker.x}%`,
                  top: `${sticker.y}%`,
                  transform: `translate(-50%, -50%) scale(${sticker.scale || 1}) rotate(${sticker.rotation || 0}deg)`,
                  touchAction: 'none'
                }}
                className={`absolute z-20 cursor-grab active:cursor-grabbing select-none rounded-2xl p-1.5 transition-shadow ${
                  isSelected || isBeingDragged
                    ? 'ring-2 ring-emerald-400 bg-black/30'
                    : 'hover:ring-1 hover:ring-white/40'
                }`}
              >
                {renderCanvasStickerItem(sticker)}

                {isSelected && !draggingItemId && (
                  <button
                    type="button"
                    onPointerDown={(e) =>
                      startRotateResizeDrag(
                        e,
                        { type: 'sticker', id: sticker.id },
                        { x: sticker.x, y: sticker.y },
                        sticker.scale || 1,
                        sticker.rotation || 0
                      )
                    }
                    onClick={(e) => e.stopPropagation()}
                    className="absolute -bottom-3 -right-3 w-8 h-8 rounded-full bg-emerald-500 hover:bg-emerald-400 text-white border-2 border-white shadow-lg flex items-center justify-center cursor-nwse-resize"
                    style={{ touchAction: 'none' }}
                    aria-label="Drag to rotate and enlarge item"
                    title="Drag to rotate & enlarge"
                  >
                    <RotateCw className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            );
          })}

          {/* Draggable / Rotatable / Resizable Music Overlay Badge */}
          {selectedMusic && (
            <div
              onPointerDown={(e) => startCanvasItemDrag(e, 'music')}
              onClick={(e) => {
                e.stopPropagation();
                if (didGestureMoveRef.current) return;
                setIsEditingText(false);
                setSelectedTarget({ type: 'music' });
              }}
              style={{
                left: `${selectedMusic.x ?? 50}%`,
                top: `${selectedMusic.y ?? 78}%`,
                transform: `translate(-50%, -50%) scale(${selectedMusic.scale || 1}) rotate(${selectedMusic.rotation || 0}deg)`,
                touchAction: 'none'
              }}
              className={`absolute z-20 max-w-[82%] px-3.5 py-2 rounded-2xl bg-black/60 backdrop-blur-md border border-white/20 text-white flex items-center gap-2.5 cursor-grab active:cursor-grabbing shadow-xl ${
                draggingItemId === 'music-badge' || selectedTarget?.type === 'music'
                  ? 'ring-2 ring-emerald-400'
                  : ''
              }`}
            >
              <span className="w-7 h-7 rounded-xl bg-emerald-500 text-white flex items-center justify-center shrink-0">
                <Music className="w-4 h-4" />
              </span>
              <div className="min-w-0 text-left">
                <div className="text-xs font-semibold leading-tight truncate">
                  {selectedMusic.title}
                </div>
                <div className="text-[10px] text-white/75 leading-tight truncate">
                  {selectedMusic.artist}
                </div>
              </div>

              {selectedTarget?.type === 'music' && !draggingItemId && (
                <button
                  type="button"
                  onPointerDown={(e) =>
                    startRotateResizeDrag(
                      e,
                      { type: 'music' },
                      { x: selectedMusic.x ?? 50, y: selectedMusic.y ?? 78 },
                      selectedMusic.scale || 1,
                      selectedMusic.rotation || 0
                    )
                  }
                  onClick={(e) => e.stopPropagation()}
                  className="absolute -bottom-3 -right-3 w-8 h-8 rounded-full bg-emerald-500 hover:bg-emerald-400 text-white border-2 border-white shadow-lg flex items-center justify-center cursor-nwse-resize"
                  style={{ touchAction: 'none' }}
                  aria-label="Drag to rotate and enlarge music badge"
                  title="Drag to rotate & enlarge"
                >
                  <RotateCw className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          )}

          {/* Selected Item Floating Overlay Controls (Enlarge / Shrink / Rotate / Edit / Delete) */}
          {showTransformToolbar && (
            <div
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => e.stopPropagation()}
              className="absolute top-24 sm:top-28 left-1/2 -translate-x-1/2 z-30 px-2.5 py-1.5 rounded-full bg-black/70 backdrop-blur-md border border-white/15 flex items-center gap-1 shadow-xl max-w-[94vw] overflow-x-auto scrollbar-none"
            >
              {selectedTarget && (
                <>
                  <button
                    type="button"
                    onClick={() => updateSelectedScale(-0.15)}
                    className="min-w-[34px] min-h-[34px] rounded-full bg-white/15 hover:bg-white/25 text-white text-sm font-bold cursor-pointer shrink-0"
                    aria-label="Shrink item"
                    title="Shrink"
                  >
                    −
                  </button>
                  <span className="text-[11px] font-mono tabular-nums text-white/85 px-1 shrink-0">
                    {activeScale.toFixed(1)}×
                  </span>
                  <button
                    type="button"
                    onClick={() => updateSelectedScale(0.15)}
                    className="min-w-[34px] min-h-[34px] rounded-full bg-white/15 hover:bg-white/25 text-white text-sm font-bold cursor-pointer shrink-0"
                    aria-label="Enlarge item"
                    title="Enlarge"
                  >
                    +
                  </button>

                  <div className="w-px h-5 bg-white/20 mx-0.5 shrink-0" />

                  <button
                    type="button"
                    onClick={() => updateSelectedRotation(-15)}
                    className="min-w-[34px] min-h-[34px] rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer shrink-0"
                    aria-label="Rotate left"
                    title="Rotate left 15°"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={resetSelectedRotation}
                    className="px-1.5 min-h-[30px] rounded-full hover:bg-white/15 text-[11px] font-mono tabular-nums text-white/85 cursor-pointer shrink-0"
                    title="Reset rotation to 0°"
                  >
                    {activeRotation}°
                  </button>
                  <button
                    type="button"
                    onClick={() => updateSelectedRotation(15)}
                    className="min-w-[34px] min-h-[34px] rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer shrink-0"
                    aria-label="Rotate right"
                    title="Rotate right 15°"
                  >
                    <RotateCw className="w-3.5 h-3.5" />
                  </button>
                </>
              )}

              {selectedTarget?.type === 'text' && (
                <>
                  <div className="w-px h-5 bg-white/20 mx-0.5 shrink-0" />
                  <button
                    type="button"
                    onClick={() => setIsEditingText(true)}
                    className="px-2.5 min-h-[34px] rounded-full bg-white/15 hover:bg-white/25 text-white text-xs font-semibold flex items-center gap-1 cursor-pointer shrink-0"
                    aria-label="Edit text"
                  >
                    <Type className="w-3.5 h-3.5" />
                    <span>Edit</span>
                  </button>
                </>
              )}

              <button
                type="button"
                onClick={removeSelectedItem}
                className="min-w-[34px] min-h-[34px] rounded-full bg-rose-500/80 hover:bg-rose-500 text-white flex items-center justify-center cursor-pointer shrink-0 ml-0.5"
                aria-label="Remove item"
                title="Remove"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Drag-to-Trash Drop Zone */}
          {draggingItemId && (
            <div
              className={`absolute bottom-24 left-1/2 -translate-x-1/2 z-40 px-4 py-2 rounded-full text-xs font-semibold flex items-center gap-1.5 transition-all pointer-events-none ${
                isOverTrash
                  ? 'bg-rose-600 text-white scale-110 shadow-xl'
                  : 'bg-black/75 text-white/90 border border-white/20 backdrop-blur-md'
              }`}
            >
              <Trash2 className="w-4 h-4" />
              <span>{isOverTrash ? 'Release to remove' : 'Drag here to remove'}</span>
            </div>
          )}

          {/* Bottom Post Action Bar (No Background Color Swatches) */}
          <div
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => e.stopPropagation()}
            className="absolute bottom-0 inset-x-0 z-30 p-4 pb-sheet sm:px-6 sm:pb-6 flex items-center justify-end pointer-events-none"
          >
            <button
              type="button"
              onClick={handlePublishStory}
              disabled={!canPublish || isProcessingStoryMedia}
              className="pointer-events-auto min-h-[46px] px-5 py-2.5 rounded-full bg-emerald-500 hover:bg-emerald-400 disabled:opacity-45 text-white text-xs sm:text-sm font-semibold flex items-center gap-2 cursor-pointer transition-all shadow-xl shrink-0"
            >
              <span>{isProcessingStoryMedia ? 'Checking...' : 'Post Story'}</span>
              <Send className="w-4 h-4" />
            </button>
          </div>

          {/* Bottom Popup Sheet (Styled Like CreatePostBox Modal) */}
          {activeTool && (
            <div
              {...backdropProps}
              onClick={(e) => {
                e.stopPropagation();
                setActiveTool(null);
              }}
              className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/60 backdrop-blur-xs animate-in fade-in"
            >
              <div
                {...sheetProps}
                onClick={(e) => e.stopPropagation()}
                className="w-full sm:max-w-xl max-h-[75dvh] overflow-y-auto bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-t-3xl sm:rounded-3xl p-4 sm:p-5 pb-sheet shadow-2xl space-y-4"
              >
                <div
                  {...handleProps}
                  className="flex items-center justify-center py-1 sm:hidden cursor-grab active:cursor-grabbing"
                >
                  <div className="w-11 h-1.5 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto" />
                </div>

                <div className="flex items-center justify-between gap-3 pb-2 border-b border-slate-100 dark:border-slate-800">
                  <h3 className="text-sm sm:text-base font-semibold text-slate-900 dark:text-white">
                    {getPopupTitle(activeTool)}
                  </h3>
                  <div className="flex items-center gap-2">
                    {activeTool === 'music' && selectedMusic && (
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedMusic(undefined);
                          pushHistory({ selectedMusic: undefined });
                          storyAudio.stop();
                          setPreviewingTrack(null);
                        }}
                        className="text-xs font-semibold text-rose-500 hover:text-rose-600 cursor-pointer px-2 py-1"
                      >
                        Remove Track
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setActiveTool(null)}
                      className="min-w-[36px] min-h-[36px] rounded-full flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer transition-colors"
                      aria-label="Close popup"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {activeTool === 'link' && (
                  <div className="space-y-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5">Website URL</label>
                      <input
                        type="url"
                        value={storyLinkUrl}
                        onChange={(e) => setStoryLinkUrl(e.target.value)}
                        placeholder="https://example.com"
                        className="w-full min-h-[46px] px-4 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-emerald-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5">Button text (optional)</label>
                      <input
                        type="text"
                        value={storyLinkLabel}
                        onChange={(e) => setStoryLinkLabel(e.target.value)}
                        placeholder="Visit website"
                        maxLength={40}
                        className="w-full min-h-[46px] px-4 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-emerald-500"
                      />
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">A clickable link button will appear on your published story.</p>
                    <div className="flex justify-end gap-2">
                      <button type="button" onClick={() => { setStoryLinkUrl(''); setStoryLinkLabel(''); setActiveTool(null); }} className="px-4 py-2 rounded-full text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800">Remove link</button>
                      <button type="button" onClick={() => {
                        const raw = storyLinkUrl.trim();
                        if (!raw) { showToast('Enter a website URL'); return; }
                        try {
                          const parsed = new URL(raw);
                          if (!['http:', 'https:'].includes(parsed.protocol)) throw new Error('Unsupported protocol');
                          setStoryLinkUrl(parsed.href);
                          setActiveTool(null);
                        } catch { showToast('Enter a valid http or https website URL'); }
                      }} className="px-5 py-2 rounded-full bg-emerald-500 hover:bg-emerald-400 text-white text-xs font-semibold">Attach link</button>
                    </div>
                  </div>
                )}

                {activeTool === 'music' && (
                  <div className="space-y-2">
                    {MUSIC_TRACKS.map((track) => {
                      const isChosen =
                        selectedMusic?.title === track.title &&
                        selectedMusic?.artist === track.artist;
                      const isPreviewing = previewingTrack === track.title;
                      return (
                        <div
                          key={track.title}
                          className={`w-full px-3.5 py-2.5 rounded-2xl border flex items-center justify-between gap-3 transition-colors ${
                            isChosen
                              ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-500 text-emerald-900 dark:text-emerald-100'
                              : 'bg-slate-50 dark:bg-slate-800/60 hover:bg-slate-100 dark:hover:bg-slate-800 border-slate-200/80 dark:border-slate-700 text-slate-900 dark:text-white'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => handleSelectMusicTrack(track.title, track.artist)}
                            className="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer py-0.5"
                          >
                            <span
                              className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                                isChosen
                                  ? 'bg-emerald-500 text-white'
                                  : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200'
                              }`}
                            >
                              <Music className="w-4 h-4" />
                            </span>
                            <div className="min-w-0">
                              <div className="text-xs sm:text-sm font-semibold leading-tight truncate">
                                {track.title}
                              </div>
                              <div className="text-[11px] text-slate-500 dark:text-slate-400 leading-tight mt-0.5 truncate">
                                {track.artist}
                              </div>
                            </div>
                          </button>

                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                void handleTogglePreviewTrack(track.title);
                              }}
                              className={`w-8 h-8 rounded-full flex items-center justify-center cursor-pointer transition-colors ${
                                isPreviewing
                                  ? 'bg-emerald-600 text-white'
                                  : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:text-emerald-600'
                              }`}
                              aria-label={isPreviewing ? `Stop preview of ${track.title}` : `Preview ${track.title}`}
                              title={isPreviewing ? 'Stop preview' : 'Preview track'}
                            >
                              {isPreviewing ? (
                                <Pause className="w-3.5 h-3.5" />
                              ) : (
                                <Play className="w-3.5 h-3.5 ml-0.5" />
                              )}
                            </button>
                            {isChosen && <Check className="w-4 h-4 text-emerald-500 shrink-0" />}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {activeTool === 'emojis' && (
                  <div className="grid grid-cols-6 sm:grid-cols-8 gap-2">
                    {EMOJI_PALETTE.map((emoji) => (
                      <button
                        key={emoji}
                        type="button"
                        onClick={() => addCanvasItem({ kind: 'emoji', emoji })}
                        className="aspect-square rounded-2xl bg-slate-50 dark:bg-slate-800/70 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200/70 dark:border-slate-700 flex items-center justify-center text-2xl cursor-pointer transition-transform hover:scale-105 active:scale-95"
                      >
                        {emoji}
                      </button>
                    ))}
                  </div>
                )}

                {activeTool === 'stickers' && (
                  <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5">
                    {STICKER_BADGES.map((st) => (
                      <button
                        key={st.label}
                        type="button"
                        onClick={() =>
                          addCanvasItem({
                            kind: 'sticker',
                            emoji: st.label,
                            label: st.label,
                            bgColor: st.bgColor
                          })
                        }
                        className={`min-h-[46px] px-3 py-2.5 rounded-2xl text-xs font-extrabold tracking-wide uppercase cursor-pointer transition-transform hover:scale-[1.03] active:scale-95 shadow-sm border border-black/5 dark:border-white/10 ${st.bgColor}`}
                      >
                        {st.label}
                      </button>
                    ))}
                  </div>
                )}

                {activeTool === 'icons' && (
                  <div className="grid grid-cols-4 sm:grid-cols-6 gap-2.5">
                    {ICON_PRESETS.map((ic) => (
                      <button
                        key={ic.name}
                        type="button"
                        onClick={() =>
                          addCanvasItem({
                            kind: 'icon',
                            emoji: ic.name,
                            iconName: ic.name,
                            bgColor: ic.colorClass
                          })
                        }
                        className={`h-14 rounded-2xl hover:bg-slate-100 dark:hover:bg-slate-800/70 flex items-center justify-center cursor-pointer transition-transform hover:scale-110 active:scale-95 ${ic.pickerColorClass}`}
                        title={ic.name}
                        aria-label={`Add ${ic.name} icon`}
                      >
                        {renderStoryIcon(ic.name, 'w-7 h-7')}
                      </button>
                    ))}
                  </div>
                )}

                {activeTool === 'filters' && (
                  <div>
                    {newStoryMedia ? (
                      <div className="grid grid-cols-4 gap-2.5">
                        {FILTER_PRESETS.map((preset) => {
                          const active = selectedFilter === preset.id;
                          return (
                            <button
                              key={preset.id}
                              type="button"
                              onClick={() => {
                                setSelectedFilter(preset.id);
                                pushHistory({ selectedFilter: preset.id });
                                setActiveTool(null);
                              }}
                              className="flex flex-col items-center gap-1.5 cursor-pointer group"
                            >
                              <div
                                className={`w-full aspect-square rounded-2xl overflow-hidden border-2 transition-all ${
                                  active
                                    ? 'border-emerald-500 scale-[1.03]'
                                    : 'border-slate-200 dark:border-slate-700 opacity-85 group-hover:opacity-100'
                                }`}
                              >
                                <img
                                  src={newStoryMedia}
                                  alt={preset.label}
                                  className={`w-full h-full object-cover ${preset.className}`}
                                />
                              </div>
                              <span
                                className={`text-[11px] font-semibold ${
                                  active
                                    ? 'text-emerald-600 dark:text-emerald-400'
                                    : 'text-slate-600 dark:text-slate-300'
                                }`}
                              >
                                {preset.label}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="py-4 text-center space-y-3">
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          Add or drop an image onto the canvas to preview filters.
                        </p>
                        <button
                          type="button"
                          onClick={() => {
                            setActiveTool(null);
                            fileInputRef.current?.click();
                          }}
                          className="min-h-[42px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer inline-flex items-center gap-2"
                        >
                          <ImageIcon className="w-4 h-4" />
                          <span>Add Image</span>
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {activeTool === 'time' && (
                  <div className="space-y-3">
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Choose how long each slide displays while viewing (stories stay active for 24h).
                    </p>
                    <div className="grid grid-cols-4 gap-2">
                      {POST_TIME_OPTIONS.map((opt) => (
                        <button
                          key={opt.sec}
                          type="button"
                          onClick={() => {
                            setDisplayDurationSec(opt.sec);
                            pushHistory({ displayDurationSec: opt.sec });
                            setActiveTool(null);
                          }}
                          className={`min-h-[44px] rounded-2xl text-xs font-semibold transition-colors cursor-pointer ${
                            displayDurationSec === opt.sec
                              ? 'bg-emerald-600 text-white shadow-xs'
                              : 'bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-700'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export const GlobalStoryViewerModal: React.FC = () => {
  const {
    currentUser,
    isAuthenticated,
    openAuthModal,
    deleteStorySlide,
    activeStoryViewer,
    setActiveStoryViewer,
    sendMessageToUser,
    showToast,
    setSelectedTag,
    setActiveTab,
  } = useSocial();

  if (!activeStoryViewer) return null;

  const handleTagJump = (tag: string) => {
    setActiveStoryViewer(null);
    setSelectedTag(tag);
    setActiveTab('feed');
  };

  return (
    <StoryModal
      userStory={activeStoryViewer.userStory}
      initialIndex={activeStoryViewer.initialIndex}
      isOwner={!!currentUser && currentUser.id === activeStoryViewer.userStory.user.id}
      onDeleteSlide={(slideId) => deleteStorySlide(activeStoryViewer.userStory.id, slideId)}
      onTagClick={handleTagJump}
      onClose={() => setActiveStoryViewer(null)}
      onReply={async (text, slide) => {
        if (!isAuthenticated || !currentUser) {
          openAuthModal('signin');
          showToast('Please sign in or create an account to reply');
          return;
        }
        const recipient = activeStoryViewer.userStory.user;
        const storyRef: StoryReplyReference = {
          storyId: activeStoryViewer.userStory.id,
          slideId: slide.id,
          authorId: recipient.id,
          authorName: recipient.name,
          authorHandle: recipient.handle,
          authorAvatar: recipient.avatar,
          mediaUrl: slide.mediaUrl,
          filter: slide.filter,
          text: slide.text,
          caption: slide.caption,
          bgColor: slide.bgColor,
          timestamp: slide.timestamp,
          expiresAtMs: slide.expiresAtMs,
        };
        await sendMessageToUser(recipient, text.trim(), { storyRef });
        showToast(`Reply sent to ${recipient.name}`);
      }}
    />
  );
};

interface StoryModalProps {
  userStory: UserStory;
  initialIndex?: number;
  isOwner: boolean;
  onDeleteSlide: (slideId: string) => void;
  onTagClick: (tag: string) => void;
  onClose: () => void;
  onReply: (text: string, slide: StorySlide) => void;
}

const StoryModal: React.FC<StoryModalProps> = ({ userStory, initialIndex = 0, isOwner, onDeleteSlide, onTagClick, onClose, onReply }) => {
  const { recordStoryView } = useSocial();
  const [currentSlideIndex, setCurrentSlideIndex] = useState(initialIndex);
  const [isPaused, setIsPaused] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [isAudioBlocked, setIsAudioBlocked] = useState(false);
  const [progress, setProgress] = useState(0);
  const [replyText, setReplyText] = useState('');
  const [isInputFocused, setIsInputFocused] = useState(false);

  const onCloseRef = React.useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    setCurrentSlideIndex(initialIndex);
  }, [userStory.id, initialIndex]);

  const safeIndex = Math.min(currentSlideIndex, Math.max(0, userStory.slides.length - 1));
  const currentSlide = userStory.slides[safeIndex];
  const slideDurationMs = (currentSlide?.displayDurationSec || 5) * 1000;

  useEffect(() => {
    setProgress(0);
    if (currentSlide?.id) {
      recordStoryView(currentSlide.id, userStory.user.id);
    }
  }, [safeIndex, currentSlide?.id, userStory.user.id, recordStoryView]);

  useEffect(() => {
    const musicTitle = currentSlide?.music?.title;
    if (!musicTitle || isPaused || isInputFocused || isMuted) {
      storyAudio.stop();
      setIsAudioBlocked(false);
      return;
    }

    let cancelled = false;
    void storyAudio.play(musicTitle).then((playing) => {
      if (!cancelled) {
        setIsAudioBlocked(!playing);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [currentSlide?.id, currentSlide?.music?.title, isPaused, isInputFocused, isMuted]);

  useEffect(() => {
    return () => {
      storyAudio.stop();
    };
  }, []);

  const handleToggleStorySound = async (e?: React.MouseEvent) => {
    e?.stopPropagation();
    const musicTitle = currentSlide?.music?.title;
    if (!musicTitle) return;

    await storyAudio.unlock();
    if (isAudioBlocked || isMuted) {
      setIsMuted(false);
      setIsAudioBlocked(false);
      await storyAudio.play(musicTitle);
    } else {
      setIsMuted(true);
      storyAudio.stop();
    }
  };

  useEffect(() => {
    if (!currentSlide || isPaused || isInputFocused) return;

    const tickMs = 50;
    const step = (tickMs / slideDurationMs) * 100;

    const interval = setInterval(() => {
      setProgress((prev) => (prev >= 100 ? 100 : Math.min(100, prev + step)));
    }, tickMs);

    return () => clearInterval(interval);
  }, [currentSlide, isPaused, isInputFocused, slideDurationMs]);

  useEffect(() => {
    if (progress < 100 || !currentSlide) return;
    if (safeIndex < userStory.slides.length - 1) {
      setCurrentSlideIndex((idx) => idx + 1);
      setProgress(0);
    } else {
      onCloseRef.current();
    }
  }, [progress, currentSlide, safeIndex, userStory.slides.length]);

  if (!currentSlide) return null;

  const handlePrev = () => {
    if (safeIndex > 0) {
      setCurrentSlideIndex(prev => prev - 1);
      setProgress(0);
    } else {
      setProgress(0);
    }
  };

  const handleNext = () => {
    if (safeIndex < userStory.slides.length - 1) {
      setCurrentSlideIndex(prev => prev + 1);
      setProgress(0);
    } else {
      onClose();
    }
  };

  const handleSendReply = (e: React.FormEvent) => {
    e.preventDefault();
    if (!replyText.trim()) return;
    onReply(replyText, currentSlide);
    setReplyText('');
  };

  const renderRichText = (content: string) => {
    return content.split(/(\s+)/).map((token, idx) => {
      if (token.startsWith('#') && token.length > 1) {
        const clean = token.replace(/[^a-zA-Z0-9_]/g, '');
        return (
          <button
            key={idx}
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onTagClick(clean);
            }}
            className="text-emerald-300 hover:underline font-semibold cursor-pointer pointer-events-auto"
          >
            {token}
          </button>
        );
      }
      return token;
    });
  };

  const textPos = currentSlide.textPosition || { x: 50, y: 45 };
  const textScaleVal = currentSlide.textScale || 1;
  const textRotationVal = currentSlide.textRotation || 0;

  return (
    <div className="fixed inset-0 z-50 bg-black select-none w-screen h-[100dvh]">
      <div
        className="relative w-full h-full overflow-hidden flex flex-col justify-between bg-slate-950"
        onMouseDown={() => setIsPaused(true)}
        onMouseUp={() => setIsPaused(false)}
        onTouchStart={() => setIsPaused(true)}
        onTouchEnd={() => setIsPaused(false)}
      >
        {/* Neutral Dark Canvas OR Uploaded Story Photo */}
        {currentSlide.mediaUrl ? (
          <img
            src={currentSlide.mediaUrl}
            alt="Story content"
            className={`absolute inset-0 w-full h-full object-cover ${getFilterClass(currentSlide.filter)}`}
          />
        ) : (
          <div className="absolute inset-0 bg-slate-950" />
        )}

        <div className="absolute inset-0 bg-gradient-to-b from-black/65 via-transparent to-black/85 pointer-events-none" />

        {/* Top Progress Bars & Author Header */}
        <div className="relative z-20 p-4 sm:px-8 sm:pt-6 space-y-3 pt-safe max-w-4xl w-full mx-auto">
          <div className="flex items-center gap-1.5 w-full">
            {userStory.slides.map((sl, idx) => (
              <div key={sl.id} className="h-1 flex-1 bg-white/25 rounded-full overflow-hidden">
                <div
                  className="h-full bg-white transition-[width] duration-75 ease-linear"
                  style={{
                    width:
                      idx < safeIndex
                        ? '100%'
                        : idx === safeIndex
                        ? `${Math.min(100, progress)}%`
                        : '0%'
                  }}
                />
              </div>
            ))}
          </div>

          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <UserAvatar
                src={userStory.user.avatar}
                name={userStory.user.name}
                className="w-10 h-10 rounded-full object-cover border border-white/30 shrink-0"
              />
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="text-sm font-semibold text-white truncate">
                    {userStory.user.name}
                  </span>
                  {userStory.user.isVerified && <VerifiedBadge size="xs" />}
                </div>
                <span className="text-[11px] text-white/75 block truncate">
                  @{userStory.user.handle}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0" onClick={(e) => e.stopPropagation()}>
              {currentSlide.music && (
                <button
                  type="button"
                  onClick={handleToggleStorySound}
                  className={`min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center cursor-pointer transition-colors ${
                    isMuted || isAudioBlocked
                      ? 'bg-white/15 hover:bg-white/25 text-amber-300'
                      : 'bg-emerald-500/80 hover:bg-emerald-500 text-white'
                  }`}
                  aria-label={isMuted || isAudioBlocked ? 'Play story music' : 'Mute story music'}
                  title={isAudioBlocked ? 'Tap to play music' : isMuted ? 'Unmute music' : 'Mute music'}
                >
                  {isMuted || isAudioBlocked ? (
                    <VolumeX className="w-4 h-4" />
                  ) : (
                    <Volume2 className="w-4 h-4" />
                  )}
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  void storyAudio.unlock();
                  setIsPaused(prev => !prev);
                }}
                className="min-w-[44px] min-h-[44px] rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center cursor-pointer transition-colors"
                aria-label={isPaused ? 'Resume story' : 'Pause story'}
              >
                {isPaused ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
              </button>

              {isOwner && (
                <button
                  type="button"
                  onClick={() => onDeleteSlide(currentSlide.id)}
                  className="min-w-[44px] min-h-[44px] rounded-full bg-white/10 hover:bg-rose-500/80 text-white flex items-center justify-center cursor-pointer transition-colors"
                  aria-label="Delete story slide"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}

              <button
                type="button"
                onClick={onClose}
                className="min-w-[44px] min-h-[44px] rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center cursor-pointer transition-colors"
                aria-label="Close story viewer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>
        </div>

        {/* Positioned Stickers, Icons & Emojis Layer */}
        {currentSlide.stickers && currentSlide.stickers.length > 0 && (
          <div className="absolute inset-0 z-20 pointer-events-none max-w-4xl mx-auto">
            {currentSlide.stickers.map((sticker) => (
              <div
                key={sticker.id}
                style={{
                  left: `${sticker.x}%`,
                  top: `${sticker.y}%`,
                  transform: `translate(-50%, -50%) scale(${sticker.scale || 1}) rotate(${sticker.rotation || 0}deg)`
                }}
                className="absolute select-none drop-shadow-lg"
              >
                {renderCanvasStickerItem(sticker)}
              </div>
            ))}
          </div>
        )}

        {/* Positioned Music Badge */}
        {currentSlide.music && (
          <button
            type="button"
            onClick={handleToggleStorySound}
            onMouseDown={(e) => e.stopPropagation()}
            onTouchStart={(e) => e.stopPropagation()}
            style={{
              left: `${currentSlide.music.x ?? 50}%`,
              top: `${currentSlide.music.y ?? 78}%`,
              transform: `translate(-50%, -50%) scale(${currentSlide.music.scale || 1}) rotate(${currentSlide.music.rotation || 0}deg)`
            }}
            className="absolute z-20 px-3.5 py-2 rounded-2xl bg-black/65 hover:bg-black/80 backdrop-blur-md border border-white/20 text-white flex items-center gap-2.5 shadow-lg cursor-pointer max-w-[80%] transition-colors"
            aria-label={isMuted || isAudioBlocked ? 'Tap to play music' : 'Mute music'}
          >
            <span className="w-7 h-7 rounded-xl bg-emerald-500 text-white flex items-center justify-center shrink-0">
              {isMuted || isAudioBlocked ? (
                <VolumeX className="w-4 h-4" />
              ) : (
                <Music className="w-4 h-4 animate-pulse" />
              )}
            </span>
            <div className="min-w-0 text-left">
              <div className="text-xs font-semibold leading-tight truncate">
                {currentSlide.music.title}
              </div>
              <div className="text-[10px] text-white/75 leading-tight truncate">
                {isAudioBlocked
                  ? 'Tap for sound'
                  : isMuted
                    ? `${currentSlide.music.artist} · Muted`
                    : currentSlide.music.artist}
              </div>
            </div>
          </button>
        )}

        {/* Positioned Slide Text Overlay */}
        {currentSlide.text && (
          <div
            style={{
              left: `${textPos.x}%`,
              top: `${textPos.y}%`,
              transform: `translate(-50%, -50%) scale(${textScaleVal}) rotate(${textRotationVal}deg)`
            }}
            className="absolute z-20 px-4 py-2 text-center max-w-[80vw] sm:max-w-xl pointer-events-none"
          >
            <p className="text-white text-xl sm:text-2xl font-bold leading-snug drop-shadow-md whitespace-pre-wrap break-words">
              {renderRichText(currentSlide.text)}
            </p>
          </div>
        )}

        {currentSlide.linkUrl && (
          <a
            href={currentSlide.linkUrl}
            target="_blank"
            rel="noopener noreferrer nofollow"
            onClick={(e) => e.stopPropagation()}
            onMouseDown={(e) => e.stopPropagation()}
            onTouchStart={(e) => e.stopPropagation()}
            className="absolute z-30 left-1/2 bottom-28 -translate-x-1/2 max-w-[85%] min-h-[46px] px-5 py-3 rounded-full bg-white text-slate-950 hover:bg-emerald-50 shadow-xl flex items-center justify-center gap-2 text-sm font-bold whitespace-nowrap"
          >
            <Link2 className="w-4 h-4 shrink-0" />
            <span className="truncate">{currentSlide.linkLabel || 'Visit link'}</span>
            <ExternalLink className="w-3.5 h-3.5 shrink-0" />
          </a>
        )}

        {/* Interactive Tap Zones */}
        <div className="absolute inset-0 flex z-10">
          <div
            onClick={handlePrev}
            className="w-1/3 h-full cursor-pointer"
            aria-label="Previous slide"
          />
          <div
            onClick={handleNext}
            className="w-2/3 h-full cursor-pointer"
            aria-label="Next slide"
          />
        </div>

        {/* Bottom Caption, Hashtags & Quick Reply Input (hidden for owner's own stories) */}
        {(currentSlide.caption || (currentSlide.hashtags && currentSlide.hashtags.length > 0) || !isOwner) && (
          <div
            className="relative z-20 p-4 pb-sheet sm:px-8 sm:pb-6 max-w-2xl w-full mx-auto space-y-3 mt-auto"
            onClick={(e) => e.stopPropagation()}
            onMouseDown={(e) => e.stopPropagation()}
            onTouchStart={(e) => e.stopPropagation()}
          >
            {(currentSlide.caption || (currentSlide.hashtags && currentSlide.hashtags.length > 0)) && (
              <div className="space-y-1.5 px-1">
                {currentSlide.caption && (
                  <p className="text-sm text-white/95 leading-relaxed drop-shadow-sm">
                    {renderRichText(currentSlide.caption)}
                  </p>
                )}
                {currentSlide.hashtags && currentSlide.hashtags.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {currentSlide.hashtags.map((tag) => (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => onTagClick(tag)}
                        className="text-xs font-semibold text-emerald-300 hover:text-emerald-200 hover:underline cursor-pointer"
                      >
                        #{tag}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {!isOwner && (
              <form onSubmit={handleSendReply} className="flex items-center gap-2">
                <input
                  type="text"
                  value={replyText}
                  onFocus={() => setIsInputFocused(true)}
                  onBlur={() => setIsInputFocused(false)}
                  onChange={(e) => setReplyText(e.target.value)}
                  placeholder={`Reply to ${userStory.user.name.split(' ')[0]}...`}
                  className="flex-1 min-h-[44px] px-4 py-2 text-base sm:text-xs rounded-full bg-white/20 hover:bg-white/30 focus:bg-white/35 backdrop-blur-md text-white placeholder-white/70 border border-white/25 focus:outline-hidden transition-colors"
                />
                <button
                  type="submit"
                  disabled={!replyText.trim()}
                  className="min-w-[44px] min-h-[44px] rounded-full bg-white text-slate-900 flex items-center justify-center disabled:opacity-40 cursor-pointer shadow-xs shrink-0"
                  aria-label="Send reply"
                >
                  <Send className="w-4 h-4" />
                </button>
              </form>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
