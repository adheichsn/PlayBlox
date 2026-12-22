"use client";
import { ThemeProvider } from "next-themes";
import { useEffect } from "react";
import { MotionRoot, ToastHost } from "./motion/system";
import { AutoMotionProvider } from "./motion/rotation";
import { useCart } from "@/lib/cart";
export function Providers({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    void useCart.persist.rehydrate();
  }, []);
  return (
    <ThemeProvider attribute="class" defaultTheme="light" enableSystem>
      <AutoMotionProvider>
        <MotionRoot>{children}</MotionRoot>
      </AutoMotionProvider>
      <ToastHost />
    </ThemeProvider>
  );
}
