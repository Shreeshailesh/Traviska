interface TraviskaLogoMarkProps {
  className?: string;
  size?: number;
}

export function TraviskaLogoMark({ className, size = 38 }: TraviskaLogoMarkProps) {
  return (
    <svg
      viewBox="0 0 100 100"
      width={size}
      height={size}
      className={className}
      role="img"
      aria-label="Traviska"
      style={{ display: "block", flexShrink: 0, borderRadius: "50%" }}
    >
      <circle cx="50" cy="50" r="50" fill="#f2eee7" />
      <g
        fill="none"
        stroke="#0a2a1c"
        strokeWidth="6.8"
        strokeLinecap="butt"
        strokeLinejoin="miter"
      >
        <path d="M 15 65 L 35 46 L 54.5 65" />
        <path d="M 45.5 65 L 65 46 L 85 65" />
        <path d="M 38 49 L 50 33 L 62 49" />
      </g>
    </svg>
  );
}
