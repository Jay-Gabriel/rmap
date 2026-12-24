export function injectRmapGlobalStyles() {
  if (typeof document === 'undefined') return;

  if (!document.getElementById('rmap-google-fonts')) {
    const link = document.createElement('link');
    link.id = 'rmap-google-fonts';
    link.rel = 'stylesheet';
    link.href =
      'https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@400;500;600;700&family=Dancing+Script:wght@700&family=Nunito+Sans:wght@400;600;700&family=Playwrite+VN:wght@400&display=swap';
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
        --background: #FFF9F1;
        --surface: #FFFCF7;
        --surface-hover: #FFF0E5;
        --surface-selected: #FFE3D5;
        --primary: #FF6545;
        --primary-hover: #EF5538;
        --text-primary: #472313;
        --text-secondary: #846858;
        --border: #EDDFD2;
        --accent-yellow: #FFCA28;
        --map-land: #FFE5CA;
        --map-water: #83CDE9;
        --map-park: #BFD994;
        --map-road: #FFFCF5;
        --shadow-soft: 0 4px 16px rgba(91, 48, 20, 0.08);
      }

      html, body, #root {
        height: 100%;
        margin: 0;
        background: var(--background);
        color: var(--text-primary);
        font-family: 'Be Vietnam Pro', 'Nunito Sans', system-ui, -apple-system, sans-serif;
        -webkit-font-smoothing: antialiased;
      }

      * { box-sizing: border-box; }

      .rmap-scroll {
        scrollbar-width: none;
        -ms-overflow-style: none;
      }
      .rmap-scroll::-webkit-scrollbar { display: none; }

      .rmap-search-input:focus { outline: none; }
      .rmap-search-wrap:focus-within {
        border-color: rgba(255, 101, 69, 0.55) !important;
        box-shadow: 0 0 0 4px rgba(255, 101, 69, 0.16), var(--shadow-soft) !important;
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
        width: 66px;
        height: 66px;
        border-radius: 999px;
        background: var(--surface);
        border: 4.5px solid #FFFFFF;
        box-shadow: 0 8px 22px rgba(255, 101, 69, 0.3), 0 4px 12px rgba(91, 48, 20, 0.22);
        overflow: hidden;
        transition: transform 180ms ease, border-color 180ms ease;
      }
      .rmap-pin-container:hover .rmap-pin-body {
        transform: scale(1.1);
      }
      .rmap-pin-tail {
        width: 0;
        height: 0;
        border-left: 9px solid transparent;
        border-right: 9px solid transparent;
        border-top: 12px solid #FFFFFF;
        margin-top: -2px;
        filter: drop-shadow(0 3px 4px rgba(91, 48, 20, 0.18));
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
        width: 90px;
        height: 90px;
        border: 4.5px solid var(--primary);
        box-shadow: 0 12px 28px rgba(255, 101, 69, 0.42);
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
        border-radius: 22px;
      }
      .maplibregl-popup.rmap-popup .maplibregl-popup-tip {
        border-top-color: #FFFCF7;
        border-bottom-color: #FFFCF7;
        border-left-color: #FFFCF7;
        border-right-color: #FFFCF7;
      }
      .rmap-popup-card {
        display: flex;
        align-items: center;
        gap: 14px;
        width: 356px;
        max-width: calc(100vw - 32px);
        background: var(--surface);
        border: 1px solid var(--border);
        border-radius: 20px;
        padding: 12px;
        box-shadow: 0 12px 30px rgba(91, 48, 20, 0.16);
        animation: rmap-popup-in 180ms ease-out;
        font-family: 'Be Vietnam Pro', 'Nunito Sans', sans-serif;
      }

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
        .rmap-cat-hero, .rmap-pin-cat, .rmap-popup-card, .rmap-pin-body {
          animation: none !important;
          transition: none !important;
        }
      }
    `;
    document.head.appendChild(style);
  }
}
