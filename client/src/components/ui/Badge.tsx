import type { ReactNode } from 'react';

interface BadgeProps {
  children: ReactNode;
  className?: string;
}

export function Badge({ children, className = '' }: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded-sm border px-2 py-0.5 text-[11px] font-medium leading-4 ${className}`}
    >
      {children}
    </span>
  );
}

export function SampleDataTag() {
  return (
    <Badge className="border-[#EED3AC] bg-saffron-tint text-[#8A5A10]">
      Dev Sample
    </Badge>
  );
}
