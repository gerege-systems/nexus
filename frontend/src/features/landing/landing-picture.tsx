import { preload } from "react-dom";

import type { LandingImage } from "@/features/landing/landing-media";

/**
 * One of the landing page's pictures, as a `<picture>`: AVIF first when the
 * deployment supplied it, then its own format, then the plain `src`.
 *
 * Not next/image. These addresses are mostly the deployment's (`/brand/…`,
 * served by a route handler, or another host), the optimiser would have to
 * fetch each of them back through itself, and the images already arrive at
 * the sizes the page asks for. What next/image would add — a reserved box and
 * a priority hint — is two attributes, written here.
 *
 * `priority` is for the one picture that is the page's largest paint: it is
 * preloaded from the document head (React hoists `preload()`), fetched at high
 * priority and decoded eagerly. Everything else is lazy.
 */
export default function LandingPicture({
  image,
  alt,
  sizes,
  priority = false,
  className,
  imgClassName,
}: {
  image: LandingImage;
  alt: string;
  sizes: string;
  priority?: boolean;
  className?: string;
  imgClassName?: string;
}) {
  if (priority) {
    // The set the browser will actually pick from: AVIF when offered — a
    // browser without AVIF ignores a preload typed image/avif — else the
    // default set.
    const set = image.avif ?? image.srcset;
    preload(image.avif ? firstURL(image.avif) : image.src, {
      as: "image",
      fetchPriority: "high",
      ...(set ? { imageSrcSet: set, imageSizes: sizes } : {}),
      ...(image.avif ? { type: "image/avif" } : {}),
    });
  }

  return (
    <picture className={className}>
      {image.avif ? <source type="image/avif" srcSet={image.avif} sizes={sizes} /> : null}
      <img
        src={image.src}
        srcSet={image.srcset}
        sizes={image.srcset ? sizes : undefined}
        width={image.width}
        height={image.height}
        alt={alt}
        className={imgClassName}
        loading={priority ? "eager" : "lazy"}
        decoding={priority ? "sync" : "async"}
        fetchPriority={priority ? "high" : undefined}
      />
    </picture>
  );
}

function firstURL(set: string): string {
  return set.split(",")[0].trim().split(/\s+/)[0];
}
