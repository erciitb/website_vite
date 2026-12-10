import React, { useEffect, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, Lock } from 'lucide-react';
import { PROGRESS_SCRIPT_URL } from './MatlabShared';

/*
  YouTube video that tracks progress and unlocks something once the end is reached.

  Progress
  - Progress = the furthest point reached (rewinding never lowers it).
  - Every 20 s it is sent to the progress Google Sheet (apps-script/matlab-video-progress.gs),
    also when the tab is hidden/closed, and right away when the video is finished.
  - The SHEET is the source of truth: on load the stored time is fetched from it and playback
    resumes from there, and clearing a student's Time cell resets them (also their unlock).
    This browser's copy is only used when the sheet can't be reached (or isn't set up).
    A finished video stays unlocked, also on another device.

  Unlock: at `unlockAfter` seconds watched, or the end if the video is shorter.

  Skip checks (only until unlocked; flags go to the sheet's "Flags" tab,
  the student is never told):
  - Resume allowance: after a reload they may jump up to RESUME_GRACE (1 min) past the
    stored point without anything being counted.
  - Jumping more than 1 min into unwatched video -> flag SKIPPED_AHEAD.
  - Small jumps into unwatched video (e.g. +10 s) IN A ROW are counted (kept across reloads):
    FREE_SKIPS in a row are allowed, every one after that -> flag REPEATED_SKIPPING.
    Watching STREAK_RESET seconds of new video normally resets the count to 0.
  - Rewinding and jumping around inside the part already watched is always fine.

  This is a deterrent, not proof: someone with browser dev tools could get around it.
*/

/* ---------- Minimal YouTube IFrame API types ---------- */

interface YTPlayer {
  getCurrentTime(): number;
  getDuration(): number;
  getPlayerState(): number;
  getPlaybackRate(): number;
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
  skips: number; // small forward skips into unwatched video, in a row
}

const readSaved = (key: string): Saved => {
  try {
    const raw = localStorage.getItem(key);
    if (raw) {
      const v = JSON.parse(raw);
      return { max: Number(v.max) || 0, done: !!v.done, skips: Number(v.skips) || 0 };
    }
  } catch {
    /* storage unavailable */
  }
  return { max: 0, done: false, skips: 0 };
};

const writeSaved = (key: string, v: Saved) => {
  try {
    localStorage.setItem(key, JSON.stringify(v));
  } catch {
    /* storage unavailable */
  }
};

// Progress stored in the sheet.
//  ok             -> the sheet answered: `time` is the truth (0 if the cell is empty)
//  not-registered -> roll not in the progress sheet
//  unavailable    -> no sheet configured, or it couldn't be reached
type ServerProgress = { status: 'ok'; time: number } | { status: 'not-registered' } | { status: 'unavailable' };

async function fetchServerTime(scriptUrl: string, roll: string): Promise<ServerProgress> {
  if (!scriptUrl || !roll) return { status: 'unavailable' };
  const ctrl = new AbortController();
  const timeout = window.setTimeout(() => ctrl.abort(), 8000);
  try {
    const res = await fetch(`${scriptUrl}?roll=${encodeURIComponent(roll)}`, {
      cache: 'no-store',
      signal: ctrl.signal,
    });
    const data = await res.json();
    if (data.error === 'NOT_REGISTERED') return { status: 'not-registered' };
    if (data.error) throw new Error(data.error);
    return { status: 'ok', time: Number(data.time) || 0 };
  } catch (err) {
    console.error('Could not load video progress:', err);
    return { status: 'unavailable' }; // fall back to this browser's progress
  } finally {
    window.clearTimeout(timeout);
  }
}

// text/plain avoids a CORS preflight, which Apps Script web apps don't handle.
const postProgress = (
  scriptUrl: string,
  payload: Record<string, unknown>,
  beacon = false,
): Promise<Record<string, unknown> | null> => {
  const body = JSON.stringify(payload);
  if (beacon && navigator.sendBeacon) {
    navigator.sendBeacon(scriptUrl, new Blob([body], { type: 'text/plain;charset=utf-8' }));
    return Promise.resolve(null);
  }
  return fetch(scriptUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body,
    keepalive: true,
  })
    .then((r) => r.json())
    .catch(() => null);
};

const TICK_MS = 500;
const SYNC_MS = 20_000;
// The last few seconds can be skipped by the "ended" event; treat this as the end.
const END_SLACK = 3;
// After a reload, may jump this far past the stored point without it counting.
const RESUME_GRACE = 60;
// A jump into unwatched video bigger than this is flagged straight away.
const BIG_SKIP = 60;
// Small skips in a row allowed before each further one is flagged.
const FREE_SKIPS = 4;
// Watching this many seconds of new video normally ends a skip streak.
const STREAK_RESET = 60;
// Playback moving this much faster than real time (x speed) counts as a jump.
const JUMP_TOLERANCE = 1.5;
// Jumps this close together (dragging the seek bar) count as one skip.
const SKIP_GROUP_MS = 1500;

/* ---------- Component ---------- */

export const TrackedVideo: React.FC<{
  url: string;
  title: string;
  storageKey: string;
  roll: string;
  video: string; // id sent with flags, e.g. 'week1'
  // INTERNAL: unlock once this many seconds have been watched (or at the end, if shorter).
  // Never shown to students: the UI always says "finish the lecture".
  unlockAfter?: number;
  // Progress Apps Script /exec URL for this week. '' = progress kept only in the browser.
  progressUrl?: string;
  onComplete: () => void;
}> = ({ url, title, storageKey, roll, video, unlockAfter, progressUrl = PROGRESS_SCRIPT_URL, onComplete }) => {
  const videoId = youTubeId(url);
  const hostRef = useRef<HTMLDivElement>(null);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  // With a sheet, wait for it before unlocking; without one, trust this browser.
  const [done, setDone] = useState(() => (!progressUrl || !roll ? readSaved(storageKey).done : false));
  const [preparing, setPreparing] = useState(true);
  const [loadError, setLoadError] = useState(false);

  // Completed -> unlock.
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
    let skips = saved.skips;

    let canSync = false; // only once the sheet's value has been loaded (never overwrite it blind)
    let synced = 0; // furthest second the sheet has
    let graceUntil = 0; // resume allowance (seconds)

    let player: YTPlayer | null = null;
    let playingState = 1;
    let tickTimer: number | undefined;
    let syncTimer: number | undefined;
    let cancelled = false;

    // Seek detection state
    let prevT: number | null = null;
    let prevAt = 0;
    let prevPlaying = false;
    let lastJumpAt = 0;
    let groupFrom = 0;
    let groupFlagged = false;
    let watchedSinceSkip = 0; // new video watched normally since the last skip

    const save = () => writeSaved(storageKey, { max: maxWatched, done: completed, skips });

    const sync = (beacon = false) => {
      const t = Math.floor(maxWatched);
      if (!canSync || t <= synced) return;
      if (beacon) synced = t;
      postProgress(progressUrl, { action: 'progress', roll, video, time: t }, beacon).then((r) => {
        if (r?.success) synced = Math.max(synced, Number(r.time) || t);
      });
    };

    const flag = (reason: string, from: number, to: number) => {
      if (!progressUrl || !roll) return;
      postProgress(progressUrl, { action: 'flag', roll, video, reason, from: Math.floor(from), to: Math.floor(to), skips });
    };


    const markDone = () => {
      if (completed) return;
      completed = true;
      save();
      sync();
      setDone(true);
    };

    // A jump forward into video not watched yet.
    const onSkip = (to: number, now: number) => {
      if (to <= graceUntil) {
        lastJumpAt = 0; // resume allowance after a reload: not counted
        return;
      }
      const grouped = now - lastJumpAt < SKIP_GROUP_MS;
      lastJumpAt = now;

      if (!grouped) {
        groupFrom = maxWatched;
        groupFlagged = false;
        watchedSinceSkip = 0;
        skips += 1;
        save();
      }
      if (groupFlagged) return;
      if (to - groupFrom > BIG_SKIP) {
        groupFlagged = true;
        flag('SKIPPED_AHEAD', groupFrom, to);
      } else if (skips > FREE_SKIPS) {
        groupFlagged = true;
        flag('REPEATED_SKIPPING', groupFrom, to);
      }
    };

    const tick = () => {
      if (!player) return;
      const now = performance.now();
      const t = player.getCurrentTime();
      const d = player.getDuration();
      const playing = player.getPlayerState() === playingState;

      if (prevT !== null && !completed) {
        const elapsed = (now - prevAt) / 1000;
        const expected = prevPlaying ? elapsed * (player.getPlaybackRate() || 1) : 0;
        const jumped = t - prevT > expected + JUMP_TOLERANCE;
        if (jumped && t > maxWatched + JUMP_TOLERANCE) {
          onSkip(t, now);
        } else if (!jumped && t > maxWatched && skips > 0) {
          // Normal playback through new video: enough of it ends the skip streak.
          watchedSinceSkip += t - maxWatched;
          if (watchedSinceSkip >= STREAK_RESET) {
            skips = 0;
            watchedSinceSkip = 0;
            save();
          }
        }
      }
      prevT = t;
      prevAt = now;
      prevPlaying = playing;

      if (t > maxWatched) {
        maxWatched = t;
        save();
      }
      if (d && !completed && maxWatched >= Math.min(d - END_SLACK, unlockAfter ?? Infinity)) markDone();
    };

    const flushOnLeave = () => {
      if (document.visibilityState === 'hidden') sync(true);
    };
    const flushOnHide = () => sync(true);
    document.addEventListener('visibilitychange', flushOnLeave);
    window.addEventListener('pagehide', flushOnHide);

    (async () => {
      const server = await fetchServerTime(progressUrl, roll);
      if (cancelled) return;
      if (server.status === 'ok') {
        // The sheet wins, also when it is lower (e.g. a convener cleared the cell).
        if (server.time < maxWatched) skips = 0;
        maxWatched = server.time;
        synced = server.time;
        completed = unlockAfter !== undefined && server.time >= unlockAfter;
        canSync = true;
        save();
      }
      // not-registered / unavailable: keep this browser's progress, don't write to the sheet.
      if (completed) setDone(true);
      if (!completed && maxWatched > 0) graceUntil = maxWatched + RESUME_GRACE;
      setPreparing(false);

      let YT: YTNamespace;
      try {
        YT = await loadYouTubeApi();
      } catch {
        if (!cancelled) setLoadError(true);
        return;
      }
      if (cancelled) return;
      playingState = YT.PlayerState.PLAYING;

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
            tickTimer = window.setInterval(tick, TICK_MS);
            syncTimer = window.setInterval(() => sync(), SYNC_MS);
            tick();
          },
          onStateChange: (e) => {
            if (e.data === YT.PlayerState.ENDED) {
              tick();
              markDone();
            }
          },
          onError: () => setLoadError(true),
        },
      });
    })();

    return () => {
      cancelled = true;
      window.clearInterval(tickTimer);
      window.clearInterval(syncTimer);
      document.removeEventListener('visibilitychange', flushOnLeave);
      window.removeEventListener('pagehide', flushOnHide);
      sync(true);
      try {
        player?.destroy();
      } catch {
        /* already gone */
      }
      host.innerHTML = '';
    };
  }, [videoId, storageKey, roll, video, unlockAfter, progressUrl]);

  return (
    <div>
      <div
        className="relative w-full overflow-hidden rounded-xl border border-[#f2a516]/30 bg-black/70 aspect-video"
        title={title}
      >
        {/* The YouTube player is mounted here imperatively: React must not render children in it. */}
        <div ref={hostRef} className="absolute inset-0" />
        {!url.trim() && (
          <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 p-6 text-center bg-black/80 dune-body">
            <Lock size={24} className="text-[#f2a516]/70" />
            <p className="text-sm text-[#f6ead0]/85">The lecture video will be up soon.</p>
          </div>
        )}
        {url.trim() !== '' && (!videoId || loadError) && (
          <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 p-6 text-center bg-black/80 dune-body">
            <AlertCircle size={26} className="text-red-300" />
            <p className="text-sm text-[#f6ead0]/85">
              The video couldn't load. Please refresh the page; if you use an ad blocker, allow YouTube on this site.
            </p>
          </div>
        )}
        {videoId && !loadError && preparing && (
          <div className="absolute inset-0 z-10 flex items-center justify-center gap-2 dune-body text-sm dune-muted">
            <span className="w-4 h-4 border-2 border-[#f2a516]/30 border-t-[#f2a516] rounded-full animate-spin" />
            Loading your progress...
          </div>
        )}
      </div>

      <div className="mt-3 dune-body text-xs">
        {done ? (
          <span className="flex items-center gap-1.5 text-[#f2a516] font-semibold">
            <CheckCircle2 size={14} /> Assignment and submission unlocked
          </span>
        ) : (
          <span className="flex items-center gap-1.5 dune-muted">
            <Lock size={13} /> Finish the lecture to unlock the assignment and submission
          </span>
        )}
      </div>
    </div>
  );
};
