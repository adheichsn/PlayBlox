"use client";
import { useState } from "react";
import Image from "next/image";
import { ImageIcon } from "lucide-react";

// A missing/corrupt custom asset must not break the card layout.
function Asset({
  src,
  alt,
  priority,
  sizes,
}: {
  src: string;
  alt: string;
  priority: boolean;
  sizes: string;
}) {
  const [failed, setFailed] = useState(false);
  return failed || !src ? (
    <span
      className="art-fallback"
      role={alt ? "img" : undefined}
      aria-label={alt || undefined}
      aria-hidden={alt ? undefined : true}
    >
      <ImageIcon size={24} />
    </span>
  ) : (
    <Image
      src={src}
      alt={alt}
      fill
      sizes={sizes}
      priority={priority}
      onLoad={(event) => {
        if (
          !priority &&
          !window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ) {
          event.currentTarget.animate?.([{ opacity: 0.5 }, { opacity: 1 }], {
            duration: 280,
            easing: "ease-out",
          });
        }
      }}
      onError={() => setFailed(true)}
    />
  );
}
export function Art({
  src,
  alt = "",
  className = "",
  priority = false,
}: {
  src: string;
  alt?: string;
  className?: string;
  priority?: boolean;
}) {
  const sizes =
    className.includes("detail") || className.includes("catalog-cover")
      ? "(max-width: 640px) 90vw, 360px"
      : className.includes("drawer") ||
          className.includes("search") ||
          className.includes("cart-art")
        ? "96px"
        : className.includes("promo")
          ? "(max-width: 767px) 50vw, 480px"
          : className.includes("guide")
            ? "(max-width: 767px) 50vw, 420px"
            : "(max-width: 640px) 45vw, (max-width: 1024px) 30vw, 260px";
  return (
    <span className={"art " + className}>
      <Asset key={src} src={src} alt={alt} priority={priority} sizes={sizes} />
    </span>
  );
}
