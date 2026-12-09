import { useState } from 'react';
import { PoloCrest } from './PoloCrest';

interface SmartImageProps {
  src: string;
  alt: string;
  className?: string;
  eager?: boolean;
}

export function SmartImage({ src, alt, className = '', eager = false }: SmartImageProps) {
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);

  if (failed || !src) {
    return (
      <div
        className={`relative flex flex-col items-center justify-center bg-gradient-to-br from-[#EAE4D8] to-[#DCD4C5] dark:from-[#1B1916] dark:to-[#11100E] text-[#181512]/65 dark:text-[#C9A76E]/70 select-none p-4 text-center ${className}`}
      >
        <PoloCrest className="w-10 h-10 mb-2 opacity-80" animate={false} />
        <span className="text-[11px] font-medium line-clamp-2 max-w-[140px]">{alt}</span>
      </div>
    );
  }

  return (
    <div className={`relative overflow-hidden bg-[#EAE4D8] dark:bg-[#191714] ${className}`}>
      {!loaded && (
        <div className="animate-skeleton absolute inset-0 bg-gradient-to-br from-[#EAE4D8] via-[#F4F1EA] to-[#DFD8CA] dark:from-[#191714] dark:via-[#24211D] dark:to-[#141310]" />
      )}
      <img
        src={src}
        alt={alt}
        loading={eager ? 'eager' : 'lazy'}
        decoding="async"
        referrerPolicy="no-referrer"
        onLoad={() => setLoaded(true)}
        onError={() => setFailed(true)}
        className={`w-full h-full object-cover transition-opacity duration-300 ${
          loaded ? 'opacity-100' : 'opacity-0'
        }`}
      />
    </div>
  );
}
