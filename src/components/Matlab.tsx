import React from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { MatlabGate, PosterShell } from './MatlabShared';
import { useAuth } from '../hooks/useAuth';

/*
  5-week roadmap. Edit titles/descriptions here when the content is ready.
  `path` set   -> the card links to that page.
  `path` unset -> the card still looks clickable but does nothing (yet).
*/
interface Week {
  number: number;
  title: string;
  description: string;
  path?: string;
}

const WEEKS: Week[] = [
  // To open Week 1, add back: path: '/matlab/week1'
  { number: 1, title: 'Week 1', description: 'Getting started with MATLAB.' },
  { number: 2, title: 'Week 2', description: 'Content coming soon.' },
  { number: 3, title: 'Week 3', description: 'Content coming soon.' },
  { number: 4, title: 'Week 4', description: 'Content coming soon.' },
  { number: 5, title: 'Week 5', description: 'Content coming soon.' },
];

const weekCardClass =
  'dune-tile group relative flex w-full items-center gap-4 rounded-xl px-4 py-4 text-left ' +
  'transition-all duration-300 hover:-translate-y-0.5 cursor-pointer ' +
  'focus:outline-none focus-visible:ring-2 focus-visible:ring-[#ffe2a6]/60';

const WeekCardInner: React.FC<{ week: Week }> = ({ week }) => (
  <>
    <span className="dune-sun relative z-10 flex h-11 w-11 shrink-0 items-center justify-center rounded-full dune-heading text-sm !text-[#2a1a0c] transition-shadow duration-300">
      {week.number}
    </span>
    <span className="min-w-0 flex-1">
      <span className="block dune-heading text-base">{week.title}</span>
      <span className="block dune-body dune-muted text-sm mt-1">{week.description}</span>
    </span>
    <ChevronRight
      size={20}
      className="shrink-0 text-[#f2a516]/60 transition-transform duration-300 group-hover:translate-x-1 group-hover:text-[#ffe2a6]"
    />
  </>
);

const Roadmap: React.FC = () => {
  const { user } = useAuth();

  return (
    <PosterShell>
      <div className="dune-card p-6 sm:p-8 pb-24 sm:pb-24 dune-rise">
        <div className="mb-8 text-center">
          <h1 className="dune-heading text-xl sm:text-2xl">Bootcamp roadmap</h1>
          <p className="dune-body dune-muted text-sm mt-2">
            Welcome{user?.name ? `, ${user.name}` : ''}. Five weeks across the dunes, one step at a time.
          </p>
        </div>

        <ol className="relative space-y-4">
          {/* Footprint trail joining the week suns */}
          <span aria-hidden="true" className="dune-trail absolute left-[2.375rem] top-6 bottom-6 w-px" />
          {WEEKS.map((week) => (
            <li key={week.number} className="relative">
              {week.path ? (
                <Link to={week.path} className={weekCardClass}>
                  <WeekCardInner week={week} />
                </Link>
              ) : (
                <button type="button" className={weekCardClass} onClick={() => {}}>
                  <WeekCardInner week={week} />
                </button>
              )}
            </li>
          ))}
        </ol>
      </div>
    </PosterShell>
  );
};

const Matlab: React.FC = () => (
  <MatlabGate returnPath="/matlab">
    <Roadmap />
  </MatlabGate>
);

export default Matlab;
