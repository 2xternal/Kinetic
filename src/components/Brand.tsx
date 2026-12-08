/**
 * The Kinetic mark: a forward-leaning "K" built from a stem and a chevron, with two motion lines,
 * on an electric-blue rounded square. The same geometry is used for public/icon.svg and the app icons.
 */
export function BrandMark({ size = 28, title }: { size?: number; title?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" role={title ? 'img' : undefined} aria-label={title} aria-hidden={title ? undefined : true} style={{ flexShrink: 0, display: 'block' }}>
      <rect width="64" height="64" rx="16" fill="#2979FF" />
      <path d="M26 14 L21 50" stroke="#fff" strokeWidth="7" strokeLinecap="round" />
      <path d="M48 14 L30 32 L45 50" fill="none" stroke="#fff" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M7 27 H14 M5 37 H12" stroke="#9EC2FF" strokeWidth="4" strokeLinecap="round" />
    </svg>
  );
}
