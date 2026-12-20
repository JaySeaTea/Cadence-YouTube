import JSZip from 'jszip';
import {
  CategoryPreset,
  ChannelRule,
  ExtensionSettings,
} from '../types/extension';
import {
  DEFAULT_PRESETS,
  DEFAULT_SETTINGS,
  EXTENSION_VERSION,
  RELEASE_NOTES,
} from '../data/sampleDefaults';
import {
  BACKGROUND_JS_TEMPLATE,
  CONTENT_CSS,
  CONTENT_JS_TEMPLATE,
  OPTIONS_HTML,
  OPTIONS_JS_TEMPLATE,
  PAGE_BRIDGE_JS,
  POPUP_HTML,
  POPUP_JS_TEMPLATE,
} from './generated/bundles';

export interface GeneratedExtensionFile {
  path: string;
  language: 'json' | 'javascript' | 'html' | 'css';
  description: string;
  content: string;
}

export type ExtensionTarget = 'chrome' | 'firefox';

export function getCwsZipFilename(version: string = EXTENSION_VERSION): string {
  return `CWS - v${version}.zip`;
}

export function getFirefoxZipFilename(version: string = EXTENSION_VERSION): string {
  return `Firefox - v${version}.zip`;
}

function hydrateTemplate(template: string, replacements: Record<string, string>): string {
  let out = template;
  for (const [token, value] of Object.entries(replacements)) {
    out = out.split(token).join(value);
  }
  return out;
}

export function buildExtensionFiles(
  settings: ExtensionSettings,
  presets: CategoryPreset[],
  rules: ChannelRule[],
  target: ExtensionTarget = 'chrome'
): GeneratedExtensionFile[] {
  const manifestBase = {
    manifest_version: 3,
    name: 'Cadence — YouTube Speed Controller & Autoplay Stop',
    short_name: 'Cadence',
    version: EXTENSION_VERSION,
    description:
      'Automatically save YouTube playback speeds per channel, stop playlist autoplay, and watch Shorts in the standard video player.',
    permissions: ['storage', 'scripting'],
    host_permissions: ['*://*.youtube.com/*'],
    action: {
      default_popup: 'popup.html',
      default_title: 'Cadence - YouTube at your speed',
      default_icon: {
        '16': 'icons/icon16.png',
        '32': 'icons/icon32.png',
        '48': 'icons/icon48.png',
        '128': 'icons/icon128.png',
      },
    },
    icons: {
      '16': 'icons/icon16.png',
      '32': 'icons/icon32.png',
      '48': 'icons/icon48.png',
      '128': 'icons/icon128.png',
    },
    content_scripts: [
      {
        matches: ['*://*.youtube.com/*'],
        js: ['page-bridge.js'],
        world: 'MAIN',
        run_at: 'document_start',
      },
      {
        matches: ['*://*.youtube.com/*'],
        js: ['content.js'],
        css: ['content.css'],
        run_at: 'document_start',
      },
    ],
  };

  const manifestObj =
    target === 'firefox'
      ? {
          ...manifestBase,
          name: 'Cadence — YouTube Speed & Autoplay Control',
          background: {
            scripts: ['background.js'],
          },
          options_ui: {
            page: 'options.html',
            open_in_tab: true,
          },
          browser_specific_settings: {
            gecko: {
              id: 'cadence-youtube@jayseatea.github.io',
              strict_min_version: '128.0',
              data_collection_permissions: {
                required: ['none'],
              },
            },
          },
        }
      : {
          ...manifestBase,
          minimum_chrome_version: '111',
          background: {
            service_worker: 'background.js',
          },
          options_page: 'options.html',
        };

  const manifestJson = JSON.stringify(manifestObj, null, 2);

  const initialSeed = JSON.stringify(
    {
      settings,
      presets,
      rules,
    },
    null,
    2
  );
  const releaseNotesJson = JSON.stringify(RELEASE_NOTES);
  const defaultPresetsJson = JSON.stringify(DEFAULT_PRESETS, null, 2);
  const extVersionJson = JSON.stringify(EXTENSION_VERSION);

  const backgroundJs = hydrateTemplate(BACKGROUND_JS_TEMPLATE, {
    __CADENCE_TOKEN_INITIAL_STATE__: initialSeed,
    __CADENCE_TOKEN_RELEASE_NOTES__: releaseNotesJson,
    __CADENCE_TOKEN_EXT_VERSION__: extVersionJson,
  });

  const contentJs = hydrateTemplate(CONTENT_JS_TEMPLATE, {
    __CADENCE_TOKEN_INITIAL_SETTINGS__: JSON.stringify(settings),
    __CADENCE_TOKEN_INITIAL_PRESETS__: JSON.stringify(presets),
    __CADENCE_TOKEN_INITIAL_RULES__: JSON.stringify(rules),
    __CADENCE_TOKEN_RELEASE_NOTES__: releaseNotesJson,
    __CADENCE_TOKEN_EXT_VERSION__: extVersionJson,
  });

  const popupJs = hydrateTemplate(POPUP_JS_TEMPLATE, {
    __CADENCE_TOKEN_RELEASE_NOTES__: releaseNotesJson,
  });

  const optionsJs = hydrateTemplate(OPTIONS_JS_TEMPLATE, {
    __CADENCE_TOKEN_DEFAULT_PRESETS__: defaultPresetsJson,
    __CADENCE_TOKEN_RELEASE_NOTES__: releaseNotesJson,
    __CADENCE_TOKEN_EXT_VERSION__: extVersionJson,
  });

  return [
    {
      path: 'manifest.json',
      language: 'json',
      description:
        target === 'firefox'
          ? `Firefox Manifest V3 (v${EXTENSION_VERSION}) with background event scripts, Gecko ID cadence-youtube@jayseatea.github.io (128.0+), and zero data collection declaration.`
          : `Manifest V3 (v${EXTENSION_VERSION}) with minimal storage + scripting permissions, minimum_chrome_version 111, and YouTube host access.`,
      content: manifestJson,
    },
    {
      path: 'page-bridge.js',
      language: 'javascript',
      description:
        'MAIN-world bridge with 10/30/60s transport seek, reversible Shorts link rewriter & history-safe redirect, Live DVR catch-up, and ad-lock guardrails.',
      content: PAGE_BRIDGE_JS,
    },
    {
      path: 'content.js',
      language: 'javascript',
      description:
        'Isolated content script mounting the collapsible below-video Watch Bar above #title, one-time update banner, clickable global saved-time analytics link, and 1-click Rule slot.',
      content: contentJs,
    },
    {
      path: 'content.css',
      language: 'css',
      description:
        'Adaptive light/dark styles for the compact collapsible ~95px below-video Watch Bar above #title, update banner, Style B seek capsules, and subtle rose active rims.',
      content: CONTENT_CSS,
    },
    {
      path: 'background.js',
      language: 'javascript',
      description:
        'Service worker handling schema migration, update notice initialization, Options panel deep-linking, badge updates, and zero-refresh YouTube tab attachment.',
      content: backgroundJs,
    },
    {
      path: 'popup.html',
      language: 'html',
      description:
        'Native dark-mode toolbar popup with NEW header indicator, dismissible What’s New card, semantic Now Playing card, 4 playback/Theater Mode controls, and analytics footer.',
      content: POPUP_HTML,
    },
    {
      path: 'popup.js',
      language: 'javascript',
      description:
        'Popup controller syncing toggles, Default Theater Mode, and synchronized What’s New dismissal, enforcing ad/live guardrails, saving channel rules, and deep-linking to Panel 02.',
      content: popupJs,
    },
    {
      path: 'options.html',
      language: 'html',
      description:
        'Full-tab dark-mode Options page with simplified header, floating confirmation toast, Panel 02 lifetime analytics, 3-column category profiles, and bottom Import/Backup/Reset bar.',
      content: OPTIONS_HTML,
    },
    {
      path: 'options.js',
      language: 'javascript',
      description:
        'Options page controller supporting collapsible panels, Panel 02 deep-linking & historical charts, Unlisted Channel Default speed, JSON backup/import, and non-destructive settings reset.',
      content: optionsJs,
    },
  ];
}

async function renderExtensionIconBlob(size: number): Promise<Blob> {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return new Blob([], { type: 'image/png' });
  }

  const radius = Math.round(size * 0.22);
  ctx.fillStyle = '#0F172A';
  ctx.beginPath();
  ctx.moveTo(radius, 0);
  ctx.lineTo(size - radius, 0);
  ctx.quadraticCurveTo(size, 0, size, radius);
  ctx.lineTo(size, size - radius);
  ctx.quadraticCurveTo(size, size, size - radius, size);
  ctx.lineTo(radius, size);
  ctx.quadraticCurveTo(0, size, 0, size - radius);
  ctx.lineTo(0, radius);
  ctx.quadraticCurveTo(0, 0, radius, 0);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#EF4444';
  const left = size * 0.355;
  const top = size * 0.205;
  const bottom = size * 0.615;
  const tipX = size * 0.715;
  ctx.beginPath();
  ctx.moveTo(left, top);
  ctx.lineTo(tipX, size * 0.41);
  ctx.lineTo(left, bottom);
  ctx.closePath();
  ctx.fill();

  const trackX = size * 0.175;
  const trackY = size * 0.71;
  const trackW = size * 0.65;
  const trackH = Math.max(2, size * 0.12);
  const trackR = trackH / 2;
  const fillW = trackW * 0.45;

  const drawPill = (x: number, y: number, w: number, h: number, r: number) => {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.arc(x + w - r, y + r, r, -Math.PI / 2, Math.PI / 2);
    ctx.lineTo(x + r, y + h);
    ctx.arc(x + r, y + r, r, Math.PI / 2, (Math.PI * 3) / 2);
    ctx.closePath();
  };

  ctx.save();
  drawPill(trackX, trackY, trackW, trackH, trackR);
  ctx.fillStyle = '#F8FAFC';
  ctx.fill();
  ctx.clip();
  ctx.fillStyle = '#DC2626';
  ctx.fillRect(trackX, trackY, fillW, trackH);
  ctx.restore();

  return new Promise((resolve) => {
    canvas.toBlob((blob) => {
      resolve(blob || new Blob([], { type: 'image/png' }));
    }, 'image/png');
  });
}

async function triggerZipDownload(
  settings: ExtensionSettings,
  presets: CategoryPreset[],
  rules: ChannelRule[],
  filename: string
): Promise<void> {
  const zip = new JSZip();
  const files = buildExtensionFiles(settings, presets, rules);

  for (const file of files) {
    zip.file(file.path, file.content);
  }

  const iconSizes = [16, 32, 48, 128];
  for (const sz of iconSizes) {
    const iconBlob = await renderExtensionIconBlob(sz);
    zip.file(`icons/icon${sz}.png`, iconBlob);
  }

  const archiveBlob = await zip.generateAsync({
    type: 'blob',
    compression: 'DEFLATE',
    compressionOptions: { level: 9 },
  });
  const downloadUrl = URL.createObjectURL(archiveBlob);
  const anchor = document.createElement('a');
  anchor.href = downloadUrl;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(downloadUrl), 2000);
}

export async function downloadExtensionZip(
  settings: ExtensionSettings,
  presets: CategoryPreset[],
  rules: ChannelRule[]
): Promise<void> {
  return triggerZipDownload(
    settings,
    presets,
    rules,
    'cadence-youtube-extension.zip'
  );
}

export async function downloadCwsExtensionZip(): Promise<void> {
  return triggerZipDownload(DEFAULT_SETTINGS, DEFAULT_PRESETS, [], getCwsZipFilename());
}
