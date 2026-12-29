import React, { useCallback, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { MatlabGate, PosterShell, WEEK4_PROGRESS_SCRIPT_URL, WEEK4_SUBMISSION_SCRIPT_URL } from './MatlabShared';
import { AssignmentSubmission, ResourceLink, Step } from './MatlabWeekParts';
import { TrackedVideo } from './MatlabTrackedVideo';
import { useAuth } from '../hooks/useAuth';

/*
  Week 4 content. Paste the real links here.
  The lecture video must be a YouTube link (youtu.be/... or youtube.com/watch?v=...):
  the page tracks how much has been watched; the assignment and submission unlock once
  lectureUnlockMinutes have been watched (or the video ends, if it is shorter).
  While a link is empty the page shows "coming soon" for it.

  Week 4 uses its OWN Google Sheets (not those of Weeks 1-3): set WEEK4_SUBMISSION_SCRIPT_URL and
  WEEK4_PROGRESS_SCRIPT_URL in MatlabShared.tsx.
*/
const WEEK4 = {
  contentUrl: 'https://wiry-leader-419.notion.site/MATLAB-DUNE-DUSTED-Week-4-4453bda8d2bd8152865bdb6d12a4ffc0',
  contentVideoUrl: 'https://youtu.be/B5lc-jKKIVA', // YouTube: Week 4 lecture
  // INTERNAL ONLY: watching this many minutes unlocks the assignment and submission.
  // Never shown on the page; students are told to finish the lecture.
  lectureUnlockMinutes: 35,
  // Notion: Week 4 assignment (opens only after the lecture is finished).
  assignmentUrl: 'https://wiry-leader-419.notion.site/MATLAB-DUNE-DUSTED-Week-4-Assignment-4453bda8d2bd815bbe71fe6091f3bd17',
};

const Week4Content: React.FC = () => {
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
          <h1 className="dune-heading text-xl sm:text-2xl">Week 4</h1>
          <p className="dune-body dune-muted text-sm mt-1">Rendezvous with the Harvester</p>
        </div>

        <ol className="space-y-8">
          <Step number={1} title="Week 4 material">
            <ResourceLink href={WEEK4.contentUrl} label="Open Week 4 material" description="Notes and resources" />
          </Step>

          <Step number={2} title="Week 4 lecture">
            <TrackedVideo
              url={WEEK4.contentVideoUrl}
              title="Week 4 lecture"
              storageKey={`matlab_week4_lecture_${roll}`}
              unlockAfter={WEEK4.lectureUnlockMinutes * 60}
              roll={roll}
              video="week4"
              progressUrl={WEEK4_PROGRESS_SCRIPT_URL}
              onComplete={handleLectureDone}
            />
          </Step>

          <Step number={3} title="Week 4 assignment">
            <ResourceLink
              href={WEEK4.assignmentUrl}
              label="Open the Week 4 assignment"
              description="Problem statement and instructions"
              locked={!lectureDone}
              lockedMessage="Opens only after you've watched the full Week 4 lecture"
            />
          </Step>

          <Step number={4} title="Submit assignment" last>
            <AssignmentSubmission
              week={4}
              scriptUrl={WEEK4_SUBMISSION_SCRIPT_URL}
              locked={!lectureDone}
              lockedMessage="Finish the Week 4 lecture to unlock"
            />
          </Step>
        </ol>
      </div>
    </PosterShell>
  );
};

const MatlabWeek4: React.FC = () => (
  <MatlabGate returnPath="/matlab/week4">
    <Week4Content />
  </MatlabGate>
);

export default MatlabWeek4;
