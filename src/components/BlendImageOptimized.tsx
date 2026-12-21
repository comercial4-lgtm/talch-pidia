import React, { useEffect, useMemo, useRef, useState } from 'react';

export interface BlendImageOptimizedProps {
  src: string;
  alt: string;
  width?: number;
  height?: number;
  sizes?: string;
  className?: string;
  wrapperClassName?: string;
  priority?: boolean;
}

export function buildWebpVariantUrl(
  rawUrl: string,
  suffix: '-360w' | '-640w' | '' = ''
): string | null {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  const match = rawUrl.match(/^((?:https?:\/\/[^?#]+)?\/assets\/[^?#]+?)\.(png|jpe?g)([?#].*)?$/i);
  if (!match) return null;
  return `${match[1]}${suffix}.webp${match[3] || ''}`;
}

export function buildWebpSrcSet(rawUrl: string): string | undefined {
  const w360 = buildWebpVariantUrl(rawUrl, '-360w');
  const w640 = buildWebpVariantUrl(rawUrl, '-640w');
  const wFull = buildWebpVariantUrl(rawUrl, '');
  if (!w360 || !w640 || !wFull) return undefined;
  return `${w360} 360w, ${w640} 640w, ${wFull} 960w`;
}

export function BlendImageOptimized({
  src,
  alt,
  width = 640,
  height = 400,
  sizes = '(max-width: 640px) 92vw, (max-width: 1024px) 46vw, 420px',
  className = 'w-full h-full object-cover',
  wrapperClassName = 'relative w-full aspect-[16/10] overflow-hidden bg-[#F3EDE2] dark:bg-[#1E1A16]',
  priority = false,
}: BlendImageOptimizedProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [shouldLoad, setShouldLoad] = useState<boolean>(priority);
  const [isLoaded, setIsLoaded] = useState<boolean>(false);
  const [webpFailed, setWebpFailed] = useState<boolean>(false);

  const webpSrcSet = useMemo(() => buildWebpSrcSet(src), [src]);
  const fallbackWebp = useMemo(() => buildWebpVariantUrl(src, '-640w'), [src]);

  useEffect(() => {
    if (priority || shouldLoad) return;
    if (typeof window === 'undefined' || typeof IntersectionObserver === 'undefined') {
      setShouldLoad(true);
      return;
    }

    const node = containerRef.current;
    if (!node) {
      setShouldLoad(true);
      return;
    }

    const rect = node.getBoundingClientRect();
    const vh = window.innerHeight || 800;
    if (rect.top <= vh + 240) {
      setShouldLoad(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setShouldLoad(true);
            observer.disconnect();
            break;
          }
        }
      },
      { rootMargin: '240px 0px', threshold: 0.01 }
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [priority, shouldLoad]);

  const activeSrc = !webpFailed && fallbackWebp ? fallbackWebp : src;

  return (
    <div ref={containerRef} className={wrapperClassName}>
      {shouldLoad ? (
        <picture className="block w-full h-full">
          {!webpFailed && webpSrcSet && (
            <source type="image/webp" srcSet={webpSrcSet} sizes={sizes} />
          )}
          <img
            src={activeSrc}
            alt={alt}
            width={width}
            height={height}
            loading={priority ? 'eager' : 'lazy'}
            decoding="async"
            fetchPriority={priority ? 'high' : 'low'}
            onLoad={() => setIsLoaded(true)}
            onError={() => {
              if (!webpFailed) {
                setWebpFailed(true);
              } else {
                setIsLoaded(true);
              }
            }}
            className={`${className} transition-opacity duration-300 motion-reduce:transition-none ${
              isLoaded ? 'opacity-100' : 'opacity-0'
            }`}
          />
        </picture>
      ) : (
        <div
          aria-hidden="true"
          className="w-full h-full bg-[#F3EDE2] dark:bg-[#1E1A16]"
        />
      )}
    </div>
  );
}

export default BlendImageOptimized;
