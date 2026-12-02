import React, { useEffect, useState } from 'react';
import { ImageOff, Loader2 } from 'lucide-react';

interface SafeImageProps {
  src?: string | null;
  alt: string;
  className?: string;
  fallbackText?: string;
  compact?: boolean;
}

export const SafeImage: React.FC<SafeImageProps> = ({
  src,
  alt,
  className = 'w-full h-44 object-cover rounded-lg',
  fallbackText = 'ไม่สามารถโหลดรูปภาพได้',
  compact = false,
}) => {
  const [hasError, setHasError] = useState(false);
  const [isLoading, setIsLoading] = useState(Boolean(src));

  useEffect(() => {
    setHasError(false);
    setIsLoading(Boolean(src));
  }, [src]);

  if (!src) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-slate-100 border border-slate-200 text-slate-500 rounded-lg ${
          compact ? 'p-2 text-xs' : 'p-4 text-sm min-h-32'
        } ${className}`}
      >
        <ImageOff className={compact ? 'w-4 h-4 mb-1 text-slate-400' : 'w-6 h-6 mb-1.5 text-slate-400'} />
        <span className="text-center font-normal">ยังไม่มีรูปภาพแนบ</span>
      </div>
    );
  }

  if (hasError) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`flex flex-col items-center justify-center bg-red-50/70 border border-red-200 text-red-700 rounded-lg ${
          compact ? 'p-2 text-xs' : 'p-4 text-sm min-h-32'
        } ${className}`}
      >
        <ImageOff className={compact ? 'w-4 h-4 mb-1 text-red-500' : 'w-6 h-6 mb-1.5 text-red-500'} />
        <span className="font-medium text-center">{fallbackText}</span>
        {!compact && (
          <span className="text-xs text-red-500 mt-0.5 text-center truncate max-w-full px-2">
            ({alt})
          </span>
        )}
      </div>
    );
  }

  return (
    <div className="relative overflow-hidden rounded-lg bg-slate-100">
      {isLoading && (
        <div className="absolute inset-0 flex items-center justify-center bg-slate-100 text-slate-500 z-10">
          <Loader2 className="w-5 h-5 animate-spin" />
        </div>
      )}
      <img
        src={src}
        alt={alt}
        referrerPolicy="no-referrer"
        onLoad={() => setIsLoading(false)}
        onError={() => {
          setIsLoading(false);
          setHasError(true);
        }}
        className={className}
      />
    </div>
  );
};
