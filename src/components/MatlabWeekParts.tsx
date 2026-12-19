import React, { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, ExternalLink, Link2, Lock, Play, Send } from 'lucide-react';
import { SCRIPT_URL, SUBMISSION_SCRIPT_URL } from './MatlabShared';
import { useAuth } from '../hooks/useAuth';

/*
  Building blocks for a bootcamp week page (dune theme).
  Week 1 uses them now; weeks 2-5 can reuse them as-is.
*/

/* ---------- Numbered step wrapper ---------- */

export const Step: React.FC<{ number: number; title: string; children: React.ReactNode; last?: boolean }> = ({
  number,
  title,
  children,
  last = false,
}) => (
  <li className="relative pl-14">
    {/* Footprint trail down to the next step */}
    {!last && <span aria-hidden="true" className="dune-trail absolute left-[1.1875rem] top-10 -bottom-6 w-px" />}
    <span className="dune-sun absolute left-0 top-0 flex h-10 w-10 items-center justify-center rounded-full dune-heading text-sm !text-[#2a1a0c]">
      {number}
    </span>
    <h2 className="dune-heading text-sm sm:text-base pt-2.5 mb-3">{title}</h2>
    {children}
  </li>
);

/* ---------- Link button (installation guide, notes, ...) ---------- */

// `locked`: shown greyed out with `lockedMessage` instead of opening (e.g. lecture not finished).
export const ResourceLink: React.FC<{
  href: string;
  label: string;
  description?: string;
  locked?: boolean;
  lockedMessage?: string;
}> = ({ href, label, description, locked = false, lockedMessage = 'Finish the lecture to unlock' }) => {
  if (locked) {
    return (
      <div
        aria-disabled="true"
        className="dune-panel flex items-center gap-3 rounded-xl px-4 py-3.5 opacity-70 cursor-not-allowed"
      >
        <span className="min-w-0 flex-1">
          <span className="block dune-body font-semibold text-sm text-[#f6ead0]/80">{label}</span>
          <span className="block dune-body dune-muted text-xs mt-0.5">{lockedMessage}</span>
        </span>
        <Lock size={18} className="shrink-0 text-[#f2a516]/60" />
      </div>
    );
  }
  if (!href) {
    return <div className="dune-panel rounded-xl p-4 dune-body text-sm dune-muted">Link coming soon.</div>;
  }
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="dune-tile group flex items-center gap-3 rounded-xl px-4 py-3.5 transition-all duration-300 hover:-translate-y-0.5
        focus:outline-none focus-visible:ring-2 focus-visible:ring-[#ffe2a6]/60"
    >
      <span className="min-w-0 flex-1">
        <span className="block dune-body font-semibold text-sm text-[#f6ead0]">{label}</span>
        {description && <span className="block dune-body dune-muted text-xs mt-0.5">{description}</span>}
      </span>
      <ExternalLink size={18} className="shrink-0 text-[#f2a516]/70 group-hover:text-[#ffe2a6] transition-colors" />
    </a>
  );
};

/* ---------- Video embed (YouTube or Google Drive) ---------- */

// Accepts a normal YouTube / Google Drive share link and returns an embeddable URL.
const toEmbedUrl = (url: string): string | null => {
  const u = url.trim();
  if (!u) return null;

  const yt = u.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([\w-]{11})/);
  if (yt) return `https://www.youtube-nocookie.com/embed/${yt[1]}?rel=0`;

  const drive = u.match(/drive\.google\.com\/(?:file\/d\/|open\?id=)([\w-]+)/);
  if (drive) return `https://drive.google.com/file/d/${drive[1]}/preview`;

  return u; // assume it's already an embed URL
};

export const VideoEmbed: React.FC<{ url: string; title: string }> = ({ url, title }) => {
  const src = toEmbedUrl(url);
  return (
    <div className="relative w-full overflow-hidden rounded-xl border border-[#f2a516]/30 bg-black/70 aspect-video">
      {src ? (
        <iframe
          src={src}
          title={title}
          className="absolute inset-0 h-full w-full"
          allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
          allowFullScreen
          loading="lazy"
        />
      ) : (
        <div
          className="absolute inset-0 flex flex-col items-center justify-center gap-3"
          style={{
            background:
              'radial-gradient(ellipse 60% 50% at 50% 35%, rgba(255,226,166,0.14), transparent 70%), linear-gradient(180deg, #2a1a0c 0%, #120a04 100%)',
          }}
        >
          <span className="flex h-14 w-14 items-center justify-center rounded-full border border-[#f2a516]/50 bg-[#f2a516]/10 text-[#f2a516]">
            <Play size={24} className="ml-0.5" />
          </span>
          <span className="dune-heading text-xs sm:text-sm">{title}</span>
          <span className="dune-body text-xs dune-muted">Video coming soon</span>
        </div>
      )}
    </div>
  );
};

/* ---------- Team assignment submission (Google Drive link -> Google Sheet) ----------
   One submission per team per week, no edits. Either teammate can submit; once one
   has, both see the "Submission completed" card. The script enforces this too. */

const DRIVE_RE = /^https:\/\/(drive|docs)\.google\.com\/\S+$/i;

// Team name and member details come from the registration sheet.
interface SubmissionInfo {
  teamName: string;
  member1Roll: string;
  member1Name: string;
  member1Dept: string;
  member2Roll: string;
  member2Name: string;
  member2Dept: string;
  submittedByRoll: string;
  submittedByName: string;
  link: string;
  submittedAt: string;
}

type SubmitState = 'loading' | 'check-error' | 'form' | 'submitting' | 'completed' | 'failed';

const toInfo = (d: Record<string, unknown>): SubmissionInfo => ({
  teamName: String(d.teamName ?? ''),
  member1Roll: String(d.member1Roll ?? ''),
  member1Name: String(d.member1Name ?? ''),
  member1Dept: String(d.member1Dept ?? ''),
  member2Roll: String(d.member2Roll ?? ''),
  member2Name: String(d.member2Name ?? ''),
  member2Dept: String(d.member2Dept ?? ''),
  submittedByRoll: String(d.submittedByRoll ?? ''),
  submittedByName: String(d.submittedByName ?? ''),
  link: String(d.link ?? ''),
  submittedAt: String(d.submittedAt ?? ''),
});

const NOT_REGISTERED_MSG =
  "Your roll number wasn't found in the registrations, so we couldn't match you to a team. Please contact a convener.";

const FAIL_MESSAGES: Record<string, string> = {
  NOT_REGISTERED: NOT_REGISTERED_MSG,
  INVALID_LINK: 'That link was rejected. Make sure it is a Google Drive link and try again.',
};

// Small warning shown next to every submission link.
const LinkAccessNote: React.FC = () => (
  <p className="mt-2 flex items-start gap-1.5 text-[11px] leading-snug text-[#ffe2a6]/80">
    <AlertCircle size={12} className="mt-[1px] shrink-0" />
    <span>
      Check that this link opens for anyone (sharing: "Anyone with the link can view").
    </span>
  </p>
);

// One labelled section on the completed card ("Team member 1 details", ...)
const DetailSection: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
  <div className="py-3 first:pt-0 last:pb-0">
    <p className="dune-heading text-[11px] tracking-[0.12em] mb-2">{title}</p>
    <div className="space-y-1.5">{children}</div>
  </div>
);

const InfoRow: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <div className="flex justify-between gap-4">
    <span className="dune-muted shrink-0">{label}</span>
    <span className="text-[#f6ead0] text-right min-w-0 break-words">{children}</span>
  </div>
);

// Team name + both members' details from the registration sheet, line by line.
const TeamDetails: React.FC<{ info: SubmissionInfo }> = ({ info }) => (
  <>
    <DetailSection title="Team name">
      <p className="text-[#f6ead0] font-semibold">{info.teamName || '—'}</p>
    </DetailSection>

    <DetailSection title="Team member 1 details">
      <InfoRow label="Name">{info.member1Name || '—'}</InfoRow>
      <InfoRow label="Roll number">{info.member1Roll || '—'}</InfoRow>
      <InfoRow label="Department">{info.member1Dept || '—'}</InfoRow>
    </DetailSection>

    <DetailSection title="Team member 2 details">
      {!info.member2Roll || info.member2Roll === 'N/A' ? (
        <p className="dune-muted">None (solo team)</p>
      ) : (
        <>
          <InfoRow label="Name">{info.member2Name || '—'}</InfoRow>
          <InfoRow label="Roll number">{info.member2Roll}</InfoRow>
          <InfoRow label="Department">{info.member2Dept || '—'}</InfoRow>
        </>
      )}
    </DetailSection>
  </>
);

/* ---------- Team details (roadmap) ----------
   Team name + both members' name and roll number, from the REGISTRATION script
   (GET ?roll= returns { registered, team }). Styled like the submission box. */

interface TeamInfo {
  teamName: string;
  member1Name: string;
  member1Roll: string;
  member2Name: string;
  member2Roll: string;
}

type TeamState = 'loading' | 'ready' | 'unavailable' | 'error';

export const TeamDetailsBox: React.FC = () => {
  const { user } = useAuth();
  const roll = (user?.roll ?? '').trim().toUpperCase();
  const [state, setState] = useState<TeamState>('loading');
  const [team, setTeam] = useState<TeamInfo | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!SCRIPT_URL || !roll) {
      setState('unavailable');
      return;
    }
    let cancelled = false;
    setState('loading');
    fetch(`${SCRIPT_URL}?roll=${encodeURIComponent(roll)}`, { cache: 'no-store' })
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((data) => {
        if (cancelled) return;
        if (data.error) throw new Error(data.error);
        const t = data.team as Record<string, unknown> | undefined;
        if (!data.registered || !t) {
          // Not found, or the registration script hasn't been updated to send team details yet.
          setState('unavailable');
          return;
        }
        setTeam({
          teamName: String(t.teamName ?? ''),
          member1Name: String(t.member1Name ?? ''),
          member1Roll: String(t.member1Roll ?? ''),
          member2Name: String(t.member2Name ?? ''),
          member2Roll: String(t.member2Roll ?? ''),
        });
        setState('ready');
      })
      .catch((err) => {
        console.error('Failed to load team details:', err);
        if (!cancelled) setState('error');
      });
    return () => {
      cancelled = true;
    };
  }, [roll, attempt]);

  const solo = !team?.member2Roll || team.member2Roll.toUpperCase() === 'N/A';

  return (
    <section className="dune-panel rounded-xl p-5 dune-body" aria-labelledby="team-details-title">
      <h2 id="team-details-title" className="dune-heading text-sm sm:text-base mb-4">
        Team details
      </h2>

      {state === 'loading' && <p className="text-sm dune-muted">Loading your team...</p>}

      {state === 'error' && (
        <div className="text-sm">
          <p className="text-[#f6ead0]/85 mb-2 flex items-center gap-1.5">
            <AlertCircle size={15} className="text-red-300" /> We couldn't load your team details right now.
          </p>
          <button
            type="button"
            onClick={() => setAttempt((a) => a + 1)}
            className="dune-link underline underline-offset-4"
          >
            Try again
          </button>
        </div>
      )}

      {state === 'unavailable' && <p className="text-sm dune-muted">Team details aren't available right now.</p>}

      {state === 'ready' && team && (
        <div className="rounded-lg border border-[#f2a516]/20 bg-black/40 p-4 text-sm divide-y divide-[#f2a516]/15">
          <DetailSection title="Team name">
            <p className="text-[#f6ead0] font-semibold">{team.teamName || '—'}</p>
          </DetailSection>

          <DetailSection title="Team member 1 details">
            <InfoRow label="Name">{team.member1Name || '—'}</InfoRow>
            <InfoRow label="Roll number">{team.member1Roll || '—'}</InfoRow>
          </DetailSection>

          <DetailSection title="Team member 2 details">
            {solo ? (
              <p className="dune-muted">None (solo team)</p>
            ) : (
              <>
                <InfoRow label="Name">{team.member2Name || '—'}</InfoRow>
                <InfoRow label="Roll number">{team.member2Roll}</InfoRow>
              </>
            )}
          </DetailSection>
        </div>
      )}
    </section>
  );
};

const primaryBtn =
  'py-3 px-6 rounded-lg font-bold text-sm text-[#2a1a0c] bg-[#f2a516] hover:bg-[#ffb933] ' +
  'transition-colors duration-200 ' +
  'focus:outline-none focus-visible:ring-2 focus-visible:ring-[#ffe2a6]/70 ' +
  'disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center gap-2';

// `locked`: the form is shown but can't be submitted (e.g. the lecture isn't finished yet).
// `scriptUrl`: this week's submissions Apps Script /exec URL (each week has its own sheet).
export const AssignmentSubmission: React.FC<{
  week: number;
  locked?: boolean;
  lockedMessage?: string;
  scriptUrl?: string;
}> = ({
  week,
  locked = false,
  lockedMessage = 'Finish the lecture video to unlock submission',
  scriptUrl = SUBMISSION_SCRIPT_URL,
}) => {
  const { user } = useAuth();
  const roll = (user?.roll ?? '').trim().toUpperCase();

  const [state, setState] = useState<SubmitState>('loading');
  const [info, setInfo] = useState<SubmissionInfo | null>(null);
  const [team, setTeam] = useState<SubmissionInfo | null>(null);
  const [link, setLink] = useState('');
  const [fieldError, setFieldError] = useState('');
  const [failReason, setFailReason] = useState('');
  const [checkError, setCheckError] = useState(''); // why the check failed (shown small, for conveners)
  const [attempt, setAttempt] = useState(0);

  // Has this student's TEAM already submitted this week?
  useEffect(() => {
    if (!scriptUrl || !roll) {
      setState('form');
      return;
    }
    let cancelled = false;
    setState('loading');
    fetch(`${scriptUrl}?roll=${encodeURIComponent(roll)}&week=${week}`, { cache: 'no-store' })
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((data) => {
        if (cancelled) return;
        if (data.error === 'NOT_REGISTERED') {
          setFailReason(NOT_REGISTERED_MSG);
          setState('failed');
        } else if (data.error) {
          throw new Error(data.error);
        } else if (data.submitted) {
          setInfo(toInfo(data));
          setState('completed');
        } else {
          setTeam(toInfo(data));
          setState('form');
        }
      })
      .catch((err) => {
        console.error('Failed to check submission:', err);
        if (!cancelled) {
          setCheckError(String(err instanceof Error ? err.message : err));
          setState('check-error');
        }
      });
    return () => {
      cancelled = true;
    };
  }, [roll, week, attempt, scriptUrl]);

  // Validate, then submit straight away (no confirmation step).
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (state === 'submitting' || locked) return;
    const clean = link.trim();
    if (!clean) return setFieldError('Paste your Google Drive link.');
    if (!DRIVE_RE.test(clean)) return setFieldError('This must be a Google Drive link (https://drive.google.com/...).');
    if (!scriptUrl) return setFieldError('Submissions are not open yet.');
    setFieldError('');
    setLink(clean);
    setState('submitting');
    try {
      // text/plain avoids a CORS preflight, which Apps Script web apps don't handle.
      const res = await fetch(scriptUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ week, roll, name: user?.name ?? '', link: clean }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const result = await res.json();

      // Success, or the teammate got there first: either way the team is done.
      if (result.success || result.error === 'ALREADY_SUBMITTED') {
        setInfo(toInfo(result));
        setState('completed');
        return;
      }
      setFailReason(FAIL_MESSAGES[result.error] ?? '');
      setState('failed');
    } catch (err) {
      console.error('Assignment submission failed:', err);
      setFailReason('');
      setState('failed');
    }
  };

  /* ---------- Loading ---------- */
  if (state === 'loading') {
    return (
      <div className="dune-panel rounded-xl p-4 dune-body text-sm dune-muted">Checking your team's submission...</div>
    );
  }

  /* ---------- Couldn't reach the sheet ---------- */
  if (state === 'check-error') {
    return (
      <div className="dune-panel rounded-xl p-5 text-center dune-body">
        <AlertCircle size={28} className="mx-auto mb-2 text-red-300" />
        <p className="text-sm text-[#f6ead0]/85 mb-3">We couldn't check your team's submission right now.</p>
        {checkError && (
          <p className="text-[11px] text-[#f6ead0]/45 mb-3 break-words">Details for a convener: {checkError}</p>
        )}
        <button
          type="button"
          onClick={() => setAttempt((a) => a + 1)}
          className="dune-link text-sm underline underline-offset-4"
        >
          Try again
        </button>
      </div>
    );
  }

  /* ---------- Submission completed (final) ---------- */
  if (state === 'completed' && info) {
    const bySelf = info.submittedByRoll.toUpperCase() === roll;
    return (
      <div className="dune-panel rounded-xl p-6 text-center dune-body dune-rise">
        <div className="dune-pulse mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full border border-[#f2a516]/50 bg-[#f2a516]/10 text-[#f2a516]">
          <CheckCircle2 size={32} />
        </div>
        <h3 className="dune-heading text-lg mb-2">Submission completed</h3>
        <p className="text-sm text-[#f6ead0]/80 mb-5">
          {bySelf
            ? `Your team's Week ${week} assignment has been submitted.`
            : `Your teammate has already submitted the Week ${week} assignment for your team.`}{' '}
          No further submissions can be made.
        </p>
        <div className="rounded-lg border border-[#f2a516]/20 bg-black/40 p-4 text-left text-sm divide-y divide-[#f2a516]/15">
          <TeamDetails info={info} />

          <DetailSection title="Submission">
            <InfoRow label="Submitted by">
              {info.submittedByName || info.submittedByRoll}
              {info.submittedByName && <span className="dune-muted"> ({info.submittedByRoll})</span>}
            </InfoRow>
            {info.submittedAt && <InfoRow label="Submitted on">{info.submittedAt}</InfoRow>}
          </DetailSection>

          <DetailSection title="Submission link">
            {info.link ? (
              <>
                <a
                  href={info.link}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="dune-link block break-all underline underline-offset-4"
                >
                  {info.link}
                </a>
                <LinkAccessNote />
              </>
            ) : (
              <p className="dune-muted">—</p>
            )}
          </DetailSection>
        </div>
      </div>
    );
  }

  /* ---------- Submission failed ---------- */
  if (state === 'failed') {
    const canRetry = failReason !== NOT_REGISTERED_MSG;
    return (
      <div className="dune-panel rounded-xl p-6 text-center dune-body dune-rise">
        <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full border border-red-400/50 bg-red-500/10 text-red-300">
          <AlertCircle size={32} />
        </div>
        <h3 className="dune-heading text-lg mb-2">Submission failed</h3>
        <p className="text-sm text-[#f6ead0]/80 mb-5">
          {failReason ||
            "Your assignment was not saved, so it hasn't counted as your team's submission. Please try again, and contact a convener if it keeps failing."}
        </p>
        {canRetry && (
          // Re-checks first: if the teammate submitted meanwhile, this shows "Submission completed".
          <button
            type="button"
            onClick={() => setAttempt((a) => a + 1)}
            className="dune-link text-sm underline underline-offset-4"
          >
            Try again
          </button>
        )}
      </div>
    );
  }

  /* ---------- Form ---------- */
  const busy = state === 'submitting';
  return (
    <form onSubmit={handleSubmit} noValidate className="dune-panel rounded-xl p-5 dune-body">
      {team && (
        <div className="mb-5 rounded-lg border border-[#f2a516]/20 bg-black/40 p-4 text-sm divide-y divide-[#f2a516]/15">
          <TeamDetails info={team} />
        </div>
      )}
      <label htmlFor={`week${week}-link`} className="block dune-heading text-[11px] tracking-[0.12em] mb-1">
        Google Drive link
      </label>
      <p className="dune-muted text-xs mb-3">
        Only <span className="text-[#ffe2a6]">one member per team</span> submits, and only once. Upload your work to
        Google Drive and paste its share link below.
      </p>
      <div className="relative">
        <Link2 size={17} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#f2a516]/75 pointer-events-none" />
        <input
          id={`week${week}-link`}
          type="url"
          inputMode="url"
          placeholder="https://drive.google.com/..."
          value={link}
          disabled={busy}
          onChange={(e) => {
            setLink(e.target.value);
            if (fieldError) setFieldError('');
          }}
          aria-invalid={!!fieldError}
          className={`w-full rounded-lg border bg-black/55 pl-10 pr-4 py-3 text-sm text-[#f6ead0] placeholder-[#f6ead0]/30 outline-none transition-colors
            ${fieldError ? 'border-red-400/70 focus:border-red-400' : 'border-[#f2a516]/30 focus:border-[#ffe2a6] focus:ring-2 focus:ring-[#f2a516]/25'}`}
        />
      </div>
      {fieldError ? (
        <p className="mt-1.5 flex items-center gap-1.5 text-xs text-red-300">
          <AlertCircle size={13} /> {fieldError}
        </p>
      ) : (
        <LinkAccessNote />
      )}
      <button type="submit" disabled={busy || locked} className={`mt-4 w-full ${primaryBtn}`}>
        {busy ? (
          <>
            <span className="w-4 h-4 border-2 border-[#2a1a0c]/30 border-t-[#2a1a0c] rounded-full animate-spin" />
            Submitting...
          </>
        ) : locked ? (
          <>
            <Lock size={16} /> {lockedMessage}
          </>
        ) : (
          <>
            <Send size={16} /> Submit assignment
          </>
        )}
      </button>
    </form>
  );
};
