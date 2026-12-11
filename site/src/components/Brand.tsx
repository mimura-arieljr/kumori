// The kumori mark: a cloud on an accent tile.
export function BrandMark({ size = 34 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 34 34" aria-hidden="true" className="brand-mark">
      <rect x="1" y="1" width="32" height="32" rx="9" fill="var(--accent)" />
      <path
        d="M9 21.5c0-3 2.4-5.2 5.2-5.2.6-2.6 2.9-4.4 5.6-4.4 3.2 0 5.7 2.5 5.7 5.6v.2c1.4.5 2.5 1.8 2.5 3.4 0 2-1.6 3.4-3.6 3.4H12.6C10.6 24.5 9 23.2 9 21.5z"
        fill="none"
        stroke="var(--on-accent)"
        strokeWidth="2"
      />
    </svg>
  );
}
