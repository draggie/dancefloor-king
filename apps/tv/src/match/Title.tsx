/** Letters that fall onto the stage one by one. */
export function Title({ text }: { text: string }) {
  let i = 0;
  return (
    <h2 className="title" aria-label={text}>
      {text.split(' ').map((word, w) => (
        <span key={w} className="title-word" aria-hidden="true">
          {[...word].map((letter, l) => (
            <span key={l} style={{ animationDelay: `${0.2 + i++ * 0.035}s` }}>
              {letter}
            </span>
          ))}
        </span>
      ))}
    </h2>
  );
}
