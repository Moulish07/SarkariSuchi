import { Link } from 'react-router-dom';

interface BrandLogoProps {
  inverted?: boolean;
}

export function BrandLogo({ inverted = false }: BrandLogoProps) {
  return (
    <Link
      to="/"
      className="inline-flex items-center gap-2.5 focus-visible:outline-saffron"
      aria-label="SarkariSuchi Home"
    >
      <svg
        width="30"
        height="30"
        viewBox="0 0 32 32"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="shrink-0"
        aria-hidden="true"
      >
        <rect
          width="32"
          height="32"
          rx="4"
          fill={inverted ? '#FFFFFF' : '#172B4D'}
        />
        <rect x="6" y="7.5" width="20" height="3" rx="0.5" fill="#D69A35" />
        <rect
          x="6"
          y="13.5"
          width="14"
          height="2.2"
          rx="0.5"
          fill={inverted ? '#172B4D' : '#FFFFFF'}
        />
        <rect
          x="6"
          y="18.5"
          width="20"
          height="2.2"
          rx="0.5"
          fill={inverted ? '#172B4D' : '#FFFFFF'}
          fillOpacity="0.88"
        />
        <rect
          x="6"
          y="23.5"
          width="11"
          height="2.2"
          rx="0.5"
          fill={inverted ? '#172B4D' : '#FFFFFF'}
          fillOpacity="0.65"
        />
      </svg>
      <div className="leading-none">
        <span
          className={`font-editorial block text-xl font-bold tracking-tight ${
            inverted ? 'text-white' : 'text-navy'
          }`}
        >
          SarkariSuchi
        </span>
        <span
          className={`mt-0.5 block text-[10px] font-medium uppercase tracking-[0.1em] ${
            inverted ? 'text-white/75' : 'text-ink-secondary'
          }`}
        >
          Government Opportunity Index
        </span>
      </div>
    </Link>
  );
}
