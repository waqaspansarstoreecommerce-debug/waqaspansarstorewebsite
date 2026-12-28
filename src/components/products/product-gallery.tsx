"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";

export function ProductGallery({ name, images, altText }: Readonly<{ name: string; images: string[]; altText?: string }>) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const touchX = useRef<number | null>(null);
  const count = images.length;
  const go = useCallback((next: number) => {
    if (count === 0) return;
    setIndex(((next % count) + count) % count);
  }, [count]);
  useEffect(() => {
    if (count < 2 || paused) return;
    const timer = window.setInterval(() => setIndex((current) => (current + 1) % count), 3500);
    return () => window.clearInterval(timer);
  }, [count, paused]);
  return (
    <div onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}>
      <div className="relative aspect-square overflow-hidden rounded-xl border border-sage-light bg-cream"
        onTouchStart={(event) => { touchX.current = event.touches[0].clientX; }}
        onTouchEnd={(event) => {
          if (touchX.current === null) return;
          const delta = event.changedTouches[0].clientX - touchX.current;
          if (Math.abs(delta) > 40) go(index + (delta < 0 ? 1 : -1));
          touchX.current = null;
        }}>
        {count > 0 ? (
          <div className="flex h-full transition-transform duration-500 ease-out" style={{ transform: `translateX(-${index * 100}%)` }}>
            {images.map((image, imageIndex) => (
              <div key={`${image}-${imageIndex}`} className="relative h-full w-full shrink-0">
                <Image src={image} alt={altText || `${name} product image ${imageIndex + 1}`} fill priority={imageIndex === 0} sizes="(max-width: 1024px) 100vw, 50vw" className="object-cover" />
              </div>
            ))}
          </div>
        ) : (
          <div className="grid h-full place-items-center p-6 text-center text-sm text-muted">Product image unavailable</div>
        )}
        {count > 1 ? (
          <>
            <button type="button" onClick={() => go(index - 1)} aria-label="Previous image" className="absolute left-3 top-1/2 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-full bg-white/90 text-lg font-bold text-forest shadow">‹</button>
            <button type="button" onClick={() => go(index + 1)} aria-label="Next image" className="absolute right-3 top-1/2 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-full bg-white/90 text-lg font-bold text-forest shadow">›</button>
            <div className="absolute bottom-3 left-1/2 flex -translate-x-1/2 gap-2">
              {images.map((image, dotIndex) => (
                <button key={`dot-${image}-${dotIndex}`} type="button" onClick={() => go(dotIndex)} aria-label={`View image ${dotIndex + 1}`} className={`h-2.5 rounded-full transition-all ${dotIndex === index ? "w-7 bg-gold" : "w-2.5 bg-white/80"}`} />
              ))}
            </div>
          </>
        ) : null}
      </div>
      {count > 1 ? (
        <div className="mt-3 grid grid-cols-3 gap-3" aria-label="Product image thumbnails">
          {images.map((image, thumbIndex) => (
            <button key={`thumb-${image}-${thumbIndex}`} type="button" onClick={() => go(thumbIndex)} aria-label={`View ${name} image ${thumbIndex + 1}`} aria-pressed={index === thumbIndex} className={`relative aspect-square overflow-hidden rounded-lg border bg-cream ${index === thumbIndex ? "border-gold" : "border-sage-light"}`}>
              <Image src={image} alt="" fill sizes="160px" className="object-cover" />
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
