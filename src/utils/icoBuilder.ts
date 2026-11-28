import type { IconAccent, IconConfig } from '../types/eyedecide';

export const ACCENT_HEX: Record<IconAccent, { primary: string; soft: string; stroke: string }> = {
  coral: { primary: '#FF7864', soft: '#F45B47', stroke: '#FFA396' },
  emerald: { primary: '#34D399', soft: '#10B981', stroke: '#6EE7B7' },
  crimson: { primary: '#F87171', soft: '#DC2626', stroke: '#FCA5A5' },
  white: { primary: '#F4F4F5', soft: '#D4D4D8', stroke: '#FFFFFF' },
  smoke: { primary: '#A1A1AA', soft: '#71717A', stroke: '#D4D4D8' },
};

/**
 * Encodes a standard PNG image buffer into a valid Windows Vista/10/11 .ico file
 * (6-byte ICONDIR + 16-byte ICONDIRENTRY + raw PNG bytes). Pure Uint8Array, zero deps.
 */
export function encodePngToIco(pngBytes: Uint8Array, width = 256, height = 256): Uint8Array {
  const header = new Uint8Array(22);
  const view = new DataView(header.buffer);

  // ICONDIR
  view.setUint16(0, 0, true); // Reserved (0)
  view.setUint16(2, 1, true); // Type (1 = ICO)
  view.setUint16(4, 1, true); // Image count (1)

  // ICONDIRENTRY
  header[6] = width >= 256 ? 0 : width; // 0 represents 256px in ICO spec
  header[7] = height >= 256 ? 0 : height;
  header[8] = 0; // Color palette
  header[9] = 0; // Reserved
  view.setUint16(10, 1, true); // Color planes
  view.setUint16(12, 32, true); // Bits per pixel (RGBA)
  view.setUint32(14, pngBytes.length, true); // Image size in bytes
  view.setUint32(18, 22, true); // Offset to PNG payload

  const out = new Uint8Array(22 + pngBytes.length);
  out.set(header, 0);
  out.set(pngBytes, 22);
  return out;
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})`;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function drawGoatEyeCanvas(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale: number,
  colors: { primary: string; soft: string; stroke: string },
  opacity: number,
  ringStyle: IconConfig['ringStyle']
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  // Layer 1: Semi-opaque almond outer veil
  ctx.beginPath();
  ctx.moveTo(-76, 0);
  ctx.quadraticCurveTo(0, -64, 76, 0);
  ctx.quadraticCurveTo(0, 64, -76, 0);
  ctx.closePath();
  ctx.fillStyle = hexToRgba(colors.primary, Math.max(0.14, opacity * 0.42));
  ctx.fill();
  ctx.lineWidth = ringStyle === 'thin' ? 3 : 4.5;
  ctx.strokeStyle = hexToRgba(colors.stroke, Math.min(0.95, opacity + 0.35));
  ctx.stroke();

  // Layer 2: Inner translucent iris disc
  ctx.beginPath();
  ctx.arc(0, 0, 35, 0, Math.PI * 2);
  ctx.fillStyle = hexToRgba(colors.soft, Math.max(0.22, opacity * 0.65));
  ctx.fill();
  ctx.lineWidth = ringStyle === 'layered' ? 3 : 2;
  ctx.strokeStyle = hexToRgba(colors.stroke, 0.78);
  ctx.stroke();

  if (ringStyle === 'layered' || ringStyle === 'glow') {
    ctx.beginPath();
    ctx.arc(0, 0, 26, 0, Math.PI * 2);
    ctx.lineWidth = 2;
    ctx.strokeStyle =
      colors.primary === '#34D399' ? 'rgba(255, 120, 100, 0.55)' : 'rgba(52, 211, 153, 0.55)';
    ctx.stroke();
  }

  // Layer 3: Iconic horizontal rectangular goat pupil
  drawRoundedRect(ctx, -23, -9.5, 46, 19, 5.5);
  ctx.fillStyle = '#050506';
  ctx.fill();
  ctx.lineWidth = 1.8;
  ctx.strokeStyle = hexToRgba(colors.stroke, 0.45);
  ctx.stroke();

  // Crisp subtle specular glint
  ctx.beginPath();
  ctx.arc(-11, -3, 2.6, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
  ctx.fill();

  ctx.restore();
}

function drawMotifCanvas(
  ctx: CanvasRenderingContext2D,
  config: IconConfig,
  cx: number,
  cy: number,
  colors: { primary: string; soft: string; stroke: string }
) {
  if (config.motif === 'none') return;
  if (config.motif === 'goat-eye') {
    drawGoatEyeCanvas(ctx, cx, cy, 0.74, colors, config.opacity, config.ringStyle);
    return;
  }

  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = hexToRgba(colors.stroke, 0.92);
  ctx.fillStyle = hexToRgba(colors.primary, Math.min(0.85, config.opacity + 0.2));
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  switch (config.motif) {
    case 'spark': {
      ctx.beginPath();
      ctx.moveTo(0, -34);
      ctx.quadraticCurveTo(4, -6, 34, 0);
      ctx.quadraticCurveTo(4, 6, 0, 34);
      ctx.quadraticCurveTo(-4, 6, -34, 0);
      ctx.quadraticCurveTo(-4, -6, 0, -34);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'film': {
      drawRoundedRect(ctx, -32, -24, 64, 48, 8);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-8, -11);
      ctx.lineTo(14, 0);
      ctx.lineTo(-8, 11);
      ctx.closePath();
      ctx.fillStyle = '#09090b';
      ctx.fill();
      break;
    }
    case 'gamepad': {
      drawRoundedRect(ctx, -34, -20, 68, 40, 14);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-18, -8);
      ctx.lineTo(-18, 8);
      ctx.moveTo(-26, 0);
      ctx.lineTo(-10, 0);
      ctx.strokeStyle = '#09090b';
      ctx.stroke();
      ctx.fillStyle = '#09090b';
      ctx.beginPath();
      ctx.arc(14, -5, 4, 0, Math.PI * 2);
      ctx.arc(22, 5, 4, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'vault': {
      drawRoundedRect(ctx, -24, -4, 48, 34, 8);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, -6, 15, Math.PI, 0);
      ctx.stroke();
      break;
    }
    case 'archive': {
      drawRoundedRect(ctx, -30, -24, 60, 14, 4);
      ctx.fill();
      ctx.stroke();
      drawRoundedRect(ctx, -26, -10, 52, 36, 6);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-10, 4);
      ctx.lineTo(10, 4);
      ctx.strokeStyle = '#09090b';
      ctx.stroke();
      break;
    }
    case 'music': {
      ctx.beginPath();
      ctx.moveTo(-10, 18);
      ctx.lineTo(-10, -22);
      ctx.lineTo(22, -28);
      ctx.lineTo(22, 12);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(-18, 18, 9, 0, Math.PI * 2);
      ctx.arc(14, 12, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'bolt': {
      ctx.beginPath();
      ctx.moveTo(6, -34);
      ctx.lineTo(-22, 4);
      ctx.lineTo(0, 4);
      ctx.lineTo(-8, 34);
      ctx.lineTo(22, -4);
      ctx.lineTo(0, -4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'star': {
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const rad = i % 2 === 0 ? 32 : 14;
        const angle = (Math.PI / 5) * i - Math.PI / 2;
        const x = Math.cos(angle) * rad;
        const y = Math.sin(angle) * rad;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'inbox': {
      drawRoundedRect(ctx, -30, -22, 60, 44, 8);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-30, 2);
      ctx.lineTo(-12, 2);
      ctx.lineTo(-6, 12);
      ctx.lineTo(6, 12);
      ctx.lineTo(12, 2);
      ctx.lineTo(30, 2);
      ctx.stroke();
      break;
    }
    case 'code': {
      ctx.beginPath();
      ctx.moveTo(-12, -18);
      ctx.lineTo(-30, 0);
      ctx.lineTo(-12, 18);
      ctx.moveTo(12, -18);
      ctx.lineTo(30, 0);
      ctx.lineTo(12, 18);
      ctx.moveTo(5, -22);
      ctx.lineTo(-5, 22);
      ctx.stroke();
      break;
    }
  }

  ctx.restore();
}

/**
 * Renders an Eye Decide IconConfig to 256x256 PNG bytes via HTML5 Canvas.
 */
export async function renderIconToPngBytes(config: IconConfig, size = 256): Promise<Uint8Array> {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable');

  const colors = ACCENT_HEX[config.accent];
  ctx.clearRect(0, 0, size, size);
  const scale = size / 256;
  ctx.scale(scale, scale);

  if (config.shape === 'goat-emblem') {
    // Layered semi-opaque dark badge + full goat's eye centerpiece
    ctx.beginPath();
    ctx.arc(128, 128, 108, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(12, 12, 14, 0.86)';
    ctx.fill();
    ctx.lineWidth = config.ringStyle === 'thin' ? 3 : 5;
    ctx.strokeStyle = hexToRgba(colors.primary, Math.min(0.95, config.opacity + 0.25));
    ctx.stroke();

    if (config.ringStyle === 'layered') {
      ctx.beginPath();
      ctx.arc(128, 128, 94, 0, Math.PI * 2);
      ctx.lineWidth = 2;
      ctx.strokeStyle = hexToRgba(colors.stroke, 0.35);
      ctx.stroke();
    }

    drawGoatEyeCanvas(ctx, 128, 128, 1.15, colors, config.opacity, config.ringStyle);
  } else {
    // Layered Windows folder silhouette (back tab + translucent front sheet)
    const radius = config.shape === 'rounded-folder' ? 24 : 14;

    // Back folder plate
    ctx.beginPath();
    ctx.moveTo(26, 60);
    ctx.quadraticCurveTo(26, 44, 42, 44);
    ctx.lineTo(94, 44);
    ctx.lineTo(114, 68);
    ctx.lineTo(214, 68);
    ctx.quadraticCurveTo(230, 68, 230, 84);
    ctx.lineTo(230, 200);
    ctx.quadraticCurveTo(230, 216, 214, 216);
    ctx.lineTo(42, 216);
    ctx.quadraticCurveTo(26, 216, 26, 200);
    ctx.closePath();
    ctx.fillStyle = hexToRgba(colors.soft, Math.max(0.18, config.opacity * 0.55));
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = hexToRgba(colors.primary, Math.min(0.9, config.opacity + 0.25));
    ctx.stroke();

    // Front semi-opaque charcoal glass sheet
    const frontY = config.shape === 'minimal-tab' ? 76 : 86;
    drawRoundedRect(ctx, 22, frontY, 212, 218 - frontY, radius);
    ctx.fillStyle = 'rgba(10, 10, 12, 0.84)';
    ctx.fill();
    ctx.lineWidth = config.ringStyle === 'thin' ? 3 : 4.5;
    ctx.strokeStyle = hexToRgba(colors.primary, Math.min(0.95, config.opacity + 0.3));
    ctx.stroke();

    // Inner subtle top highlight layer
    if (config.ringStyle === 'layered' || config.ringStyle === 'glow') {
      drawRoundedRect(ctx, 32, frontY + 10, 192, 218 - frontY - 20, Math.max(8, radius - 6));
      ctx.fillStyle = hexToRgba(colors.primary, config.opacity * 0.14);
      ctx.fill();
    }

    drawMotifCanvas(ctx, config, 128, frontY + (218 - frontY) / 2, colors);
  }

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('PNG export failed'))), 'image/png');
  });
  return new Uint8Array(await blob.arrayBuffer());
}

export async function renderIconToIcoBytes(config: IconConfig, size = 256): Promise<Uint8Array> {
  const pngBytes = await renderIconToPngBytes(config, size);
  return encodePngToIco(pngBytes, size, size);
}
