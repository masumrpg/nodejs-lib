import type { SVGProps } from "react";
import { markScanIgnored } from "../utils/scan-ignore";

type IconProps = SVGProps<SVGSVGElement> & { size?: number };

function baseProps(size: number, props: SVGProps<SVGSVGElement>) {
  return {
    width: size,
    height: size,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.8,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
    ...props,
  };
}

export function IconGauge(props: IconProps) {
  markScanIgnored(props);
  const { size = 16, ...rest } = props;
  return (
    <svg {...baseProps(size, rest)}>
      <path d="M12 14l4-4" />
      <path d="M3.34 19a10 10 0 1117.32 0" />
      <circle cx="12" cy="14" r="1.4" />
    </svg>
  );
}

export function IconLayers(props: IconProps) {
  markScanIgnored(props);
  const { size = 16, ...rest } = props;
  return (
    <svg {...baseProps(size, rest)}>
      <path d="M12 3l9 5-9 5-9-5 9-5z" />
      <path d="M3 13l9 5 9-5" />
      <path d="M3 18l9 5 9-5" opacity="0.5" />
    </svg>
  );
}

export function IconTerminal(props: IconProps) {
  markScanIgnored(props);
  const { size = 16, ...rest } = props;
  return (
    <svg {...baseProps(size, rest)}>
      <rect x="3" y="4" width="18" height="16" rx="3" />
      <path d="M7 9l3 3-3 3" />
      <path d="M13 15h4" />
    </svg>
  );
}

export function IconSettings(props: IconProps) {
  markScanIgnored(props);
  const { size = 16, ...rest } = props;
  return (
    <svg {...baseProps(size, rest)}>
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.7 1.7 0 00.34 1.87l.06.06a2 2 0 11-2.83 2.83l-.06-.06a1.7 1.7 0 00-1.87-.34 1.7 1.7 0 00-1.03 1.56V21a2 2 0 11-4 0v-.09a1.7 1.7 0 00-1.11-1.56 1.7 1.7 0 00-1.87.34l-.06.06a2 2 0 11-2.83-2.83l.06-.06A1.7 1.7 0 004.6 15a1.7 1.7 0 00-1.56-1.03H3a2 2 0 110-4h.09A1.7 1.7 0 004.65 8.9a1.7 1.7 0 00-.34-1.87l-.06-.06a2 2 0 112.83-2.83l.06.06A1.7 1.7 0 009 4.6a1.7 1.7 0 001.03-1.56V3a2 2 0 114 0v.09A1.7 1.7 0 0015.1 4.65a1.7 1.7 0 001.87-.34l.06-.06a2 2 0 112.83 2.83l-.06.06A1.7 1.7 0 0019.4 9c.14.48.54.86 1.03 1H21a2 2 0 110 4h-.09a1.7 1.7 0 00-1.51 1z" />
    </svg>
  );
}

export function IconPlay(props: IconProps) {
  markScanIgnored(props);
  const { size = 16, ...rest } = props;
  return (
    <svg {...baseProps(size, rest)}>
      <path d="M8 5v14l11-7-11-7z" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function IconPause(props: IconProps) {
  markScanIgnored(props);
  const { size = 16, ...rest } = props;
  return (
    <svg {...baseProps(size, rest)}>
      <rect
        x="6"
        y="5"
        width="4"
        height="14"
        rx="1.2"
        fill="currentColor"
        stroke="none"
      />
      <rect
        x="14"
        y="5"
        width="4"
        height="14"
        rx="1.2"
        fill="currentColor"
        stroke="none"
      />
    </svg>
  );
}

export function IconReset(props: IconProps) {
  markScanIgnored(props);
  const { size = 16, ...rest } = props;
  return (
    <svg {...baseProps(size, rest)}>
      <path d="M3 12a9 9 0 101.9-5.6" />
      <path d="M3 4v5h5" />
    </svg>
  );
}

export function IconCopy(props: IconProps) {
  markScanIgnored(props);
  const { size = 16, ...rest } = props;
  return (
    <svg {...baseProps(size, rest)}>
      <rect x="9" y="9" width="11" height="11" rx="2.5" />
      <path d="M5 15H4.5A1.5 1.5 0 013 13.5v-9A1.5 1.5 0 014.5 3h9A1.5 1.5 0 0115 4.5V5" />
    </svg>
  );
}

export function IconCheck(props: IconProps) {
  markScanIgnored(props);
  const { size = 16, ...rest } = props;
  return (
    <svg {...baseProps(size, rest)}>
      <path d="M4.5 12.5l5 5 10-11" />
    </svg>
  );
}

export function IconClose(props: IconProps) {
  markScanIgnored(props);
  const { size = 16, ...rest } = props;
  return (
    <svg {...baseProps(size, rest)}>
      <path d="M6 6l12 12M18 6L6 18" />
    </svg>
  );
}

export function IconSearch(props: IconProps) {
  markScanIgnored(props);
  const { size = 16, ...rest } = props;
  return (
    <svg {...baseProps(size, rest)}>
      <circle cx="11" cy="11" r="7" />
      <path d="M20 20l-3.5-3.5" />
    </svg>
  );
}

export function IconChevron(props: IconProps) {
  markScanIgnored(props);
  const { size = 16, ...rest } = props;
  return (
    <svg {...baseProps(size, rest)}>
      <path d="M9 6l6 6-6 6" />
    </svg>
  );
}

export function IconEye(props: IconProps) {
  markScanIgnored(props);
  const { size = 16, ...rest } = props;
  return (
    <svg {...baseProps(size, rest)}>
      <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

export function IconTrash(props: IconProps) {
  markScanIgnored(props);
  const { size = 16, ...rest } = props;
  return (
    <svg {...baseProps(size, rest)}>
      <path d="M4 7h16" />
      <path d="M9 7V5a1 1 0 011-1h4a1 1 0 011 1v2" />
      <path d="M6.5 7l.8 12a2 2 0 002 1.8h5.4a2 2 0 002-1.8l.8-12" />
    </svg>
  );
}

export function IconAlert(props: IconProps) {
  markScanIgnored(props);
  const { size = 16, ...rest } = props;
  return (
    <svg {...baseProps(size, rest)}>
      <path d="M12 4l9 15H3l9-15z" />
      <path d="M12 10v4" />
      <circle cx="12" cy="16.6" r="0.6" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function IconActivity(props: IconProps) {
  markScanIgnored(props);
  const { size = 16, ...rest } = props;
  return (
    <svg {...baseProps(size, rest)}>
      <path d="M3 12h4l2.5-7 5 14 2.5-7h4" />
    </svg>
  );
}

export function IconMove(props: IconProps) {
  markScanIgnored(props);
  const { size = 16, ...rest } = props;
  return (
    <svg {...baseProps(size, rest)}>
      <path d="M12 3v18M3 12h18" />
      <path d="M9 6l3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3" />
    </svg>
  );
}

export function IconNetwork(props: IconProps) {
  markScanIgnored(props);
  const { size = 16, ...rest } = props;
  return (
    <svg {...baseProps(size, rest)}>
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18" />
      <path d="M12 3a14 14 0 010 18M12 3a14 14 0 000 18" />
    </svg>
  );
}

export function IconTimeline(props: IconProps) {
  markScanIgnored(props);
  const { size = 16, ...rest } = props;
  return (
    <svg {...baseProps(size, rest)}>
      <path d="M4 6h10M8 12h12M4 18h7" />
      <circle cx="17" cy="6" r="1.5" />
      <circle cx="5" cy="12" r="1.5" />
      <circle cx="15" cy="18" r="1.5" />
    </svg>
  );
}

export function IconA11y(props: IconProps) {
  markScanIgnored(props);
  const { size = 16, ...rest } = props;
  return (
    <svg {...baseProps(size, rest)}>
      <circle cx="12" cy="5.5" r="2" />
      <path d="M5 9.5h14M12 9.5v5.5M9.5 21l2.5-6 2.5 6" />
    </svg>
  );
}

export function IconBell(props: IconProps) {
  markScanIgnored(props);
  const { size = 16, ...rest } = props;
  return (
    <svg {...baseProps(size, rest)}>
      <path d="M18 8a6 6 0 10-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" />
      <path d="M10 20a2 2 0 004 0" />
    </svg>
  );
}

export function IconCommand(props: IconProps) {
  markScanIgnored(props);
  const { size = 16, ...rest } = props;
  return (
    <svg {...baseProps(size, rest)}>
      <path d="M18 3a3 3 0 00-3 3v12a3 3 0 103-3H6a3 3 0 103 3V6a3 3 0 10-3 3h12a3 3 0 000-6z" />
    </svg>
  );
}

export function IconDownload(props: IconProps) {
  markScanIgnored(props);
  const { size = 16, ...rest } = props;
  return (
    <svg {...baseProps(size, rest)}>
      <path d="M12 3v12M7 10l5 5 5-5" />
      <path d="M4 20h16" />
    </svg>
  );
}

export function IconUpload(props: IconProps) {
  markScanIgnored(props);
  const { size = 16, ...rest } = props;
  return (
    <svg {...baseProps(size, rest)}>
      <path d="M12 15V3M7 8l5-5 5 5" />
      <path d="M4 20h16" />
    </svg>
  );
}

export function IconSparkles(props: IconProps) {
  markScanIgnored(props);
  const { size = 16, ...rest } = props;
  return (
    <svg {...baseProps(size, rest)}>
      <path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3z" />
      <path d="M19 17l.7 1.8L21.5 19.5l-1.8.7L19 22l-.7-1.8-1.8-.7 1.8-.7L19 17z" />
    </svg>
  );
}

export function IconDatabase(props: IconProps) {
  markScanIgnored(props);
  const { size = 16, ...rest } = props;
  return (
    <svg {...baseProps(size, rest)}>
      <ellipse cx="12" cy="5.5" rx="7.5" ry="2.8" />
      <path d="M4.5 5.5v13c0 1.55 3.36 2.8 7.5 2.8s7.5-1.25 7.5-2.8v-13" />
      <path d="M4.5 12c0 1.55 3.36 2.8 7.5 2.8s7.5-1.25 7.5-2.8" />
    </svg>
  );
}

export function IconMaximize(props: IconProps) {
  markScanIgnored(props);
  const { size = 16, ...rest } = props;
  return (
    <svg {...baseProps(size, rest)}>
      <path d="M15 4h5v5M9 20H4v-5M20 4l-6 6M4 20l6-6" />
    </svg>
  );
}

export function IconMinimize(props: IconProps) {
  markScanIgnored(props);
  const { size = 16, ...rest } = props;
  return (
    <svg {...baseProps(size, rest)}>
      <path d="M14 10h5V5M10 14H5v5M19 5l-5 5M5 19l5-5" />
    </svg>
  );
}
