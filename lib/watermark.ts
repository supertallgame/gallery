import { readFileSync } from "fs";
import path from "path";
import opentype from "opentype.js";

type Font = opentype.Font;

let cachedFont: Font | null = null;

function fontArrayBuffer(): ArrayBuffer {
  const fontPath = path.join(
    process.cwd(),
    "assets",
    "fonts",
    "DejaVuSans-Bold.ttf",
  );
  const buf = readFileSync(fontPath);
  return buf.buffer.slice(
    buf.byteOffset,
    buf.byteOffset + buf.byteLength,
  ) as ArrayBuffer;
}

function loadWatermarkFont(): Font {
  if (cachedFont) return cachedFont;
  cachedFont = opentype.parse(fontArrayBuffer());
  return cachedFont;
}

function pathForLabel(params: {
  text: string;
  fontSize: number;
  cx: number;
  cy: number;
}): string {
  const font = loadWatermarkFont();
  const label = params.text.trim() || "admin";
  const advance = font.getAdvanceWidth(label, params.fontSize);
  const x = params.cx - advance / 2;
  // baseline sits slightly below visual center
  const y = params.cy + params.fontSize * 0.35;
  return font.getPath(label, x, y, params.fontSize).toPathData(2);
}

/**
 * Full-frame watermark as SVG paths (no system fonts required).
 * Username is outlined from the bundled DejaVu Bold TTF so Railway
 * cannot fall back to missing-glyph boxes.
 */
export function watermarkSvg(params: {
  width: number;
  height: number;
  text: string;
}): Buffer {
  const label = params.text.trim() || "admin";
  const short = Math.min(params.width, params.height);
  const fontSize = Math.max(36, Math.round(short * 0.08));
  const stroke = Math.max(2, Math.round(fontSize * 0.07));
  const cx = params.width / 2;
  const cy = params.height / 2;
  const gap = Math.round(fontSize * 1.55);

  const layers = [0, -gap, gap]
    .map((dy) => {
      const d = pathForLabel({
        text: label,
        fontSize,
        cx,
        cy: cy + dy,
      });
      return `
  <path d="${d}" fill="none" stroke="#0b1a12" stroke-opacity="0.55" stroke-width="${stroke}" stroke-linejoin="round"/>
  <path d="${d}" fill="#f5f0e6" fill-opacity="0.78"/>`;
    })
    .join("");

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg width="${params.width}" height="${params.height}" viewBox="0 0 ${params.width} ${params.height}" xmlns="http://www.w3.org/2000/svg">
  ${layers}
</svg>`;
  return Buffer.from(svg);
}
