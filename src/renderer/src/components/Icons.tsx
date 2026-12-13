import type { SVGProps } from "react";

type IconProps = SVGProps<SVGSVGElement> & { size?: number };

function base({ size = 20, ...props }: IconProps) {
  return {
    width: size,
    height: size,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.8,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    ...props,
  };
}

export function LogoMark({ size = 36, ...props }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      {...props}
    >
      <rect x="2" y="2" width="44" height="44" rx="14" fill="url(#logo-bg)" />
      <path
        d="M14 15.5c6.5 0 12.5 5.2 12.5 12.4 0 3.2-1.9 5.6-4.7 5.6-2.4 0-4.1-1.7-4.1-4.2 0-2.3 1.7-3.9 3.9-3.9 3.8 0 6.7 3.3 6.7 7.2"
        stroke="#07130f"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <path
        d="M34.5 12.5 27 31.5"
        stroke="#07130f"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <circle cx="35.8" cy="10.5" r="1.8" fill="#07130f" />
      <defs>
        <linearGradient id="logo-bg" x1="4" y1="4" x2="44" y2="44">
          <stop stopColor="#8ef5c8" />
          <stop offset="1" stopColor="#37bfa0" />
        </linearGradient>
      </defs>
    </svg>
  );
}

export function BluetoothIcon(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="m7 7 10 10-5 4V3l5 4L7 17" />
    </svg>
  );
}

export function FileIcon(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
      <path d="M14 2v6h6" />
      <path d="M8 13h8M8 17h5" />
    </svg>
  );
}

export function FolderOpenIcon(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v1" />
      <path d="M3 9h17.5a1.5 1.5 0 0 1 1.4 2L19 20H5L3 9z" />
    </svg>
  );
}

export function UploadIcon(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="M12 16V4" />
      <path d="m7 9 5-5 5 5" />
      <path d="M4 16v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3" />
    </svg>
  );
}

export function PlayIcon(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="m7 4 13 8-13 8V4z" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function PauseIcon(props: IconProps) {
  return (
    <svg {...base(props)}>
      <rect x="6" y="4" width="4.4" height="16" rx="1.4" fill="currentColor" stroke="none" />
      <rect x="13.6" y="4" width="4.4" height="16" rx="1.4" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function CheckIcon(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="m5 12.5 4.4 4.4L19 6.8" />
    </svg>
  );
}

export function ScanIcon(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="M3 8V6a3 3 0 0 1 3-3h2M16 3h2a3 3 0 0 1 3 3v2M21 16v2a3 3 0 0 1-3 3h-2M8 21H6a3 3 0 0 1-3-3v-2" />
      <path d="M7 12h10M12 7v10" />
    </svg>
  );
}

export function AlertIcon(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="M10.3 3.7 2.5 17.2A1.9 1.9 0 0 0 4.1 20h15.8a1.9 1.9 0 0 0 1.6-2.8L13.7 3.7a1.9 1.9 0 0 0-3.4 0z" />
      <path d="M12 8v5" />
      <circle cx="12" cy="16.6" r=".9" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function ClockIcon(props: IconProps) {
  return (
    <svg {...base(props)}>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3.5 2" />
    </svg>
  );
}

export function SpoolIcon(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="M7 4h10M7 20h10M8 4v16M16 4v16" />
      <path d="M8 8h8M8 12h8M8 16h8" opacity=".6" />
    </svg>
  );
}

export function StitchIcon(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="M4 19c3.5-0.5 5.5-3 6.5-7S14 4.8 18 4.5" />
      <path d="m7 5 12 14" opacity=".5" />
    </svg>
  );
}

export function HelpIcon(props: IconProps) {
  return (
    <svg {...base(props)}>
      <circle cx="12" cy="12" r="9" />
      <path d="M9.4 9a2.7 2.7 0 1 1 4 2.4c-.9.5-1.4 1.1-1.4 2.1" />
      <circle cx="12" cy="17.2" r=".9" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function CloseIcon(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="M6 6l12 12M18 6 6 18" />
    </svg>
  );
}

export function ChevronRightIcon(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="m9 5 7 7-7 7" />
    </svg>
  );
}

export function ChevronUpIcon(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="m5 15 7-7 7 7" />
    </svg>
  );
}

export function ChevronDownIcon(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="m5 9 7 7 7-7" />
    </svg>
  );
}

export function ChevronLeftIcon(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="m15 5-7 7 7 7" />
    </svg>
  );
}

export function RefreshIcon(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="M20 7v5h-5" />
      <path d="M4 17v-5h5" />
      <path d="M6.1 9A7.5 7.5 0 0 1 19 8l1 4M4 12l1 4a7.5 7.5 0 0 0 12.9-1" />
    </svg>
  );
}

export function TargetIcon(props: IconProps) {
  return (
    <svg {...base(props)}>
      <circle cx="12" cy="12" r="7.5" />
      <circle cx="12" cy="12" r="2.5" />
      <path d="M12 2v3M12 19v3M2 12h3M19 12h3" />
    </svg>
  );
}

export function SparkleIcon(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="M12 3.5 13.7 9l5.5 1.7-5.5 1.7L12 18l-1.7-5.6L4.8 10.7 10.3 9 12 3.5z" />
      <path d="M19 16.5l.7 2.3 2.3.7-2.3.7-.7 2.3-.7-2.3-2.3-.7 2.3-.7.7-2.3z" opacity=".6" />
    </svg>
  );
}

export function PowerIcon(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="M12 3v9" />
      <path d="M6.4 6.4a8 8 0 1 0 11.2 0" />
    </svg>
  );
}

export function ArrowDownIcon(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="M12 4v16M5 13l7 7 7-7" />
    </svg>
  );
}

export function MinusIcon(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="M5 12h14" />
    </svg>
  );
}

export function PlusIcon(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}

export function FlipHorizontalIcon(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="M12 3v18" strokeDasharray="2 3" />
      <path d="M8.5 7.5 4 12l4.5 4.5V7.5z" />
      <path d="M15.5 7.5 20 12l-4.5 4.5V7.5z" />
    </svg>
  );
}

export function FlipVerticalIcon(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="M3 12h18" strokeDasharray="2 3" />
      <path d="M7.5 8.5 12 4l4.5 4.5h-9z" />
      <path d="M7.5 15.5 12 20l4.5-4.5h-9z" />
    </svg>
  );
}

export function RotateIcon(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="M20 11a8 8 0 1 0-2.3 5.7" />
      <path d="M20 5v6h-6" />
    </svg>
  );
}

export function ResetIcon(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="M4 4v6h6" />
      <path d="M4.6 16a8 8 0 1 0 .9-8.6L4 10" />
    </svg>
  );
}

export function GridIcon(props: IconProps) {
  return (
    <svg {...base(props)}>
      <rect x="4" y="4" width="6" height="6" rx="1.2" />
      <rect x="14" y="4" width="6" height="6" rx="1.2" />
      <rect x="4" y="14" width="6" height="6" rx="1.2" />
      <rect x="14" y="14" width="6" height="6" rx="1.2" />
    </svg>
  );
}

export function SunIcon(props: IconProps) {
  return (
    <svg {...base(props)}>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
    </svg>
  );
}

export function MoonIcon(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="M20.5 14.2A8.5 8.5 0 0 1 9.8 3.5 8.5 8.5 0 1 0 20.5 14.2z" />
    </svg>
  );
}
