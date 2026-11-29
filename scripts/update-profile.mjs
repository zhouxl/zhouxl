#!/usr/bin/env node
/**
 * Auto-updates zhouxl's GitHub Profile:
 *  1. Regenerates assets/terminal-dark.svg & assets/terminal-light.svg with live GitHub stats
 *  2. Optionally syncs latest RSS posts into README.md when BLOG_RSS_URL is configured
 *
 * Zero external npm dependencies (requires Node.js 20+).
 */

import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

const USERNAME = process.env.GITHUB_USERNAME || "zhouxl";
const TOKEN = process.env.GITHUB_TOKEN || "";
const BLOG_RSS_URL = (process.env.BLOG_RSS_URL || "").trim();

function escapeXml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

async function fetchGitHubData() {
  if (!TOKEN) {
    throw new Error("Missing GITHUB_TOKEN environment variable.");
  }

  const query = `
    query($login: String!) {
      user(login: $login) {
        createdAt
        followers { totalCount }
        contributionsCollection {
          totalCommitContributions
          restrictedContributionsCount
        }
      }
    }
  `;

  const res = await fetch("https://api.github.com/graphql", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${TOKEN}`,
      "Content-Type": "application/json",
      "User-Agent": `${USERNAME}-profile-updater`,
    },
    body: JSON.stringify({ query, variables: { login: USERNAME } }),
  });

  if (!res.ok) {
    throw new Error(`GitHub GraphQL error: ${res.status} ${await res.text()}`);
  }

  const json = await res.json();
  if (json.errors?.length) {
    throw new Error(`GitHub GraphQL errors: ${JSON.stringify(json.errors)}`);
  }

  const user = json.data.user;
  const createdYear = new Date(user.createdAt).getUTCFullYear();
  const currentYear = new Date().getUTCFullYear();
  const yearsOnGitHub = Math.max(1, currentYear - createdYear);
  const commits1Y =
    (user.contributionsCollection.totalCommitContributions || 0) +
    (user.contributionsCollection.restrictedContributionsCount || 0);

  return {
    followers: user.followers.totalCount,
    commits1Y,
    yearsOnGitHub,
    since: user.createdAt.slice(0, 7),
    updatedDate: new Date().toISOString().slice(0, 10),
  };
}

async function fetchRssPosts(url) {
  if (!url) return [];
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": `${USERNAME}-profile-updater` },
    });
    if (!res.ok) return [];
    const xml = await res.text();
    const items = [];
    const itemRegex = /<(?:item|entry)[\s\S]*?<\/(?:item|entry)>/gi;
    const matches = xml.match(itemRegex) || [];
    for (const block of matches.slice(0, 5)) {
      const titleMatch = block.match(/<title[^>]*>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/title>/i);
      const linkHrefMatch = block.match(/<link[^>]*href=["']([^"']+)["'][^>]*\/?>/i);
      const linkTextMatch = block.match(/<link[^>]*>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/link>/i);
      const dateMatch = block.match(/<(?:pubDate|published|updated)[^>]*>([\s\S]*?)<\/(?:pubDate|published|updated)>/i);
      const title = (titleMatch?.[1] || "").trim().replace(/\s+/g, " ");
      const link = (linkHrefMatch?.[1] || linkTextMatch?.[1] || "").trim();
      const rawDate = (dateMatch?.[1] || "").trim();
      const date = rawDate && !Number.isNaN(Date.parse(rawDate)) ? new Date(rawDate).toISOString().slice(0, 10) : "";
      if (title && link) items.push({ title, link, date });
    }
    return items;
  } catch {
    return [];
  }
}

const THEMES = {
  dark: {
    bgWindow: "#12161E",
    bgHeader: "#181D27",
    bgPanel: "#0F131A",
    border: "#2A3140",
    divider: "#232A38",
    titleText: "#8B949E",
    textMain: "#E6EDF3",
    textMuted: "#8B949E",
    textDim: "#6E7681",
    prompt: "#3FB950",
    cmd: "#E6EDF3",
    key: "#79C0FF",
    val: "#C9D1D9",
    accent1: "#FF7B54",
    accent2: "#FFB26B",
    accent3: "#3FB950",
    accent4: "#BC8CFF",
    accent5: "#58A6FF",
    badgeBg: "#17261E",
    badgeBorder: "#264D36",
    badgeText: "#3FB950",
    statBg: "#171C26",
    statBorder: "#262E3D",
    glowOpacity: "0.22",
  },
  light: {
    bgWindow: "#FFFFFF",
    bgHeader: "#F3F5F8",
    bgPanel: "#F8FAFC",
    border: "#D8DEE6",
    divider: "#E5EAF0",
    titleText: "#57606A",
    textMain: "#1F2328",
    textMuted: "#57606A",
    textDim: "#6E7781",
    prompt: "#1A7F37",
    cmd: "#1F2328",
    key: "#0969DA",
    val: "#24292F",
    accent1: "#E05A2B",
    accent2: "#D97706",
    accent3: "#1A7F37",
    accent4: "#8250DF",
    accent5: "#0969DA",
    badgeBg: "#DAFBE1",
    badgeBorder: "#ACEEBB",
    badgeText: "#1A7F37",
    statBg: "#F6F8FA",
    statBorder: "#D8DEE6",
    glowOpacity: "0.14",
  },
};

function renderTerminalSvg(mode, stats) {
  const t = THEMES[mode];
  const uptimeLabel = `${stats.yearsOnGitHub} yrs · since ${stats.since}`;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="960" height="456" viewBox="0 0 960 456" fill="none" role="img" aria-label="JiaLong (@zhouxl) indie builder macOS terminal card">
  <defs>
    <linearGradient id="flameGrad-${mode}" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${t.accent1}"/>
      <stop offset="55%" stop-color="${t.accent2}"/>
      <stop offset="100%" stop-color="${t.accent4}"/>
    </linearGradient>
    <radialGradient id="ambientGlow-${mode}" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="${t.accent1}" stop-opacity="${t.glowOpacity}"/>
      <stop offset="65%" stop-color="${t.accent1}" stop-opacity="0.04"/>
      <stop offset="100%" stop-color="${t.accent1}" stop-opacity="0"/>
    </radialGradient>
    <clipPath id="windowClip-${mode}">
      <rect x="8" y="8" width="944" height="440" rx="14"/>
    </clipPath>
    <style>
      .mono {
        font-family: 'SF Mono', 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      }
      .sans {
        font-family: -apple-system, BlinkMacSystemFont, 'SF Pro Display', 'Segoe UI', Helvetica, Arial, sans-serif;
      }
      .fade-1 { opacity: 0; animation: fadeIn 0.45s ease-out 0.10s forwards; }
      .fade-2 { opacity: 0; animation: fadeIn 0.45s ease-out 0.30s forwards; }
      .fade-3 { opacity: 0; animation: fadeIn 0.45s ease-out 0.55s forwards; }
      .fade-4 { opacity: 0; animation: fadeIn 0.45s ease-out 0.80s forwards; }
      .fade-5 { opacity: 0; animation: fadeIn 0.45s ease-out 1.05s forwards; }
      .cursor { animation: blink 1.1s steps(1, end) infinite; }
      .pulse  { animation: pulseDot 2.4s ease-in-out infinite; }
      .float  { animation: floatMark 4.8s ease-in-out infinite; }
      @keyframes fadeIn {
        from { opacity: 0; transform: translateY(4px); }
        to   { opacity: 1; transform: translateY(0); }
      }
      @keyframes blink {
        0%, 49% { opacity: 1; }
        50%, 100% { opacity: 0; }
      }
      @keyframes pulseDot {
        0%, 100% { opacity: 1; }
        50%      { opacity: 0.35; }
      }
      @keyframes floatMark {
        0%, 100% { transform: translateY(0px); }
        50%      { transform: translateY(-3px); }
      }
      @media (prefers-reduced-motion: reduce) {
        .fade-1, .fade-2, .fade-3, .fade-4, .fade-5 { opacity: 1; animation: none; }
        .cursor, .pulse, .float { animation: none; }
      }
    </style>
  </defs>

  <!-- Outer Frame -->
  <rect x="8" y="8" width="944" height="440" rx="14" fill="${t.bgWindow}" stroke="${t.border}" stroke-width="1.2"/>

  <g clip-path="url(#windowClip-${mode})">
    <!-- macOS Title Bar -->
    <rect x="8" y="8" width="944" height="40" fill="${t.bgHeader}"/>
    <line x1="8" y1="48" x2="952" y2="48" stroke="${t.divider}" stroke-width="1"/>

    <!-- Traffic Lights -->
    <circle cx="32" cy="28" r="6" fill="#FF5F56"/>
    <circle cx="52" cy="28" r="6" fill="#FFBD2E"/>
    <circle cx="72" cy="28" r="6" fill="#27C93F"/>

    <!-- Window Title -->
    <text x="480" y="32" text-anchor="middle" class="mono" font-size="12.5" font-weight="500" fill="${t.titleText}">
      jialong@macbook — ~/indie — zsh
    </text>

    <!-- Live Status Pill -->
    <rect x="786" y="17" width="148" height="22" rx="11" fill="${t.badgeBg}" stroke="${t.badgeBorder}" stroke-width="1"/>
    <circle cx="801" cy="28" r="3.5" fill="${t.badgeText}" class="pulse"/>
    <text x="812" y="31.5" class="mono" font-size="10.5" font-weight="600" letter-spacing="0.4" fill="${t.badgeText}">
      SHIPPING · UTC+8
    </text>

    <!-- Left Sidebar Panel -->
    <rect x="8" y="48" width="278" height="400" fill="${t.bgPanel}"/>
    <line x1="286" y1="48" x2="286" y2="448" stroke="${t.divider}" stroke-width="1"/>

    <!-- Subtle Glow Behind Emblem -->
    <circle cx="147" cy="140" r="102" fill="url(#ambientGlow-${mode})"/>

    <!-- Geometric Flame Emblem -->
    <g class="float">
      <rect x="103" y="96" width="88" height="88" rx="22" fill="${t.bgWindow}" stroke="${t.border}" stroke-width="1.2"/>
      <path d="M148.5 114 C153 126, 167 132, 167 148 C167 161, 158 170, 147 170 C135 170, 127 161, 127 149 C127 141, 131 134, 136 129 C135.5 136, 139 140, 142 140 C140 131, 144 121, 148.5 114 Z" fill="url(#flameGrad-${mode})"/>
      <path d="M147 146 C151 151, 154 155, 154 160 C154 165, 150.8 168, 147 168 C143.2 168, 140 165, 140 160 C140 155, 143 151, 147 146 Z" fill="${t.bgWindow}" opacity="0.88"/>
    </g>

    <!-- Handle & Role -->
    <text x="147" y="214" text-anchor="middle" class="sans" font-size="19" font-weight="700" fill="${t.textMain}">
      JiaLong
    </text>
    <text x="147" y="234" text-anchor="middle" class="mono" font-size="12.5" fill="${t.accent1}">
      @zhouxl · Beijing
    </text>

    <!-- Left Meta List -->
    <line x1="34" y1="254" x2="260" y2="254" stroke="${t.divider}" stroke-width="1"/>
    <text x="34" y="278" class="mono" font-size="11.5" fill="${t.textDim}">ROLE</text>
    <text x="260" y="278" text-anchor="end" class="mono" font-size="11.5" fill="${t.textMain}">Indie Builder</text>

    <text x="34" y="302" class="mono" font-size="11.5" fill="${t.textDim}">STACK</text>
    <text x="260" y="302" text-anchor="end" class="mono" font-size="11.5" fill="${t.textMain}">SwiftUI · TS · AI</text>

    <text x="34" y="326" class="mono" font-size="11.5" fill="${t.textDim}">UPTIME</text>
    <text x="260" y="326" text-anchor="end" class="mono" font-size="11.5" fill="${t.textMain}">${escapeXml(uptimeLabel)}</text>

    <text x="34" y="350" class="mono" font-size="11.5" fill="${t.textDim}">SYNCED</text>
    <text x="260" y="350" text-anchor="end" class="mono" font-size="11.5" fill="${t.textMuted}">${escapeXml(stats.updatedDate)}</text>

    <!-- Neofetch Palette Swatches -->
    <g transform="translate(59, 404)">
      <rect x="0"   y="0" width="24" height="12" rx="3" fill="${t.accent1}"/>
      <rect x="30"  y="0" width="24" height="12" rx="3" fill="${t.accent2}"/>
      <rect x="60"  y="0" width="24" height="12" rx="3" fill="${t.accent3}"/>
      <rect x="90"  y="0" width="24" height="12" rx="3" fill="${t.accent5}"/>
      <rect x="120" y="0" width="24" height="12" rx="3" fill="${t.accent4}"/>
      <rect x="150" y="0" width="24" height="12" rx="3" fill="${t.textMuted}"/>
    </g>

    <!-- Right Terminal Pane -->
    <!-- Line 1: whoami -->
    <g class="fade-1">
      <text x="316" y="84" class="mono" font-size="13">
        <tspan fill="${t.prompt}" font-weight="700">➜</tspan>
        <tspan fill="${t.accent5}" font-weight="600"> ~/indie</tspan>
        <tspan fill="${t.cmd}"> whoami</tspan>
      </text>
      <text x="316" y="106" class="mono" font-size="12.5" fill="${t.val}">
        Indie builder · Apple apps, compounding web sites &amp; AI workflows.
      </text>
    </g>

    <!-- Line 2: cat focus.yml -->
    <g class="fade-2">
      <text x="316" y="140" class="mono" font-size="13">
        <tspan fill="${t.prompt}" font-weight="700">➜</tspan>
        <tspan fill="${t.accent5}" font-weight="600"> ~/indie</tspan>
        <tspan fill="${t.cmd}"> cat focus.yml</tspan>
      </text>
      <text x="316" y="164" class="mono" font-size="12.5">
        <tspan fill="${t.key}">apple:</tspan>
        <tspan x="388" fill="${t.val}">SwiftUI · Native iOS / macOS products, minimal deps</tspan>
      </text>
      <text x="316" y="186" class="mono" font-size="12.5">
        <tspan fill="${t.key}">web:</tspan>
        <tspan x="388" fill="${t.val}">TypeScript · React · Next.js · Evergreen SEO sites</tspan>
      </text>
      <text x="316" y="208" class="mono" font-size="12.5">
        <tspan fill="${t.key}">agents:</tspan>
        <tspan x="388" fill="${t.val}">AI Agent toolchains · Personal OS &amp; automation</tspan>
      </text>
      <text x="316" y="230" class="mono" font-size="12.5">
        <tspan fill="${t.key}">craft:</tspan>
        <tspan x="388" fill="${t.val}">Product sense · Writing · First-principles design</tspan>
      </text>
    </g>

    <!-- Line 3: gh live stats -->
    <g class="fade-3">
      <text x="316" y="266" class="mono" font-size="13">
        <tspan fill="${t.prompt}" font-weight="700">➜</tspan>
        <tspan fill="${t.accent5}" font-weight="600"> ~/indie</tspan>
        <tspan fill="${t.cmd}"> gh stats --live</tspan>
      </text>

      <!-- Stat Card 1 -->
      <rect x="316" y="280" width="144" height="58" rx="8" fill="${t.statBg}" stroke="${t.statBorder}" stroke-width="1"/>
      <text x="330" y="301" class="mono" font-size="10.5" fill="${t.textDim}">COMMITS (1Y)</text>
      <text x="330" y="325" class="mono" font-size="18" font-weight="700" fill="${t.accent3}">${escapeXml(stats.commits1Y)}</text>

      <!-- Stat Card 2 -->
      <rect x="472" y="280" width="176" height="58" rx="8" fill="${t.statBg}" stroke="${t.statBorder}" stroke-width="1"/>
      <text x="486" y="301" class="mono" font-size="10.5" fill="${t.textDim}">WORKSHOP</text>
      <text x="486" y="325" class="mono" font-size="16" font-weight="700" fill="${t.accent5}">Private · Indie</text>

      <!-- Stat Card 3 -->
      <rect x="660" y="280" width="124" height="58" rx="8" fill="${t.statBg}" stroke="${t.statBorder}" stroke-width="1"/>
      <text x="674" y="301" class="mono" font-size="10.5" fill="${t.textDim}">FOLLOWERS</text>
      <text x="674" y="325" class="mono" font-size="18" font-weight="700" fill="${t.accent4}">${escapeXml(stats.followers)}</text>

      <!-- Stat Card 4 -->
      <rect x="796" y="280" width="128" height="58" rx="8" fill="${t.statBg}" stroke="${t.statBorder}" stroke-width="1"/>
      <text x="810" y="301" class="mono" font-size="10.5" fill="${t.textDim}">GITHUB EXP</text>
      <text x="810" y="325" class="mono" font-size="18" font-weight="700" fill="${t.accent1}">${escapeXml(stats.yearsOnGitHub)} yrs</text>
    </g>

    <!-- Line 4: Principle -->
    <g class="fade-4">
      <text x="316" y="372" class="mono" font-size="13">
        <tspan fill="${t.prompt}" font-weight="700">➜</tspan>
        <tspan fill="${t.accent5}" font-weight="600"> ~/indie</tspan>
        <tspan fill="${t.cmd}"> echo $PRINCIPLE</tspan>
      </text>
      <text x="316" y="395" class="mono" font-size="12.5" fill="${t.accent2}">
        "First principles. Occam's razor. Build small things that compound."
      </text>
    </g>

    <!-- Active Prompt with Blinking Cursor -->
    <g class="fade-5">
      <text x="316" y="420" class="mono" font-size="13">
        <tspan fill="${t.prompt}" font-weight="700">➜</tspan>
        <tspan fill="${t.accent5}" font-weight="600"> ~/indie</tspan>
      </text>
      <rect x="396" y="408" width="8" height="15" rx="1.5" fill="${t.prompt}" class="cursor"/>
    </g>
  </g>
</svg>
`;
}

function replaceBlock(content, startMarker, endMarker, replacement) {
  const startIdx = content.indexOf(startMarker);
  const endIdx = content.indexOf(endMarker);
  if (startIdx === -1 || endIdx === -1 || endIdx < startIdx) {
    return content;
  }
  const before = content.slice(0, startIdx + startMarker.length);
  const after = content.slice(endIdx);
  return `${before}\n${replacement}\n${after}`;
}

function formatBlogSection(posts) {
  if (!posts.length) {
    return "";
  }
  const rows = posts.map((p) => `- [${p.title}](${p.link})${p.date ? ` — \`${p.date}\`` : ""}`);
  return `\n---\n\n### Latest Writing\n\n${rows.join("\n")}\n`;
}

async function main() {
  const stats = await fetchGitHubData();
  const rssPosts = await fetchRssPosts(BLOG_RSS_URL);

  const assetsDir = path.join(ROOT, "assets");
  fs.mkdirSync(assetsDir, { recursive: true });
  fs.writeFileSync(path.join(assetsDir, "terminal-dark.svg"), renderTerminalSvg("dark", stats), "utf8");
  fs.writeFileSync(path.join(assetsDir, "terminal-light.svg"), renderTerminalSvg("light", stats), "utf8");

  const readmePath = path.join(ROOT, "README.md");
  if (fs.existsSync(readmePath)) {
    let readme = fs.readFileSync(readmePath, "utf8");
    readme = replaceBlock(
      readme,
      "<!-- BLOG_POSTS:START -->",
      "<!-- BLOG_POSTS:END -->",
      formatBlogSection(rssPosts)
    );
    fs.writeFileSync(readmePath, readme, "utf8");
  }

  const hearthScript = path.join(__dirname, "hearth.mjs");
  if (fs.existsSync(hearthScript)) {
    execFileSync(process.execPath, [hearthScript], {
      env: { ...process.env, HEARTH_COMMITS_1Y: String(stats.commits1Y) },
      stdio: "inherit",
    });
  }

  console.log(
    `Updated terminal SVGs & README for @${USERNAME} (commits1Y=${stats.commits1Y}, followers=${stats.followers})`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
