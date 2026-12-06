import { forwardRef } from "react";
import "./robot.css";

// "Pip": the AI Mail Agent's original robot mascot.
// The page sets --level (0–1) and --b0..--b4 (mouth bars) on the root, and data-state:
// off | idle | voice.
const Robot = forwardRef(function Robot({ state = "off" }, ref) {
  return (
    <div ref={ref} className="pip" data-state={state} aria-hidden="true">
      <svg viewBox="0 0 240 300" className="pip-svg">
        <defs>
          <linearGradient id="pip-shell" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#4b4fa0" />
            <stop offset="1" stopColor="#1c1e47" />
          </linearGradient>
          <linearGradient id="pip-rim" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#7dd3fc" />
            <stop offset="0.5" stopColor="#a78bfa" />
            <stop offset="1" stopColor="#f0abfc" />
          </linearGradient>
          <linearGradient id="pip-eye" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#f5d0fe" />
            <stop offset="1" stopColor="#c084fc" />
          </linearGradient>
          <radialGradient id="pip-orb">
            <stop offset="0" stopColor="#ffffff" />
            <stop offset="0.45" stopColor="#67e8f9" />
            <stop offset="1" stopColor="#6366f1" />
          </radialGradient>
          <filter id="pip-glow" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="4" result="b" />
            <feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
          </filter>
        </defs>

        {/* hover shadow + thruster ring */}
        <ellipse className="pip-shadow" cx="120" cy="288" rx="46" ry="7" />
        <g className="pip-thrust">
          <ellipse cx="120" cy="262" rx="34" ry="8" fill="none" stroke="url(#pip-rim)" strokeWidth="3" />
          <ellipse className="pip-pulse" cx="120" cy="262" rx="34" ry="8" fill="none" stroke="url(#pip-rim)" strokeWidth="2" />
        </g>

        <g className="pip-float">
          {/* arms */}
          <g className="pip-arm pip-arm-l">
            <rect x="58" y="188" width="20" height="44" rx="10" fill="url(#pip-shell)" stroke="url(#pip-rim)" strokeWidth="1.5" />
          </g>
          <g className="pip-arm pip-arm-r">
            <rect x="162" y="188" width="20" height="44" rx="10" fill="url(#pip-shell)" stroke="url(#pip-rim)" strokeWidth="1.5" />
          </g>

          {/* body */}
          <rect x="80" y="172" width="80" height="78" rx="26" fill="url(#pip-shell)" stroke="url(#pip-rim)" strokeWidth="2" />
          <path d="M92 186 q28 -10 56 0" stroke="rgba(255,255,255,0.25)" strokeWidth="3" fill="none" strokeLinecap="round" />
          {/* chest light: envelope icon */}
          <g className="pip-chest" filter="url(#pip-glow)">
            <rect x="104" y="204" width="32" height="22" rx="5" fill="none" stroke="url(#pip-rim)" strokeWidth="2.5" />
            <path d="M106 207 l14 10 l14 -10" fill="none" stroke="url(#pip-rim)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
          </g>

          {/* neck */}
          <rect x="108" y="160" width="24" height="16" rx="6" fill="#151736" />

          <g className="pip-head">
            {/* antenna */}
            <line x1="120" y1="58" x2="120" y2="30" stroke="url(#pip-rim)" strokeWidth="3" strokeLinecap="round" />
            <circle className="pip-orb" cx="120" cy="24" r="9" fill="url(#pip-orb)" filter="url(#pip-glow)" />

            {/* ears */}
            <rect x="34" y="92" width="18" height="40" rx="9" fill="url(#pip-shell)" stroke="url(#pip-rim)" strokeWidth="1.5" />
            <rect x="188" y="92" width="18" height="40" rx="9" fill="url(#pip-shell)" stroke="url(#pip-rim)" strokeWidth="1.5" />
            <circle className="pip-ear-led" cx="43" cy="112" r="3" />
            <circle className="pip-ear-led" cx="197" cy="112" r="3" />

            {/* head shell */}
            <rect x="48" y="56" width="144" height="108" rx="36" fill="url(#pip-shell)" stroke="url(#pip-rim)" strokeWidth="2.5" />
            <path d="M70 70 q50 -14 100 0" stroke="rgba(255,255,255,0.3)" strokeWidth="4" fill="none" strokeLinecap="round" />

            {/* face screen */}
            <rect x="64" y="78" width="112" height="72" rx="24" fill="#0a0b1e" />
            <rect x="64" y="78" width="112" height="72" rx="24" fill="none" stroke="rgba(167,139,250,0.35)" strokeWidth="1.5" />

            {/* eyes */}
            <g className="pip-eyes" filter="url(#pip-glow)">
              <g className="pip-eye">
                <rect className="pip-eye-open" x="86" y="96" width="20" height="22" rx="8" fill="url(#pip-eye)" />
                <path className="pip-eye-happy" d="M86 110 q10 -12 20 0" stroke="url(#pip-eye)" strokeWidth="5" fill="none" strokeLinecap="round" />
              </g>
              <g className="pip-eye">
                <rect className="pip-eye-open" x="134" y="96" width="20" height="22" rx="8" fill="url(#pip-eye)" />
                <path className="pip-eye-happy" d="M134 110 q10 -12 20 0" stroke="url(#pip-eye)" strokeWidth="5" fill="none" strokeLinecap="round" />
              </g>
            </g>

            {/* mouth: equalizer bars that move with your voice */}
            <g className="pip-mouth" filter="url(#pip-glow)">
              {[0, 1, 2, 3, 4].map((i) => (
                <rect key={i} className={`pip-bar pip-b${i}`} x={105 + i * 6.5} y="128" width="4" height="10" rx="2" fill="#67e8f9" />
              ))}
            </g>
          </g>
        </g>
      </svg>
    </div>
  );
});

export default Robot;
