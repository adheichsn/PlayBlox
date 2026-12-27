"use client";
import { ThemeProvider } from "next-themes";
import { useEffect } from "react";
import { MotionRoot, ToastHost } from "./motion/system";
import { AutoMotionProvider } from "./motion/rotation";
import { useCart } from "@/lib/cart";
export function Providers({
  children,
  demo,
}: {
  children: React.ReactNode;
  demo: boolean;
}) {
  useEffect(() => {
    if (demo) void useCart.persist.rehydrate();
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
