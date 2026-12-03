import React, { useEffect, useState } from 'react';
import { LooporaLogo } from './LooporaLogo';

interface LoadingScreenProps {
  isLoading: boolean;
}

export const LoadingScreen: React.FC<LoadingScreenProps> = ({ isLoading }) => {
  const [shouldRender, setShouldRender] = useState(isLoading);

  useEffect(() => {
    if (isLoading) {
      setShouldRender(true);
      return;
    }
    const timer = window.setTimeout(() => {
      setShouldRender(false);
    }, 220);
    return () => window.clearTimeout(timer);
  }, [isLoading]);

  if (!shouldRender) return null;

  return (
    <div
      role="status"
      aria-label="Loading Loopora"
      className={`fixed inset-0 z-[100] flex flex-col items-center justify-center bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white transition-opacity duration-200 ${
        isLoading ? 'opacity-100' : 'opacity-0 pointer-events-none'
      }`}
    >
      <div className="flex flex-col items-center gap-6 px-6">
        <div className="scale-110 sm:scale-125 origin-center">
          <LooporaLogo size="md" showWordmark />
        </div>

        <div className="w-40 h-1 rounded-full bg-slate-200/90 dark:bg-slate-800 overflow-hidden">
          <div className="h-full w-full rounded-full bg-emerald-500 animate-loopora-sweep" />
        </div>
      </div>
    </div>
  );
};
