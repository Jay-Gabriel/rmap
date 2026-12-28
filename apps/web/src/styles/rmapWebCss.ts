export function injectRmapGlobalStyles() {
  if (typeof document === 'undefined') return;

  if (!document.getElementById('rmap-google-fonts')) {
    const link = document.createElement('link');
    link.id = 'rmap-google-fonts';
    link.rel = 'stylesheet';
    link.href =
      'https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@400;500;600;700&display=swap';
    document.head.appendChild(link);
  }

  if (!document.getElementById('maplibre-gl-css')) {
    const mlCss = document.createElement('link');
    mlCss.id = 'maplibre-gl-css';
    mlCss.rel = 'stylesheet';
    mlCss.href = 'https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.css';
    document.head.appendChild(mlCss);
  }

  if (!document.getElementById('rmap-design-system-css')) {
    const style = document.createElement('style');
    style.id = 'rmap-design-system-css';
    style.textContent = `
      :root {
        --background: #FBF8F3;
        --surface: #FFFFFF;
        --surface-muted: #F3EEE7;
        --surface-hover: #F5EFE7;
        --surface-selected: #FDECE7;
        --primary: #F25433;
        --primary-hover: #DE4323;
        --primary-soft: #FFF0EC;
        --text-primary: #161615;
        --text-secondary: #575550;
        --text-muted: #7C7973;
        --border: rgba(22, 22, 21, 0.08);
        --border-strong: rgba(22, 22, 21, 0.14);
        --accent-yellow: #FFCA28;
        --map-land: #FFE5CA;
        --map-water: #83CDE9;
        --map-park: #BFD994;
        --map-road: #FFFCF5;
        --shadow-soft: 0 2px 10px rgba(22, 22, 21, 0.08);
        --shadow-float: 0 8px 24px -6px rgba(22, 22, 21, 0.12), 0 2px 6px rgba(22, 22, 21, 0.04);
      }

      html, body, #root {
        height: 100%;
        margin: 0;
        background: var(--background);
        color: var(--text-primary);
        font-family: 'Be Vietnam Pro', system-ui, -apple-system, sans-serif;
        -webkit-font-smoothing: antialiased;
      }

      .rmap-num { font-variant-numeric: tabular-nums; }

      * { box-sizing: border-box; }

      .rmap-scroll {
        scrollbar-width: none;
        -ms-overflow-style: none;
      }
      .rmap-scroll::-webkit-scrollbar { display: none; }

      .rmap-search-input:focus { outline: none; }
      .rmap-search-wrap:focus-within {
        background: #FFFFFF !important;
        box-shadow: inset 0 0 0 1px rgba(242, 84, 51, 0.45), 0 0 0 3px rgba(242, 84, 51, 0.1) !important;
      }

      .rmap-btn-primary {
        border: 1px solid transparent;
        background:
          linear-gradient(#F25433, #E24626) padding-box,
          linear-gradient(#D94323 40%, #BA3216) border-box;
        color: #FFFFFF;
        box-shadow:
          inset 0 1px 0 rgba(255, 255, 255, 0.24),
          0 1px 1px rgba(22, 22, 21, 0.08),
          0 2px 6px -2px rgba(226, 70, 38, 0.28);
        transition: box-shadow 150ms ease, transform 100ms ease, filter 150ms ease;
      }
      .rmap-btn-primary:hover { filter: brightness(1.03); }
      .rmap-btn-primary:active {
        transform: translateY(0.5px);
        box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.14);
      }
      .rmap-btn-primary:focus-visible { outline: 2px solid #161615; outline-offset: 2px; }

      .rmap-btn-surface {
        border: 1px solid transparent;
        background:
          linear-gradient(#FFFFFF, #FAF9F6) padding-box,
          linear-gradient(rgba(22, 22, 21, 0.1) 40%, rgba(22, 22, 21, 0.16)) border-box;
        color: #363532;
        box-shadow:
          inset 0 1px 0 #FFFFFF,
          0 1px 1px rgba(22, 22, 21, 0.03),
          0 2px 5px -2px rgba(22, 22, 21, 0.05);
        transition: color 150ms ease, box-shadow 150ms ease, transform 100ms ease;
      }
      .rmap-btn-surface:hover {
        background:
          linear-gradient(#FFFFFF, #F8F6F2) padding-box,
          linear-gradient(rgba(22, 22, 21, 0.14) 40%, rgba(22, 22, 21, 0.22)) border-box;
        color: #161615;
      }
      .rmap-btn-surface:active {
        transform: translateY(0.5px);
        box-shadow: inset 0 1px 0 #FFFFFF;
      }
      .rmap-btn-surface:focus-visible { outline: 2px solid #161615; outline-offset: 2px; }

      .rmap-save-burst {
        animation: rmap-save-pop 420ms cubic-bezier(0.3, 1.5, 0.4, 1) both;
      }
      @keyframes rmap-save-pop {
        0% { transform: scale(0.76); }
        55% { transform: scale(1.22); }
        100% { transform: scale(1); }
      }

      .rmap-place-row {
        transition: background-color 180ms ease;
      }
      .rmap-place-row:hover {
        background-color: var(--surface-hover);
      }
      .rmap-place-row.is-selected {
        background-color: var(--surface-selected);
      }

      .rmap-cat-btn {
        transition: background-color 200ms ease, color 200ms ease, transform 180ms ease;
      }
      .rmap-cat-btn:hover { transform: translateY(-1px); }

      .rmap-pin-container {
        position: relative;
        display: flex;
        flex-direction: column;
        align-items: center;
        cursor: pointer;
        user-select: none;
      }
      .rmap-pin-body {
        position: relative;
        width: 48px;
        height: 48px;
        border-radius: 999px;
        background: var(--surface);
        border: 2.5px solid #FFFFFF;
        box-shadow: 0 4px 12px rgba(22, 22, 21, 0.18), 0 1px 3px rgba(22, 22, 21, 0.12);
        overflow: hidden;
        transition: transform 180ms ease, border-color 180ms ease;
      }
      @media (max-width: 859px) {
        .rmap-pin-body { width: 38px; height: 38px; border-width: 2px; }
      }
      .rmap-pin-container:hover .rmap-pin-body {
        transform: scale(1.08);
      }
      .rmap-pin-tail {
        width: 0;
        height: 0;
        border-left: 6px solid transparent;
        border-right: 6px solid transparent;
        border-top: 8px solid #FFFFFF;
        margin-top: -1px;
        filter: drop-shadow(0 2px 2px rgba(22, 22, 21, 0.16));
      }
      .rmap-pin-tooltip {
        position: absolute;
        bottom: calc(100% + 10px);
        left: 50%;
        transform: translateX(-50%) translateY(4px);
        opacity: 0;
        pointer-events: none;
        background: var(--surface);
        color: var(--text-primary);
        border: 1px solid var(--border);
        border-radius: 999px;
        padding: 5px 12px;
        font-size: 13px;
        font-weight: 600;
        white-space: nowrap;
        box-shadow: var(--shadow-soft);
        transition: opacity 180ms ease, transform 180ms ease;
      }
      .rmap-pin-container:hover .rmap-pin-tooltip {
        opacity: 1;
        transform: translateX(-50%) translateY(0);
      }

      .rmap-pin-container.is-selected .rmap-pin-body {
        width: 64px;
        height: 64px;
        border: 3px solid var(--primary);
        box-shadow: 0 8px 20px rgba(242, 84, 51, 0.34), 0 2px 6px rgba(22, 22, 21, 0.14);
      }
      .rmap-pin-container.is-selected .rmap-pin-tail {
        border-top-color: var(--primary);
      }
      .rmap-pin-container.is-selected .rmap-pin-tooltip {
        display: none;
      }
      .rmap-pin-selected-name {
        position: absolute;
        top: calc(100% + 5px);
        left: 50%;
        transform: translateX(-50%);
        background: var(--surface);
        color: var(--text-primary);
        border: 1px solid var(--border);
        border-radius: 999px;
        padding: 4px 11px;
        font-size: 12px;
        font-weight: 600;
        white-space: nowrap;
        box-shadow: var(--shadow-soft);
      }
      .rmap-pin-sparks {
        position: absolute;
        top: -16px;
        right: -4px;
        pointer-events: none;
      }
      .rmap-pin-cat {
        position: absolute;
        top: calc(100% + 34px);
        left: 50%;
        transform: translateX(-85%);
        width: 44px;
        height: 44px;
        pointer-events: none;
      }
      .rmap-pin-paws {
        position: absolute;
        top: calc(100% + 44px);
        left: 50%;
        transform: translateX(15%);
        width: 34px;
        height: 34px;
        opacity: 0.72;
        pointer-events: none;
      }

      .rmap-cat-hero {
        transition: transform 200ms ease;
      }
      .rmap-cat-hero:hover {
        transform: translateY(-3px);
      }

      .picking-origin .maplibregl-canvas { cursor: crosshair; }
      .picking-origin .maplibregl-marker { pointer-events: none; }
      .rmap-user-dot {
        position: relative;
        width: 18px;
        height: 18px;
        border-radius: 999px;
        background: #2563EB;
        border: 3px solid #FFFFFF;
        box-shadow: 0 2px 10px rgba(37, 99, 235, 0.45);
      }
      .rmap-user-dot::after {
        content: '';
        position: absolute;
        inset: -8px;
        border-radius: 999px;
        background: rgba(37, 99, 235, 0.24);
        animation: rmap-user-pulse 2s ease-out infinite;
      }
      @keyframes rmap-user-pulse {
        0% { transform: scale(0.75); opacity: 0.9; }
        100% { transform: scale(1.9); opacity: 0; }
      }

      .maplibregl-map {
        position: relative;
        overflow: hidden;
      }
      .maplibregl-canvas-container,
      .maplibregl-canvas {
        position: absolute;
        inset: 0;
      }
      .maplibregl-marker {
        position: absolute;
        top: 0;
        left: 0;
        will-change: transform;
      }
      .maplibregl-popup {
        position: absolute;
        top: 0;
        left: 0;
        display: flex;
        will-change: transform;
        pointer-events: none;
      }
      .maplibregl-popup-content {
        position: relative;
        pointer-events: auto;
      }
      .maplibregl-popup.rmap-popup {
        z-index: 95 !important;
      }
      .maplibregl-popup.rmap-popup .maplibregl-popup-content {
        padding: 0;
        background: transparent;
        box-shadow: none;
        border-radius: 18px;
      }
      .maplibregl-popup.rmap-popup .maplibregl-popup-tip {
        border-top-color: #FFFFFF;
        border-bottom-color: #FFFFFF;
        border-left-color: #FFFFFF;
        border-right-color: #FFFFFF;
      }
      .rmap-popup-card {
        display: flex;
        align-items: center;
        gap: 12px;
        width: 344px;
        max-width: calc(100vw - 32px);
        background: var(--surface);
        border: 1px solid var(--border);
        border-radius: 18px;
        padding: 10px;
        box-shadow: var(--shadow-float);
        animation: rmap-popup-in 180ms ease-out;
        font-family: 'Be Vietnam Pro', system-ui, sans-serif;
      }

      .rmap-popup-card button:focus { outline: none; }
      .rmap-popup-card button:focus-visible { outline: 2px solid #161615; outline-offset: 2px; }

      .rmap-paper-grain {
        position: absolute;
        inset: 0;
        pointer-events: none;
        opacity: 0.04;
        background-image: radial-gradient(rgba(71, 35, 19, 0.55) 0.6px, transparent 0.6px);
        background-size: 6px 6px;
      }

      @keyframes rmap-spring {
        0% { transform: scale(0.86); }
        65% { transform: scale(1.06); }
        100% { transform: scale(1); }
      }
      @keyframes rmap-popup-in {
        0% { opacity: 0; transform: translateY(6px) scale(0.97); }
        100% { opacity: 1; transform: translateY(0) scale(1); }
      }
      @keyframes rmap-cat-bob {
        0%, 100% { transform: translateY(0); }
        50% { transform: translateY(-4px); }
      }

      @media (prefers-reduced-motion: reduce) {
        .rmap-cat-hero, .rmap-pin-cat, .rmap-popup-card, .rmap-pin-body, .rmap-save-burst, .rmap-btn-primary, .rmap-btn-surface {
          animation: none !important;
          transition: none !important;
        }
      }
    `;
    document.head.appendChild(style);
  }
}
