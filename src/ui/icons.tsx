import type { ReactNode } from "react";

const base = (children: ReactNode, size = 16) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
    {children}
  </svg>
);

export const IconGlobe = ({ size }: { size?: number }) =>
  base(
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18M12 3c2.8 3 2.8 15 0 18M12 3c-2.8 3-2.8 15 0 18" />
    </>,
    size,
  );
export const IconFlower = ({ size }: { size?: number }) =>
  base(
    <>
      <circle cx="12" cy="12" r="2.2" />
      <path d="M12 9.8C10 6 11 3.5 12 3c1 .5 2 3 0 6.800zM14.200 12c3.800-2 6.300-1 6.800 0-.5 1-3 2-6.800 0zM12 14.200c2 3.800 1 6.300 0 6.800-1-.5-2-3 0-6.800zM9.800 12c-3.800 2-6.300 1-6.800 0 .5-1 3-2 6.800 0z" />
    </>,
    size,
  );
export const IconPen = ({ size }: { size?: number }) => base(<path d="M4 20h4L19 9l-4-4L4 16v4zM13.500 6.500l4 4" />, size);
export const IconClose = ({ size }: { size?: number }) => base(<path d="M6 6l12 12M18 6L6 18" />, size);
export const IconLeft = ({ size }: { size?: number }) => base(<path d="M15 5l-7 7 7 7" />, size);
export const IconRight = ({ size }: { size?: number }) => base(<path d="M9 5l7 7-7 7" />, size);
export const IconCamera = ({ size }: { size?: number }) =>
  base(
    <>
      <rect x="3" y="7" width="13" height="10" rx="2.500" />
      <path d="M16 11l5-3v8l-5-3z" />
    </>,
    size,
  );
export const IconReset = ({ size }: { size?: number }) => base(<path d="M4 12a8 8 0 1 0 3-6.200M4 4v4h4" />, size);
export const IconSearch = ({ size }: { size?: number }) =>
  base(
    <>
      <circle cx="11" cy="11" r="6.500" />
      <path d="M20 20l-4.200-4.200" />
    </>,
    size,
  );
export const IconStop = ({ size }: { size?: number }) => base(<rect x="6" y="6" width="12" height="12" rx="2" />, size);
