"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// Reading a QR with the camera, where the browser can (BarcodeDetector:
// Chrome on Android and the desktop). Elsewhere — Safari — the phone's own
// camera reads an organisation's door QR and opens /join/<slug> by itself, so
// there is nothing to build there but the hint.

import { useEffect, useRef, useState } from "react";

type Detector = { detect: (source: HTMLVideoElement) => Promise<{ rawValue: string }[]> };

/** Whether this browser reads QR codes itself. */
export const canScanQr = () => typeof window !== "undefined" && "BarcodeDetector" in window;

/** The organisation's slug in a join QR or link (/join/<slug>), or the text as typed. */
export function joinSlug(text: string) {
  const door = text.match(/\/join\/([a-z0-9-]+)/i);
  return (door ? door[1] : text.trim()).toLowerCase();
}

/** The camera, until it sees a QR: its text goes to onCode once. */
export function QrScan({ onCode, onFail }: { onCode: (text: string) => void; onFail: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [live, setLive] = useState(false);
  // The latest handlers: a parent that passes new ones each render must not restart the camera.
  const handlers = useRef({ onCode, onFail });
  useEffect(() => {
    handlers.current = { onCode, onFail };
  });

  useEffect(() => {
    let stream: MediaStream | null = null;
    let timer = 0;
    let done = false;
    const Ctor = (window as unknown as { BarcodeDetector: new (o: { formats: string[] }) => Detector }).BarcodeDetector;
    const detector = new Ctor({ formats: ["qr_code"] });
    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: "environment" } })
      .then(async (media) => {
        stream = media;
        // Unmounted while the browser was asking: the camera it just opened is closed again.
        if (!video.current || done) {
          media.getTracks().forEach((track) => track.stop());
          return;
        }
        video.current.srcObject = media;
        await video.current.play();
        if (done) return;
        setLive(true);
        timer = window.setInterval(async () => {
          if (!video.current || done) return;
          const [first] = await detector.detect(video.current).catch(() => []);
          if (first?.rawValue) {
            done = true;
            handlers.current.onCode(first.rawValue);
          }
        }, 300);
      })
      .catch(() => {
        if (!done) handlers.current.onFail();
      });
    return () => {
      done = true;
      window.clearInterval(timer);
      stream?.getTracks().forEach((track) => track.stop());
    };
  }, []);

  return (
    <div className="relative aspect-square w-full max-w-64 self-center overflow-hidden rounded-2xl bg-foreground">
      <video ref={video} muted playsInline className="size-full object-cover" />
      {live ? <span aria-hidden className="absolute inset-[18%] rounded-2xl border-[3px] border-on-accent/80" /> : null}
    </div>
  );
}
