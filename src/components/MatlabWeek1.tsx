import React, { useCallback, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { MatlabGate, PosterShell } from './MatlabShared';
import { AssignmentSubmission, ResourceLink, Step } from './MatlabWeekParts';
import { TrackedVideo } from './MatlabTrackedVideo';
import { useAuth } from '../hooks/useAuth';

/*
  Week 1 content. Paste the real links here.
  The lecture video must be a YouTube link (youtu.be/... or youtube.com/watch?v=...):
  the page tracks how much has been watched; the assignment and submission unlock once
  lectureUnlockMinutes have been watched (or the video ends, if it is shorter).
*/
const WEEK1 = {
  installGuideUrl: 'https://app.notion.com/p/MATLAB-DUNE-DUSTED-426835cc8d8c80a18b57efba14fa773f',
  contentUrl: 'https://app.notion.com/p/MATLAB-DUNE-DUSTED-424835cc8d8c80b28f6afbb33bc9d3e2',
  contentVideoUrl: 'https://youtu.be/-fZ04XRPP6E',
  // Notion link to the Week 1 assignment (opens only after the lecture is finished).
  // INTERNAL ONLY: watching this many minutes unlocks the assignment and submission.
  // Never shown on the page; students are told to finish the lecture.
  lectureUnlockMinutes: 45,
  assignmentUrl: 'https://app.notion.com/p/42c3ba1349bd80edb892c3bb5f736f35',
};

const Week1Content: React.FC = () => {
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
          <h1 className="dune-heading text-xl sm:text-2xl">Week 1</h1>
          <p className="dune-body dune-muted text-sm mt-1">Getting started with MATLAB.</p>
        </div>

        <ol className="space-y-8">
          <Step number={1} title="Installation guide">
            <ResourceLink
              href={WEEK1.installGuideUrl}
              label="Open the installation guide"
              description="Step-by-step setup for MATLAB"
            />
          </Step>

          <Step number={2} title="Week 1 material">
            <ResourceLink href={WEEK1.contentUrl} label="Open Week 1 material" description="Notes and resources" />
          </Step>

          <Step number={3} title="Week 1 lecture">
            <TrackedVideo
              url={WEEK1.contentVideoUrl}
              title="Week 1 lecture"
              storageKey={`matlab_week1_lecture_${roll}`}
              unlockAfter={WEEK1.lectureUnlockMinutes * 60}
              roll={roll}
              video="week1"
              onComplete={handleLectureDone}
            />
          </Step>

          <Step number={4} title="Week 1 assignment">
            <ResourceLink
              href={WEEK1.assignmentUrl}
              label="Open the Week 1 assignment"
              description="Problem statement and instructions"
              locked={!lectureDone}
              lockedMessage="Opens only after you've watched the full Week 1 lecture"
            />
          </Step>

          <Step number={5} title="Submit assignment" last>
            <AssignmentSubmission
              week={1}
              locked={!lectureDone}
              lockedMessage="Finish the Week 1 lecture to unlock"
            />
          </Step>
        </ol>
      </div>
    </PosterShell>
  );
};

const MatlabWeek1: React.FC = () => (
  <MatlabGate returnPath="/matlab/week1">
    <Week1Content />
  </MatlabGate>
);

export default MatlabWeek1;
