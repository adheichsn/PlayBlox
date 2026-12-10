"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import useEmblaCarousel from "embla-carousel-react";
import { ArrowLeft, ArrowRight, Pause, Play } from "lucide-react";
import { banners } from "@/lib/banners";
import { Art } from "./art";
const slides = banners.filter((b) => b.enabled);
export function Promotions() {
  const [ref, api] = useEmblaCarousel({
    loop: slides.length > 1,
    duration: 32,
    breakpoints: { "(prefers-reduced-motion: reduce)": { duration: 0 } },
  });
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [hover, setHover] = useState(false);
  const [focus, setFocus] = useState(false);
  const [reduced, setReduced] = useState(true);
  const [visible, setVisible] = useState(true);
  const [inView, setInView] = useState(false);
  const [root, setRoot] = useState<HTMLElement | null>(null);
  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => {
      setReduced(media.matches);
      setVisible(!document.hidden);
    };
    sync();
    media.addEventListener("change", sync);
    document.addEventListener("visibilitychange", sync);
    return () => {
      media.removeEventListener("change", sync);
      document.removeEventListener("visibilitychange", sync);
    };
  }, []);
  useEffect(() => {
    if (!root) return;
    if (!("IntersectionObserver" in window)) {
      setInView(true);
      return;
    }
    const observer = new IntersectionObserver(
      ([entry]) => setInView(entry.isIntersecting),
      { threshold: 0.25 },
    );
    observer.observe(root);
    return () => observer.disconnect();
  }, [root]);
  useEffect(() => {
    if (!api) return;
    const sync = () => setIndex(api.selectedScrollSnap());
    sync();
    api.on("select", sync);
    api.on("reInit", sync);
    return () => {
      api.off("select", sync);
      api.off("reInit", sync);
    };
  }, [api]);
  useEffect(() => {
    if (
      !api ||
      paused ||
      hover ||
      focus ||
      reduced ||
      !visible ||
      !inView ||
      slides.length < 2
    )
      return;
    const timer = setInterval(() => api.scrollNext(), 5000);
    return () => clearInterval(timer);
  }, [api, paused, hover, focus, reduced, visible, inView, index]);
  if (!slides.length) return null;
  return (
    <section
      ref={setRoot}
      className="promo-carousel"
      aria-label="Pilihan dan promosi PLAYBLOX"
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      onFocusCapture={() => setFocus(true)}
      onBlurCapture={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setFocus(false);
      }}
    >
      <div className="promo-viewport" ref={ref}>
        <div className="promo-track">
          {slides.map((b, i) => (
            <div
              className="promo-slide"
              key={b.id}
              inert={i !== index}
              aria-hidden={i !== index}
            >
              <Link
                href={b.href}
                className="promo-banner"
                style={{ backgroundColor: b.color }}
                tabIndex={i === index ? 0 : -1}
              >
                <div
                  className={i === index ? "promo-copy active" : "promo-copy"}
                >
                  <span className="eyebrow light">{b.label}</span>
                  <h2>{b.title}</h2>
                  <p>{b.description}</p>
                  <span className="btn white-btn">
                    {b.cta} <ArrowRight size={16} />
                  </span>
                </div>
                <Art src={b.art} className="promo-art" priority={i === 0} />
              </Link>
            </div>
          ))}
        </div>
      </div>
      {slides.length > 1 && (
        <div className="promo-controls">
          <button
            type="button"
            aria-label="Banner sebelumnya"
            onClick={() => api?.scrollPrev()}
          >
            <ArrowLeft size={16} />
          </button>
          <div className="promo-dots">
            {slides.map((b, i) => (
              <button
                type="button"
                key={b.id}
                aria-label={`Banner ${b.label}`}
                aria-current={index === i ? "true" : undefined}
                onClick={() => api?.scrollTo(i)}
              >
                <span />
              </button>
            ))}
          </div>
          <button
            type="button"
            aria-label="Banner berikutnya"
            onClick={() => api?.scrollNext()}
          >
            <ArrowRight size={16} />
          </button>
          <button
            type="button"
            disabled={reduced}
            aria-label={
              paused ? "Jalankan rotasi banner" : "Jeda rotasi banner"
            }
            onClick={() => setPaused((v) => !v)}
          >
            {paused || reduced ? <Play size={15} /> : <Pause size={15} />}
          </button>
        </div>
      )}
    </section>
  );
}
