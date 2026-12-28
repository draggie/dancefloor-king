import { useEffect, useRef, useState } from 'react';

const SETTLE_MS = 800;

/** Buttons wake up after a moment, so the press that ended the previous step cannot also answer this one. */
export function Choice({ title, text, options }: { title: string; text: string; options: [string, () => void][] }) {
  const [active, setActive] = useState(false);
  const first = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const timer = setTimeout(() => setActive(true), SETTLE_MS);
    return () => clearTimeout(timer);
  }, []);
  useEffect(() => {
    if (active) first.current?.focus();
  }, [active]);

  return (
    <section className="choice">
      <h1>{title}</h1>
      <p>{text}</p>
      <div className="options">
        {options.map(([label, onSelect], i) => (
          <button key={label} ref={i === 0 ? first : undefined} type="button" className="button" disabled={!active} onClick={onSelect}>
            {label}
          </button>
        ))}
      </div>
    </section>
  );
}
