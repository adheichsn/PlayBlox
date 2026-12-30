"use client";
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { usePathname } from "next/navigation";
import { CheckCircle2, CircleAlert, Info, X } from "lucide-react";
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

type ToastTone = "success" | "warning" | "error" | "info";
type ToastDetail = { title: string; description: string; tone?: ToastTone };
export function notify(
  title: string,
  description: string,
  tone: ToastTone = "success",
) {
  window.dispatchEvent(
    new CustomEvent<ToastDetail>("playblox:toast", {
      detail: { title, description, tone },
    }),
  );
}
export function ToastHost() {
  const [toast, setToast] = useState<ToastDetail | null>(null);
  const [hover, setHover] = useState(false);
  const [focus, setFocus] = useState(false);
  useEffect(() => {
    const handler = (event: Event) => {
      setToast((event as CustomEvent<ToastDetail>).detail);
    };
    window.addEventListener("playblox:toast", handler);
    return () => window.removeEventListener("playblox:toast", handler);
  }, []);
  useEffect(() => {
    if (!toast || hover || focus) return;
    const timer = window.setTimeout(() => setToast(null), 6500);
    return () => window.clearTimeout(timer);
  }, [toast, hover, focus]);
  const Icon =
    toast?.tone === "error" || toast?.tone === "warning"
      ? CircleAlert
      : toast?.tone === "info"
        ? Info
        : CheckCircle2;
  return (
    <div className="toast-host">
      {/* Keep the live region mounted so subsequent messages are announced. */}
      <div
        role="status"
        aria-live="polite"
        aria-atomic="true"
        className="sr-only"
      >
        {toast && toast.title + ". " + toast.description}
      </div>
      {toast && (
        <div
          className="motion-toast pb-toast"
          data-tone={toast.tone || "success"}
          onMouseEnter={() => setHover(true)}
          onMouseLeave={() => setHover(false)}
          onFocusCapture={() => setFocus(true)}
          onBlurCapture={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget))
              setFocus(false);
          }}
        >
          <span className="pb-toast-icon">
            <Icon size={21} aria-hidden="true" />
          </span>
          <div className="pb-toast-copy">
            <strong>{toast.title}</strong>
            <p>{toast.description}</p>
          </div>
          <button
            className="icon-btn"
            aria-label="Tutup notifikasi"
            onClick={() => {
              setToast(null);
              setHover(false);
              setFocus(false);
            }}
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
