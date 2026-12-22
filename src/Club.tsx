// "Sign in with Futile Club" as a field tag: Nil, the club cat, inside a survey ring like a search marker.
const STAR = 'M65 37 L68 45 L76 45 L70 50 L72 58 L65 53 L58 58 L60 50 L54 45 L62 45 Z';

/** Nil's face pose, copied from Club's Cat.astro. */
function Nil() {
  return (
    <svg className="nil" viewBox="0 0 100 100" aria-hidden="true">
      <path fill="#ff2d87" stroke="#f7f1e6" strokeWidth="4" strokeLinejoin="round" paintOrder="stroke"
        d="M18 6 L35 30 Q50 25 65 30 L82 6 L86 40 Q93 52 87 63 L96 66 L85 71 L90 81 L77 79 L71 93 L61 83 L50 96 L39 83 L29 93 L23 79 L10 81 L15 71 L4 66 L13 63 Q7 52 14 40 Z" />
      <path fill="#ffffff" opacity="0.35" d="M22 16 L31 30 Q26 33 23 38 Z" />
      <g fill="none" stroke="#0e0b12" strokeWidth="3.2" strokeLinecap="round">
        <path d="M28 50 Q35 45 42 50" />
        <path d="M42 61 Q46 66 50 62 Q54 66 58 61" />
        <path d="M24 60 L6 57 M24 64 L7 66 M76 60 L94 57 M76 64 L93 66" />
      </g>
      <path fill="#0e0b12" d="M47 56 L53 56 L50 59 Z" />
      <path className="nil-star" fill="#0e0b12" d={STAR} />
    </svg>
  );
}

/** Links to Club sign-in and back to this page; once signed in, shows the Club name instead. */
export function ClubButton({ club, join }: { club?: string; join?: boolean }) {
  const seal = <span className="club-seal"><Nil /></span>;
  if (club) return <span className="club-tag signed">{seal}<span>{club === 'Futile Club' ? club : `${club} · Futile Club`}</span></span>;
  return (
    <a className="club-tag" href={`/auth/club/start?return=${encodeURIComponent(location.pathname + location.search)}`}>
      {seal}<span>{join ? 'Join' : 'Sign in'} with Futile Club</span>
    </a>
  );
}
