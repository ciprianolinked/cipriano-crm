import React from "react";

interface BrandLogoProps {
  width?: number;
  height?: number;
  markOnly?: boolean;
  className?: string;
}

export function BrandLogo({
  width = 184,
  height = 46,
  markOnly = false,
  className,
}: BrandLogoProps) {
  if (markOnly) {
    return (
      <svg
        width={width}
        height={height}
        viewBox="0 0 220 246"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        role="img"
        aria-label="Cipriano Tech & Security"
        className={className}
      >
        <g transform="translate(5,3)">
          <polygon
            points="105,6 199,54 199,152 105,234 11,152 11,54"
            stroke="#8FA6BE"
            strokeOpacity="0.55"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          <polygon
            points="105,18 188,61 188,146 105,222 22,146 22,61"
            stroke="#E9F1FA"
            strokeWidth="5"
            strokeLinejoin="round"
            opacity="0.95"
          />
          <circle
            cx="105"
            cy="118"
            r="62"
            stroke="#00E5FF"
            strokeOpacity="0.28"
            strokeWidth="1.2"
            strokeDasharray="2 7"
          />
          <circle
            cx="105"
            cy="118"
            r="51"
            fill="#0C4450"
            stroke="#F2F7FC"
            strokeWidth="3.5"
          />
          <circle
            cx="105"
            cy="118"
            r="45"
            fill="none"
            stroke="#00E5FF"
            strokeOpacity="0.45"
            strokeWidth="1"
          />
          <polygon points="105,73 156,118 105,118" fill="#0E5A68" />
          <polygon points="156,118 105,163 105,118" fill="#0A4753" />
          <polygon points="105,163 54,118 105,118" fill="#0C5260" />
          <polygon points="54,118 105,73 105,118" fill="#116878" />
          <g stroke="#00E5FF" strokeOpacity="0.55" strokeWidth="1.1">
            <line x1="105" y1="67" x2="105" y2="97" />
            <line x1="149" y1="93" x2="124" y2="108" />
            <line x1="149" y1="143" x2="124" y2="128" />
            <line x1="105" y1="169" x2="105" y2="139" />
            <line x1="61" y1="143" x2="86" y2="128" />
            <line x1="61" y1="93" x2="86" y2="108" />
          </g>
          <polygon
            points="105,94 126,106 126,130 105,142 84,130 84,106"
            fill="#04121F"
            stroke="#00E5FF"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <circle cx="107" cy="118" r="11" fill="#00E5FF" />
          <circle cx="95" cy="108" r="4.2" fill="#C6D2E0" />
          {[
            [105, 18],
            [188, 61],
            [188, 146],
            [105, 222],
            [22, 146],
            [22, 61],
          ].map(([cx, cy], idx) => (
            <g key={idx}>
              <circle cx={cx} cy={cy} r="10" fill="#00E5FF" opacity="0.2" />
              <circle
                cx={cx}
                cy={cy}
                r="6.4"
                fill="#04121F"
                stroke="#00E5FF"
                strokeWidth="3"
              />
            </g>
          ))}
        </g>
      </svg>
    );
  }

  return (
    <svg
      width={width}
      height={height}
      viewBox="0 0 1024 256"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="Cipriano Tech & Security"
      className={className}
    >
      <g transform="translate(6,12) scale(0.95)">
        <polygon
          points="105,6 199,54 199,152 105,234 11,152 11,54"
          stroke="#8FA6BE"
          strokeOpacity="0.55"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
        <polygon
          points="105,18 188,61 188,146 105,222 22,146 22,61"
          stroke="#E9F1FA"
          strokeWidth="5"
          strokeLinejoin="round"
          opacity="0.95"
        />
        <circle
          cx="105"
          cy="118"
          r="62"
          stroke="#00E5FF"
          strokeOpacity="0.28"
          strokeWidth="1.2"
          strokeDasharray="2 7"
        />
        <circle
          cx="105"
          cy="118"
          r="51"
          fill="#0C4450"
          stroke="#F2F7FC"
          strokeWidth="3.5"
        />
        <circle
          cx="105"
          cy="118"
          r="45"
          fill="none"
          stroke="#00E5FF"
          strokeOpacity="0.45"
          strokeWidth="1"
        />
        <polygon points="105,73 156,118 105,118" fill="#0E5A68" />
        <polygon points="156,118 105,163 105,118" fill="#0A4753" />
        <polygon points="105,163 54,118 105,118" fill="#0C5260" />
        <polygon points="54,118 105,73 105,118" fill="#116878" />
        <g stroke="#00E5FF" strokeOpacity="0.55" strokeWidth="1.1">
          <line x1="105" y1="67" x2="105" y2="97" />
          <line x1="149" y1="93" x2="124" y2="108" />
          <line x1="149" y1="143" x2="124" y2="128" />
          <line x1="105" y1="169" x2="105" y2="139" />
          <line x1="61" y1="143" x2="86" y2="128" />
          <line x1="61" y1="93" x2="86" y2="108" />
        </g>
        <polygon
          points="105,94 126,106 126,130 105,142 84,130 84,106"
          fill="#04121F"
          stroke="#00E5FF"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <circle cx="107" cy="118" r="11" fill="#00E5FF" />
        <circle cx="95" cy="108" r="4.2" fill="#C6D2E0" />
        {[
          [105, 18],
          [188, 61],
          [188, 146],
          [105, 222],
          [22, 146],
          [22, 61],
        ].map(([cx, cy], idx) => (
          <g key={idx}>
            <circle cx={cx} cy={cy} r="10" fill="#00E5FF" opacity="0.2" />
            <circle
              cx={cx}
              cy={cy}
              r="6.4"
              fill="#04121F"
              stroke="#00E5FF"
              strokeWidth="3"
            />
          </g>
        ))}
      </g>
      <line x1="252" y1="58" x2="252" y2="198" stroke="#00E5FF" strokeWidth="2.4" opacity="0.85" />
      <text
        x="292"
        y="148"
        fill="#FFFFFF"
        fontFamily="'Space Grotesk','Inter',Arial,sans-serif"
        fontSize="92"
        fontWeight="700"
        letterSpacing="1"
      >
        CIPRIANO
      </text>
      <text
        x="296"
        y="196"
        fill="#00E5FF"
        fontFamily="'IBM Plex Mono',monospace"
        fontSize="26"
        fontWeight="500"
        letterSpacing="12"
      >
        TECH &amp; SECURITY
      </text>
    </svg>
  );
}
