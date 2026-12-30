import { cx } from './ui.jsx';

/** Surcos de un campo arado en perspectiva: la imagen propia del sistema. */
export function Furrows({ className, horizon = 0.3 }) {
  const y = 400 * horizon;
  const rows = Array.from({ length: 27 }, (_, i) => i - 13);
  return (
    <svg viewBox="0 0 800 400" preserveAspectRatio="xMidYMax slice" className={className} aria-hidden>
      <g fill="none" stroke="currentColor" strokeLinecap="round">
        {rows.map((i) => (
          <path key={i} d={`M${440 + i * 9} ${y} C${430 + i * 22} ${y + 50} ${400 + i * 62} ${y + 130} ${370 + i * 128} 420`} strokeWidth={Math.max(1.5, 5 - Math.abs(i) * 0.22)} />
        ))}
      </g>
    </svg>
  );
}

export const Logo = ({ className }) => (
  <span className={cx('flex items-center gap-2.5', className)}>
    <img src="/logooo.png" alt="" className="size ring-white/20" />

  </span>
);
