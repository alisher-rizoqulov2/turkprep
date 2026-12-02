const PATHS = {
  sun: 'M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0zM12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5',
  moon: 'M20.5 15A9 9 0 0 1 9 3.5 9 9 0 1 0 20.5 15z',
  chevronRight: 'M9 5l7 7-7 7',
  home: 'M3 11l9-7 9 7M5 10v10h14V10M10 20v-6h4v6',
  centers: 'M4 21V5l8-2v18M12 8l8 3v10M3 21h18M7 8h2M7 12h2M7 16h2M15 14h2M15 17h2',
  tests: 'M7 3h8l4 4v14H7zM15 3v4h4M10 12h6M10 16h6',
  groups: 'M9 11a3.5 3.5 0 100-7 3.5 3.5 0 000 7zM2.5 20a6.5 6.5 0 0113 0M16 4.5a3.5 3.5 0 010 6.5M18 14a6 6 0 013.5 6',
  student: 'M2 9l10-5 10 5-10 5zM6 11.5V16c3.5 3 8.5 3 12 0v-4.5M22 9v6',
  teacher: 'M12 11a4 4 0 100-8 4 4 0 000 8zM4 21a8 8 0 0116 0M10 15l2 3 2-3',
  assign: 'M9 4h6v3H9zM9 5.5H5V21h14V5.5h-4M9 13l2 2 4-4',
  library: 'M4 4h4v16H4zM10 4h4v16h-4zM16.5 5l3.5-1 3 15-3.5 1z',
  report: 'M4 20V10M10 20V4M16 20v-7M22 20H2',
  activity: 'M3 12h4l3-8 4 16 3-8h4',
  check: 'M20 6L9 17l-5-5',
  edit: 'M4 20h4L19 9l-4-4L4 16zM14 6l4 4',
  logout: 'M10 4H5v16h5M14 8l5 4-5 4M19 12H9',
  eye: 'M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7zM12 15a3 3 0 100-6 3 3 0 000 6z',
  eyeOff: 'M4 4l16 16M10 5.2A10 10 0 0112 5c6.500 0 10 7 10 7a17 17 0 01-3 3.8M6.500 6.700A17 17 0 002 12s3.500 7 10 7c1.600 0 3-.4 4.300-1M10 10a3 3 0 004 4',
  trash: 'M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3',
  inbox: 'M4 13l3-8h10l3 8M4 13v6h16v-6M4 13h5a3 3 0 006 0h5',
} as const;

export type IconName = keyof typeof PATHS;

export const Icon = ({ name, size = 19 }: { name: IconName; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={PATHS[name]} />
  </svg>
);
