import fs from "node:fs";
import path from "node:path";

const dir = path.resolve("public/assets");
fs.mkdirSync(dir, { recursive: true });
const colors = [
  ["#1768f2", "#a3caff", "#173a9c"],
  ["#753ef5", "#d1bcff", "#3d187e"],
  ["#00aa8e", "#9eecd5", "#124b55"],
  ["#ee6487", "#ffbdcd", "#853151"],
  ["#317ed4", "#9bdff1", "#164580"],
  ["#efae41", "#ffdf8a", "#78501d"],
];
export function createAssets() {
  const titles = ["ETHEREUM", "SOLIDITY", "DEFI", "NFT", "DAPP", "SECURITY"];
  for (let i = 0; i < 6; i++) {
    const [a, b, c] = colors[i];
    const icon =
      i === 0
        ? "◇"
        : i === 1
          ? "{ }"
          : i === 2
            ? "↗"
            : i === 3
              ? "◈"
              : i === 4
                ? "‹ ›"
                : "⬡";
    const circles = Array.from(
      { length: 9 },
      (_, j) =>
        `<circle cx="${85 + (j % 3) * 35}" cy="${-18 + Math.floor(j / 3) * 35}" r="2" fill="${b}" opacity=".${6 + (j % 4)}"/>`,
    ).join("");
    fs.writeFileSync(
      path.join(dir, `course-${i + 1}.svg`),
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 780"><defs><linearGradient id="g" x2="1" y2="1"><stop stop-color="${a}"/><stop offset="1" stop-color="${c}"/></linearGradient><linearGradient id="light" x2=".8" y2="1"><stop stop-color="white" stop-opacity=".32"/><stop offset="1" stop-color="white" stop-opacity="0"/></linearGradient><pattern id="grid" width="44" height="44" patternUnits="userSpaceOnUse"><path d="M44 0H0V44" fill="none" stroke="white" stroke-opacity=".12"/></pattern><filter id="shadow" x="-.4" y="-.4" width="1.8" height="1.8"><feGaussianBlur stdDeviation="28"/></filter></defs><path fill="url(#g)" d="M0 0h1200v780H0z"/><path fill="url(#grid)" d="M0 0h1200v780H0z"/><ellipse cx="825" cy="399" rx="258" ry="208" fill="${b}" opacity=".24" filter="url(#shadow)"/><circle cx="846" cy="385" r="216" fill="none" stroke="white" stroke-opacity=".33" stroke-width="1.5"/><circle cx="846" cy="385" r="184" fill="none" stroke="white" stroke-opacity=".15"/><circle cx="846" cy="385" r="148" fill="url(#light)" stroke="white" stroke-opacity=".75" stroke-width="2"/><circle cx="846" cy="385" r="126" fill="${a}" fill-opacity=".7" stroke="white" stroke-opacity=".25"/><text x="846" y="429" font-family="Segoe UI,Arial,sans-serif" font-size="138" font-weight="200" fill="white" text-anchor="middle">${icon}</text><path d="M846 132a253 253 0 0 1 211 111" fill="none" stroke="white" stroke-opacity=".75" stroke-width="3" stroke-linecap="round"/><circle cx="1057" cy="243" r="8" fill="white"/><circle cx="642" cy="517" r="5" fill="${b}"/>${circles}<g fill="white"><text x="77" y="91" font-family="Segoe UI,Arial,sans-serif" font-size="15" letter-spacing="5" opacity=".8">WEB3 UNIVERSITY　·　FIELD NOTES 00${i + 1}</text><path d="M78 129h31" stroke="white" stroke-opacity=".8" stroke-width="2"/><text x="77" y="555" font-family="Segoe UI,Arial,sans-serif" font-size="16" letter-spacing="5" opacity=".8">LEARN BY BUILDING　/　2026</text><text x="70" y="656" font-family="Segoe UI,Arial,sans-serif" font-size="94" font-weight="600" letter-spacing="-3">${titles[i]}</text><text x="78" y="711" font-family="Segoe UI,Arial,sans-serif" font-size="18" letter-spacing="2" opacity=".78">BUILD A DEEPER UNDERSTANDING</text></g></svg>`,
    );
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 1000"><defs><linearGradient id="a"><stop stop-color="#f4dfc3"/><stop offset="1" stop-color="#e4c8a7"/></linearGradient><linearGradient id="b" x2=".8" y2="1"><stop stop-color="#fff" stop-opacity=".98"/><stop offset="1" stop-color="#dde5f1"/></linearGradient><linearGradient id="g" x2="1" y2="1"><stop stop-color="#73a4f6"/><stop offset="1" stop-color="#4542a6"/></linearGradient><filter id="s"><feGaussianBlur stdDeviation="36"/></filter></defs><path fill="url(#a)" d="M0 0h1600v1000H0z"/><ellipse cx="910" cy="770" rx="510" ry="75" fill="#485a73" opacity=".14" filter="url(#s)"/><path d="M180 697h1160l-126 117H294z" fill="#b5c1d0"/><path d="M235 664h1050v52H235z" fill="#f8f8f3"/><path d="M349 643l181-105h511l208 105z" fill="#687f9f"/><path d="M352 630h877l-38 26H390z" fill="#fff"/><path d="M418 473h332v161H418z" fill="#dfebf6"/><path d="M418 473h332v13H418z" fill="#fff"/><circle cx="438" cy="480" r="3" fill="#f28467"/><circle cx="451" cy="480" r="3" fill="#e8c56a"/><circle cx="464" cy="480" r="3" fill="#79bd91"/><path d="M448 523h119m-119 19h220m-220 21h165m-165 22h203" fill="none" stroke="#7897ba" stroke-width="7" stroke-linecap="round"/><path d="M549 537l11 11 23-28" fill="none" stroke="#609c86" stroke-width="5"/><rect x="797" y="457" width="156" height="170" rx="15" fill="url(#b)" stroke="#fff" stroke-width="7"/><path d="M867 489v72m0 0l-32 21m32-21l32 21" fill="none" stroke="#6280d2" stroke-width="7" stroke-linecap="round"/><circle cx="866" cy="482" r="12" fill="#f2bd5d"/><circle cx="834" cy="588" r="12" fill="#f2bd5d"/><circle cx="899" cy="588" r="12" fill="#f2bd5d"/><g fill="#fff" stroke="#e2e8f0" stroke-width="2"><path d="M1071 357l80-46 81 46v92l-81 46-80-46z"/><path d="M1152 311v92m80-46-80 46-81-46m81 46v92"/></g><path d="M1152 311v92m80-46-80 46-81-46m81 46v92" fill="none" stroke="#7496dc" stroke-width="3" opacity=".8"/><g fill="#f1c56e"><circle cx="1060" cy="300" r="23"/><circle cx="1282" cy="511" r="15"/></g><text x="1059" y="308" font-family="Arial" font-size="22" font-weight="700" text-anchor="middle" fill="#a4773a">Y</text><path d="M999 551q76-150 167-115" fill="none" stroke="#fff" stroke-width="3" stroke-dasharray="3 12" opacity=".85"/><rect x="317" y="808" width="902" height="21" rx="11" fill="#8a9bb0" opacity=".5"/></svg>`;
  fs.writeFileSync(path.join(dir, "hero.svg"), svg);
}
