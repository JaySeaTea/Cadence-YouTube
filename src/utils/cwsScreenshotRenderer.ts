import JSZip from 'jszip';
import { ensurePromoFontsReady } from './promoFrameRenderer';

export interface CwsHighlightBox {
  /** Coordinates in the source screenshot's native pixel space */
  srcX: number;
  srcY: number;
  srcW: number;
  srcH: number;
  color: string;
  glowColor: string;
  badgeText?: string;
  badgeAlign?: 'top-left' | 'top-right' | 'bottom-right';
}

export interface CwsSlideSpec {
  id: string;
  slideNumber: string;
  filename: string;
  imageUrl: string;
  layout: 'wide' | 'split-popup' | 'split-options';
  eyebrow: string;
  headline: string;
  subtitle: string;
  crop?: { x: number; y: number; w: number; h: number };
  highlights: CwsHighlightBox[];
  callouts: Array<{ label: string; detail?: string; accent: 'red' | 'emerald' | 'amber' }>;
}

export const CWS_SLIDE_SPECS: CwsSlideSpec[] = [
  {
    id: 'slide-1-watch-deck',
    slideNumber: '01',
    filename: '01-cadence-channel-speed-deck-1280x800.png',
    imageUrl: '/assets/aistudio/Zoomed_Channel_Rule_Active_03536fe2.png',
    layout: 'wide',
    eyebrow: 'AUTOMATIC PER-CHANNEL PLAYBACK SPEED',
    headline: 'Every YouTube Channel, Automatically at Your Speed',
    subtitle:
      'Applies saved channel rules on load, calculates real wall-clock time saved, and adds 10s / 30s / 60s skip capsules.',
    highlights: [
      {
        srcX: 8,
        srcY: 378,
        srcW: 1585,
        srcH: 118,
        color: '#EF4444',
        glowColor: 'rgba(239, 68, 68, 0.38)',
        badgeText: 'Full-Width Cadence Watch Deck',
        badgeAlign: 'top-right',
      },
    ],
    callouts: [
      { label: 'Channel Rule · 1.75× Auto-Applied', accent: 'red' },
      { label: 'Saves 29s Wall-Clock Telemetry', accent: 'emerald' },
      { label: '10s / 30s / 60s Instant Skip & Replay', accent: 'red' },
    ],
  },
  {
    id: 'slide-2-popup',
    slideNumber: '02',
    filename: '02-cadence-toolbar-popup-1280x800.png',
    imageUrl: '/assets/aistudio/Cadence_Extension_Popup_e0743e90.png',
    layout: 'split-popup',
    eyebrow: 'PINNED CHROME TOOLBAR POPUP',
    headline: 'One-Click Channel Rules & Global Toggles',
    subtitle:
      'Switch category profiles, fine-tune in 0.05× steps, convert Shorts to the standard player, and toggle playlist guards.',
    // Privacy-safe crop: keeps pinned 1.75x Chrome badge + full popup while excluding personal YouTube avatar on far right
    crop: { x: 162, y: 40, w: 493, h: 716 },
    highlights: [
      {
        srcX: 604,
        srcY: 46,
        srcW: 48,
        srcH: 48,
        color: '#EF4444',
        glowColor: 'rgba(239, 68, 68, 0.45)',
      },
    ],
    callouts: [
      {
        label: 'Category Presets & 0.05× Fine Stepper',
        detail: 'Assign Music (1.0×), Educational (1.5×), Podcast (2.0×), or custom speeds.',
        accent: 'red',
      },
      {
        label: 'Shorts → Standard Watch Player',
        detail: 'Redirects /shorts/ to full timeline controls without back-button loops.',
        accent: 'emerald',
      },
      {
        label: 'Live Speed Badge in Toolbar',
        detail: 'Always see the active playback multiplier at a glance (1.75x).',
        accent: 'amber',
      },
    ],
  },
  {
    id: 'slide-3-playlist-stop',
    slideNumber: '03',
    filename: '03-cadence-playlist-hard-stop-1280x800.png',
    imageUrl: '/assets/aistudio/End_of_Video_Stop_in_Playlist_2de23529.png',
    layout: 'wide',
    eyebrow: 'PLAYLIST & WATCH LATER GUARD',
    headline: 'Stop Forced Auto-Advance at the End of Any Video',
    subtitle:
      'Holds cleanly when a video finishes—even inside Watch Later (list=WL) and multi-part course playlists.',
    highlights: [
      {
        srcX: 30,
        srcY: 274,
        srcW: 1528,
        srcH: 96,
        color: '#EF4444',
        glowColor: 'rgba(239, 68, 68, 0.42)',
        badgeText: 'Auto-Advance Blocked — Advance Only When Ready',
        badgeAlign: 'top-left',
      },
    ],
    callouts: [
      { label: 'Works in Playlists & Watch Later', accent: 'emerald' },
      { label: 'Blocks Up Next Countdown', accent: 'red' },
      { label: '1-Click Replay or Play Next', accent: 'red' },
    ],
  },
  {
    id: 'slide-4-live-dvr',
    slideNumber: '04',
    filename: '04-cadence-live-stream-dvr-1280x800.png',
    imageUrl: '/assets/aistudio/Cadence_-_Live_stream_DVR_d54d2a6f.png',
    layout: 'wide',
    eyebrow: 'LIVE STREAM DVR TELEMETRY',
    headline: 'Smart Live Stream Catch-Up & Real-Time Buffer Tracking',
    subtitle:
      'Rewind any DVR live broadcast to unlock accelerated catch-up speeds with a live countdown to the broadcast edge.',
    highlights: [
      {
        srcX: 8,
        srcY: 282,
        srcW: 1580,
        srcH: 117,
        color: '#F59E0B',
        glowColor: 'rgba(245, 158, 11, 0.38)',
        badgeText: '-12m Behind Live · Catch-Up in 16m @ 1.75×',
        badgeAlign: 'top-left',
      },
    ],
    callouts: [
      { label: 'Live Offset & Catch-Up Countdown', accent: 'amber' },
      { label: 'Auto-Locks at 1.0× Live Edge', accent: 'emerald' },
      { label: 'Non-DVR Stream Warning Notice', accent: 'red' },
    ],
  },
  {
    id: 'slide-5-options',
    slideNumber: '05',
    filename: '05-cadence-options-dashboard-1280x800.png',
    imageUrl: '/assets/aistudio/Screenshot_2026-12-05_10.53.15_AM_5eb5645d.png',
    layout: 'split-options',
    eyebrow: 'SAVED TIME ANALYTICS & LOCAL CONTROL',
    headline: 'Saved Time History, Channel Rules & JSON Backups',
    subtitle:
      'Inspect lifetime, weekly, and streak time-saved analytics alongside category profiles and per-channel rules—stored 100% locally.',
    highlights: [
      {
        srcX: 8,
        srcY: 320,
        srcW: 1040,
        srcH: 695,
        color: '#34D399',
        glowColor: 'rgba(52, 211, 153, 0.36)',
        badgeText: 'Panel 02 · Saved Time History & Readouts',
        badgeAlign: 'top-right',
      },
    ],
    callouts: [
      {
        label: 'Lifetime, Weekly & Streak Analytics',
        detail: 'View daily and monthly bar charts and choose Bar & Popup readout modes.',
        accent: 'emerald',
      },
      {
        label: 'Category Profiles & Saved Rules',
        detail: 'Update Educational or Podcast presets once to sync every linked channel.',
        accent: 'red',
      },
      {
        label: '100% Local & Portable JSON Backup',
        detail: 'Import or export your setup anytime—stored locally with zero tracking.',
        accent: 'amber',
      },
    ],
  },
];

const CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32Bytes(buf: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc = CRC32_TABLE[(crc ^ buf[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function writeUint32BE(arr: Uint8Array, offset: number, val: number) {
  arr[offset] = (val >>> 24) & 0xff;
  arr[offset + 1] = (val >>> 16) & 0xff;
  arr[offset + 2] = (val >>> 8) & 0xff;
  arr[offset + 3] = val & 0xff;
}

function makePngChunkBytes(typeAscii: string, data: Uint8Array): Uint8Array {
  const chunk = new Uint8Array(12 + data.length);
  writeUint32BE(chunk, 0, data.length);
  for (let i = 0; i < 4; i++) {
    chunk[4 + i] = typeAscii.charCodeAt(i);
  }
  chunk.set(data, 8);
  const crc = crc32Bytes(chunk.subarray(4, 8 + data.length));
  writeUint32BE(chunk, 8 + data.length, crc);
  return chunk;
}

/**
 * Encodes an HTMLCanvasElement as a genuine 24-bit RGB PNG (IHDR color_type = 2, NO alpha channel).
 * Standard browser canvas.toBlob('image/png') outputs 32-bit RGBA (color_type = 6), which the
 * Chrome Web Store Developer Dashboard rejects for store screenshots and promo tiles.
 */
export async function encodeCanvasTo24BitPngBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  const width = canvas.width;
  const height = canvas.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context unavailable');
  }

  const rgba = ctx.getImageData(0, 0, width, height).data;
  const rowStride = 1 + width * 3; // 1 filter byte + 3 RGB bytes per pixel
  const rawScanlines = new Uint8Array(height * rowStride);

  for (let y = 0; y < height; y++) {
    const rowStart = y * rowStride;
    rawScanlines[rowStart] = 0; // Filter type 0 (None)
    let dst = rowStart + 1;
    let src = y * width * 4;
    for (let x = 0; x < width; x++) {
      const a = rgba[src + 3] / 255;
      // Composite onto #050811 obsidian in case any subpixel had <255 alpha
      rawScanlines[dst] = Math.round(rgba[src] * a + 5 * (1 - a));
      rawScanlines[dst + 1] = Math.round(rgba[src + 1] * a + 8 * (1 - a));
      rawScanlines[dst + 2] = Math.round(rgba[src + 2] * a + 17 * (1 - a));
      dst += 3;
      src += 4;
    }
  }

  // Stream scanlines concurrently through RFC 1950 zlib CompressionStream (avoids getWriter backpressure deadlock on >64KB buffers)
  const compressedStream = new Blob([rawScanlines])
    .stream()
    .pipeThrough(new CompressionStream('deflate'));
  const compressed = new Uint8Array(await new Response(compressedStream).arrayBuffer());

  const signature = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = new Uint8Array(13);
  writeUint32BE(ihdr, 0, width);
  writeUint32BE(ihdr, 4, height);
  ihdr[8] = 8; // 8 bits per channel
  ihdr[9] = 2; // Color type 2 = Truecolor RGB (24-bit, NO alpha!)
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const ihdrChunk = makePngChunkBytes('IHDR', ihdr);
  const idatChunk = makePngChunkBytes('IDAT', compressed);
  const iendChunk = makePngChunkBytes('IEND', new Uint8Array(0));

  const totalLen =
    signature.length + ihdrChunk.length + idatChunk.length + iendChunk.length;
  const fullPng = new Uint8Array(totalLen);
  let pos = 0;
  for (const part of [signature, ihdrChunk, idatChunk, iendChunk]) {
    fullPng.set(part, pos);
    pos += part.length;
  }

  return new Blob([fullPng], { type: 'image/png' });
}

const imageCache = new Map<string, Promise<HTMLImageElement>>();

export function loadPromoImage(src: string): Promise<HTMLImageElement> {
  const existing = imageCache.get(src);
  if (existing) return existing;

  const promise = new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    if (/^https?:\/\//i.test(src)) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => resolve(img);
    img.onerror = (err) => {
      imageCache.delete(src);
      reject(err);
    };
    img.src = src;
  });

  imageCache.set(src, promise);
  return promise;
}

function roundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawCwsCanvasBackdrop(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  glowX: number,
  glowY: number
) {
  ctx.fillStyle = '#050811';
  ctx.fillRect(0, 0, width, height);

  const slateGrad = ctx.createRadialGradient(
    width * 0.5,
    height * 0.42,
    0,
    width * 0.5,
    height * 0.42,
    width * 0.72
  );
  slateGrad.addColorStop(0, 'rgba(19, 28, 49, 0.78)');
  slateGrad.addColorStop(0.6, 'rgba(9, 13, 24, 0.95)');
  slateGrad.addColorStop(1, 'rgba(5, 8, 17, 1)');
  ctx.fillStyle = slateGrad;
  ctx.fillRect(0, 0, width, height);

  // Signature warm crimson ambient bloom matching the promo video bookends
  const crimsonGrad = ctx.createRadialGradient(glowX, glowY, 0, glowX, glowY, width * 0.48);
  crimsonGrad.addColorStop(0, 'rgba(220, 38, 38, 0.22)');
  crimsonGrad.addColorStop(0.42, 'rgba(185, 28, 28, 0.09)');
  crimsonGrad.addColorStop(1, 'rgba(5, 8, 17, 0)');
  ctx.fillStyle = crimsonGrad;
  ctx.fillRect(0, 0, width, height);
}

function drawTopRedAccentLine(
  ctx: CanvasRenderingContext2D,
  width: number,
  thickness: number = 3
) {
  ctx.save();
  const grad = ctx.createLinearGradient(0, 0, width, 0);
  grad.addColorStop(0, '#DC2626');
  grad.addColorStop(0.45, 'rgba(220, 38, 38, 0.72)');
  grad.addColorStop(0.8, 'rgba(220, 38, 38, 0.18)');
  grad.addColorStop(1, 'rgba(220, 38, 38, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, thickness);
  ctx.restore();
}

function drawCadenceProgressBadgeEmblem(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  options: { glow?: boolean; borderStroke?: string } = {}
) {
  const { glow = true, borderStroke = 'rgba(255, 255, 255, 0.22)' } = options;
  const rx = size * 0.22;

  ctx.save();
  if (glow) {
    ctx.shadowColor = 'rgba(239, 68, 68, 0.42)';
    ctx.shadowBlur = Math.max(8, size * 0.26);
  }
  roundedRect(ctx, x, y, size, size, rx);
  ctx.fillStyle = '#0F172A';
  ctx.fill();

  ctx.shadowBlur = 0;
  ctx.lineWidth = Math.max(1, size * 0.042);
  ctx.strokeStyle = borderStroke;
  ctx.stroke();

  const triLeft = x + size * 0.355;
  const triTop = y + size * 0.205;
  const triBottom = y + size * 0.615;
  const triTipX = x + size * 0.715;
  const triMidY = y + size * 0.41;

  const triGrad = ctx.createLinearGradient(triLeft, triTop, triTipX, triBottom);
  triGrad.addColorStop(0, '#EF4444');
  triGrad.addColorStop(1, '#DC2626');

  ctx.beginPath();
  ctx.moveTo(triLeft, triTop);
  ctx.lineTo(triTipX, triMidY);
  ctx.lineTo(triLeft, triBottom);
  ctx.closePath();
  ctx.fillStyle = triGrad;
  ctx.fill();

  const trackX = x + size * 0.175;
  const trackY = y + size * 0.71;
  const trackW = size * 0.65;
  const trackH = size * 0.12;
  const trackR = trackH / 2;

  ctx.save();
  roundedRect(ctx, trackX, trackY, trackW, trackH, trackR);
  ctx.fillStyle = '#F8FAFC';
  ctx.fill();
  ctx.clip();
  ctx.fillStyle = '#DC2626';
  ctx.fillRect(trackX, trackY, trackW * 0.45, trackH);
  ctx.restore();

  ctx.restore();
}

function drawMiniEmblemAndEyebrow(
  ctx: CanvasRenderingContext2D,
  x: number,
  cy: number,
  eyebrow: string,
  centered: boolean
) {
  ctx.save();
  ctx.font = '700 13px "JetBrains Mono", ui-monospace, monospace';
  const textW = ctx.measureText(eyebrow).width;
  const iconSize = 20;
  const gap = 10;
  const totalW = iconSize + gap + textW;
  const startX = centered ? x - totalW / 2 : x;

  drawCadenceProgressBadgeEmblem(ctx, startX, cy - iconSize / 2, iconSize, { glow: false });

  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#FCA5A5';
  ctx.fillText(eyebrow, startX + iconSize + gap, cy + 0.5);
  ctx.restore();
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth || !current) {
      current = candidate;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function drawHighlightsOverImage(
  ctx: CanvasRenderingContext2D,
  spec: CwsSlideSpec,
  cropX: number,
  cropY: number,
  destX: number,
  destY: number,
  scaleX: number,
  scaleY: number
) {
  for (const hl of spec.highlights) {
    const hx = destX + (hl.srcX - cropX) * scaleX;
    const hy = destY + (hl.srcY - cropY) * scaleY;
    const hw = hl.srcW * scaleX;
    const hh = hl.srcH * scaleY;

    ctx.save();
    ctx.shadowColor = hl.glowColor;
    ctx.shadowBlur = 18;
    roundedRect(ctx, hx, hy, hw, hh, 10);
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = hl.color;
    ctx.stroke();
    ctx.restore();

    if (hl.badgeText) {
      ctx.save();
      ctx.font = '700 12px "JetBrains Mono", ui-monospace, monospace';
      const tw = ctx.measureText(hl.badgeText).width;
      const bw = tw + 22;
      const bh = 24;
      let bx = hx + 10;
      if (hl.badgeAlign === 'top-right' || hl.badgeAlign === 'bottom-right') {
        bx = hx + hw - bw - 10;
      }
      const by = hy - bh / 2 - 2;

      roundedRect(ctx, bx, by, bw, bh, 7);
      ctx.fillStyle = '#0B0F19';
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = hl.color;
      ctx.stroke();

      ctx.fillStyle = '#F8FAFC';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(hl.badgeText, bx + 11, by + bh / 2 + 0.5);
      ctx.restore();
    }
  }
}

export async function renderCwsSlideToCanvas(
  canvas: HTMLCanvasElement,
  spec: CwsSlideSpec,
  showAnnotations: boolean
): Promise<void> {
  const width = 1280;
  const height = 800;
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  await ensurePromoFontsReady();
  const img = await loadPromoImage(spec.imageUrl);

  const cropX = spec.crop ? spec.crop.x : 0;
  const cropY = spec.crop ? spec.crop.y : 0;
  const cropW = spec.crop ? spec.crop.w : img.naturalWidth;
  const cropH = spec.crop ? spec.crop.h : img.naturalHeight;

  if (spec.layout === 'wide') {
    drawCwsCanvasBackdrop(ctx, width, height, width * 0.5, height * 0.48);

    // Top Editorial Header
    drawMiniEmblemAndEyebrow(ctx, width / 2, 46, spec.eyebrow, true);

    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#F8FAFC';
    ctx.font = '800 35px "Plus Jakarta Sans", -apple-system, sans-serif';
    ctx.fillText(spec.headline, width / 2, 95);

    ctx.fillStyle = '#94A3B8';
    ctx.font = '500 16.5px "Public Sans", -apple-system, sans-serif';
    ctx.fillText(spec.subtitle, width / 2, 128);
    ctx.restore();

    // Screenshot Frame Area
    const maxFrameW = 1184;
    const maxFrameH = showAnnotations ? 512 : 576;
    const fitScale = Math.min(maxFrameW / cropW, maxFrameH / cropH);
    const drawW = Math.round(cropW * fitScale);
    const drawH = Math.round(cropH * fitScale);
    const drawX = Math.round((width - drawW) / 2);
    const arenaTop = 158;
    const arenaBottom = showAnnotations ? 706 : 762;
    const drawY = Math.round(arenaTop + (arenaBottom - arenaTop - drawH) / 2);

    // Subtle elevation card shadow + crisp 1.5px slate border
    ctx.save();
    ctx.shadowColor = 'rgba(2, 6, 23, 0.78)';
    ctx.shadowBlur = 38;
    ctx.shadowOffsetY = 14;
    roundedRect(ctx, drawX, drawY, drawW, drawH, 14);
    ctx.fillStyle = '#0B0F19';
    ctx.fill();
    ctx.restore();

    ctx.save();
    roundedRect(ctx, drawX, drawY, drawW, drawH, 14);
    ctx.clip();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, cropX, cropY, cropW, cropH, drawX, drawY, drawW, drawH);
    ctx.restore();

    ctx.save();
    roundedRect(ctx, drawX, drawY, drawW, drawH, 14);
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.3)';
    ctx.stroke();
    ctx.restore();

    if (showAnnotations) {
      drawHighlightsOverImage(
        ctx,
        spec,
        cropX,
        cropY,
        drawX,
        drawY,
        drawW / cropW,
        drawH / cropH
      );

      // Bottom 3 Feature Pills
      const pillGap = 16;
      ctx.font = '600 13.5px "JetBrains Mono", ui-monospace, monospace';
      const pillWidths = spec.callouts.map((c) => ctx.measureText(c.label).width + 44);
      const totalRowW =
        pillWidths.reduce((s, w) => s + w, 0) + pillGap * (spec.callouts.length - 1);
      let cursorX = (width - totalRowW) / 2;
      const pillY = 724;
      const pillH = 38;

      spec.callouts.forEach((callout, idx) => {
        const pw = pillWidths[idx];
        const dotColor =
          callout.accent === 'emerald'
            ? '#34D399'
            : callout.accent === 'amber'
              ? '#F59E0B'
              : '#EF4444';

        ctx.save();
        roundedRect(ctx, cursorX, pillY, pw, pillH, 10);
        ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
        ctx.fill();
        ctx.lineWidth = 1;
        ctx.strokeStyle = 'rgba(71, 85, 105, 0.72)';
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(cursorX + 16, pillY + pillH / 2, 4, 0, Math.PI * 2);
        ctx.fillStyle = dotColor;
        ctx.fill();

        ctx.font = '600 13.5px "JetBrains Mono", ui-monospace, monospace';
        ctx.fillStyle = '#E2E8F0';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(callout.label, cursorX + 27, pillY + pillH / 2 + 0.5);
        ctx.restore();

        cursorX += pw + pillGap;
      });
    }
    return;
  }

  // Split 2-column layouts (Slide 2 Popup & Slide 5 Options Dashboard)
  const isPopup = spec.layout === 'split-popup';
  const leftX = 64;
  const leftMaxW = isPopup ? 545 : 460;
  const rightAreaX = isPopup ? 660 : 564;
  const rightAreaW = width - rightAreaX - 52;

  drawCwsCanvasBackdrop(ctx, width, height, rightAreaX + rightAreaW * 0.5, height * 0.5);

  // Left Column Copy
  drawMiniEmblemAndEyebrow(ctx, leftX, 88, spec.eyebrow, false);

  ctx.save();
  ctx.fillStyle = '#F8FAFC';
  ctx.font = isPopup
    ? '800 38px "Plus Jakarta Sans", -apple-system, sans-serif'
    : '800 33px "Plus Jakarta Sans", -apple-system, sans-serif';
  const titleLines = wrapTextLines(ctx, spec.headline, leftMaxW);
  let textY = 142;
  const lineH = isPopup ? 46 : 41;
  for (const line of titleLines) {
    ctx.fillText(line, leftX, textY);
    textY += lineH;
  }

  textY += 8;
  ctx.fillStyle = '#94A3B8';
  ctx.font = '500 16.5px "Public Sans", -apple-system, sans-serif';
  const subLines = wrapTextLines(ctx, spec.subtitle, leftMaxW);
  for (const sLine of subLines) {
    ctx.fillText(sLine, leftX, textY);
    textY += 25;
  }
  ctx.restore();

  // Left Column Structured Feature Callout Cards
  let cardY = textY + 26;
  for (const item of spec.callouts) {
    const dotColor =
      item.accent === 'emerald'
        ? '#34D399'
        : item.accent === 'amber'
          ? '#F59E0B'
          : '#EF4444';

    ctx.save();
    ctx.font = '500 14px "Public Sans", -apple-system, sans-serif';
    const detailLines = item.detail ? wrapTextLines(ctx, item.detail, leftMaxW - 44) : [];
    const cardH = 44 + detailLines.length * 20 + (detailLines.length > 0 ? 10 : 0);

    roundedRect(ctx, leftX, cardY, leftMaxW, cardH, 12);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.84)';
    ctx.fill();
    ctx.lineWidth = 1;
    ctx.strokeStyle = 'rgba(51, 65, 85, 0.8)';
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(leftX + 18, cardY + 23, 4.5, 0, Math.PI * 2);
    ctx.fillStyle = dotColor;
    ctx.fill();

    ctx.font = '700 15px "Plus Jakarta Sans", -apple-system, sans-serif';
    ctx.fillStyle = '#F8FAFC';
    ctx.textBaseline = 'middle';
    ctx.fillText(item.label, leftX + 31, cardY + 23.5);

    if (detailLines.length > 0) {
      ctx.font = '400 13.5px "Public Sans", -apple-system, sans-serif';
      ctx.fillStyle = '#94A3B8';
      ctx.textBaseline = 'alphabetic';
      let dy = cardY + 48;
      for (const dLine of detailLines) {
        ctx.fillText(dLine, leftX + 31, dy);
        dy += 19;
      }
    }
    ctx.restore();
    cardY += cardH + 14;
  }

  // Right Column Framed Screenshot
  const maxRightH = 708;
  const fitScale = Math.min(rightAreaW / cropW, maxRightH / cropH);
  const drawW = Math.round(cropW * fitScale);
  const drawH = Math.round(cropH * fitScale);
  const drawX = Math.round(rightAreaX + (rightAreaW - drawW) / 2);
  const drawY = Math.round((height - drawH) / 2);

  ctx.save();
  ctx.shadowColor = 'rgba(2, 6, 23, 0.82)';
  ctx.shadowBlur = 42;
  ctx.shadowOffsetY = 16;
  roundedRect(ctx, drawX, drawY, drawW, drawH, 16);
  ctx.fillStyle = '#0B0F19';
  ctx.fill();
  ctx.restore();

  ctx.save();
  roundedRect(ctx, drawX, drawY, drawW, drawH, 16);
  ctx.clip();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, cropX, cropY, cropW, cropH, drawX, drawY, drawW, drawH);
  ctx.restore();

  ctx.save();
  roundedRect(ctx, drawX, drawY, drawW, drawH, 16);
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.32)';
  ctx.stroke();
  ctx.restore();

  if (showAnnotations && spec.highlights.length > 0) {
    drawHighlightsOverImage(
      ctx,
      spec,
      cropX,
      cropY,
      drawX,
      drawY,
      drawW / cropW,
      drawH / cropH
    );
  }
}

export interface SmallPromoTileRenderOptions {
  /** Multiplier for the native 440×280 promo card (e.g. 1 = CWS 440×280, 6 = 2640×1680 Hi-Res). */
  scale?: number;
  /** When true, expands seamlessly onto a full 16:9 widescreen canvas (default 3840×2160 4K) for YouTube video intros. */
  widescreen16x9?: boolean;
  /** Target pixel width when `widescreen16x9` is true (defaults to 3840). */
  targetWidth?: number;
}

/**
 * Renders the Chrome Web Store Small Promo Tile (440×280 base, or crisp Hi-Res / 4K 16:9 intro) with v1.7+ branding.
 */
export async function renderCwsSmallPromoTileToCanvas(
  canvas: HTMLCanvasElement,
  options: SmallPromoTileRenderOptions = {}
): Promise<void> {
  const { widescreen16x9 = false, targetWidth = 3840 } = options;
  const logicalW = 440;
  const logicalH = 280;

  const scale = widescreen16x9
    ? Math.round((targetWidth * 9) / 16) / logicalH
    : Math.max(1, options.scale ?? 1);

  const width = widescreen16x9 ? targetWidth : Math.round(logicalW * scale);
  const height = widescreen16x9
    ? Math.round((targetWidth * 9) / 16)
    : Math.round(logicalH * scale);

  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  await ensurePromoFontsReady();

  // Draw full-bleed backdrop at native pixel dimensions so 16:9 widescreen has zero seams
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  drawCwsCanvasBackdrop(ctx, width, height, width / 2, (64 / logicalH) * height);
  drawTopRedAccentLine(ctx, width, 2.5 * scale);

  // Extra concentrated crimson bloom behind 45%-progress Cadence emblem badge
  const bloomY = (64 / logicalH) * height;
  const bloomR = 98 * scale;
  const core = ctx.createRadialGradient(width / 2, bloomY, 0, width / 2, bloomY, bloomR);
  core.addColorStop(0, 'rgba(239, 68, 68, 0.42)');
  core.addColorStop(0.55, 'rgba(220, 38, 38, 0.14)');
  core.addColorStop(1, 'rgba(220, 38, 38, 0)');
  ctx.fillStyle = core;
  ctx.fillRect(0, 0, width, height);

  // Render centered foreground card artwork in crisp scaled logical 440×280 coordinate space
  const offsetX = (width - logicalW * scale) / 2;
  ctx.save();
  ctx.setTransform(scale, 0, 0, scale, offsetX, 0);

  const cx = logicalW / 2;

  // Updated 45%-progress Cadence badge emblem centered at top
  const emblemSize = 60;
  drawCadenceProgressBadgeEmblem(ctx, cx - emblemSize / 2, 26, emblemSize, { glow: true });

  // Brand Title -> Full CWS Title -> Italic Uppercase Tagline
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';

  ctx.fillStyle = '#F8FAFC';
  ctx.font = '800 36px "Plus Jakarta Sans", -apple-system, sans-serif';
  ctx.fillText('Cadence', cx, 128);

  ctx.fillStyle = '#E2E8F0';
  ctx.font = '600 13.5px "Public Sans", -apple-system, sans-serif';
  ctx.fillText('YouTube Speed Controller & Autoplay Stop', cx, 153, 408);

  ctx.fillStyle = '#94A3B8';
  ctx.font = 'italic 700 11px "Public Sans", -apple-system, sans-serif';
  if ('letterSpacing' in ctx) {
    (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = '2px';
  }
  ctx.fillText('YOUTUBE AT YOUR SPEED', cx, 180);
  if ('letterSpacing' in ctx) {
    (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = '0px';
  }

  // Bottom Telemetry Pill
  const pillText = 'Channel Speeds  ·  Time Saved  ·  Autoplay Stop';
  ctx.font = '600 11.5px "JetBrains Mono", ui-monospace, monospace';
  const pw = ctx.measureText(pillText).width + 28;
  const ph = 30;
  const px = cx - pw / 2;
  const py = 212;

  roundedRect(ctx, px, py, pw, ph, 8);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
  ctx.fill();
  ctx.lineWidth = 1;
  ctx.strokeStyle = 'rgba(71, 85, 105, 0.78)';
  ctx.stroke();

  ctx.fillStyle = '#34D399';
  ctx.textBaseline = 'middle';
  ctx.fillText(pillText, cx, py + ph / 2 + 0.5);
  ctx.restore();
}

/**
 * Renders the Chrome Web Store Marquee Promo Tile (1400x560, 24-bit RGB compatible) with v1.7+ branding.
 */
export async function renderCwsMarqueePromoTileToCanvas(
  canvas: HTMLCanvasElement,
  showAnnotations: boolean = true
): Promise<void> {
  const width = 1400;
  const height = 560;
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  await ensurePromoFontsReady();
  const img = await loadPromoImage('/assets/aistudio/Zoomed_Channel_Rule_Active_03536fe2.png');

  drawCwsCanvasBackdrop(ctx, width, height, 980, 280);
  drawTopRedAccentLine(ctx, width, 3);

  // Subtle left-side crimson accent behind brand mark
  const leftBloom = ctx.createRadialGradient(112, 134, 0, 112, 134, 230);
  leftBloom.addColorStop(0, 'rgba(239, 68, 68, 0.24)');
  leftBloom.addColorStop(0.55, 'rgba(220, 38, 38, 0.08)');
  leftBloom.addColorStop(1, 'rgba(220, 38, 38, 0)');
  ctx.fillStyle = leftBloom;
  ctx.fillRect(0, 0, 580, height);

  const leftX = 64;
  const leftMaxW = 500;

  // Eyebrow with updated 45%-progress mini emblem
  drawMiniEmblemAndEyebrow(
    ctx,
    leftX,
    68,
    'CHANNEL SPEED MEMORY & SAVED TIME ANALYTICS',
    false
  );

  // Large v1.7+ 45%-Progress Badge + Cadence Title + Italic Uppercase Tagline
  ctx.save();
  const badgeSize = 68;
  const badgeY = 104;
  drawCadenceProgressBadgeEmblem(ctx, leftX, badgeY, badgeSize, { glow: true });

  const lockupX = leftX + badgeSize + 18;
  ctx.fillStyle = '#F8FAFC';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.font = '800 50px "Plus Jakarta Sans", -apple-system, sans-serif';
  ctx.fillText('Cadence', lockupX, badgeY + 42);

  ctx.fillStyle = '#94A3B8';
  ctx.font = 'italic 700 13px "Public Sans", -apple-system, sans-serif';
  if ('letterSpacing' in ctx) {
    (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = '2px';
  }
  ctx.fillText('YOUTUBE AT YOUR SPEED', lockupX + 2, badgeY + 64);
  if ('letterSpacing' in ctx) {
    (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = '0px';
  }
  ctx.restore();

  // Value proposition copy
  ctx.save();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#CBD5E1';
  ctx.font = '500 18.5px "Public Sans", -apple-system, sans-serif';
  const subLines = wrapTextLines(
    ctx,
    'Save playback speeds per channel, track daily & lifetime time saved, and stop Watch Later autoplay.',
    leftMaxW
  );
  let subY = 216;
  for (const line of subLines) {
    ctx.fillText(line, leftX, subY);
    subY += 28;
  }
  ctx.restore();

  // Three feature rows reflecting current feature set
  const features: Array<{ label: string; tag: string; dot: string }> = [
    { label: 'Per-Channel Speed Rules', tag: '0.25× – 4.0×', dot: '#EF4444' },
    { label: 'Saved Time & Daily Analytics', tag: 'Total & Daily', dot: '#34D399' },
    { label: 'Playlist Stop & Shorts Player', tag: 'list=WL Guard', dot: '#F59E0B' },
  ];

  let rowY = 326;
  for (const feat of features) {
    const rowW = leftMaxW;
    const rowH = 44;

    ctx.save();
    roundedRect(ctx, leftX, rowY, rowW, rowH, 10);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
    ctx.fill();
    ctx.lineWidth = 1;
    ctx.strokeStyle = 'rgba(51, 65, 85, 0.85)';
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(leftX + 18, rowY + rowH / 2, 4.5, 0, Math.PI * 2);
    ctx.fillStyle = feat.dot;
    ctx.fill();

    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.font = '600 14.5px "Public Sans", -apple-system, sans-serif';
    ctx.fillStyle = '#F1F5F9';
    ctx.fillText(feat.label, leftX + 34, rowY + rowH / 2 + 0.5);

    ctx.textAlign = 'right';
    ctx.font = '600 12.5px "JetBrains Mono", ui-monospace, monospace';
    ctx.fillStyle = '#94A3B8';
    ctx.fillText(feat.tag, leftX + rowW - 16, rowY + rowH / 2 + 0.5);
    ctx.restore();

    rowY += rowH + 12;
  }

  // Right Hero Product Showcase (Zoomed Watch Deck Screenshot)
  const cropX = 0;
  const cropY = 0;
  const cropW = img.naturalWidth || img.width;
  const cropH = img.naturalHeight || img.height;

  const rightAreaX = 612;
  const rightAreaW = width - rightAreaX - 52;
  const maxRightH = 456;
  const fitScale = Math.min(rightAreaW / cropW, maxRightH / cropH);
  const drawW = Math.round(cropW * fitScale);
  const drawH = Math.round(cropH * fitScale);
  const drawX = Math.round(rightAreaX + (rightAreaW - drawW) / 2);
  const drawY = Math.round((height - drawH) / 2);

  ctx.save();
  ctx.shadowColor = 'rgba(2, 6, 23, 0.85)';
  ctx.shadowBlur = 42;
  ctx.shadowOffsetY = 16;
  roundedRect(ctx, drawX, drawY, drawW, drawH, 16);
  ctx.fillStyle = '#0B0F19';
  ctx.fill();
  ctx.restore();

  ctx.save();
  roundedRect(ctx, drawX, drawY, drawW, drawH, 16);
  ctx.clip();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, cropX, cropY, cropW, cropH, drawX, drawY, drawW, drawH);
  ctx.restore();

  ctx.save();
  roundedRect(ctx, drawX, drawY, drawW, drawH, 16);
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.34)';
  ctx.stroke();
  ctx.restore();

  if (showAnnotations) {
    const marqueeSpec = CWS_SLIDE_SPECS[0];
    drawHighlightsOverImage(
      ctx,
      marqueeSpec,
      cropX,
      cropY,
      drawX,
      drawY,
      drawW / cropW,
      drawH / cropH
    );
  }
}

/**
 * Renders the standalone v1.7+ 45%-progress Cadence Store / Toolbar Icon to a canvas.
 * Use `opaqueObsidianBg = true` before encoding 24-bit RGB CWS Store Icons, or `false` for transparent-corner RGBA icons.
 */
export function renderCadenceIconToCanvas(
  canvas: HTMLCanvasElement,
  size: number,
  opaqueObsidianBg: boolean = false
): void {
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.clearRect(0, 0, size, size);
  if (opaqueObsidianBg) {
    ctx.fillStyle = '#050811';
    ctx.fillRect(0, 0, size, size);
  }

  const pad = opaqueObsidianBg ? Math.round(size * 0.08) : 0;
  const badgeSize = size - pad * 2;
  drawCadenceProgressBadgeEmblem(ctx, pad, pad, badgeSize, {
    glow: opaqueObsidianBg && size >= 64,
    borderStroke: 'rgba(255, 255, 255, 0.22)',
  });
}

export function buildCadenceIconSvgString(size: number = 1024): string {
  const radius = +(size * 0.22).toFixed(2);
  const strokeW = +(size * 0.042).toFixed(2);
  const halfStroke = +(strokeW / 2).toFixed(2);
  const boxDim = +(size - strokeW).toFixed(2);
  const boxR = +(radius - halfStroke).toFixed(2);

  const triLeft = +(size * 0.355).toFixed(2);
  const triTop = +(size * 0.205).toFixed(2);
  const triBottom = +(size * 0.615).toFixed(2);
  const triTipX = +(size * 0.715).toFixed(2);
  const triMidY = +(size * 0.41).toFixed(2);

  const trackX = +(size * 0.175).toFixed(2);
  const trackY = +(size * 0.71).toFixed(2);
  const trackW = +(size * 0.65).toFixed(2);
  const trackH = +(size * 0.12).toFixed(2);
  const trackR = +(trackH / 2).toFixed(2);
  const fillRight = +(trackX + trackW * 0.45).toFixed(2);
  const capEnd = +(trackX + trackR).toFixed(2);
  const trackBottom = +(trackY + trackH).toFixed(2);

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" fill="none">`,
    `  <rect x="${halfStroke}" y="${halfStroke}" width="${boxDim}" height="${boxDim}" rx="${boxR}" ry="${boxR}" fill="#0F172A" stroke="rgba(255,255,255,0.22)" stroke-width="${strokeW}" />`,
    `  <polygon points="${triLeft},${triTop} ${triTipX},${triMidY} ${triLeft},${triBottom}" fill="#EF4444" />`,
    `  <rect x="${trackX}" y="${trackY}" width="${trackW}" height="${trackH}" rx="${trackR}" fill="#F8FAFC" />`,
    `  <path d="M ${capEnd} ${trackY} H ${fillRight} V ${trackBottom} H ${capEnd} A ${trackR} ${trackR} 0 0 1 ${capEnd} ${trackY} Z" fill="#DC2626" />`,
    `</svg>`,
    '',
  ].join('\n');
}

function canvasToRgbaPngBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error('Failed to encode RGBA icon PNG'));
      },
      'image/png'
    );
  });
}

export async function exportCadenceIconsPackZip(): Promise<Blob> {
  const zip = new JSZip();
  const canvas = document.createElement('canvas');

  for (const size of [16, 32, 48, 128, 1024]) {
    renderCadenceIconToCanvas(canvas, size, false);
    const pngBlob = await canvasToRgbaPngBlob(canvas);
    const name = size === 1024 ? 'cadence-emblem-1024.png' : `icon${size}.png`;
    zip.file(name, pngBlob);
  }

  renderCadenceIconToCanvas(canvas, 128, true);
  const cwsStoreIcon24 = await encodeCanvasTo24BitPngBlob(canvas);
  zip.file('cadence-cws-store-icon-128x128-rgb24.png', cwsStoreIcon24);

  zip.file('cadence-emblem.svg', buildCadenceIconSvgString(1024));

  return zip.generateAsync({
    type: 'blob',
    compression: 'DEFLATE',
    compressionOptions: { level: 9 },
  });
}

export async function exportAllCwsStoreAssetsZip(
  showAnnotations: boolean
): Promise<Blob> {
  const zip = new JSZip();
  const canvas = document.createElement('canvas');

  for (const spec of CWS_SLIDE_SPECS) {
    await renderCwsSlideToCanvas(canvas, spec, showAnnotations);
    const png24Blob = await encodeCanvasTo24BitPngBlob(canvas);
    zip.file(spec.filename, png24Blob);
  }

  await renderCwsSmallPromoTileToCanvas(canvas);
  const tileBlob = await encodeCanvasTo24BitPngBlob(canvas);
  zip.file('06-cadence-small-promo-tile-440x280.png', tileBlob);

  await renderCwsMarqueePromoTileToCanvas(canvas, showAnnotations);
  const marqueeBlob = await encodeCanvasTo24BitPngBlob(canvas);
  zip.file('07-cadence-marquee-promo-tile-1400x560.png', marqueeBlob);

  renderCadenceIconToCanvas(canvas, 128, true);
  const storeIcon24Blob = await encodeCanvasTo24BitPngBlob(canvas);
  zip.file('08-cadence-store-icon-128x128.png', storeIcon24Blob);

  return zip.generateAsync({
    type: 'blob',
    compression: 'DEFLATE',
    compressionOptions: { level: 6 },
  });
}
