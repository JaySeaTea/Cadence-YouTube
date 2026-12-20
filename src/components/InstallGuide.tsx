import React, { useState } from 'react';
import { Check, Copy, Download, ExternalLink } from 'lucide-react';
import { EXTENSION_VERSION } from '../data/initialData';
import { PromoFrameStudio } from './PromoFrameStudio';

interface InstallGuideProps {
  ruleCount: number;
  onDownloadZip: () => void;
  onDownloadCwsZip: () => void;
  onNavigateToRules: () => void;
}

export const InstallGuide: React.FC<InstallGuideProps> = ({
  ruleCount,
  onDownloadZip,
  onDownloadCwsZip,
  onNavigateToRules,
}) => {
  const [copiedUrl, setCopiedUrl] = useState(false);

  const copyExtensionsUrl = async () => {
    try {
      await navigator.clipboard.writeText('chrome://extensions');
      setCopiedUrl(true);
      window.setTimeout(() => setCopiedUrl(false), 1800);
    } catch {
      // Ignore clipboard error
    }
  };

  return (
    <div className="space-y-10">
      <div className="pb-6 border-b border-slate-800/90">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-100 [text-wrap:balance]">
          Load Unpacked or Export Chrome Web Store Package
        </h1>
        <p className="mt-2 max-w-2xl text-[15px] leading-relaxed text-slate-400">
          Install Cadence{' '}
          <span className="font-mono tabular-nums text-slate-200">v{EXTENSION_VERSION}</span> using
          Chrome’s unpacked extension loader, or export{' '}
          <code className="font-mono text-xs text-slate-200 bg-slate-800/80 px-1.5 py-0.5 rounded">
            CWS - v{EXTENSION_VERSION}.zip
          </code>{' '}
          with root-level{' '}
          <code className="font-mono text-xs text-slate-200 bg-slate-800/80 px-1.5 py-0.5 rounded">
            manifest.json
          </code>
          , minimal permissions (
          <code className="font-mono text-xs text-slate-200 bg-slate-800/80 px-1.5 py-0.5 rounded">
            storage
          </code>
          ,{' '}
          <code className="font-mono text-xs text-slate-200 bg-slate-800/80 px-1.5 py-0.5 rounded">
            scripting
          </code>
          ), and zero pre-seeded sample rules ready for the Chrome Web Store Developer Dashboard.
        </p>
      </div>

      {/* Live on Chrome Web Store Banner */}
      <div className="bg-gradient-to-r from-blue-950/60 via-indigo-950/40 to-slate-900 border border-blue-500/40 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-lg shadow-blue-950/30">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span className="text-[11px] font-semibold uppercase tracking-wider text-blue-300">Live on Chrome Web Store</span>
          </div>
          <h2 className="text-base font-bold text-slate-100">
            Cadence is officially live in Google’s store!
          </h2>
          <p className="text-sm text-slate-300/90 leading-relaxed max-w-xl">
            Users can now install Cadence directly from the Chrome Web Store for instant 1-click setup, security verification, and automatic updates.
          </p>
        </div>
        <a
          href="https://chromewebstore.google.com/detail/cadence-%E2%80%94-youtube-speed-c/flocdmlnhefmnkigiihbiloloinpfffe"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-bold text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors whitespace-nowrap shrink-0 self-start sm:self-center cursor-pointer shadow-md shadow-blue-900/40"
        >
          <ExternalLink className="w-3.5 h-3.5" />
          <span>View on Chrome Web Store</span>
        </a>
      </div>

      {/* Standalone /extension & CWS - v{EXTENSION_VERSION}.zip Export */}
      <div className="bg-[#111827] border border-slate-800/90 rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1 max-w-2xl">
          <h2 className="text-base font-bold text-slate-100">
            Chrome Web Store Ready: /extension &amp; CWS - v{EXTENSION_VERSION}.zip
          </h2>
          <p className="text-sm text-slate-400 leading-relaxed">
            Both{' '}
            <code className="font-mono text-xs text-slate-200 bg-slate-800/80 px-1.5 py-0.5 rounded">
              /extension
            </code>{' '}
            and{' '}
            <code className="font-mono text-xs text-slate-200 bg-slate-800/80 px-1.5 py-0.5 rounded">
              CWS - v{EXTENSION_VERSION}.zip
            </code>{' '}
            start cleanly with <strong className="text-slate-200">0 sample channel rules</strong>,{' '}
            <code className="font-mono text-xs text-slate-200 bg-slate-800/80 px-1.5 py-0.5 rounded">
              minimum_chrome_version: 111
            </code>
            , and zero browsing-history permission prompts. Use{' '}
            <strong className="text-slate-200">Import JSON</strong> /{' '}
            <strong className="text-slate-200">Backup JSON</strong> on the Chrome Options page to
            manage your personal subscriptions locally.
          </p>
        </div>
        <button
          type="button"
          onClick={onDownloadCwsZip}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-red-600 hover:bg-red-500 rounded-lg transition-colors whitespace-nowrap shrink-0 self-start sm:self-center cursor-pointer tabular-nums"
        >
          <Download className="w-3.5 h-3.5" />
          Download CWS - v{EXTENSION_VERSION}.zip
        </button>
      </div>

      {/* Promo Video & 4K Brand Emblem Assets */}
      <div className="bg-[#111827] border border-slate-800/90 rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
        <div className="flex items-start sm:items-center gap-4 max-w-2xl">
          <img
            src="/assets/cadence-emblem.svg"
            alt="Cadence Emblem"
            className="w-12 h-12 shrink-0 rounded-[11px] ring-1 ring-slate-700/80 shadow-md"
          />
          <div className="space-y-1">
            <h2 className="text-base font-bold text-slate-100">
              4K Promo Video &amp; Store Brand Emblem Assets
            </h2>
            <p className="text-sm text-slate-400 leading-relaxed">
              Razor-sharp vector{' '}
              <code className="font-mono text-xs text-slate-200 bg-slate-800/80 px-1.5 py-0.5 rounded">
                .svg
              </code>{' '}
              and{' '}
              <code className="font-mono text-xs text-slate-200 bg-slate-800/80 px-1.5 py-0.5 rounded">
                1024×1024
              </code>{' '}
              transparent PNG rendered directly from the Cadence icon generator for title cards,
              overlays, and Chrome Web Store promotional graphics.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 shrink-0 self-start sm:self-center">
          <a
            href="/assets/cadence-emblem.svg"
            download="cadence-emblem.svg"
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-slate-200 border border-slate-700 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            Download .SVG
          </a>
          <a
            href="/assets/cadence-emblem-1024.png"
            download="cadence-emblem-1024.png"
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-lg transition-colors whitespace-nowrap shrink-0 tabular-nums"
          >
            <Download className="w-3.5 h-3.5" />
            Download 1024×1024 .PNG
          </a>
        </div>
      </div>

      {/* Static 4K Intro / Outro Promo Frames & Transparent Scene Overlays */}
      <PromoFrameStudio />

      {/* 4-Step Installation Sequence */}
      <div className="bg-[#111827] border border-slate-800/90 rounded-xl divide-y divide-slate-800">
        <div className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1 max-w-xl">
            <h2 className="text-base font-bold text-slate-100">
              01. Use /extension From Git or Export a Custom .zip
            </h2>
            <p className="text-sm text-slate-400 leading-relaxed">
              Either clone the repository and use its{' '}
              <code className="font-mono text-xs text-slate-200 bg-slate-800/80 px-1.5 py-0.5 rounded">
                /extension
              </code>{' '}
              directory directly, or download{' '}
              <code className="font-mono text-xs text-slate-200 bg-slate-800/80 px-1.5 py-0.5 rounded">
                cadence-youtube-extension.zip
              </code>{' '}
              and unzip it into a permanent folder (with your {ruleCount} currently active{' '}
              {ruleCount === 1 ? 'rule' : 'rules'} preloaded).
            </p>
          </div>
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onNavigateToRules}
              className="px-3.5 py-2 text-xs font-semibold text-slate-200 border border-slate-700 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Edit Channels First
            </button>
            <button
              type="button"
              onClick={onDownloadZip}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-red-600 hover:bg-red-500 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Download .zip
            </button>
          </div>
        </div>

        <div className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1 max-w-xl">
            <h2 className="text-base font-bold text-slate-100">
              02. Open Chrome Extensions &amp; Enable Developer Mode
            </h2>
            <p className="text-sm text-slate-400 leading-relaxed">
              Paste{' '}
              <code className="font-mono text-xs text-slate-200 bg-slate-800/80 px-1.5 py-0.5 rounded">
                chrome://extensions
              </code>{' '}
              into a new Chrome tab’s address bar, then toggle on{' '}
              <strong className="text-slate-200">Developer mode</strong> in the top-right corner
              of the page.
            </p>
          </div>
          <button
            type="button"
            onClick={copyExtensionsUrl}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-mono font-semibold text-slate-200 bg-slate-800 hover:bg-slate-700 rounded-lg transition-colors whitespace-nowrap shrink-0 self-start sm:self-center cursor-pointer"
          >
            {copiedUrl ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-400" />
                Copied URL
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                Copy chrome://extensions
              </>
            )}
          </button>
        </div>

        <div className="p-6 space-y-1">
          <h2 className="text-base font-bold text-slate-100">
            03. Click “Load Unpacked” &amp; Select the Unzipped Folder
          </h2>
          <p className="text-sm text-slate-400 leading-relaxed max-w-2xl">
            Click the <strong className="text-slate-200">Load unpacked</strong> button in the
            top-left toolbar and choose the unzipped folder containing{' '}
            <code className="font-mono text-xs text-slate-200 bg-slate-800/80 px-1.5 py-0.5 rounded">
              manifest.json
            </code>
            . Pin the Cadence icon in Chrome’s puzzle-piece extensions menu for quick toolbar
            access.
          </p>
        </div>

        <div className="p-6 space-y-1">
          <h2 className="text-base font-bold text-slate-100">
            04. Open Any YouTube Watch Page, Short, or Playlist
          </h2>
          <p className="text-sm text-slate-400 leading-relaxed max-w-2xl">
            Cadence automatically attaches to open YouTube tabs via{' '}
            <code className="font-mono text-xs text-slate-200 bg-slate-800/80 px-1.5 py-0.5 rounded">
              chrome.scripting
            </code>
            , converts YouTube{' '}
            <code className="font-mono text-xs text-slate-200 bg-slate-800/80 px-1.5 py-0.5 rounded">
              /shorts/
            </code>{' '}
            links and URLs to the standard{' '}
            <code className="font-mono text-xs text-slate-200 bg-slate-800/80 px-1.5 py-0.5 rounded">
              /watch
            </code>{' '}
            player, locks in saved channel speeds, mounts the collapsible speed, skip &amp;
            rule toolbar directly above the video title, and stops playback cleanly when any video
            finishes—even inside Watch Later (
            <code className="font-mono text-xs text-slate-200 bg-slate-800/80 px-1.5 py-0.5 rounded">
              list=WL
            </code>
            ) or saved creator playlists.
          </p>
        </div>
      </div>

      {/* Technical Architecture Summary */}
      <div className="bg-[#111827] border border-slate-800/90 rounded-xl p-6">
        <h2 className="text-base font-bold text-slate-100 pb-4 border-b border-slate-800">
          How Cadence Solves YouTube’s Tricky Edge Cases
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-5 text-sm text-slate-400 leading-relaxed">
          <div className="space-y-1.5">
            <h3 className="font-semibold text-slate-100">
              Collapsible Below-Video Watch Bar, 10s/30s/60s Seek &amp; 1-Click Channel Rules
            </h3>
            <p>
              Cadence mounts its collapsible below-video Watch Bar full-width inside{' '}
              <code className="font-mono text-xs text-slate-200 bg-slate-800/80 px-1.5 py-0.5 rounded">
                #above-the-fold
              </code>{' '}
              directly above{' '}
              <code className="font-mono text-xs text-slate-200 bg-slate-800/80 px-1.5 py-0.5 rounded">
                #title
              </code>{' '}
              so YouTube’s Subscribe, Like, and Share controls are never squeezed—even in narrow
              split-screen windows. Includes 10s/30s/60s Replay &amp; Skip capsules, clickable saved
              time analytics, and a 1-click Channel Rule slot.
            </p>
          </div>
          <div className="space-y-1.5">
            <h3 className="font-semibold text-slate-100">
              Shorts-to-Watch Conversion &amp; Playlist Hard-Stop
            </h3>
            <p>
              Rewrites{' '}
              <code className="font-mono text-xs text-slate-200 bg-slate-800/80 px-1.5 py-0.5 rounded">
                /shorts/&lt;id&gt;
              </code>{' '}
              feed links and redirects Shorts routes with history-safe{' '}
              <code className="font-mono text-xs text-slate-200 bg-slate-800/80 px-1.5 py-0.5 rounded">
                location.replace
              </code>{' '}
              so Back navigation never loops, while disarming{' '}
              <code className="font-mono text-xs text-slate-200 bg-slate-800/80 px-1.5 py-0.5 rounded">
                yt-playlist-manager
              </code>{' '}
              auto-advance inside Watch Later and saved creator playlists.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
