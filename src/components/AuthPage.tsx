import React, { useState, useEffect, useRef } from 'react';
import { useSocial } from '../context/SocialContext';
import { useSwipeDownSheet } from '../hooks/useSwipeDownSheet';
import { User } from '../types';
import { LooporaLogo } from './LooporaLogo';
import { UserAvatar } from './UserAvatar';
import {
  Eye,
  EyeOff,
  Lock,
  Mail,
  User as UserIcon,
  AtSign,
  ArrowRight,
  ArrowLeft,
  X,
  KeyRound,
  ChevronRight,
  Upload,
  Phone,
  MapPin,
  Loader2
} from 'lucide-react';
import { processAndModerateImageFile } from '../utils/imageModeration';

interface AuthPageProps {
  initialMode?: 'signin' | 'signup';
  isModal?: boolean;
  onClose?: () => void;
}

export const AuthPage: React.FC<AuthPageProps> = ({ initialMode = 'signin', isModal, onClose }) => {
  const {
    allUsers,
    currentUser,
    signIn,
    signUp,
    resetAccountPassword,
    showToast,
    setActiveTab
  } = useSocial();

  const [mode, setMode] = useState<'signin' | 'signup' | 'reset'>(initialMode);
  const [selectedAccount, setSelectedAccount] = useState<User | null>(null);
  const [manualLogin, setManualLogin] = useState(false);

  const [showSignInPassword, setShowSignInPassword] = useState(false);
  const [showResetPassword, setShowResetPassword] = useState(false);
  const [showSignUpPassword, setShowSignUpPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [isCheckingAvatar, setIsCheckingAvatar] = useState(false);

  const signInPasswordRef = useRef<HTMLInputElement>(null);
  const resetPasswordRef = useRef<HTMLInputElement>(null);
  const signUpPasswordRef = useRef<HTMLInputElement>(null);

  // Sign In fields
  const [signInIdentifier, setSignInIdentifier] = useState('');
  const [signInPassword, setSignInPassword] = useState('');

  // Reset Password fields
  const [resetIdentifier, setResetIdentifier] = useState('');
  const [resetNewPassword, setResetNewPassword] = useState('');

  // Sign Up fields
  const [signUpName, setSignUpName] = useState('');
  const [signUpHandle, setSignUpHandle] = useState('');
  const [signUpEmail, setSignUpEmail] = useState('');
  const [signUpPassword, setSignUpPassword] = useState('');
  const [signUpBio, setSignUpBio] = useState('');
  const [signUpPhone, setSignUpPhone] = useState('');
  const [signUpLocation, setSignUpLocation] = useState('');
  const [selectedAvatar, setSelectedAvatar] = useState('');

  const { sheetProps, handleProps, backdropProps } = useSwipeDownSheet({
    onClose,
    enabled: !!isModal
  });

  useEffect(() => {
    setMode(initialMode);
    setError(null);
    setSelectedAccount(null);
    setManualLogin(false);
    setSignInPassword('');
    setShowSignInPassword(false);
    setShowResetPassword(false);
    setShowSignUpPassword(false);
  }, [initialMode]);

  const togglePasswordVisibility = (target: 'signin' | 'reset' | 'signup') => {
    const ref =
      target === 'signin'
        ? signInPasswordRef.current
        : target === 'reset'
          ? resetPasswordRef.current
          : signUpPasswordRef.current;
    const wasFocused = !!ref && document.activeElement === ref;
    const selStart = wasFocused ? ref.selectionStart : null;
    const selEnd = wasFocused ? ref.selectionEnd : null;

    if (target === 'signin') {
      setShowSignInPassword(prev => !prev);
    } else if (target === 'reset') {
      setShowResetPassword(prev => !prev);
    } else {
      setShowSignUpPassword(prev => !prev);
    }

    if (wasFocused && ref) {
      requestAnimationFrame(() => {
        ref.focus();
        if (selStart !== null && selEnd !== null) {
          try {
            ref.setSelectionRange(selStart, selEnd);
          } catch {
            // Ignore selection errors on type switch
          }
        }
      });
    }
  };

  const handleCustomAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setError(null);
    setIsCheckingAvatar(true);
    try {
      const result = await processAndModerateImageFile(file, {
        maxDimension: 600,
        context: 'account signup avatar'
      });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setSelectedAvatar(result.dataUrl);
    } finally {
      setIsCheckingAvatar(false);
    }
  };

  const handleSelectSavedAccount = (account: User) => {
    setSelectedAccount(account);
    setSignInIdentifier(account.handle);
    setSignInPassword('');
    setShowSignInPassword(false);
    setError(null);
  };

  const handleSignInSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const identifier = selectedAccount ? selectedAccount.handle : signInIdentifier.trim();

    if (!identifier) {
      setError('Please enter your email or username.');
      return;
    }
    if (!signInPassword) {
      setError('Please enter your password.');
      return;
    }

    setLoading(true);
    const result = await signIn(identifier, signInPassword);
    setLoading(false);

    if (result.success) {
      showToast('Welcome back to Loopora!');
      if (onClose) onClose();
      setActiveTab('feed');
    } else {
      setError(result.error || 'Failed to sign in. Please verify your credentials.');
    }
  };

  const handleResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const identifier = resetIdentifier.trim();
    if (!identifier) {
      setError('Please enter your email or @username.');
      return;
    }
    if (resetNewPassword.length < 6) {
      setError('New password must be at least 6 characters.');
      return;
    }

    setLoading(true);
    const result = await resetAccountPassword(identifier, resetNewPassword);
    setLoading(false);

    if (result.success) {
      showToast('Password updated and signed in!');
      if (onClose) onClose();
      setActiveTab('feed');
    } else {
      setError(result.error || 'Unable to reset password.');
    }
  };

  const handleSignUpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!signUpName.trim()) {
      setError('Please enter your full name.');
      return;
    }
    if (!signUpHandle.trim()) {
      setError('Please enter a username handle.');
      return;
    }
    if (!signUpEmail.trim()) {
      setError('Please enter a valid email address.');
      return;
    }
    if (signUpPassword.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    setLoading(true);
    const cleanHandle = signUpHandle.trim().replace(/^@/, '').toLowerCase();
    const result = await signUp({
      name: signUpName.trim(),
      handle: cleanHandle,
      email: signUpEmail.trim().toLowerCase(),
      password: signUpPassword,
      bio: signUpBio.trim(),
      avatar: selectedAvatar,
      phoneNumber: signUpPhone.trim() || undefined,
      location: signUpLocation.trim() || undefined,
    });
    setLoading(false);

    if (result.success) {
      setSelectedAvatar('');
      showToast('Account created successfully! Welcome to Loopora.');
      if (onClose) onClose();
      setActiveTab('feed');
    } else {
      setError(result.error || 'Failed to create account.');
    }
  };

  const handleSwitchMode = (targetMode: 'signin' | 'signup' | 'reset') => {
    setMode(targetMode);
    setError(null);
    setSelectedAccount(null);
    setManualLogin(false);
    setShowSignInPassword(false);
    setShowResetPassword(false);
    setShowSignUpPassword(false);
    if (targetMode === 'reset') {
      setResetIdentifier(selectedAccount?.handle || signInIdentifier);
      setResetNewPassword('');
    }
    if (!isModal && (targetMode === 'signin' || targetMode === 'signup')) {
      setActiveTab(targetMode);
    }
  };

  const showSavedAccountsList = mode === 'signin' && allUsers.length > 0 && !selectedAccount && !manualLogin;

  const cardContent = (
    <div
      {...(isModal ? sheetProps : {})}
      className={`w-full sm:max-w-md mx-auto bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 ${
        isModal
          ? 'rounded-t-3xl sm:rounded-3xl max-h-[92dvh] overflow-y-auto p-5 sm:p-8 pb-sheet sm:pb-8'
          : 'rounded-2xl sm:rounded-3xl p-5 sm:p-8'
      } shadow-xl relative transition-all`}
    >
      {isModal && (
        <div {...handleProps} className="py-1 mb-2 sm:hidden cursor-grab active:cursor-grabbing">
          <div className="w-11 h-1.5 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto" />
        </div>
      )}

      {isModal && onClose && (
        <button
          onClick={onClose}
          className="absolute top-4 right-4 min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          aria-label="Close dialog"
        >
          <X className="w-4 h-4" />
        </button>
      )}

      {/* Brand & Title */}
      <div className="mb-5 sm:mb-6 text-center">
        <div className="inline-flex items-center justify-center">
          <LooporaLogo size="md" />
        </div>
        {isModal ? (
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white mt-2">
            {mode === 'signin'
              ? selectedAccount
                ? `Continue as ${selectedAccount.name}`
                : 'Sign in to your account'
              : mode === 'reset'
              ? 'Reset your password'
              : 'Create your account'}
          </h2>
        ) : (
          <h1 className="text-lg font-semibold text-slate-900 dark:text-white mt-2">
            {mode === 'signin'
              ? selectedAccount
                ? `Continue as ${selectedAccount.name}`
                : 'Sign in to your account'
              : mode === 'reset'
              ? 'Reset your password'
              : 'Create your account'}
          </h1>
        )}
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
          {mode === 'signin'
            ? selectedAccount
              ? `Verify your password for @${selectedAccount.handle}`
              : 'Choose a saved account or sign in with your credentials.'
            : mode === 'reset'
            ? 'Enter your username or email to set a new password.'
            : 'Join Loopora to share posts, stories, and direct messages.'}
        </p>
      </div>

      {/* Mode Switcher Tabs (Sign In / Create Account) */}
      {mode !== 'reset' && (
        <div className="grid grid-cols-2 p-1 bg-slate-100 dark:bg-slate-800/80 rounded-xl mb-5">
          <button
            type="button"
            onClick={() => handleSwitchMode('signin')}
            className={`min-h-[40px] py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
              mode === 'signin'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-900'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => handleSwitchMode('signup')}
            className={`min-h-[40px] py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
              mode === 'signup'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-900'
            }`}
          >
            Create Account
          </button>
        </div>
      )}

      {error && (
        <div className="mb-4 p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200/80 dark:border-rose-900 text-rose-600 dark:text-rose-300 text-xs">
          {error}
        </div>
      )}

      {/* STEP 1: SAVED ACCOUNTS PICKER */}
      {showSavedAccountsList && (
        <div className="space-y-3">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500 px-1">
            Accounts on this device
          </div>
          <div className="space-y-2 max-h-60 overflow-y-auto pr-0.5">
            {allUsers.map((account) => {
              const isCurrent = currentUser?.id === account.id;
              return (
                <button
                  key={account.id}
                  type="button"
                  onClick={() => handleSelectSavedAccount(account)}
                  className="w-full min-h-[60px] p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200/80 dark:border-slate-700/80 flex items-center gap-3 text-left transition-colors cursor-pointer group"
                >
                  <UserAvatar
                    src={account.avatar}
                    name={account.name}
                    className="w-10 h-10 rounded-full object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="text-sm sm:text-xs font-semibold text-slate-900 dark:text-white truncate">
                        {account.name}
                      </span>
                      {isCurrent && (
                        <span className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400 shrink-0">
                          Signed in
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-slate-400 truncate">
                      @{account.handle}
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-slate-700 dark:group-hover:text-slate-200 shrink-0" />
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => {
              setManualLogin(true);
              setShowSignInPassword(false);
              setError(null);
            }}
            className="w-full min-h-[44px] py-2.5 px-4 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
          >
            Use another email or username
          </button>
        </div>
      )}

      {/* STEP 2: SIGN IN FORM (Selected Account Verification OR Manual Credentials) */}
      {mode === 'signin' && !showSavedAccountsList && (
        <form onSubmit={handleSignInSubmit} className="space-y-4">
          {(selectedAccount || (allUsers.length > 0 && manualLogin)) && (
            <button
              type="button"
              onClick={() => {
                setSelectedAccount(null);
                setManualLogin(false);
                setSignInPassword('');
                setShowSignInPassword(false);
                setError(null);
              }}
              className="min-h-[36px] inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>All saved accounts</span>
            </button>
          )}

          {selectedAccount ? (
            <div className="flex items-center gap-3 p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/80">
              <UserAvatar
                src={selectedAccount.avatar}
                name={selectedAccount.name}
                className="w-10 h-10 rounded-full object-cover border border-slate-200 dark:border-slate-700 shrink-0"
              />
              <div className="min-w-0">
                <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                  {selectedAccount.name}
                </div>
                <div className="text-[11px] text-slate-400 truncate">
                  @{selectedAccount.handle}
                </div>
              </div>
            </div>
          ) : (
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Email, Username, or Phone
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={signInIdentifier}
                  onChange={(e) => setSignInIdentifier(e.target.value)}
                  placeholder="name@domain.com, @username, or phone"
                  className="w-full min-h-[44px] pl-10 pr-3.5 py-2.5 text-base sm:text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-hidden focus:border-emerald-500 transition-colors"
                  required
                />
              </div>
            </div>
          )}

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Password
              </label>
              <button
                type="button"
                onClick={() => handleSwitchMode('reset')}
                className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer"
              >
                Forgot password?
              </button>
            </div>
            <div className="flex items-center rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 focus-within:border-emerald-500 transition-colors">
              <span className="pl-3.5 pr-2.5 text-slate-400 flex items-center shrink-0 pointer-events-none">
                <Lock className="w-4 h-4" />
              </span>
              <input
                ref={signInPasswordRef}
                type={showSignInPassword ? 'text' : 'password'}
                value={signInPassword}
                onChange={(e) => setSignInPassword(e.target.value)}
                placeholder="••••••••"
                autoComplete="current-password"
                autoFocus={!!selectedAccount}
                className="flex-1 min-w-0 min-h-[44px] py-2.5 pr-1 bg-transparent text-base sm:text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:outline-hidden [&::-ms-reveal]:hidden [&::-ms-clear]:hidden"
                required
              />
              <button
                type="button"
                data-no-sheet-drag="true"
                onClick={(e) => {
                  e.stopPropagation();
                  togglePasswordVisibility('signin');
                }}
                aria-pressed={showSignInPassword}
                aria-label={showSignInPassword ? 'Hide password' : 'Show password'}
                title={showSignInPassword ? 'Hide password' : 'Show password'}
                className="min-w-[44px] min-h-[44px] px-2.5 rounded-r-xl flex items-center justify-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer shrink-0 select-none"
              >
                {showSignInPassword ? (
                  <EyeOff className="w-4 h-4 pointer-events-none" />
                ) : (
                  <Eye className="w-4 h-4 pointer-events-none" />
                )}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full min-h-[44px] py-2.5 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-white dark:hover:bg-slate-100 text-white dark:text-slate-900 text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 transition-all cursor-pointer shadow-xs active:scale-[0.98] disabled:opacity-50"
          >
            <span>{loading ? 'Signing in...' : 'Sign In'}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </form>
      )}

      {/* PASSWORD RESET FLOW */}
      {mode === 'reset' && (
        <form onSubmit={handleResetSubmit} className="space-y-4">
          <button
            type="button"
            onClick={() => handleSwitchMode('signin')}
            className="min-h-[36px] inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Sign In</span>
          </button>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Account Email or @Username
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={resetIdentifier}
                onChange={(e) => setResetIdentifier(e.target.value)}
                placeholder="name@domain.com or username"
                className="w-full min-h-[44px] pl-10 pr-3.5 py-2.5 text-base sm:text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-hidden focus:border-emerald-500 transition-colors"
                required
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              New Password (min. 6 chars)
            </label>
            <div className="flex items-center rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 focus-within:border-emerald-500 transition-colors">
              <span className="pl-3.5 pr-2.5 text-slate-400 flex items-center shrink-0 pointer-events-none">
                <KeyRound className="w-4 h-4" />
              </span>
              <input
                ref={resetPasswordRef}
                type={showResetPassword ? 'text' : 'password'}
                value={resetNewPassword}
                onChange={(e) => setResetNewPassword(e.target.value)}
                placeholder="Enter new password"
                autoComplete="new-password"
                className="flex-1 min-w-0 min-h-[44px] py-2.5 pr-1 bg-transparent text-base sm:text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:outline-hidden [&::-ms-reveal]:hidden [&::-ms-clear]:hidden"
                required
              />
              <button
                type="button"
                data-no-sheet-drag="true"
                onClick={(e) => {
                  e.stopPropagation();
                  togglePasswordVisibility('reset');
                }}
                aria-pressed={showResetPassword}
                aria-label={showResetPassword ? 'Hide password' : 'Show password'}
                title={showResetPassword ? 'Hide password' : 'Show password'}
                className="min-w-[44px] min-h-[44px] px-2.5 rounded-r-xl flex items-center justify-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer shrink-0 select-none"
              >
                {showResetPassword ? (
                  <EyeOff className="w-4 h-4 pointer-events-none" />
                ) : (
                  <Eye className="w-4 h-4 pointer-events-none" />
                )}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full min-h-[44px] py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 transition-all cursor-pointer shadow-xs active:scale-[0.98] disabled:opacity-50"
          >
            <span>{loading ? 'Updating...' : 'Update Password & Sign In'}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </form>
      )}

      {/* CREATE ACCOUNT FORM */}
      {mode === 'signup' && (
        <form onSubmit={handleSignUpSubmit} className="space-y-3.5">
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Full Name
            </label>
            <div className="relative">
              <UserIcon className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={signUpName}
                onChange={(e) => {
                  setSignUpName(e.target.value);
                  if (!signUpHandle) {
                    setSignUpHandle(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ''));
                  }
                }}
                placeholder="Logan Smith"
                className="w-full min-h-[44px] pl-10 pr-3.5 py-2 text-base sm:text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-hidden focus:border-emerald-500"
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-2.5">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Username
              </label>
              <div className="relative">
                <AtSign className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={signUpHandle}
                  onChange={(e) => setSignUpHandle(e.target.value)}
                  placeholder="handle"
                  className="w-full min-h-[44px] pl-8 pr-2.5 py-2 text-base sm:text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-hidden focus:border-emerald-500"
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Email
              </label>
              <input
                type="email"
                value={signUpEmail}
                onChange={(e) => setSignUpEmail(e.target.value)}
                placeholder="you@domain.com"
                className="w-full min-h-[44px] px-3 py-2 text-base sm:text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-hidden focus:border-emerald-500"
                required
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Password (min. 6 chars)
            </label>
            <div className="flex items-center rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 focus-within:border-emerald-500 transition-colors">
              <span className="pl-3.5 pr-2.5 text-slate-400 flex items-center shrink-0 pointer-events-none">
                <Lock className="w-4 h-4" />
              </span>
              <input
                ref={signUpPasswordRef}
                type={showSignUpPassword ? 'text' : 'password'}
                value={signUpPassword}
                onChange={(e) => setSignUpPassword(e.target.value)}
                placeholder="••••••••"
                autoComplete="new-password"
                className="flex-1 min-w-0 min-h-[44px] py-2 pr-1 bg-transparent text-base sm:text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:outline-hidden [&::-ms-reveal]:hidden [&::-ms-clear]:hidden"
                required
              />
              <button
                type="button"
                data-no-sheet-drag="true"
                onClick={(e) => {
                  e.stopPropagation();
                  togglePasswordVisibility('signup');
                }}
                aria-pressed={showSignUpPassword}
                aria-label={showSignUpPassword ? 'Hide password' : 'Show password'}
                title={showSignUpPassword ? 'Hide password' : 'Show password'}
                className="min-w-[44px] min-h-[44px] px-2.5 rounded-r-xl flex items-center justify-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer shrink-0 select-none"
              >
                {showSignUpPassword ? (
                  <EyeOff className="w-4 h-4 pointer-events-none" />
                ) : (
                  <Eye className="w-4 h-4 pointer-events-none" />
                )}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-2.5">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Phone Number (Optional)
              </label>
              <div className="relative">
                <Phone className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="tel"
                  value={signUpPhone}
                  onChange={(e) => setSignUpPhone(e.target.value)}
                  placeholder="(555) 234-5678"
                  className="w-full min-h-[44px] pl-9 pr-3 py-2 text-base sm:text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-hidden focus:border-emerald-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Location (Optional)
              </label>
              <div className="relative">
                <MapPin className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={signUpLocation}
                  onChange={(e) => setSignUpLocation(e.target.value)}
                  placeholder="Seattle, WA"
                  className="w-full min-h-[44px] pl-9 pr-3 py-2 text-base sm:text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-hidden focus:border-emerald-500"
                />
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Bio or Title (Optional)
            </label>
            <input
              type="text"
              value={signUpBio}
              onChange={(e) => setSignUpBio(e.target.value)}
              placeholder="Architect, developer, or photographer..."
              className="w-full min-h-[44px] px-3 py-2 text-base sm:text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-hidden focus:border-emerald-500"
            />
          </div>

          {/* Optional Profile Photo Upload (No default images or library) */}
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Profile Photo (Optional)
            </label>
            <div className="flex items-center gap-3">
              <UserAvatar
                src={selectedAvatar}
                name={signUpName}
                className="w-11 h-11 rounded-full object-cover border border-slate-200 dark:border-slate-700 shrink-0"
              />
              <label
                className={`min-h-[40px] px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-xl cursor-pointer transition-colors shrink-0 inline-flex items-center gap-1.5 ${
                  isCheckingAvatar ? 'opacity-60 pointer-events-none' : ''
                }`}
              >
                {isCheckingAvatar ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Upload className="w-3.5 h-3.5" />
                )}
                <span>
                  {isCheckingAvatar
                    ? 'Checking image...'
                    : selectedAvatar
                      ? 'Change Photo'
                      : 'Upload Photo'}
                </span>
                <input
                  type="file"
                  accept="image/*"
                  disabled={isCheckingAvatar}
                  onChange={handleCustomAvatarUpload}
                  className="hidden"
                />
              </label>
              {selectedAvatar && !isCheckingAvatar && (
                <button
                  type="button"
                  onClick={() => setSelectedAvatar('')}
                  className="min-h-[40px] px-3 py-2 text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 rounded-xl cursor-pointer transition-colors"
                >
                  Remove
                </button>
              )}
            </div>
          </div>

          <button
            type="submit"
            disabled={loading || isCheckingAvatar}
            className="w-full min-h-[44px] py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 transition-all cursor-pointer shadow-xs active:scale-[0.98] disabled:opacity-50 mt-2"
          >
            {loading ? 'Creating account...' : isCheckingAvatar ? 'Checking photo...' : 'Create Account'}
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </form>
      )}

      {/* Switch between modes prompt */}
      <div className="mt-6 pt-4 border-t border-slate-100 dark:border-slate-800 text-center text-xs text-slate-500 dark:text-slate-400">
        {mode === 'signin' ? (
          <div>
            Don't have an account yet?{' '}
            <button
              onClick={() => handleSwitchMode('signup')}
              className="text-emerald-600 dark:text-emerald-400 hover:underline font-semibold cursor-pointer py-1"
            >
              Create Account
            </button>
          </div>
        ) : (
          <div>
            Already have an account?{' '}
            <button
              onClick={() => handleSwitchMode('signin')}
              className="text-emerald-600 dark:text-emerald-400 hover:underline font-semibold cursor-pointer py-1"
            >
              Sign In
            </button>
          </div>
        )}
      </div>

    </div>
  );

  if (isModal) {
    return (
      <div
        {...backdropProps}
        onClick={onClose}
        className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/60 backdrop-blur-xs animate-in fade-in"
      >
        <div onClick={(e) => e.stopPropagation()} className="w-full sm:max-w-md">
          {cardContent}
        </div>
      </div>
    );
  }

  return (
    <div className="w-full py-4 sm:py-10 flex items-center justify-center">
      {cardContent}
    </div>
  );
};
