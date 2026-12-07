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

function fitFontSize(params: {
  text: string;
  maxWidth: number;
  preferred: number;
  min: number;
}): number {
  const font = loadWatermarkFont();
  let size = params.preferred;
  while (
    size > params.min &&
    font.getAdvanceWidth(params.text, size) > params.maxWidth
  ) {
    size -= 1;
  }
  return size;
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
  const y = params.cy + params.fontSize * 0.35;
  return font.getPath(label, x, y, params.fontSize).toPathData(2);
}

/**
 * Single diagonal username mark — sized to the frame so long names
 * do not stack over the artwork.
 */
export function watermarkSvg(params: {
  width: number;
  height: number;
  text: string;
}): Buffer {
  const label = params.text.trim() || "admin";
  const short = Math.min(params.width, params.height);
  const cx = params.width / 2;
  const cy = params.height / 2;
  const maxWidth = Math.max(120, Math.round(params.width * 0.78));
  const fontSize = fitFontSize({
    text: label,
    maxWidth,
    preferred: Math.max(22, Math.round(short * 0.055)),
    min: 14,
  });
  const stroke = Math.max(1.5, Math.round(fontSize * 0.08));
  const d = pathForLabel({ text: label, fontSize, cx, cy });
  const angle = params.width >= params.height ? -28 : -36;

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg width="${params.width}" height="${params.height}" viewBox="0 0 ${params.width} ${params.height}" xmlns="http://www.w3.org/2000/svg">
  <g transform="rotate(${angle} ${cx} ${cy})" opacity="0.72">
    <path d="${d}" fill="none" stroke="#0b1a12" stroke-opacity="0.45" stroke-width="${stroke}" stroke-linejoin="round"/>
    <path d="${d}" fill="#f5f0e6" fill-opacity="0.55"/>
  </g>
</svg>`;
  return Buffer.from(svg);
}
