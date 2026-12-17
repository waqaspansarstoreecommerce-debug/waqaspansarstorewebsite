"use client";

import Image from "next/image";
import { useState } from "react";

export function ProductGallery({ name, images, altText }: Readonly<{ name: string; images: string[]; altText?: string }>) {
  const [selectedImage, setSelectedImage] = useState(images[0]);

  return (
    <div>
      <div className="relative aspect-square overflow-hidden rounded-xl border border-sage-light bg-cream">
        {selectedImage ? (
          <Image
            src={selectedImage}
            alt={altText || `${name} product image`}
            fill
            priority
            sizes="(max-width: 1024px) 100vw, 50vw"
            className="object-cover"
          />
        ) : (
          <div className="grid h-full place-items-center p-6 text-center text-sm text-muted" role="img" aria-label="Product image unavailable">
            Product image unavailable
          </div>
        )}
      </div>

      {images.length > 1 ? (
        <div className="mt-3 grid grid-cols-4 gap-3" aria-label="Product image thumbnails">
          {images.map((image, index) => (
            <button
              key={`${image}-${index}`}
              type="button"
              onClick={() => setSelectedImage(image)}
              aria-label={`View ${name} image ${index + 1}`}
              aria-pressed={selectedImage === image}
              className={`relative aspect-square overflow-hidden rounded-lg border bg-cream ${selectedImage === image ? "border-gold" : "border-sage-light"}`}
            >
              <Image src={image} alt="" fill sizes="120px" className="object-cover" />
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
