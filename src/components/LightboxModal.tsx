import React, { useEffect } from 'react';
import { useSocial } from '../context/SocialContext';
import { X } from 'lucide-react';

export const LightboxModal: React.FC = () => {
  const { lightboxImage, setLightboxImage } = useSocial();

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setLightboxImage(null);
      }
    };
    if (lightboxImage) {
      document.addEventListener('keydown', handleKeyDown);
    }
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [lightboxImage, setLightboxImage]);

  if (!lightboxImage) return null;

  return (
    <div
      onClick={() => setLightboxImage(null)}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/90 backdrop-blur-md animate-in fade-in duration-150 cursor-zoom-out"
    >
      <button
        onClick={() => setLightboxImage(null)}
        className="absolute top-5 right-5 w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center cursor-pointer transition-colors"
        aria-label="Close image lightbox"
      >
        <X className="w-5 h-5" />
      </button>

      <img
        src={lightboxImage}
        alt="Enlarged view"
        referrerPolicy="no-referrer"
        onClick={(e) => e.stopPropagation()}
        className="max-w-[90vw] max-h-[88vh] rounded-2xl object-contain shadow-2xl cursor-default"
      />
    </div>
  );
};
