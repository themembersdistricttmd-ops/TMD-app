type VerifiedBadgeProps = { className?: string; label?: string };

export default function VerifiedBadge({ className = "", label = "Verified by The Members District" }: VerifiedBadgeProps) {
  return (
    <span
      role="img"
      aria-label={label}
      title={label}
      className={`relative -translate-y-px inline-flex h-[1.15em] w-[1.15em] shrink-0 items-center justify-center align-middle text-[#2998ff] ${className}`}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true" className="h-full w-full fill-current">
        <path d="M12 1.8 14.7 3l3-.1 1.4 2.6 2.6 1.4-.1 3L22.8 12l-1.2 2.7.1 3-2.6 1.4-1.4 2.6-3-.1L12 22.8l-2.7-1.2-3 .1-1.4-2.6-2.6-1.4.1-3L1.2 12l1.2-2.7-.1-3 2.6-1.4 1.4-2.6 3 .1L12 1.8Z"/>
        <path d="m7.4 12.2 3 3 6.3-6.4" fill="none" stroke="#fff" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round"/>
      </svg>
    </span>
  );
}
