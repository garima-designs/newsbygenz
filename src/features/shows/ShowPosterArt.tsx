import type { ShowThemeVariant } from "@/types";

interface ShowPosterArtProps {
  variant?: ShowThemeVariant;
}

/**
 * Geometric SVG editorial backdrops for Shows without custom uploaded artwork yet.
 * Keeps `<img>` count strictly 0 until real posters are supplied while giving each series a unique identity.
 */
export function ShowPosterArt({ variant = "default" }: ShowPosterArtProps) {
  switch (variant) {
    case "bro-simple-bol":
      return (
        <svg
          viewBox="0 0 240 420"
          fill="none"
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full opacity-35"
        >
          <circle cx="195" cy="72" r="84" fill="#FFFFFF" fillOpacity="0.14" />
          <path
            d="M34 92h126c14 0 26 11 26 25v62c0 14-12 25-26 25H88l-36 30v-30H34c-14 0-26-11-26-25v-62c0-14 12-25 26-25Z"
            stroke="#FFFFFF"
            strokeWidth="2.5"
            strokeOpacity="0.34"
          />
          <circle cx="70" cy="148" r="8" fill="#FFFFFF" fillOpacity="0.45" />
          <circle cx="102" cy="148" r="8" fill="#FFFFFF" fillOpacity="0.45" />
          <circle cx="134" cy="148" r="8" fill="#FFFFFF" fillOpacity="0.45" />
        </svg>
      );
    case "netaji-just-listen":
      return (
        <svg
          viewBox="0 0 240 420"
          fill="none"
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full opacity-35"
        >
          <rect
            x="92"
            y="56"
            width="56"
            height="108"
            rx="28"
            stroke="#FFFFFF"
            strokeWidth="3"
            strokeOpacity="0.42"
          />
          <path
            d="M62 128a58 58 0 0 0 116 0M120 186v48M84 234h72"
            stroke="#FFFFFF"
            strokeWidth="3"
            strokeLinecap="round"
            strokeOpacity="0.36"
          />
          <circle
            cx="120"
            cy="110"
            r="95"
            stroke="#FFDA00"
            strokeWidth="1.5"
            strokeDasharray="6 8"
            strokeOpacity="0.38"
          />
        </svg>
      );
    case "virasat-flashback":
      return (
        <svg
          viewBox="0 0 240 420"
          fill="none"
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full opacity-35"
        >
          <path
            d="M44 238V132c0-42 34-76 76-76s76 34 76 76v106"
            stroke="#FFFFFF"
            strokeWidth="2.5"
            strokeOpacity="0.38"
          />
          <path
            d="M68 238V142c0-29 23-52 52-52s52 23 52 52v96"
            stroke="#FFFFFF"
            strokeWidth="2"
            strokeOpacity="0.28"
          />
          <circle
            cx="120"
            cy="138"
            r="24"
            stroke="#FFDA00"
            strokeWidth="2.5"
            strokeOpacity="0.45"
          />
          <path d="M24 238h192" stroke="#FFFFFF" strokeWidth="2" strokeOpacity="0.3" />
        </svg>
      );
    case "aaj-ka-main-character":
      return (
        <svg
          viewBox="0 0 240 420"
          fill="none"
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full opacity-35"
        >
          <path
            d="m120 44 17 52 55 1-44 33 16 52-44-31-44 31 16-52-44-33 55-1 17-52Z"
            stroke="#FFDA00"
            strokeWidth="2.5"
            strokeOpacity="0.52"
          />
          <circle
            cx="120"
            cy="132"
            r="90"
            stroke="#FFFFFF"
            strokeWidth="1.5"
            strokeOpacity="0.24"
          />
        </svg>
      );
    case "lowkey-awaaz":
      return (
        <svg
          viewBox="0 0 240 420"
          fill="none"
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full opacity-35"
        >
          {[68, 96, 128, 154, 118, 86].map((h, idx) => (
            <rect
              key={idx}
              x={38 + idx * 30}
              y={165 - h / 2}
              width="12"
              height={h}
              rx="6"
              fill="#FFFFFF"
              fillOpacity={idx === 2 || idx === 3 ? "0.42" : "0.24"}
            />
          ))}
        </svg>
      );
    default:
      return (
        <svg
          viewBox="0 0 240 420"
          fill="none"
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full opacity-25"
        >
          <circle cx="176" cy="86" r="78" fill="#FFFFFF" fillOpacity="0.16" />
          <circle cx="56" cy="210" r="54" stroke="#FFFFFF" strokeWidth="2" strokeOpacity="0.24" />
        </svg>
      );
  }
}
