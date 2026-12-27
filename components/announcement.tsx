"use client";

import { useEffect, useState } from "react";

import { useRotationGate } from "./motion/rotation";

export function AnnouncementBar({
  announcements,
}: {
  announcements: string[];
}) {
  const [index, setIndex] = useState(0);
  const { allowed, handlers } = useRotationGate();

  useEffect(() => {
    if (!allowed || announcements.length < 2) return;
    const timer = window.setTimeout(
      () => setIndex((previous) => (previous + 1) % announcements.length),
      4500,
    );
    return () => window.clearTimeout(timer);
  }, [allowed, index, announcements.length]);

  return (
    <div
      className="announce announcement-bar"
      {...handlers}
      aria-label="Informasi PLAYBLOX"
    >
      <span className="announce-status">
        <span className="preview-dot" aria-hidden="true" />
        Uji coba · Pembayaran dan pengiriman belum aktif
      </span>
      {!!announcements.length && (
        <>
          <span className="announce-separator" aria-hidden="true" />
          <span className="announce-rotator" aria-live="off">
            {announcements.map((message, i) => (
              <span
                key={i}
                className="announce-message"
                data-active={index % announcements.length === i}
                aria-hidden={index % announcements.length !== i}
              >
                {message}
              </span>
            ))}
          </span>
        </>
      )}
    </div>
  );
}
