"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  type FocusEvent,
  type ReactNode,
} from "react";
import type useEmblaCarousel from "embla-carousel-react";

const preferenceKey = "playblox:automatic-motion";
type Preferences = {
  ready: boolean;
  enabled: boolean;
  reduced: boolean;
  visible: boolean;
  toggle: () => void;
};
const MotionPreferences = createContext<Preferences>({
  ready: false,
  enabled: true,
  reduced: false,
  visible: false,
  toggle: () => {},
});

// One preference for all automatically changing content, persisted locally.
// System reduced-motion always takes precedence.
export function AutoMotionProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [enabled, setEnabled] = useState(true);
  const [reduced, setReduced] = useState(false);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const syncMedia = () => setReduced(media.matches);
    const syncVisibility = () => setVisible(!document.hidden);
    try {
      setEnabled(localStorage.getItem(preferenceKey) !== "off");
    } catch {
      // Still allow a session-only preference if storage is unavailable.
    }
    syncMedia();
    syncVisibility();
    setReady(true);
    media.addEventListener("change", syncMedia);
    document.addEventListener("visibilitychange", syncVisibility);
    return () => {
      media.removeEventListener("change", syncMedia);
      document.removeEventListener("visibilitychange", syncVisibility);
    };
  }, []);

  const toggle = () => {
    if (!ready || reduced) return;
    const next = !enabled;
    setEnabled(next);
    try {
      localStorage.setItem(preferenceKey, next ? "on" : "off");
    } catch {
      // State remains usable without storage.
    }
  };

  return (
    <MotionPreferences.Provider
      value={{ ready, enabled, reduced, visible, toggle }}
    >
      {children}
    </MotionPreferences.Provider>
  );
}

export function MotionPreferenceButton() {
  const { ready, enabled, reduced, toggle } = useContext(MotionPreferences);
  return (
    <button
      type="button"
      className="auto-motion-setting"
      role="switch"
      aria-label="Animasi otomatis"
      aria-checked={enabled && !reduced}
      disabled={!ready || reduced}
      onClick={toggle}
    >
      <span>Animasi otomatis</span>
      <span className="motion-setting-state">
        {reduced ? "Nonaktif (sistem)" : enabled ? "Aktif" : "Nonaktif"}
      </span>
      <span className="motion-switch" aria-hidden="true" />
    </button>
  );
}

// Stop timers when the region is offscreen, hovered, focused, or in a hidden tab.
export function useRotationGate() {
  const { ready, enabled, reduced, visible } = useContext(MotionPreferences);
  const [root, setRoot] = useState<HTMLElement | null>(null);
  const [inView, setInView] = useState(false);
  const [hover, setHover] = useState(false);
  const [focus, setFocus] = useState(false);

  useEffect(() => {
    if (!root) return;
    if (!("IntersectionObserver" in window)) {
      setInView(true);
      return;
    }
    const observer = new IntersectionObserver(
      ([entry]) =>
        setInView(entry.isIntersecting && entry.intersectionRatio >= 0.15),
      { threshold: [0, 0.15] },
    );
    observer.observe(root);
    return () => observer.disconnect();
  }, [root]);

  return {
    allowed:
      ready && enabled && !reduced && visible && inView && !hover && !focus,
    handlers: {
      ref: setRoot,
      onMouseEnter: () => setHover(true),
      onMouseLeave: () => setHover(false),
      onFocusCapture: () => setFocus(true),
      onBlurCapture: (event: FocusEvent<HTMLElement>) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setFocus(false);
      },
    },
  };
}

type CarouselApi = ReturnType<typeof useEmblaCarousel>[1];

export function useCarouselRotation(api: CarouselApi, delay: number) {
  const { allowed, handlers } = useRotationGate();
  const [selected, setSelected] = useState(0);
  const [snaps, setSnaps] = useState<number[]>([]);
  const [visibleSlides, setVisibleSlides] = useState<number[] | null>(null);
  const [canPrev, setCanPrev] = useState(false);
  const [canNext, setCanNext] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    if (!api) return;
    const sync = () => {
      setSelected(api.selectedScrollSnap());
      setSnaps(api.scrollSnapList());
      setCanPrev(api.canScrollPrev());
      setCanNext(api.canScrollNext());
    };
    const syncVisible = () => {
      const indexes = api.slidesInView();
      if (indexes.length) setVisibleSlides(indexes);
    };
    const reinit = () => {
      sync();
      syncVisible();
      setDragging(false);
      setRevision((v) => v + 1);
    };
    const down = () => setDragging(true);
    const up = () => {
      setDragging(false);
      setRevision((v) => v + 1);
    };
    sync();
    syncVisible();
    api.on("select", sync);
    api.on("reInit", reinit);
    api.on("slidesInView", syncVisible);
    api.on("pointerDown", down);
    api.on("pointerUp", up);
    return () => {
      api.off("select", sync);
      api.off("reInit", reinit);
      api.off("slidesInView", syncVisible);
      api.off("pointerDown", down);
      api.off("pointerUp", up);
    };
  }, [api]);

  const running = Boolean(
    api && allowed && !dragging && snaps.length > 1 && canNext,
  );
  useEffect(() => {
    if (!running || !api) return;
    const timer = window.setTimeout(() => api.scrollNext(), delay);
    return () => window.clearTimeout(timer);
  }, [api, running, delay, selected, revision]);

  return {
    selected,
    snaps,
    visibleSlides,
    canPrev,
    canNext,
    running,
    revision,
    handlers,
  };
}
