import React, { useCallback, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { MatlabGate, PosterShell, WEEK2_PROGRESS_SCRIPT_URL, WEEK2_SUBMISSION_SCRIPT_URL } from './MatlabShared';
import { AssignmentSubmission, ResourceLink, Step } from './MatlabWeekParts';
import { TrackedVideo } from './MatlabTrackedVideo';
import { useAuth } from '../hooks/useAuth';

/*
  Week 2 content. Paste the real links here.
  The lecture video must be a YouTube link (youtu.be/... or youtube.com/watch?v=...):
  the page tracks how much has been watched; the assignment and submission unlock once
  lectureUnlockMinutes have been watched (or the video ends, if it is shorter).
  While a link is empty the page shows "coming soon" for it.

  Week 2 uses its OWN Google Sheets (not Week 1's): set WEEK2_SUBMISSION_SCRIPT_URL and
  WEEK2_PROGRESS_SCRIPT_URL in MatlabShared.tsx.
*/
const WEEK2 = {
  contentUrl:
    'https://app.notion.com/p/MATLAB-Dune-Dusted-Week-2-The-Desert-Is-Not-Flat-42dc86b5cb4080229195f69d6d0c8ec1',
  contentVideoUrl: 'https://youtu.be/BwHrjWLLtRo',
  // INTERNAL ONLY: watching this many minutes unlocks the assignment and submission.
  // Never shown on the page; students are told to finish the lecture.
  lectureUnlockMinutes: 55,
  // Notion: Week 2 assignment (opens only after the lecture is finished).
  assignmentUrl: 'https://app.notion.com/p/Week-2-Operation-Safe-Landing-431947bd5eda8051b626c2399d7a41bf',
};

const Week2Content: React.FC = () => {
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
          <h1 className="dune-heading text-xl sm:text-2xl">Week 2</h1>
          <p className="dune-body dune-muted text-sm mt-1">The desert is not flat.</p>
        </div>

        <ol className="space-y-8">
          <Step number={1} title="Week 2 material">
            <ResourceLink href={WEEK2.contentUrl} label="Open Week 2 material" description="Notes and resources" />
          </Step>

          <Step number={2} title="Week 2 lecture">
            <TrackedVideo
              url={WEEK2.contentVideoUrl}
              title="Week 2 lecture"
              storageKey={`matlab_week2_lecture_${roll}`}
              unlockAfter={WEEK2.lectureUnlockMinutes * 60}
              roll={roll}
              video="week2"
              progressUrl={WEEK2_PROGRESS_SCRIPT_URL}
              onComplete={handleLectureDone}
            />
          </Step>

          <Step number={3} title="Week 2 assignment">
            <ResourceLink
              href={WEEK2.assignmentUrl}
              label="Open the Week 2 assignment"
              description="Problem statement and instructions"
              locked={!lectureDone}
              lockedMessage="Opens only after you've watched the full Week 2 lecture"
            />
          </Step>

          <Step number={4} title="Submit assignment" last>
            <AssignmentSubmission
              week={2}
              scriptUrl={WEEK2_SUBMISSION_SCRIPT_URL}
              locked={!lectureDone}
              lockedMessage="Finish the Week 2 lecture to unlock"
            />
          </Step>
        </ol>
      </div>
    </PosterShell>
  );
};

const MatlabWeek2: React.FC = () => (
  <MatlabGate returnPath="/matlab/week2">
    <Week2Content />
  </MatlabGate>
);

export default MatlabWeek2;
