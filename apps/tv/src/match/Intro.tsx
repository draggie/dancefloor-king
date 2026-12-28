import type { StageView } from '@krol/protocol';

export function Intro({ stage }: { stage: StageView & { type: 'intro' } }) {
  return (
    <div className="intro">
      <h2>{stage.title}</h2>
      {stage.category && <p className="intro-category">{stage.category}</p>}
      <p>{stage.howTo}</p>
    </div>
  );
}
