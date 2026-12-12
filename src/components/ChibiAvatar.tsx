"use client";

import React, { useId } from "react";
import {
  AvatarConfig,
  getCharacterMeta,
  parseAvatar,
} from "@/lib/avatars";

interface ChibiAvatarProps {
  avatar?: string | AvatarConfig;
  name?: string;
  size?: number;
  running?: boolean;
  delayMs?: number;
  className?: string;
}

export function ChibiAvatar({
  avatar,
  name = "",
  size = 54,
  running = false,
  delayMs = 0,
  className = "",
}: ChibiAvatarProps) {
  const uid = useId().replace(/:/g, "");
  const cfg: AvatarConfig =
    typeof avatar === "object" && avatar !== null
      ? avatar
      : parseAvatar(avatar, name);
  const meta = getCharacterMeta(cfg.base);

  const isFruitOnesie =
    cfg.base === "strawberry" ||
    cfg.base === "avocado" ||
    cfg.base === "orange-bear" ||
    cfg.base === "lemon";

  const animStyle = running
    ? { animationDelay: `${delayMs}ms` }
    : undefined;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 120 128"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`select-none overflow-visible ${className}`}
      aria-label={name || meta.label}
    >
      <defs>
        {/* 3D Pixar-like glossy body radial gradient */}
        <radialGradient id={`body-${uid}`} cx="36%" cy="28%" r="72%">
          <stop offset="0%" stopColor={meta.bodyLight} />
          <stop offset="55%" stopColor={meta.bodyMain} />
          <stop offset="100%" stopColor={meta.bodyDark} />
        </radialGradient>

        {/* Soft creamy skin gradient */}
        <radialGradient id={`skin-${uid}`} cx="40%" cy="32%" r="68%">
          <stop offset="0%" stopColor="#fff7ed" />
          <stop offset="70%" stopColor="#fde6cf" />
          <stop offset="100%" stopColor="#f3c9a4" />
        </radialGradient>

        {/* Specular gloss highlight */}
        <linearGradient id={`gloss-${uid}`} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.65" />
          <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
        </linearGradient>

        {/* Hard hat 3D yellow gradient */}
        <radialGradient id={`hat-${uid}`} cx="35%" cy="25%" r="75%">
          <stop offset="0%" stopColor="#fef08a" />
          <stop offset="55%" stopColor="#facc15" />
          <stop offset="100%" stopColor="#d97706" />
        </radialGradient>
      </defs>

      {/* Soft ground shadow */}
      <ellipse
        cx="60"
        cy="118"
        rx="28"
        ry="6.5"
        fill="#0f172a"
        fillOpacity="0.22"
        className={running ? "animate-shadow-pulse" : ""}
        style={animStyle}
      />

      {/* Running dust puffs when running */}
      {running && (
        <g className="animate-dust-puff" style={animStyle}>
          <circle cx="14" cy="112" r="5" fill="#ffffff" fillOpacity="0.8" />
          <circle cx="6" cy="106" r="3.5" fill="#ffffff" fillOpacity="0.6" />
        </g>
      )}

      {/* Animated running group */}
      <g
        className={running ? "animate-chibi-run" : ""}
        style={animStyle}
      >
        {/* Left Foot (kicks back and forth) */}
        <g
          className={running ? "animate-leg-left" : ""}
          style={{ transformOrigin: "47px 102px", ...animStyle }}
        >
          <rect
            x="38"
            y="98"
            width="18"
            height="17"
            rx="8.5"
            fill={meta.footColor}
          />
          <ellipse cx="44" cy="103" rx="4" ry="2.2" fill="#ffffff" fillOpacity="0.35" />
        </g>

        {/* Right Foot (opposite phase) */}
        <g
          className={running ? "animate-leg-right" : ""}
          style={{ transformOrigin: "73px 102px", ...animStyle }}
        >
          <rect
            x="64"
            y="98"
            width="18"
            height="17"
            rx="8.5"
            fill={meta.footColor}
          />
          <ellipse cx="70" cy="103" rx="4" ry="2.2" fill="#ffffff" fillOpacity="0.35" />
        </g>

        {/* Left Arm */}
        <g
          className={running ? "animate-arm-left" : ""}
          style={{ transformOrigin: "26px 76px", ...animStyle }}
        >
          <ellipse
            cx="17"
            cy="78"
            rx="11"
            ry="8"
            transform="rotate(-24 17 78)"
            fill={`url(#body-${uid})`}
          />
        </g>

        {/* Right Arm */}
        <g
          className={running ? "animate-arm-right" : ""}
          style={{ transformOrigin: "94px 76px", ...animStyle }}
        >
          <ellipse
            cx="103"
            cy="78"
            rx="11"
            ry="8"
            transform="rotate(24 103 78)"
            fill={`url(#body-${uid})`}
          />
        </g>

        {/* Bee wings behind body */}
        {cfg.base === "bee" && (
          <g>
            <ellipse cx="26" cy="54" rx="14" ry="9" transform="rotate(-28 26 54)" fill="#e0f2fe" stroke="#bae6fd" strokeWidth="2" />
            <ellipse cx="94" cy="54" rx="14" ry="9" transform="rotate(28 94 54)" fill="#e0f2fe" stroke="#bae6fd" strokeWidth="2" />
          </g>
        )}

        {/* Lion fluffy mane behind body */}
        {cfg.base === "lion" && (
          <g fill="#ea580c">
            <circle cx="60" cy="30" r="15" />
            <circle cx="38" cy="37" r="14" />
            <circle cx="82" cy="37" r="14" />
            <circle cx="24" cy="56" r="14" />
            <circle cx="96" cy="56" r="14" />
            <circle cx="26" cy="78" r="13" />
            <circle cx="94" cy="78" r="13" />
          </g>
        )}

        {/* Animal Ears (for bear, strawberry-bear, pig, fox, panda, cat, frog eyes) */}
        {(cfg.base === "orange-bear" || cfg.base === "strawberry") && (
          <g>
            <circle cx="31" cy="38" r="12" fill={cfg.base === "strawberry" ? "#fef3c7" : `url(#body-${uid})`} />
            <circle cx="31" cy="38" r="6" fill="#fda4af" fillOpacity="0.6" />
            <circle cx="89" cy="38" r="12" fill={cfg.base === "strawberry" ? "#fef3c7" : `url(#body-${uid})`} />
            <circle cx="89" cy="38" r="6" fill="#fda4af" fillOpacity="0.6" />
          </g>
        )}

        {cfg.base === "panda" && (
          <g>
            <circle cx="31" cy="36" r="13" fill="#1e293b" />
            <circle cx="89" cy="36" r="13" fill="#1e293b" />
          </g>
        )}

        {cfg.base === "pig" && (
          <g>
            <ellipse cx="32" cy="36" rx="12" ry="10" transform="rotate(-25 32 36)" fill={`url(#body-${uid})`} />
            <ellipse cx="88" cy="36" rx="12" ry="10" transform="rotate(25 88 36)" fill={`url(#body-${uid})`} />
          </g>
        )}

        {cfg.base === "frog" && (
          <g>
            <circle cx="37" cy="35" r="13" fill={`url(#body-${uid})`} />
            <circle cx="83" cy="35" r="13" fill={`url(#body-${uid})`} />
          </g>
        )}

        {(cfg.base === "fox" || cfg.base === "cat") && (
          <g>
            <path d="M24 52 L28 24 L50 38 Z" fill={`url(#body-${uid})`} strokeLinejoin="round" />
            <path d="M96 52 L92 24 L70 38 Z" fill={`url(#body-${uid})`} strokeLinejoin="round" />
            <path d="M29 46 L31 31 L43 39 Z" fill="#fef3c7" fillOpacity="0.7" />
            <path d="M91 46 L89 31 L77 39 Z" fill="#fef3c7" fillOpacity="0.7" />
          </g>
        )}

        {/* Main Chubby 3D Body */}
        {cfg.base === "avocado" ? (
          <path
            d="M60 24 C80 24 98 52 98 76 C98 96 82 106 60 106 C38 106 22 96 22 76 C22 52 40 24 60 24 Z"
            fill={`url(#body-${uid})`}
          />
        ) : (
          <ellipse cx="60" cy="68" rx="40" ry="38" fill={`url(#body-${uid})`} />
        )}

        {/* Bee dark stripes */}
        {cfg.base === "bee" && (
          <g opacity="0.85">
            <path d="M23 76 Q60 84 97 76" stroke="#1e293b" strokeWidth="7" strokeLinecap="round" fill="none" />
            <path d="M29 90 Q60 96 91 90" stroke="#1e293b" strokeWidth="6" strokeLinecap="round" fill="none" />
          </g>
        )}

        {/* Penguin white tummy */}
        {cfg.base === "penguin" && (
          <ellipse cx="60" cy="76" rx="28" ry="26" fill="#ffffff" />
        )}

        {/* Strawberry seeds */}
        {cfg.base === "strawberry" && (
          <g fill="#fef08a">
            <ellipse cx="32" cy="58" rx="2.2" ry="3.5" transform="rotate(-15 32 58)" />
            <ellipse cx="88" cy="58" rx="2.2" ry="3.5" transform="rotate(15 88 58)" />
            <ellipse cx="29" cy="77" rx="2.2" ry="3.5" transform="rotate(-10 29 77)" />
            <ellipse cx="91" cy="77" rx="2.2" ry="3.5" transform="rotate(10 91 77)" />
            <ellipse cx="42" cy="96" rx="2.2" ry="3.5" />
            <ellipse cx="78" cy="96" rx="2.2" ry="3.5" />
          </g>
        )}

        {/* 3D Top Gloss Highlight */}
        <ellipse
          cx="52"
          cy="44"
          rx="22"
          ry="11"
          fill={`url(#gloss-${uid})`}
        />

        {/* Fruit Onesie Leaf / Stem on head (when no overriding hat) */}
        {isFruitOnesie && cfg.hat === "none" && (
          <g>
            <rect x="57.5" y="18" width="5" height="12" rx="2.5" fill="#78350f" />
            <ellipse cx="49" cy="28" rx="9" ry="5" transform="rotate(-18 49 28)" fill="#84cc16" />
            <ellipse cx="71" cy="28" rx="9" ry="5" transform="rotate(18 71 28)" fill="#65a30d" />
            <ellipse cx="60" cy="30" rx="8" ry="4.5" fill="#a3e635" />
          </g>
        )}

        {/* Face Window (Creamy chibi face for fruit onesies, integrated cute face for animals) */}
        {isFruitOnesie && (
          <g>
            <rect
              x="34"
              y="47"
              width="52"
              height="42"
              rx="21"
              fill={`url(#skin-${uid})`}
            />
            {/* Cute scalloped bangs */}
            <path
              d="M39 58 C42 46 78 46 81 58 C76 54 71 58 66 55 C62 59 56 59 52 55 C47 58 43 55 39 58 Z"
              fill={cfg.base === "strawberry" || cfg.base === "lemon" ? "#fbbf24" : "#9a5b32"}
            />
          </g>
        )}

        {/* Panda eye patches */}
        {cfg.base === "panda" && (
          <g fill="#1e293b">
            <ellipse cx="47" cy="67" rx="9" ry="7.5" transform="rotate(-18 47 67)" />
            <ellipse cx="73" cy="67" rx="9" ry="7.5" transform="rotate(18 73 67)" />
          </g>
        )}

        {/* Rosy 3D Blush Cheeks */}
        <ellipse cx="41" cy="75" rx="6" ry="3.8" fill="#fb7185" fillOpacity="0.48" />
        <ellipse cx="79" cy="75" rx="6" ry="3.8" fill="#fb7185" fillOpacity="0.48" />

        {/* Eyes & Mouth */}
        {cfg.face === "happy" ? (
          <g stroke={cfg.base === "panda" ? "#ffffff" : "#431407"} strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M43 66 L50 69 L43 72" />
            <path d="M77 66 L70 69 L77 72" />
          </g>
        ) : cfg.face === "cool" ? (
          <g>
            <rect x="37" y="61" width="20" height="13" rx="5" fill="#0f172a" />
            <rect x="63" y="61" width="20" height="13" rx="5" fill="#0f172a" />
            <line x1="57" y1="66" x2="63" y2="66" stroke="#0f172a" strokeWidth="3" />
            <line x1="41" y1="65" x2="47" y2="65" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" opacity="0.6" />
            <line x1="67" y1="65" x2="73" y2="65" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" opacity="0.6" />
          </g>
        ) : (
          <g>
            <circle cx="48" cy="68" r="4.2" fill={cfg.base === "panda" ? "#ffffff" : "#3b1c0a"} />
            <circle cx="72" cy="68" r="4.2" fill={cfg.base === "panda" ? "#ffffff" : "#3b1c0a"} />
            <circle cx="46.7" cy="66.6" r="1.4" fill={cfg.base === "panda" ? "#0f172a" : "#ffffff"} />
            <circle cx="70.7" cy="66.6" r="1.4" fill={cfg.base === "panda" ? "#0f172a" : "#ffffff"} />
            {cfg.face === "glasses" && (
              <g stroke="#334155" strokeWidth="2.4" fill="none">
                <circle cx="48" cy="68" r="8.5" />
                <circle cx="72" cy="68" r="8.5" />
                <line x1="56.5" y1="68" x2="63.5" y2="68" />
              </g>
            )}
          </g>
        )}

        {/* Nose / Snout / Smile */}
        {cfg.base === "pig" ? (
          <g>
            <ellipse cx="60" cy="76" rx="9.5" ry="6.5" fill="#fda4af" />
            <circle cx="56.8" cy="76" r="1.8" fill="#9f1239" />
            <circle cx="63.2" cy="76" r="1.8" fill="#9f1239" />
          </g>
        ) : cfg.base === "penguin" ? (
          <path d="M54 73 Q60 70 66 73 L60 80 Z" fill="#f59e0b" />
        ) : (
          <path
            d="M55 75 Q60 81 65 75"
            stroke="#7c2d12"
            strokeWidth="2.8"
            strokeLinecap="round"
            fill="none"
          />
        )}

        {/* Pig cute blue bowtie */}
        {cfg.base === "pig" && (
          <g fill="#38bdf8">
            <path d="M51 95 L60 99 L51 103 Z" />
            <path d="M69 95 L60 99 L69 103 Z" />
            <circle cx="60" cy="99" r="3" fill="#0284c7" />
          </g>
        )}

        {/* =============================================================== */}
        {/* CUSTOM HATS / ACCESSORIES                                       */}
        {/* =============================================================== */}
        {cfg.hat === "hardhat" && (
          <g>
            <path
              d="M32 39 C32 20 88 20 88 39 Z"
              fill={`url(#hat-${uid})`}
            />
            <rect x="55" y="18" width="10" height="20" rx="4" fill="#fef08a" fillOpacity="0.65" />
            <rect x="26" y="36" width="68" height="7" rx="3.5" fill="#eab308" />
            <rect x="34" y="37" width="20" height="2.5" rx="1.2" fill="#fef9c3" fillOpacity="0.8" />
          </g>
        )}

        {cfg.hat === "crown" && (
          <g>
            <path
              d="M38 35 L42 16 L52 26 L60 12 L68 26 L78 16 L82 35 Z"
              fill="#facc15"
              stroke="#ca8a04"
              strokeWidth="2"
              strokeLinejoin="round"
            />
            <circle cx="60" cy="27" r="3" fill="#ef4444" />
            <circle cx="48" cy="29" r="2.2" fill="#38bdf8" />
            <circle cx="72" cy="29" r="2.2" fill="#38bdf8" />
          </g>
        )}

        {cfg.hat === "headphones" && (
          <g>
            <path
              d="M24 58 C24 22 96 22 96 58"
              stroke="#2563eb"
              strokeWidth="6"
              strokeLinecap="round"
              fill="none"
            />
            <rect x="15" y="50" width="11" height="20" rx="5.5" fill="#1d4ed8" />
            <rect x="94" y="50" width="11" height="20" rx="5.5" fill="#1d4ed8" />
            <rect x="18" y="54" width="4" height="12" rx="2" fill="#60a5fa" />
            <rect x="98" y="54" width="4" height="12" rx="2" fill="#60a5fa" />
          </g>
        )}

        {cfg.hat === "bow" && (
          <g>
            <ellipse cx="48" cy="28" rx="11" ry="7" transform="rotate(-18 48 28)" fill="#f43f5e" />
            <ellipse cx="72" cy="28" rx="11" ry="7" transform="rotate(18 72 28)" fill="#f43f5e" />
            <circle cx="60" cy="29" r="5.5" fill="#fb7185" />
          </g>
        )}

        {cfg.hat === "sprout" && (
          <g>
            <path d="M60 32 Q60 20 60 16" stroke="#16a34a" strokeWidth="4" strokeLinecap="round" />
            <ellipse cx="51" cy="18" rx="9" ry="5" transform="rotate(-24 51 18)" fill="#4ade80" />
            <ellipse cx="69" cy="18" rx="9" ry="5" transform="rotate(24 69 18)" fill="#22c55e" />
          </g>
        )}
      </g>
    </svg>
  );
}
