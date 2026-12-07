import { forwardRef } from "react";
import "./robot.css";

// "Pip" v2: the AI Mail Agent's original robot mascot (black glass + orange light).
// The page sets --level (0–1) and --b0..--b4 (mouth bars) on the root, and data-state:
// off | idle | voice | thinking.
const Robot = forwardRef(function Robot({ state = "off" }, ref) {
  return (
    <div ref={ref} className="pip" data-state={state} aria-hidden="true">
      <svg viewBox="0 0 240 300" className="pip-svg">
        <defs>
          <linearGradient id="pip2-shell" x1="0" y1="0" x2="0.3" y2="1">
            <stop offset="0" stopColor="#3a3a40" />
            <stop offset="0.45" stopColor="#18181b" />
            <stop offset="1" stopColor="#0a0a0b" />
          </linearGradient>
          <linearGradient id="pip2-edge" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="rgba(255,255,255,0.35)" />
            <stop offset="0.5" stopColor="rgba(255,255,255,0.06)" />
            <stop offset="1" stopColor="rgba(255,138,61,0.55)" />
          </linearGradient>
          <linearGradient id="pip2-ring" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="rgba(255,138,61,0)" />
            <stop offset="0.5" stopColor="#ff8a3d" />
            <stop offset="1" stopColor="rgba(255,196,107,0.2)" />
          </linearGradient>
          <radialGradient id="pip2-core">
            <stop offset="0" stopColor="#fff3e6" />
            <stop offset="0.35" stopColor="#ffb27a" />
            <stop offset="1" stopColor="#ff6a1a" />
          </radialGradient>
          <radialGradient id="pip2-disc">
            <stop offset="0" stopColor="rgba(255,138,61,0.55)" />
            <stop offset="1" stopColor="rgba(255,138,61,0)" />
          </radialGradient>
          <filter id="pip2-glow" x="-60%" y="-60%" width="220%" height="220%">
            <feGaussianBlur stdDeviation="3.5" result="b" />
            <feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
          </filter>
          <path id="pip2-orbit" d="M 30 132 a 90 26 0 1 0 180 0 a 90 26 0 1 0 -180 0" />
        </defs>

        {/* light disc under the robot */}
        <ellipse className="pip-disc" cx="120" cy="276" rx="70" ry="14" fill="url(#pip2-disc)" />
        <ellipse className="pip-disc-ring" cx="120" cy="276" rx="44" ry="8" fill="none" stroke="#ff8a3d" strokeWidth="1.5" />

        <g className="pip-float">
          {/* orbit ring, back half */}
          <g className="pip-orbit" transform="rotate(-10 120 132)">
            <path d="M 30 132 a 90 26 0 0 1 180 0" fill="none" stroke="url(#pip2-ring)" strokeWidth="1.6" opacity="0.5" />
          </g>

          {/* core body */}
          <g className="pip-body">
            <rect x="92" y="196" width="56" height="44" rx="22" fill="url(#pip2-shell)" stroke="url(#pip2-edge)" strokeWidth="1.5" />
            <circle className="pip-core" cx="120" cy="218" r="8" fill="url(#pip2-core)" filter="url(#pip2-glow)" />
            <circle className="pip-core-ring" cx="120" cy="218" r="13" fill="none" stroke="#ff8a3d" strokeWidth="1" />
          </g>

          {/* side pods */}
          <g className="pip-pod pip-pod-l">
            <rect x="36" y="112" width="18" height="44" rx="9" fill="url(#pip2-shell)" stroke="url(#pip2-edge)" strokeWidth="1.2" />
            <rect className="pip-pod-led" x="42" y="124" width="6" height="20" rx="3" />
          </g>
          <g className="pip-pod pip-pod-r">
            <rect x="186" y="112" width="18" height="44" rx="9" fill="url(#pip2-shell)" stroke="url(#pip2-edge)" strokeWidth="1.2" />
            <rect className="pip-pod-led" x="192" y="124" width="6" height="20" rx="3" />
          </g>

          {/* head */}
          <g className="pip-head">
            <rect x="52" y="72" width="136" height="120" rx="44" fill="url(#pip2-shell)" stroke="url(#pip2-edge)" strokeWidth="1.8" />
            <path d="M 78 86 Q 120 74 162 86" stroke="rgba(255,255,255,0.28)" strokeWidth="3" fill="none" strokeLinecap="round" />
            {/* face screen */}
            <rect x="68" y="96" width="104" height="76" rx="30" fill="#050506" />
            <rect className="pip-screen-glow" x="68" y="96" width="104" height="76" rx="30" fill="none" stroke="#ff8a3d" strokeWidth="1" />

            {/* eyes */}
            <g className="pip-eyes" filter="url(#pip2-glow)">
              <g className="pip-eye">
                <rect className="pip-eye-open" x="92" y="114" width="14" height="20" rx="7" fill="#ff8a3d" />
                <path className="pip-eye-happy" d="M 90 128 Q 99 116 108 128" stroke="#ff8a3d" strokeWidth="4.5" fill="none" strokeLinecap="round" />
              </g>
              <g className="pip-eye">
                <rect className="pip-eye-open" x="134" y="114" width="14" height="20" rx="7" fill="#ff8a3d" />
                <path className="pip-eye-happy" d="M 132 128 Q 141 116 150 128" stroke="#ff8a3d" strokeWidth="4.5" fill="none" strokeLinecap="round" />
              </g>
            </g>

            {/* mouth: light bars that move with the voice */}
            <g className="pip-mouth" filter="url(#pip2-glow)">
              {[0, 1, 2, 3, 4].map((i) => (
                <rect key={i} className={`pip-bar pip-b${i}`} x={106 + i * 6} y="148" width="3.6" height="10" rx="1.8" fill="#ffb27a" />
              ))}
            </g>

            {/* thinking dots */}
            <g className="pip-dots" fill="#ffb27a">
              <circle cx="110" cy="153" r="2.4" />
              <circle cx="120" cy="153" r="2.4" />
              <circle cx="130" cy="153" r="2.4" />
            </g>
          </g>

          {/* orbit ring, front half + orbiting light */}
          <g className="pip-orbit" transform="rotate(-10 120 132)">
            <path d="M 210 132 a 90 26 0 0 1 -180 0" fill="none" stroke="url(#pip2-ring)" strokeWidth="2" />
            <circle className="pip-satellite" r="3.5" fill="#ffd8b5" filter="url(#pip2-glow)">
              <animateMotion dur="6s" repeatCount="indefinite" rotate="auto">
                <mpath href="#pip2-orbit" />
              </animateMotion>
            </circle>
          </g>
        </g>
      </svg>
    </div>
  );
});

export default Robot;
