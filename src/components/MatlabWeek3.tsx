import React, { useCallback, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { MatlabGate, PosterShell, WEEK3_PROGRESS_SCRIPT_URL, WEEK3_SUBMISSION_SCRIPT_URL } from './MatlabShared';
import { AssignmentSubmission, ResourceLink, Step } from './MatlabWeekParts';
import { TrackedVideo } from './MatlabTrackedVideo';
import { useAuth } from '../hooks/useAuth';

/*
  Week 3 content. Paste the real links here.
  The lecture video must be a YouTube link (youtu.be/... or youtube.com/watch?v=...):
  the page tracks how much has been watched; the assignment and submission unlock once
  lectureUnlockMinutes have been watched (or the video ends, if it is shorter).
  While a link is empty the page shows "coming soon" for it.

  Week 3 uses its OWN Google Sheets (not Week 1's or Week 2's): set WEEK3_SUBMISSION_SCRIPT_URL and
  WEEK3_PROGRESS_SCRIPT_URL in MatlabShared.tsx.
*/
const WEEK3 = {
  contentUrl: 'https://app.notion.com/p/MATLAB-DUNE-DUSTED-Week-3-9afd6c7a06da8287941781d081ab36ca',
  contentVideoUrl: 'https://youtu.be/6XzcOq9c-p0',
  // INTERNAL ONLY: watching this many minutes unlocks the assignment and submission.
  // Never shown on the page; students are told to finish the lecture.
  lectureUnlockMinutes: 40,
  // Notion: Week 3 assignment (opens only after the lecture is finished).
  assignmentUrl: 'https://app.notion.com/p/Week-3-The-Path-to-Safety-439d6c7a06da8035b6d4f90029ae41c1',
};

const Week3Content: React.FC = () => {
  const { user } = useAuth();
  const roll = (user?.roll ?? '').trim().toUpperCase();
  const [lectureDone, setLectureDone] = useState(false);
  const handleLectureDone = useCallback(() => setLectureDone(true), []);

  return (
    <PosterShell>
      <div className="dune-card p-6 sm:p-8 pb-24 sm:pb-24 dune-rise">
        <Link
          to="/matlab"
          className="dune-link dune-body text-sm inline-flex items-center gap-1.5 mb-6 rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-[#ffe2a6]/60"
        >
          <ArrowLeft size={16} /> Back to roadmap
        </Link>

        <div className="mb-8">
          <h1 className="dune-heading text-xl sm:text-2xl">Week 3</h1>
          <p className="dune-body dune-muted text-sm mt-1">The Path to Safety</p>
        </div>

        <ol className="space-y-8">
          <Step number={1} title="Week 3 material">
            <ResourceLink href={WEEK3.contentUrl} label="Open Week 3 material" description="Notes and resources" />
          </Step>

          <Step number={2} title="Week 3 lecture">
            <TrackedVideo
              url={WEEK3.contentVideoUrl}
              title="Week 3 lecture"
              storageKey={`matlab_week3_lecture_${roll}`}
              unlockAfter={WEEK3.lectureUnlockMinutes * 60}
              roll={roll}
              video="week3"
              progressUrl={WEEK3_PROGRESS_SCRIPT_URL}
              onComplete={handleLectureDone}
            />
          </Step>

          <Step number={3} title="Week 3 assignment">
            <ResourceLink
              href={WEEK3.assignmentUrl}
              label="Open the Week 3 assignment"
              description="Problem statement and instructions"
              locked={!lectureDone}
              lockedMessage="Opens only after you've watched the full Week 3 lecture"
            />
          </Step>

          <Step number={4} title="Submit assignment" last>
            <AssignmentSubmission
              week={3}
              scriptUrl={WEEK3_SUBMISSION_SCRIPT_URL}
              locked={!lectureDone}
              lockedMessage="Finish the Week 3 lecture to unlock"
            />
          </Step>
        </ol>
      </div>
    </PosterShell>
  );
};

const MatlabWeek3: React.FC = () => (
  <MatlabGate returnPath="/matlab/week3">
    <Week3Content />
  </MatlabGate>
);

export default MatlabWeek3;
