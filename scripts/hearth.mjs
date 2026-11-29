#!/usr/bin/env node
/**
 * Interactive "Add a Log / Pet the Cat" hearth card generator.
 * - Reads & optionally updates data/hearth.json
 * - Renders assets/hearth-dark.svg and assets/hearth-light.svg
 *
 * Zero external dependencies (Node.js 20+).
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const DATA_PATH = path.join(ROOT, "data", "hearth.json");
const ASSETS_DIR = path.join(ROOT, "assets");

function escapeXml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function sanitizeHandle(raw) {
  const cleaned = String(raw || "").trim().replace(/[^a-zA-Z0-9-]/g, "");
  return cleaned.slice(0, 39) || "visitor";
}

function getHeatStage(commits1Y, logs) {
  const fuel = (Number(commits1Y) || 0) + (Number(logs) || 0) * 5;
  if (fuel >= 500) return { label: "WILDFIRE", scale: 1.16 };
  if (fuel >= 200) return { label: "BLAZING", scale: 1.10 };
  if (fuel >= 50) return { label: "COZY", scale: 1.03 };
  return { label: "SPARK", scale: 0.96 };
}

const THEMES = {
  dark: {
    bgWindow: "#12161E",
    bgScene: "#0F131A",
    border: "#2A3140",
    divider: "#232A38",
    textMain: "#E6EDF3",
    textMuted: "#8B949E",
    textDim: "#6E7681",
    accent1: "#FF7B54",
    accent2: "#FFB26B",
    accent3: "#3FB950",
    accent4: "#BC8CFF",
    catFill: "#0A0D12",
    logFill: "#3B2820",
    logStroke: "#7C4D3A",
    pillBg: "#241914",
    pillBorder: "#5A3324",
    statBg: "#171C26",
    statBorder: "#262E3D",
    glowOpacity: "0.26",
  },
  light: {
    bgWindow: "#FFFFFF",
    bgScene: "#F8FAFC",
    border: "#D8DEE6",
    divider: "#E5EAF0",
    textMain: "#1F2328",
    textMuted: "#57606A",
    textDim: "#6E7781",
    accent1: "#E05A2B",
    accent2: "#D97706",
    accent3: "#1A7F37",
    accent4: "#8250DF",
    catFill: "#161B22",
    logFill: "#8C5A44",
    logStroke: "#5E3A2A",
    pillBg: "#FFF1EB",
    pillBorder: "#F7C5B0",
    statBg: "#F6F8FA",
    statBorder: "#D8DEE6",
    glowOpacity: "0.18",
  },
};

function renderHearthSvg(mode, state) {
  const t = THEMES[mode];
  const commits1Y = Number(state.commits1Y) || 0;
  const stage = getHeatStage(commits1Y, state.logs);
  const lastLine = `@${state.lastVisitor} ${state.lastAction} · ${state.updatedAt}`;
  const fuelSubtitle = `Fueled by ${commits1Y} yearly commits &amp; visitor logs.`;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="960" height="196" viewBox="0 0 960 196" fill="none" role="img" aria-label="Interactive black cat and campfire hearth card">
  <defs>
    <linearGradient id="hearthFlame-${mode}" x1="0" y1="0" x2="0.4" y2="1">
      <stop offset="0%" stop-color="${t.accent2}"/>
      <stop offset="55%" stop-color="${t.accent1}"/>
      <stop offset="100%" stop-color="${t.accent4}"/>
    </linearGradient>
    <linearGradient id="catRim-${mode}" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${t.accent2}"/>
      <stop offset="100%" stop-color="${t.accent1}"/>
    </linearGradient>
    <radialGradient id="fireGlow-${mode}" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="${t.accent1}" stop-opacity="${t.glowOpacity}"/>
      <stop offset="65%" stop-color="${t.accent2}" stop-opacity="0.05"/>
      <stop offset="100%" stop-color="${t.accent1}" stop-opacity="0"/>
    </radialGradient>
    <clipPath id="hearthClip-${mode}">
      <rect x="8" y="8" width="944" height="180" rx="14"/>
    </clipPath>
    <style>
      .mono {
        font-family: 'SF Mono', 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      }
      .sans {
        font-family: -apple-system, BlinkMacSystemFont, 'SF Pro Display', 'Segoe UI', Helvetica, Arial, sans-serif;
      }
      .flame-sway {
        transform-origin: 184px 128px;
        animation: sway 2.8s ease-in-out infinite;
      }
      .spark-1 { animation: rise 2.6s ease-out infinite; }
      .spark-2 { animation: rise 3.1s ease-out 0.9s infinite; }
      .spark-3 { animation: rise 2.3s ease-out 1.6s infinite; }
      .cat-blink {
        transform-origin: 96px 92px;
        animation: blinkEye 5.4s ease-in-out infinite;
      }
      @keyframes sway {
        0%, 100% { transform: scale(${stage.scale}) rotate(-1.5deg); }
        50%      { transform: scale(${(stage.scale * 1.04).toFixed(3)}) rotate(1.8deg); }
      }
      @keyframes rise {
        0%   { opacity: 0; transform: translateY(6px); }
        25%  { opacity: 0.95; }
        100% { opacity: 0; transform: translateY(-26px); }
      }
      @keyframes blinkEye {
        0%, 92%, 100% { transform: scaleY(1); }
        96%           { transform: scaleY(0.12); }
      }
      @media (prefers-reduced-motion: reduce) {
        .flame-sway, .spark-1, .spark-2, .spark-3, .cat-blink { animation: none; }
      }
    </style>
  </defs>

  <!-- Outer Frame -->
  <rect x="8" y="8" width="944" height="180" rx="14" fill="${t.bgWindow}" stroke="${t.border}" stroke-width="1.2"/>

  <g clip-path="url(#hearthClip-${mode})">
    <!-- Left Illustration Panel -->
    <rect x="8" y="8" width="244" height="180" fill="${t.bgScene}"/>
    <line x1="252" y1="8" x2="252" y2="188" stroke="${t.divider}" stroke-width="1"/>

    <!-- Warm Campfire Glow -->
    <circle cx="176" cy="112" r="78" fill="url(#fireGlow-${mode})"/>

    <!-- Ground Hairline -->
    <line x1="36" y1="146" x2="226" y2="146" stroke="${t.divider}" stroke-width="1.2" stroke-linecap="round"/>

    <!-- Minimalist Black Cat Silhouette (Matching Avatar A Style) -->
    <g>
      <!-- Tail -->
      <path d="M58 144 C40 142, 38 118, 52 114 C58 112, 60 120, 54 123" fill="none" stroke="url(#catRim-${mode})" stroke-width="2.4" stroke-linecap="round"/>
      <!-- Body & Head -->
      <path d="M64 146 C62 126, 68 112, 76 106 L74 72 C74 68, 78 67, 81 70 L90 79 C95 77.5, 102 77.5, 107 79 L116 70 C119 67, 123 68, 123 72 L121 102 C126 111, 128 128, 124 146 Z" fill="${t.catFill}" stroke="url(#catRim-${mode})" stroke-width="2" stroke-linejoin="round"/>
      <!-- Glowing Amber Eyes (Looking toward the fire) -->
      <g class="cat-blink">
        <ellipse cx="94" cy="93" rx="4.2" ry="3.2" fill="${t.accent2}"/>
        <ellipse cx="110" cy="93" rx="4.2" ry="3.2" fill="${t.accent2}"/>
        <rect x="94.5" y="90.6" width="1.5" height="4.8" rx="0.7" fill="${t.catFill}"/>
        <rect x="110.5" y="90.6" width="1.5" height="4.8" rx="0.7" fill="${t.catFill}"/>
      </g>
    </g>

    <!-- Campfire Logs -->
    <g>
      <rect x="156" y="132" width="56" height="9" rx="4.5" transform="rotate(14 184 136)" fill="${t.logFill}" stroke="${t.logStroke}" stroke-width="1.2"/>
      <rect x="156" y="132" width="56" height="9" rx="4.5" transform="rotate(-14 184 136)" fill="${t.logFill}" stroke="${t.logStroke}" stroke-width="1.2"/>
    </g>

    <!-- Animated Flame -->
    <g class="flame-sway">
      <path d="M185 82 C190 95, 204 102, 204 116 C204 128, 195 135, 184 135 C173 135, 165 127, 165 117 C165 109, 169 102, 174 97 C173.5 103, 177 107, 180 107 C178 98, 181 89, 185 82 Z" fill="url(#hearthFlame-${mode})"/>
      <path d="M184 111 C188 116, 191 120, 191 125 C191 130, 188 133, 184 133 C180 133, 177 130, 177 125 C177 120, 180 116, 184 111 Z" fill="${t.accent2}" opacity="0.9"/>
    </g>

    <!-- Rising Embers -->
    <circle cx="176" cy="82" r="2.2" fill="${t.accent2}" class="spark-1"/>
    <circle cx="192" cy="76" r="1.8" fill="${t.accent1}" class="spark-2"/>
    <circle cx="183" cy="70" r="1.6" fill="${t.accent2}" class="spark-3"/>

    <!-- Center Copy & Status -->
    <text x="282" y="48" class="mono" font-size="11" font-weight="600" letter-spacing="0.8" fill="${t.textDim}">
      THE HEARTH · LIVE EASTER EGG
    </text>

    <!-- Heat Stage Pill -->
    <rect x="520" y="33" width="94" height="22" rx="11" fill="${t.pillBg}" stroke="${t.pillBorder}" stroke-width="1"/>
    <text x="567" y="47.5" text-anchor="middle" class="mono" font-size="10.5" font-weight="700" letter-spacing="0.5" fill="${t.accent1}">
      ${escapeXml(stage.label)}
    </text>

    <text x="282" y="84" class="sans" font-size="20" font-weight="700" fill="${t.textMain}">
      Warm the fire or pet the black cat.
    </text>

    <text x="282" y="112" class="mono" font-size="12" fill="${t.textMuted}">
      ${fuelSubtitle}
    </text>

    <!-- Last Visitor Ticker -->
    <rect x="282" y="132" width="366" height="32" rx="8" fill="${t.statBg}" stroke="${t.statBorder}" stroke-width="1"/>
    <text x="296" y="152" class="mono" font-size="11.5">
      <tspan fill="${t.accent3}" font-weight="700">●</tspan>
      <tspan fill="${t.textMuted}"> ${escapeXml(lastLine)}</tspan>
    </text>

    <!-- Right Stat Tiles -->
    <!-- Tile 1: Logs Added -->
    <rect x="676" y="36" width="120" height="92" rx="10" fill="${t.statBg}" stroke="${t.statBorder}" stroke-width="1"/>
    <text x="692" y="60" class="mono" font-size="10.5" font-weight="600" fill="${t.textDim}">LOGS ADDED</text>
    <text x="692" y="102" class="mono" font-size="30" font-weight="700" fill="${t.accent1}">${escapeXml(state.logs)}</text>

    <!-- Tile 2: Cat Pets -->
    <rect x="808" y="36" width="120" height="92" rx="10" fill="${t.statBg}" stroke="${t.statBorder}" stroke-width="1"/>
    <text x="824" y="60" class="mono" font-size="10.5" font-weight="600" fill="${t.textDim}">CAT PETS</text>
    <text x="824" y="102" class="mono" font-size="30" font-weight="700" fill="${t.accent4}">${escapeXml(state.pets)}</text>

    <!-- Helper Hint Under Tiles -->
    <text x="802" y="154" text-anchor="middle" class="mono" font-size="11" fill="${t.textDim}">
      Auto-closes issue · Updates live
    </text>
  </g>
</svg>
`;
}

function main() {
  const raw = fs.readFileSync(DATA_PATH, "utf8");
  const state = JSON.parse(raw);

  const action = (process.env.HEARTH_ACTION || "").trim().toLowerCase();
  const actor = sanitizeHandle(process.env.HEARTH_ACTOR || "");
  const incomingCommits = process.env.HEARTH_COMMITS_1Y;
  let dirty = false;

  if (incomingCommits !== undefined && incomingCommits !== "" && !Number.isNaN(Number(incomingCommits))) {
    const nextCommits = Number(incomingCommits);
    if (state.commits1Y !== nextCommits) {
      state.commits1Y = nextCommits;
      dirty = true;
    }
  }

  if (action === "log") {
    state.logs = (Number(state.logs) || 0) + 1;
    state.lastVisitor = actor;
    state.lastAction = "added a log";
    state.updatedAt = new Date().toISOString().slice(0, 10);
    dirty = true;
  } else if (action === "pet") {
    state.pets = (Number(state.pets) || 0) + 1;
    state.lastVisitor = actor;
    state.lastAction = "petted the cat";
    state.updatedAt = new Date().toISOString().slice(0, 10);
    dirty = true;
  }

  if (dirty) {
    fs.writeFileSync(DATA_PATH, `${JSON.stringify(state, null, 2)}\n`, "utf8");
  }

  fs.mkdirSync(ASSETS_DIR, { recursive: true });
  fs.writeFileSync(path.join(ASSETS_DIR, "hearth-dark.svg"), renderHearthSvg("dark", state), "utf8");
  fs.writeFileSync(path.join(ASSETS_DIR, "hearth-light.svg"), renderHearthSvg("light", state), "utf8");

  console.log(
    `Hearth rendered (commits1Y=${state.commits1Y || 0}, logs=${state.logs}, pets=${state.pets}, stage=${getHeatStage(state.commits1Y, state.logs).label}, last=@${state.lastVisitor})`
  );
}

main();
