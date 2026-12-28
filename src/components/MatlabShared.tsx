import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, Lock } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { MATLAB_SSO_URL } from '../config/sso';

// Assets live in src/assets. Importing them lets the bundler give a real URL,
// which is required for the font to load from inside the injected <style>.
import posterImg from '../assets/Matlab_bootcamp_poster.png';
import duneRiseFont from '../assets/Dune_Rise.ttf';

/*
  Palette (sampled from the "Dune & Dusted" poster)
  space    #000000  poster background
  gold     #f2a516  title text / primary accent
  ember    #ec5a24  peak orange
  sun      #ffe2a6  sun glow / light text accent
  matlab   #2f9bf0  peak blue / focus accent
  sand     #f6ead0  body text
*/

// Google Apps Script web app URL (ends with /exec).
// GET ?roll=XXXX returns { registered: boolean } (checks Member 1 and Member 2 roll columns).
export const SCRIPT_URL =
  'https://script.google.com/macros/s/AKfycbyZsla04zm5HtJbLMkFlGCoTb2ug5p6phLK7TySBzBkZyO6EOKeAmdZQwkGRIjI6u3fYg/exec';

// WEEK 1: SEPARATE Apps Script for assignment submissions.
// Kept apart from the registration script so registration is never affected.
// Paste the new deployment's /exec URL here once it's deployed.
export const SUBMISSION_SCRIPT_URL =
  'https://script.google.com/macros/s/AKfycbxrn0o6I2ShcocAPMfvNUMpQIXt2I0LF732SKBMJnfkmrACjJNn9A9X7UkgdKZHUbedIw/exec';

// WEEK 1: SEPARATE Apps Script for lecture video progress (see apps-script/matlab-video-progress.gs).
// Stores each member's furthest watched second and logs skip flags.
// Paste the deployment's /exec URL here. While empty, progress is kept only in the browser.
export const PROGRESS_SCRIPT_URL =
  'https://script.google.com/macros/s/AKfycbwDp_s6x-7GpkKVvH4d-_petZnTAW10QGMHpMNUQVmaNsTrEqy861D4ftd5tvEhOyZDQQ/exec';

// WEEK 2 has its own two Google Sheets (separate from Week 1):
//   submissions -> apps-script/matlab-week2-submissions.gs
//   progress    -> apps-script/matlab-week2-video-progress.gs
export const WEEK2_SUBMISSION_SCRIPT_URL =
  'https://script.google.com/macros/s/AKfycbwpb6ccdvlajK58Evs4UocqxC9D987OTYuRHd_VLosoXNWgzZQmOkFvl5QxXYmTCxEP/exec';
export const WEEK2_PROGRESS_SCRIPT_URL =
  'https://script.google.com/macros/s/AKfycbzhJ6bbku1j8nfA7AvRzAH_oXVvSYDtdQ9PgPvc_o0lfAL_VG92P-lIk0N14HQOUcxR/exec';

// WEEK 3 has its own two Google Sheets (separate from Weeks 1 and 2):
//   submissions -> apps-script/matlab-week3-submissions.gs
//   progress    -> apps-script/matlab-week3-video-progress.gs
// Paste each deployment's /exec URL here. While empty, Week 3 submissions say "not open yet"
// and video progress is kept only in the browser.
export const WEEK3_SUBMISSION_SCRIPT_URL =
  'https://script.google.com/macros/s/AKfycbz2UPOnyssF2QVXeOKUapj1m8C-9SGL1bH-PMe-0Pete9vrfVPJv2Kq4n0saxYq08LlUQ/exec';
export const WEEK3_PROGRESS_SCRIPT_URL =
  'https://script.google.com/macros/s/AKfycbyOJY_CDtgSV5ECeHhCFOYzvmK2MSwsAeD9uYjmhoeQPxFms4wKmjWj0CqQXieSgfDlrg/exec';

// WEEK 4 has its own two Google Sheets (separate from Weeks 1-3):
//   submissions -> apps-script/matlab-week4-submissions.gs
//   progress    -> apps-script/matlab-week4-video-progress.gs
// Paste each deployment's /exec URL here. While empty, Week 4 submissions say "not open yet"
// and video progress is kept only in the browser.
export const WEEK4_SUBMISSION_SCRIPT_URL =
  'https://script.google.com/macros/s/AKfycby8ISX2pCa2su8ohPXy2_EIXUsE5Wd_X6A1ZTw8N1dQQ2bWwy6q-z2DwLaVxoQE7eS8PA/exec';
export const WEEK4_PROGRESS_SCRIPT_URL =
  'https://script.google.com/macros/s/AKfycbxcRJsNcKouOwiJr5cjBTDMwy9PFIxZ7lZ9sdp0BSb8InHACWUBPKffWyHHqebdWUI/exec';

const POSTER_URL = posterImg;

const fontStyles = `
@import url('https://fonts.googleapis.com/css2?family=Michroma&family=Quicksand:wght@400;500;600;700&display=swap');

/* The poster title is set in "Dune Rise". Until the file loads the browser
   falls back to Michroma (closest Google Font). */
@font-face {
  font-family: 'Dune Rise';
  src: url('${duneRiseFont}') format('truetype');
  font-display: swap;
}

.dune-heading {
  font-family: 'Dune Rise', 'Michroma', system-ui, sans-serif;
  font-weight: 400;
  letter-spacing: 0.08em;
  line-height: 1.25;
  color: #f2a516;
}
.dune-body { font-family: 'Quicksand', system-ui, sans-serif; }

/* Height of your site navbar, so the content can clear it. Change to match yours. */
:root { --header-h: 1rem; }

/* Solid base colour; also what shows behind a transparent navbar. */
.poster-section { background-color: #000; }

/* Tablet / desktop: PIN the poster with background-attachment: fixed, so it stays
   still while the content scrolls over it, and never reaches the footer. */
@media (min-width: 768px) {
  .poster-section {
    background-image: url('${POSTER_URL}');
    background-repeat: no-repeat;
    background-position: center var(--header-h);
    background-size: cover;
    background-attachment: fixed;
  }
}

/* Start the content well below the poster title. */
.poster-content { padding-top: calc(var(--header-h) + 26vh); }

/* Phones ignore background-attachment: fixed, so there the poster is a normal
   element at the top (.poster-mobile) and the content starts just below its title. */
@media (max-width: 767px) {
  .poster-content { padding-top: calc(var(--header-h) + 20vw); }
}

/* ---------- Dune theme (roadmap + week pages) ----------
   sandstone  #2a1a0c -> #120a04  card body (deep desert dusk)
   dune       #8a4b1e / #5c3013   dune silhouettes
   amber      #f2a516             headings, borders
   ember      #ec5a24             sun core / highlights
   sun        #ffe2a6             sun glow
   sand       #f6ead0 / #d9b98a   text / muted text
*/
.dune-card {
  position: relative;
  overflow: hidden;
  border-radius: 1rem;
  border: 1px solid rgba(242,165,22,0.28);
  /* Desert night: smoky near-black glass with a faint sunset glow along the top edge,
     translucent enough that the poster still shows through. */
  background:
    linear-gradient(180deg, rgba(242,165,22,0.10) 0%, rgba(236,90,36,0.04) 18%, transparent 40%),
    rgba(10,8,7,0.78);
  backdrop-filter: blur(14px) saturate(120%);
  -webkit-backdrop-filter: blur(14px) saturate(120%);
  box-shadow: 0 24px 70px rgba(0,0,0,0.7), inset 0 1px 0 rgba(255,226,166,0.18);
}
/* Fine sand grain */
.dune-card::before {
  content: '';
  position: absolute; inset: 0;
  pointer-events: none;
  opacity: 0.35;
  background-image:
    radial-gradient(rgba(255,226,166,0.10) 1px, transparent 1px),
    radial-gradient(rgba(236,90,36,0.08) 1px, transparent 1px);
  background-size: 7px 7px, 11px 11px;
  background-position: 0 0, 3px 5px;
}
/* Rolling dunes along the bottom edge */
.dune-card::after {
  content: '';
  position: absolute; left: 0; right: 0; bottom: 0;
  height: 90px;
  pointer-events: none;
  background-repeat: no-repeat;
  background-size: 100% 100%;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 600 90' preserveAspectRatio='none'%3E%3Cpath d='M0 55 C90 20 170 30 250 52 S420 85 600 38 V90 H0Z' fill='%23f2a516' fill-opacity='0.07'/%3E%3Cpath d='M0 72 C110 45 200 60 300 74 S480 62 600 70 V90 H0Z' fill='%23ec5a24' fill-opacity='0.10'/%3E%3C/svg%3E");
}
.dune-card > * { position: relative; z-index: 1; }

.dune-muted { color: #d9b98a; }

/* Week cards: warm sandstone tiles */
.dune-tile {
  border: 1px solid rgba(242,165,22,0.18);
  background: rgba(255,226,166,0.03);
}
.dune-tile:hover {
  border-color: rgba(242,165,22,0.6);
  background: linear-gradient(100deg, rgba(242,165,22,0.10), rgba(236,90,36,0.04));
  box-shadow: 0 0 30px rgba(242,165,22,0.15);
}

/* Week markers drawn as small suns */
.dune-sun {
  background: radial-gradient(circle at 50% 45%, #ffe2a6 0%, #f2a516 45%, #ec5a24 100%);
  color: #2a1a0c;
  box-shadow: 0 0 0 3px rgba(18,10,4,0.95), 0 0 18px rgba(242,165,22,0.45);
}
.group:hover .dune-sun { box-shadow: 0 0 0 3px rgba(18,10,4,0.95), 0 0 28px rgba(255,226,166,0.7); }

/* Footprint trail joining the suns */
.dune-trail {
  background-image: linear-gradient(to bottom, rgba(242,165,22,0.75) 50%, transparent 50%);
  background-size: 1px 10px;
}

.dune-link {
  color: #f2a516;
  transition: color .2s;
}
.dune-link:hover { color: #ffe2a6; }

.dune-panel {
  border: 1px solid rgba(242,165,22,0.18);
  background: rgba(0,0,0,0.35);
}

@keyframes dune-rise { from { opacity: 0; transform: translateY(14px); } to { opacity: 1; transform: translateY(0); } }
@keyframes dune-pulse { 0%,100% { box-shadow: 0 0 0 0 rgba(242,165,22,0.35); } 50% { box-shadow: 0 0 0 16px rgba(242,165,22,0); } }
.dune-rise { animation: dune-rise 0.6s ease-out both; }
.dune-pulse { animation: dune-pulse 2.4s ease-out infinite; }
@media (prefers-reduced-motion: reduce) { .dune-rise, .dune-pulse { animation: none; } }
`;

/*
  Shared page shell with a PINNED poster (desktop) / scrolling poster (phones).
*/
export const PosterShell: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <section className="poster-section relative min-h-screen w-full text-[#f6ead0]">
    <style>{fontStyles}</style>

    {/* Phone-only poster at the top */}
    <div
      className="poster-mobile md:hidden pointer-events-none absolute inset-x-0 top-0 z-0 bg-no-repeat bg-top bg-[length:100%_auto]"
      style={{ backgroundImage: `url(${POSTER_URL})`, height: '56.22vw' }}
      aria-hidden="true"
    >
      <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-b from-transparent to-black" />
    </div>

    {/* Content, above the poster */}
    <div className="poster-content relative z-10 flex items-start justify-center lg:justify-start px-4 pb-16">
      <div className="w-full max-w-xl lg:max-w-none lg:w-[min(44vw,38rem)] lg:ml-[15vw]">
        {children}
      </div>
    </div>
  </section>
);

export const cardClass =
  'rounded-2xl border border-[#f2a516]/25 bg-black/60 backdrop-blur-md shadow-[0_24px_70px_rgba(0,0,0,0.7)]';

export const linkClass =
  'dune-body text-sm text-[#2f9bf0] hover:text-[#7cc0f7] underline underline-offset-4 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2f9bf0]/50 rounded';

export type RegistrationStatus = 'redirecting' | 'checking' | 'registered' | 'not-registered' | 'error';

const cacheKey = (roll: string) => `matlab_registered_${roll}`;

/*
  Gate for every bootcamp page:
  1. Not logged in -> send through ITC SSO, then come back to `returnPath`.
  2. Logged in -> ask the sheet whether this roll number is registered.
  A positive answer is cached for the browser session so moving between
  bootcamp pages doesn't re-check every time.
*/
export function useMatlabRegistration(returnPath: string) {
  const { user, isLoggedIn } = useAuth();
  const roll = (user?.roll ?? '').trim().toUpperCase();

  const [status, setStatus] = useState<RegistrationStatus>(() => {
    if (!isLoggedIn) return 'redirecting';
    try {
      if (roll && sessionStorage.getItem(cacheKey(roll)) === '1') return 'registered';
    } catch {
      /* storage unavailable */
    }
    return 'checking';
  });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!isLoggedIn) {
      sessionStorage.setItem('redirectAfterLogin', returnPath);
      window.location.href = MATLAB_SSO_URL;
    }
  }, [isLoggedIn, returnPath]);

  useEffect(() => {
    if (!isLoggedIn) return;
    if (!roll) {
      setStatus('not-registered');
      return;
    }
    if (status === 'registered') return;

    let cancelled = false;
    setStatus('checking');

    fetch(`${SCRIPT_URL}?roll=${encodeURIComponent(roll)}`, { method: 'GET', cache: 'no-store' })
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((data) => {
        if (cancelled) return;
        if (data.registered) {
          try {
            sessionStorage.setItem(cacheKey(roll), '1');
          } catch {
            /* storage unavailable */
          }
          setStatus('registered');
        } else {
          setStatus('not-registered');
        }
      })
      .catch((err) => {
        console.error('Failed to check MATLAB registration:', err);
        if (!cancelled) setStatus('error');
      });

    return () => {
      cancelled = true;
    };
    // `status` is intentionally left out: it is only read to skip the fetch on a cache hit.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLoggedIn, roll, attempt]);

  const retry = useCallback(() => setAttempt((a) => a + 1), []);

  return { status, user, retry };
}

/*
  Wraps a bootcamp page: shows the SSO / checking / not-registered / error
  states, and only renders `children` for registered participants.
*/
export const MatlabGate: React.FC<{ returnPath: string; children: React.ReactNode }> = ({ returnPath, children }) => {
  const { status, user, retry } = useMatlabRegistration(returnPath);

  if (status === 'registered') return <>{children}</>;

  if (status === 'redirecting' || status === 'checking') {
    return (
      <PosterShell>
        <p className="dune-body text-center text-[#f6ead0]/75">
          {status === 'redirecting' ? 'Redirecting to IITB SSO...' : 'Checking your registration...'}
        </p>
      </PosterShell>
    );
  }

  if (status === 'error') {
    return (
      <PosterShell>
        <div className={`${cardClass} p-8 text-center dune-rise`}>
          <div className="mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-full border border-red-400/50 bg-red-500/10 text-red-300">
            <AlertCircle size={38} />
          </div>
          <h1 className="dune-heading text-2xl sm:text-3xl mb-3">Something went wrong</h1>
          <p className="dune-body text-[#f6ead0]/75 mb-8">
            We couldn't check your registration right now. Please try again in a moment.
          </p>
          <button type="button" onClick={retry} className={linkClass}>
            Try again
          </button>
        </div>
      </PosterShell>
    );
  }

  /* not-registered: registrations are closed */
  return (
    <PosterShell>
      <div className={`${cardClass} p-8 text-center dune-rise`}>
        <div className="mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-full border border-[#ec5a24]/50 bg-[#ec5a24]/10 text-[#ec5a24]">
          <Lock size={36} />
        </div>
        <h1 className="dune-heading text-2xl sm:text-3xl mb-3">Registrations closed</h1>
        <p className="dune-body text-[#f6ead0]/75 mb-8">
          {user?.roll ? (
            <>
              Registrations for the MATLAB bootcamp are now closed, and{' '}
              <span className="text-[#f2a516] font-semibold">{user.roll}</span> isn't on the list of registered
              participants. If you registered and think this is a mistake, please contact a convener.
            </>
          ) : (
            "Registrations for the MATLAB bootcamp are now closed. We couldn't read a roll number from your SSO login, so please contact a convener."
          )}
        </p>
        <Link to="/" className={`${linkClass} inline-block`}>
          Back to home
        </Link>
      </div>
    </PosterShell>
  );
};
