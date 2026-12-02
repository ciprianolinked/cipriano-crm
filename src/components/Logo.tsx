type LogoProps = {
  width?: number;
  height?: number;
  compact?: boolean;
};

export function LogoMark({ width = 184, height = 46 }: LogoProps) {
  return (
    <svg
      width={width}
      height={height}
      viewBox="0 0 1024 256"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="Cipriano Tech & Security"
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
        <circle cx="105" cy="118" r="51" fill="#0C4450" stroke="#F2F7FC" strokeWidth="3.5" />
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
        <g>
          <circle cx="105" cy="18" r="10" fill="#00E5FF" opacity="0.2" />
          <circle cx="105" cy="18" r="6.4" fill="#04121F" stroke="#00E5FF" strokeWidth="3" />
        </g>
        <g>
          <circle cx="188" cy="61" r="10" fill="#00E5FF" opacity="0.2" />
          <circle cx="188" cy="61" r="6.4" fill="#04121F" stroke="#00E5FF" strokeWidth="3" />
        </g>
        <g>
          <circle cx="188" cy="146" r="10" fill="#00E5FF" opacity="0.2" />
          <circle cx="188" cy="146" r="6.4" fill="#04121F" stroke="#00E5FF" strokeWidth="3" />
        </g>
        <g>
          <circle cx="105" cy="222" r="10" fill="#00E5FF" opacity="0.2" />
          <circle cx="105" cy="222" r="6.4" fill="#04121F" stroke="#00E5FF" strokeWidth="3" />
        </g>
        <g>
          <circle cx="22" cy="146" r="10" fill="#00E5FF" opacity="0.2" />
          <circle cx="22" cy="146" r="6.4" fill="#04121F" stroke="#00E5FF" strokeWidth="3" />
        </g>
        <g>
          <circle cx="22" cy="61" r="10" fill="#00E5FF" opacity="0.2" />
          <circle cx="22" cy="61" r="6.4" fill="#04121F" stroke="#00E5FF" strokeWidth="3" />
        </g>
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

export function LogoCompact() {
  return (
    <svg width="34" height="34" viewBox="0 0 240 240" fill="none" aria-hidden="true">
      <polygon
        points="120,10 220,65 220,175 120,230 20,175 20,65"
        stroke="#8FA6BE"
        strokeOpacity="0.55"
        strokeWidth="4"
        strokeLinejoin="round"
      />
      <circle cx="120" cy="120" r="70" fill="#0C4450" stroke="#F2F7FC" strokeWidth="6" />
      <circle cx="120" cy="120" r="62" fill="none" stroke="#00E5FF" strokeOpacity="0.45" strokeWidth="2" />
      <polygon points="120,60 188,120 120,120" fill="#0E5A68" />
      <polygon points="188,120 120,180 120,120" fill="#0A4753" />
      <polygon points="120,180 52,120 120,120" fill="#0C5260" />
      <polygon points="52,120 120,60 120,120" fill="#116878" />
      <circle cx="122" cy="120" r="15" fill="#00E5FF" />
      <circle cx="106" cy="107" r="6" fill="#C6D2E0" />
    </svg>
  );
}
