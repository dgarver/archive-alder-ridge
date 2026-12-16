import type { ItemArt as Kind } from '../domain/fixture';

/** Original, simple product illustrations. One per item type, tinted per listing. */
export function ItemArt({ kind, color, label, className }: { kind: Kind; color: string; label: string; className?: string }) {
  const dark = 'rgba(0,0,0,0.28)';
  return (
    <svg className={className ?? 'item-art'} viewBox="0 0 160 160" role="img" aria-label={label}>
      <rect width="160" height="160" rx="12" fill="#EFE7DC" />
      {kind === 'puffer' && (
        <g>
          <path d="M14 160 L34 62 Q38 46 56 40 L64 160 Z" fill={color} />
          <path d="M146 160 L126 62 Q122 46 104 40 L96 160 Z" fill={color} />
          <path d="M14 160 L34 62 Q38 46 56 40 L64 160 Z M146 160 L126 62 Q122 46 104 40 L96 160 Z" fill={dark} opacity="0.35" />
          <path d="M48 42 Q80 30 112 42 L120 160 L40 160 Z" fill={color} />
          <path d="M44 72 Q80 80 116 72 M42 100 Q80 108 118 100 M41 128 Q80 136 119 128" stroke={dark} strokeWidth="2.5" fill="none" />
          <path d="M60 18 Q80 12 100 18 L104 46 Q80 54 56 46 Z" fill={color} />
          <path d="M58 32 Q80 38 102 32" stroke={dark} strokeWidth="2" fill="none" />
          <line x1="80" y1="22" x2="80" y2="160" stroke="#2E2420" strokeWidth="2.5" />
        </g>
      )}
      {kind === 'shell' && (
        <g>
          <path d="M18 160 L36 64 Q40 50 58 44 L66 160 Z M142 160 L124 64 Q120 50 102 44 L94 160 Z" fill={color} />
          <path d="M18 160 L36 64 Q40 50 58 44 L66 160 Z M142 160 L124 64 Q120 50 102 44 L94 160 Z" fill={dark} opacity="0.3" />
          <path d="M50 44 Q80 34 110 44 L116 160 L44 160 Z" fill={color} />
          <path d="M56 46 Q56 10 80 10 Q104 10 104 46 Q92 36 80 36 Q68 36 56 46 Z" fill={color} />
          <path d="M62 42 Q66 20 80 20 Q94 20 98 42" stroke={dark} strokeWidth="2" fill="none" />
          <line x1="80" y1="38" x2="80" y2="160" stroke="#2E2420" strokeWidth="2.5" />
          <path d="M54 110 L70 104 M106 110 L90 104" stroke="#2E2420" strokeWidth="2" strokeLinecap="round" />
        </g>
      )}
      {kind === 'sweater' && (
        <g>
          <path d="M16 150 L34 60 Q40 46 58 42 L62 150 Z M144 150 L126 60 Q120 46 102 42 L98 150 Z" fill={color} />
          <path d="M16 150 L34 60 Q40 46 58 42 L62 150 Z M144 150 L126 60 Q120 46 102 42 L98 150 Z" fill={dark} opacity="0.2" />
          <path d="M50 42 Q80 34 110 42 L114 150 L46 150 Z" fill={color} />
          <path d="M64 40 Q80 56 96 40" stroke={dark} strokeWidth="4" fill="none" />
          {[60, 80, 100].map((cx) => (
            <path key={cx} d={`M${cx} 60 l-6 10 l6 10 l-6 10 l6 10 l-6 10 l6 10 l-6 10 l6 10`} stroke={dark} strokeWidth="2.5" fill="none" />
          ))}
          <path d="M46 140 H114 M16 142 L62 142 M98 142 L144 142" stroke={dark} strokeWidth="3" />
        </g>
      )}
      {kind === 'bib' && (
        <g>
          <path d="M56 20 L66 20 L70 56 L62 56 Z M104 20 L94 20 L90 56 L98 56 Z" fill={color} />
          <path d="M54 54 H106 V96 L112 150 H86 L80 110 L74 150 H48 L54 96 Z" fill={color} />
          <rect x="66" y="64" width="28" height="18" rx="3" fill={dark} opacity="0.35" />
          <circle cx="62" cy="58" r="3" fill="#2E2420" />
          <circle cx="98" cy="58" r="3" fill="#2E2420" />
          <path d="M50 132 H74 M86 132 H110" stroke={dark} strokeWidth="3" />
        </g>
      )}
      {kind === 'shoe' && (
        <g>
          <path d="M18 112 Q20 82 44 76 L70 66 Q84 82 104 84 L132 92 Q148 98 146 114 Z" fill={color} />
          <path d="M14 112 H148 Q150 126 136 128 H26 Q12 128 14 112 Z" fill="#F7F3EC" stroke={dark} strokeWidth="2" />
          <path d="M72 72 L82 92 M84 76 L92 92 M96 80 L102 92" stroke="#F7F3EC" strokeWidth="3" strokeLinecap="round" />
          <path d="M40 100 Q70 92 100 100" stroke={dark} strokeWidth="2" fill="none" />
        </g>
      )}
    </svg>
  );
}
