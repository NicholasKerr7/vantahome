import { useId } from 'react';

interface GlassArtworkProps {
  terrace: boolean;
  opening: number | null;
  clear: boolean;
}

/** A stylized sunset seen through the film sample, independent of real weather or camera feeds. */
function GardenSunset({ id }: { id: string }) {
  return <>
    <defs>
      <linearGradient id={id + '-sky'} x2="0" y2="1">
        <stop stopColor="#29225a" /><stop offset=".45" stopColor="#a674cb" />
        <stop offset=".78" stopColor="#f4a598" /><stop offset="1" stopColor="#ffdda4" />
      </linearGradient>
      <linearGradient id={id + '-water'} x2="0" y2="1">
        <stop stopColor="#db89ac" /><stop offset=".35" stopColor="#926fb3" /><stop offset="1" stopColor="#242e64" />
      </linearGradient>
      <radialGradient id={id + '-sun'}>
        <stop stopColor="#fff2be" /><stop offset="1" stopColor="#ffb785" stopOpacity="0" />
      </radialGradient>
      <path id={id + '-palm'} d="M-7 132 Q11 56 0 0 Q15 50 5 132Z
        M0 0 Q-36 -10 -54 21 Q-49 -9 -19 -7 Q-47 -16 -62 -5 Q-46 -30 -8 -9
        Q-34 -32 -43 -31 Q-26 -44 -1 -9 Q-7 -34 17 -40 Q0 -26 5 -10
        Q40 -38 54 -20 Q34 -22 14 -6 Q47 -17 55 7 Q31 -6 10 0
        Q39 3 35 34 Q23 7 4 6 Q17 29 6 42 Q5 19 0 9 Q-21 17 -25 38 Q-33 12 0 0Z" />
    </defs>
    <path fill={`url(#${id}-sky)`} d="M0 0h320v126H0z" />
    <circle fill={`url(#${id}-sun)`} cx="206" cy="106" r="84" />
    <g fill="#fff7d4">
      <circle cx="206" cy="106" r="15" />
      <circle cx="111" cy="48" r=".9" /><circle cx="168" cy="19" r=".8" />
      <circle cx="276" cy="29" r=".9" /><circle cx="130" cy="15" r=".7" />
      <path d="M146 79l45-2 21 2zM213 90l24-3 30 2z" opacity=".45" />
    </g>
    <path fill={`url(#${id}-water)`} d="M0 125h320v65H0z" />
    <path fill="#ffe1ad" opacity=".8" d="M175 126h63l-52 2 44 2-53 2 48 3-34 2 28 3-25 3 27 3-26 1 20 5-16 1 11 6-14-3 5-4-15-3 11-5-13-3 12-4-19-2 12-3-22-3z" />
    <path fill="#644477" d="M0 117L53 89 75 104 104 100 157 126H0zM245 125l20-6 27-18 28 5v19z" />
    <path fill="#362858" d="M0 93Q61 106 92 126L149 135H0zM242 135l30-12 48-9v21z" />
    <g fill="#1a1635">
      <use href={`#${id}-palm`} transform="translate(47 60) rotate(-8)" />
      <use href={`#${id}-palm`} transform="translate(279 91) scale(-.68 .68) rotate(-7)" />
      <path d="M0 135Q65 157 86 153L157 177 243 162 320 129V190H0Z" />
    </g>
    <path fill="#0d0c21" d="M0 162L83 166 162 184 247 169 320 149V190H0Z" />
  </>;
}

/** Clip the frosting and reflection to the glass, leaving any open center visible. */
export function PrivacyGlassArtwork({ terrace, opening, clear }: GlassArtworkProps) {
  const id = useId();
  const offset = (opening ?? 0) * 0.75;
  const left = 160 - offset;
  const right = 160 + offset;

  return <svg className="privacy-glass-art" data-clear={clear} viewBox="0 0 320 190" aria-hidden="true" focusable="false">
    <defs>
      <clipPath id={id + '-panes'}>
        <rect width={left} height="190" />
        <rect x={right} width={left} height="190" />
      </clipPath>
      <linearGradient id={id + '-frost'} x2=".22" y2="1">
        <stop stopColor="#aba5d5" /><stop offset=".39" stopColor="#e3dcf1" />
        <stop offset=".62" stopColor="#e6dde7" /><stop offset="1" stopColor="#91a0bf" />
      </linearGradient>
      <linearGradient id={id + '-metal'}>
        <stop stopColor="#151226" /><stop offset=".5" stopColor="#39344a" />
        <stop offset=".83" stopColor="#191426" /><stop offset="1" stopColor="#ac95a0" />
      </linearGradient>
    </defs>
    <GardenSunset id={id} />
    <g clipPath={`url(#${id}-panes)`}>
      <g className="privacy-glass-film">
        <path fill={`url(#${id}-frost)`} d="M0 0H320V190H0Z" />
        <ellipse fill={`url(#${id}-sun)`} opacity=".58" cx="206" cy="106" rx="119" ry="84" />
      </g>
      <path fill="#fff" opacity=".11" d="M90 0h49L10 190H0v-57zM147 0h5L24 190h-6zM320 46v57l-58 87h-40z" />
    </g>
    {terrace && <g fill={`url(#${id}-metal)`}>
      <rect x="78" width="4" height="190" /><rect x="238" width="4" height="190" />
      <rect x={left - 4} width="4" height="190" /><rect x={right} width="4" height="190" />
      <path stroke="#ffddae" strokeWidth="1.6" strokeLinecap="round" d={`M${left - 2} 92v23M${right + 2} 92v23`} />
    </g>}
    <rect x="1" y="1" width="318" height="188" fill="none" stroke="#ffffff" strokeOpacity=".23" />
  </svg>;
}
