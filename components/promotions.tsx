"use client";

import Link from "next/link";
import useEmblaCarousel from "embla-carousel-react";
import { ChevronLeft, ChevronRight, ArrowRight } from "lucide-react";
import { banners } from "@/lib/banners";
import { Art } from "./art";
import { useCarouselRotation } from "./motion/rotation";

const slides = banners.filter((b) => b.enabled);

export function Promotions() {
  const [ref, api] = useEmblaCarousel({
    loop: slides.length > 1,
    duration: 34,
    breakpoints: { "(prefers-reduced-motion: reduce)": { duration: 0 } },
  });
  const { selected, canPrev, canNext, running, revision, handlers } =
    useCarouselRotation(api, 5500);

  if (!slides.length) return null;

  return (
    <section
      className="promo-carousel cinematic-promo"
      aria-label="Pilihan dan promosi PLAYBLOX"
      aria-roledescription="carousel"
      data-rotating={running}
      {...handlers}
    >
      <div className="promo-viewport" ref={ref}>
        <div className="promo-track">
          {slides.map((b, i) => (
            <div
              className="promo-slide"
              key={b.id}
              data-active={i === selected}
              inert={i !== selected}
              aria-hidden={i !== selected}
            >
              <Link
                href={b.href}
                className="promo-banner"
                style={{ backgroundColor: b.color }}
                tabIndex={i === selected ? 0 : -1}
              >
                <div
                  className={
                    i === selected ? "promo-copy active" : "promo-copy"
                  }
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
            disabled={!canPrev}
            onClick={() => api?.scrollPrev()}
          >
            <ChevronLeft size={19} />
          </button>
          <div className="promo-dots">
            {slides.map((b, i) => (
              <button
                type="button"
                key={b.id}
                aria-label={`Banner ${b.label}`}
                aria-current={selected === i ? "true" : undefined}
                onClick={() => api?.scrollTo(i)}
              >
                <span className="rotation-dot">
                  {selected === i && running && (
                    <span
                      className="rotation-fill"
                      key={`${selected}-${revision}`}
                    />
                  )}
                </span>
              </button>
            ))}
          </div>
          <button
            type="button"
            aria-label="Banner berikutnya"
            disabled={!canNext}
            onClick={() => api?.scrollNext()}
          >
            <ChevronRight size={19} />
          </button>
        </div>
      )}
    </section>
  );
}
