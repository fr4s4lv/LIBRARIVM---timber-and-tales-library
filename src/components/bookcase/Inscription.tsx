/**
 * Title cut in the frieze like a Roman inscription: capitals with wide spacing and a round
 * interpunct (•) on each side, e.g.  • L I B R A R I V M •
 */
export function Inscription({ text }: { text: string }) {
  return (
    <span className="inscription" role="img" aria-label={text}>
      <i className="inscription-dot" aria-hidden="true" />
      <span className="inscription-text" aria-hidden="true">
        {text}
      </span>
      <i className="inscription-dot" aria-hidden="true" />
    </span>
  );
}
