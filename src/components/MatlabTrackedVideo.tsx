import React, { useEffect, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, Lock } from 'lucide-react';

/*
  YouTube video that tracks progress and unlocks something once the end is reached.

  - Seeking is allowed (students may have watched part of it on another device),
    but the UI deliberately doesn't advertise that.
  - Progress = furthest point reached; saved in this browser (per roll number + video),
    so leaving halfway resumes from there.
  - `onComplete` fires once playback reaches the end (also immediately on load if it
    was already completed earlier in this browser).

  This is a nudge, not proof: someone with browser dev tools could get around it.
*/

/* ---------- Minimal YouTube IFrame API types ---------- */

interface YTPlayer {
  getCurrentTime(): number;
  getDuration(): number;
  seekTo(seconds: number, allowSeekAhead: boolean): void;
  destroy(): void;
}

interface YTNamespace {
  Player: new (
    el: HTMLElement,
    opts: {
      videoId: string;
      host?: string;
      playerVars?: Record<string, string | number>;
      events?: {
        onReady?: () => void;
        onStateChange?: (e: { data: number }) => void;
        onError?: (e: { data: number }) => void;
      };
    }
  ) => YTPlayer;
  PlayerState: { ENDED: number; PLAYING: number };
}

declare global {
  interface Window {
    YT?: YTNamespace;
    onYouTubeIframeAPIReady?: () => void;
  }
}

let ytApiPromise: Promise<YTNamespace> | null = null;

function loadYouTubeApi(): Promise<YTNamespace> {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  if (!ytApiPromise) {
    ytApiPromise = new Promise((resolve, reject) => {
      const prev = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => {
        prev?.();
        if (window.YT) resolve(window.YT);
      };
      const s = document.createElement('script');
      s.src = 'https://www.youtube.com/iframe_api';
      s.async = true;
      s.onerror = () => {
        ytApiPromise = null;
        reject(new Error('YouTube API failed to load'));
      };
      document.head.appendChild(s);
    });
  }
  return ytApiPromise;
}

/* ---------- Helpers ---------- */

function youTubeId(url: string): string | null {
  const m = url.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([\w-]{11})/);
  return m ? m[1] : null;
}

interface Saved {
  max: number; // furthest second watched
  done: boolean;
}

const readSaved = (key: string): Saved => {
  try {
    const raw = localStorage.getItem(key);
    if (raw) {
      const v = JSON.parse(raw);
      return { max: Number(v.max) || 0, done: !!v.done };
    }
  } catch {
    /* storage unavailable */
  }
  return { max: 0, done: false };
};

const writeSaved = (key: string, v: Saved) => {
  try {
    localStorage.setItem(key, JSON.stringify(v));
  } catch {
    /* storage unavailable */
  }
};

const TICK_MS = 500;
// The last few seconds can be skipped by the "ended" event; treat this as the end.
const END_SLACK = 3;

/* ---------- Component ---------- */

export const TrackedVideo: React.FC<{
  url: string;
  title: string;
  storageKey: string;
  onComplete: () => void;
}> = ({ url, title, storageKey, onComplete }) => {
  const videoId = youTubeId(url);
  const hostRef = useRef<HTMLDivElement>(null);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  const [done, setDone] = useState(() => readSaved(storageKey).done);
  const [loadError, setLoadError] = useState(false);

  // Already completed earlier in this browser -> unlock straight away.
  useEffect(() => {
    if (done) onCompleteRef.current();
  }, [done]);

  useEffect(() => {
    if (!videoId || !hostRef.current) return;

    const host = hostRef.current;
    const mount = document.createElement('div');
    mount.className = 'absolute inset-0 h-full w-full';
    host.appendChild(mount);

    const saved = readSaved(storageKey);
    let maxWatched = saved.max;
    let completed = saved.done;
    let player: YTPlayer | null = null;
    let timer: number | undefined;
    let cancelled = false;

    const markDone = () => {
      if (completed) return;
      completed = true;
      writeSaved(storageKey, { max: maxWatched, done: true });
      setDone(true);
    };

    const tick = () => {
      if (!player) return;
      const t = player.getCurrentTime();
      const d = player.getDuration();
      if (!d) return;

      if (t > maxWatched) {
        maxWatched = t;
        writeSaved(storageKey, { max: maxWatched, done: completed });
      }
      if (!completed && maxWatched >= d - END_SLACK) markDone();
    };

    loadYouTubeApi()
      .then((YT) => {
        if (cancelled) return;
        player = new YT.Player(mount, {
          videoId,
          host: 'https://www.youtube-nocookie.com',
          playerVars: {
            rel: 0,
            playsinline: 1,
            modestbranding: 1,
            // Resume where they left off (a few seconds back for context).
            start: completed ? 0 : Math.max(0, Math.floor(maxWatched) - 3),
          },
          events: {
            onReady: () => {
              timer = window.setInterval(tick, TICK_MS);
              tick();
            },
            onStateChange: (e) => {
              if (e.data === YT.PlayerState.ENDED) markDone();
            },
            onError: () => setLoadError(true),
          },
        });
      })
      .catch(() => {
        if (!cancelled) setLoadError(true);
      });

    return () => {
      cancelled = true;
      window.clearInterval(timer);
      try {
        player?.destroy();
      } catch {
        /* already gone */
      }
      host.innerHTML = '';
    };
  }, [videoId, storageKey]);

  return (
    <div>
      <div
        ref={hostRef}
        className="relative w-full overflow-hidden rounded-xl border border-[#f2a516]/30 bg-black/70 aspect-video"
        title={title}
      >
        {(!videoId || loadError) && (
          <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 p-6 text-center bg-black/80 dune-body">
            <AlertCircle size={26} className="text-red-300" />
            <p className="text-sm text-[#f6ead0]/85">
              The video couldn't load. Please refresh the page; if you use an ad blocker, allow YouTube on this site.
            </p>
          </div>
        )}
      </div>

      <div className="mt-3 dune-body text-xs">
        {done ? (
          <span className="flex items-center gap-1.5 text-[#f2a516] font-semibold">
            <CheckCircle2 size={14} /> Lecture completed — submission unlocked
          </span>
        ) : (
          <span className="flex items-center gap-1.5 dune-muted">
            <Lock size={13} /> Finish the lecture to unlock submission
          </span>
        )}
      </div>
    </div>
  );
};
