"use client";
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { usePathname } from "next/navigation";
import { CheckCircle2, X } from "lucide-react";
import { money } from "@/lib/catalog";

export const motionEase = "cubic-bezier(.22,1,.36,1)";
export const reducedMotion = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// Never hide SSR content. Reveal only sections crossing the viewport after hydration.
export function MotionRoot({ children }: { children: ReactNode }) {
  const path = usePathname();
  useEffect(() => {
    if (reducedMotion() || !("IntersectionObserver" in window)) return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          observer.unobserve(entry.target);
          if (!reducedMotion())
            entry.target.animate?.(
              [
                { opacity: 0.82, transform: "translateY(10px)" },
                { opacity: 1, transform: "translateY(0)" },
              ],
              { duration: 420, easing: motionEase },
            );
        }
      },
      { threshold: 0.12 },
    );
    document
      .querySelectorAll("main .section, main .trust-strip, main .robux-strip")
      .forEach((el) => {
        if (el.getBoundingClientRect().top >= window.innerHeight)
          observer.observe(el);
      });
    return () => observer.disconnect();
  }, [path]);
  return <>{children}</>;
}

// FLIP: retained cards move from their old position; new cards enter with a bounded stagger.
export function MotionGrid({
  children,
  className,
}: {
  children: ReactNode;
  className: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const previous = useRef(new Map<string, { x: number; y: number }>());
  const running = useRef(new Map<string, Animation>());
  useLayoutEffect(() => {
    const elements = Array.from(
      ref.current?.querySelectorAll<HTMLElement>(
        ":scope > [data-motion-key]",
      ) ?? [],
    );
    const next = new Map<string, { x: number; y: number }>();
    const origin = ref.current?.getBoundingClientRect();
    for (const anim of running.current.values()) anim.cancel();
    running.current.clear();
    elements.forEach((el, index) => {
      const key = el.dataset.motionKey;
      if (!key || !origin) return;
      const rect = el.getBoundingClientRect();
      const box = { x: rect.left - origin.left, y: rect.top - origin.top };
      const before = previous.current.get(key);
      next.set(key, box);
      if (reducedMotion() || !el.animate) return;
      if (!before) {
        running.current.set(
          key,
          el.animate(
            [
              { opacity: 0.65, translate: "0 8px" },
              { opacity: 1, translate: "0 0" },
            ],
            {
              duration: 320,
              delay: Math.min(index, 6) * 35,
              easing: motionEase,
              fill: "backwards",
            },
          ),
        );
      } else {
        const x = before.x - box.x,
          y = before.y - box.y;
        if (Math.abs(x) + Math.abs(y) > 2 && Math.abs(x) + Math.abs(y) < 1200) {
          running.current.set(
            key,
            el.animate([{ translate: `${x}px ${y}px` }, { translate: "0 0" }], {
              duration: 300,
              easing: motionEase,
            }),
          );
        }
      }
    });
    previous.current = next;
  });
  useEffect(() => {
    const active = running.current;
    return () => {
      for (const anim of active.values()) anim.cancel();
      active.clear();
    };
  }, []);
  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}

// Display the exact price immediately; animate its presentation, never intermediate payable values.
export function AnimatedPrice({ value }: { value: number }) {
  return (
    <span className="motion-price" key={value}>
      {money(value)}
    </span>
  );
}

type ToastDetail = { title: string; description: string };
export function notify(title: string, description: string) {
  window.dispatchEvent(
    new CustomEvent<ToastDetail>("playblox:toast", {
      detail: { title, description },
    }),
  );
}
export function ToastHost() {
  const [toast, setToast] = useState<ToastDetail | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    const handler = (event: Event) => {
      setToast((event as CustomEvent<ToastDetail>).detail);
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => setToast(null), 3500);
    };
    window.addEventListener("playblox:toast", handler);
    return () => {
      window.removeEventListener("playblox:toast", handler);
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);
  return (
    <div
      className="toast-host"
      role="status"
      aria-live="polite"
      aria-atomic="true"
    >
      {toast && (
        <div className="motion-toast">
          <CheckCircle2 size={22} />
          <div>
            <strong>{toast.title}</strong>
            <p>{toast.description}</p>
          </div>
          <button
            className="icon-btn"
            aria-label="Tutup notifikasi"
            onClick={() => setToast(null)}
          >
            <X size={17} />
          </button>
        </div>
      )}
    </div>
  );
}

// Track active filter without changing keyboard focus or selection semantics.
export function MotionTabs({
  children,
  className = "chips",
  label,
}: {
  children: ReactNode;
  className?: string;
  label: string;
}) {
  const root = useRef<HTMLDivElement>(null);
  const indicator = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const box = root.current,
      line = indicator.current;
    if (!box || !line) return;
    const selected = box.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (!selected) return;
    const measure = () => {
      const rect = selected.getBoundingClientRect(),
        outer = box.getBoundingClientRect();
      line.style.width = `${Math.max(0, rect.width - 12)}px`;
      line.style.transform = `translateX(${rect.left - outer.left + box.scrollLeft + 6}px)`;
    };
    measure();
    if (!("ResizeObserver" in window)) return;
    const observer = new ResizeObserver(measure);
    observer.observe(box);
    observer.observe(selected);
    return () => observer.disconnect();
  });
  return (
    <div
      ref={root}
      className={`${className} motion-tabs`}
      role="group"
      aria-label={label}
    >
      {children}
      <span
        className="motion-tab-indicator"
        aria-hidden="true"
        ref={indicator}
      />
    </div>
  );
}
