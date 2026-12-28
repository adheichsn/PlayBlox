"use client";
import { ThemeProvider } from "next-themes";
import { useEffect } from "react";
import { MotionRoot, ToastHost } from "./motion/system";
import { AutoMotionProvider } from "./motion/rotation";
import { useCart } from "@/lib/cart";
import { useCatalogCart } from "@/lib/catalog-cart-store";
export function Providers({
  children,
  demo,
}: {
  children: React.ReactNode;
  demo: boolean;
}) {
  useEffect(() => {
    if (demo) {
      void useCart.persist.rehydrate();
      return;
    }
    const hydrate = () => {
      try {
        Promise.resolve(useCatalogCart.persist?.rehydrate())
          .finally(() => {
            // If storage is blocked the in-memory cart remains usable.
            useCatalogCart.setState({ ready: true });
          })
          .catch(() => undefined);
      } catch {
        useCatalogCart.setState({ ready: true });
      }
    };
    hydrate();
    const sync = (event: StorageEvent) => {
      if (event.key === "playblox-catalog-cart-v1") hydrate();
    };
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, [demo]);
  return (
    <ThemeProvider attribute="class" defaultTheme="light" enableSystem>
      <AutoMotionProvider>
        <MotionRoot>{children}</MotionRoot>
      </AutoMotionProvider>
      <ToastHost />
    </ThemeProvider>
  );
}
