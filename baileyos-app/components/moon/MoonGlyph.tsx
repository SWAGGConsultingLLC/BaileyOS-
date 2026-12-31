export function MoonGlyph({
  illumination,
  waxing,
  size = 56,
  title,
}: {
  illumination: number;
  waxing: boolean;
  size?: number;
  title: string;
}) {
  const lit = Math.max(0, Math.min(1, illumination));
  const clipId = `moon-clip-${title.replace(/[^a-z0-9]+/gi, '-')}-${Math.round(lit * 10000)}-${waxing ? 'wax' : 'wan'}-${size}`;
  const shift = (waxing ? -1 : 1) * lit * 36;
  return (
    <svg className="moon-glyph" viewBox="0 0 40 40" width={size} height={size} role="img" aria-label={title}>
      <defs>
        <clipPath id={clipId}>
          <circle cx="20" cy="20" r="18" />
        </clipPath>
      </defs>
      <circle cx="20" cy="20" r="18" fill="#0F1E35" stroke="#C9943A" strokeWidth="1.4" />
      <g clipPath={`url(#${clipId})`}>
        {lit > 0.02 ? <circle cx="20" cy="20" r="17.4" fill="#E8B84B" /> : null}
        {lit < 0.98 ? <circle cx={20 + shift} cy="20" r="17.4" fill="#0F1E35" /> : null}
      </g>
    </svg>
  );
}
