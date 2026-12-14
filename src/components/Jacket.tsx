/** Original illustration of a cropped burnt-orange insulated jacket. */
export function Jacket({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 160 160" role="img" aria-label="Burnt-orange insulated jacket, cropped">
      <defs>
        <clipPath id="jacket-crop">
          <rect width="160" height="160" rx="10" />
        </clipPath>
      </defs>
      <g clipPath="url(#jacket-crop)">
        <rect width="160" height="160" fill="#EFE3D4" />
        {/* sleeves */}
        <path d="M14 160 L34 62 Q38 46 56 40 L64 160 Z" fill="#9A4219" />
        <path d="M146 160 L126 62 Q122 46 104 40 L96 160 Z" fill="#9A4219" />
        <path d="M20 132 Q38 138 60 132 M24 106 Q40 112 62 106 M29 82 Q44 88 62 82" stroke="#7A3312" strokeWidth="2" fill="none" />
        <path d="M140 132 Q122 138 100 132 M136 106 Q120 112 98 106 M131 82 Q116 88 98 82" stroke="#7A3312" strokeWidth="2" fill="none" />
        {/* body */}
        <path d="M48 42 Q80 30 112 42 L120 160 L40 160 Z" fill="#B4501E" />
        <path d="M44 72 Q80 80 116 72 M42 100 Q80 108 118 100 M41 128 Q80 136 119 128" stroke="#8E3C14" strokeWidth="2.5" fill="none" />
        {/* collar */}
        <path d="M60 18 Q80 12 100 18 L104 46 Q80 54 56 46 Z" fill="#C9632C" />
        <path d="M58 32 Q80 38 102 32" stroke="#8E3C14" strokeWidth="2" fill="none" />
        {/* zipper */}
        <line x1="80" y1="22" x2="80" y2="160" stroke="#2E2420" strokeWidth="2.5" />
        <rect x="77" y="58" width="6" height="12" rx="2" fill="#2E2420" />
        {/* pocket welts */}
        <path d="M52 118 L66 112 M108 118 L94 112" stroke="#2E2420" strokeWidth="2" strokeLinecap="round" />
      </g>
    </svg>
  );
}
