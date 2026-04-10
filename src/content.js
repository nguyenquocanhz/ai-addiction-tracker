// content.js — AI Addiction Tracker
// Inject floating widget vào trang đang truy cập

(function () {
  // Chỉ inject 1 lần
  if (document.getElementById('__ait-host__')) return;

  // ── Site config ───────────────────────────────────────────
  const AI_SITES = {
    'chat.openai.com':       { name: 'ChatGPT',    color: '#10a37f', icon: '🤖' },
    'chatgpt.com':           { name: 'ChatGPT',    color: '#10a37f', icon: '🤖' },
    'claude.ai':             { name: 'Claude',     color: '#d97757', icon: '🧠' },
    'gemini.google.com':     { name: 'Gemini',     color: '#4285f4', icon: '✨' },
    'copilot.microsoft.com': { name: 'Copilot',    color: '#0078d4', icon: '🪟' },
    'perplexity.ai':         { name: 'Perplexity', color: '#20b2aa', icon: '🔍' },
    'poe.com':               { name: 'Poe',        color: '#8b5cf6', icon: '💬' },
    'grok.com':              { name: 'Grok',       color: '#1da1f2', icon: '⚡' },
    'www.facebook.com':      { name: 'Facebook',   color: '#1877f2', icon: '📘' },
    'facebook.com':          { name: 'Facebook',   color: '#1877f2', icon: '📘' },
    'www.youtube.com':       { name: 'YouTube',    color: '#ff0000', icon: '▶️' },
    'youtube.com':           { name: 'YouTube',    color: '#ff0000', icon: '▶️' },
  };

  const CANONICAL = {
    'chatgpt.com':  'chat.openai.com',
    'facebook.com': 'www.facebook.com',
    'youtube.com':  'www.youtube.com',
  };

  const rawHost = location.hostname;
  const host = CANONICAL[rawHost] || rawHost;
  const site = AI_SITES[host];
  if (!site) return; // trang này không được track

  // ── Helpers ───────────────────────────────────────────────
  const pad = n => String(n).padStart(2, '0');

  function fmtTimer(s) {
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const sec = s % 60;
    return h > 0
      ? `${h}:${pad(m)}:${pad(sec)}`
      : `${pad(m)}:${pad(sec)}`;
  }

  function fmtTotal(s) {
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    if (h > 0) return `${h}g ${m}p`;
    if (m > 0) return `${m}p`;
    return `${s}s`;
  }

  function getDateKey() {
    return new Date().toISOString().slice(0, 10);
  }

  // ── Shadow DOM host ───────────────────────────────────────
  const host$ = document.createElement('div');
  host$.id = '__ait-host__';
  host$.style.cssText = `
    position: fixed;
    bottom: 24px;
    left: 24px;
    z-index: 2147483647;
    font-family: 'Segoe UI', system-ui, sans-serif;
  `;
  document.body.appendChild(host$);
  const shadow = host$.attachShadow({ mode: 'open' });

  // ── CSS ───────────────────────────────────────────────────
  const COLOR = site.color;

  const style = document.createElement('style');
  style.textContent = `
    :host { all: initial; }

    * { box-sizing: border-box; margin: 0; padding: 0; }

    #widget {
      background: rgba(8, 12, 20, 0.92);
      border: 1px solid rgba(255,255,255,0.08);
      border-radius: 14px;
      backdrop-filter: blur(16px);
      -webkit-backdrop-filter: blur(16px);
      box-shadow: 0 8px 32px rgba(0,0,0,0.45), 0 0 0 1px rgba(255,255,255,0.04);
      color: #e8edf5;
      font-family: 'Segoe UI', system-ui, -apple-system, sans-serif;
      user-select: none;
      transition: width .25s cubic-bezier(.4,0,.2,1),
                  opacity .2s,
                  transform .2s;
      overflow: hidden;
      cursor: grab;
      min-width: 52px;
    }
    #widget.dragging { cursor: grabbing; opacity: .9; }
    #widget.collapsed { border-radius: 50px; }

    /* ── Top bar (always visible) ── */
    #topbar {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 10px 12px;
    }
    #site-dot {
      width: 8px; height: 8px;
      border-radius: 50%;
      background: ${COLOR};
      box-shadow: 0 0 6px ${COLOR}88;
      flex-shrink: 0;
      animation: blink 2s infinite;
    }
    @keyframes blink {
      0%,100% { opacity: 1; }
      50%      { opacity: .4; }
    }
    #site-name {
      font-size: 11px;
      font-weight: 700;
      color: #e8edf5;
      letter-spacing: .02em;
      white-space: nowrap;
    }
    #session-badge {
      font-size: 11px;
      font-weight: 700;
      font-family: 'Courier New', 'Consolas', monospace;
      color: ${COLOR};
      margin-left: auto;
      white-space: nowrap;
    }
    #toggle-btn {
      background: rgba(255,255,255,0.06);
      border: none;
      border-radius: 50%;
      width: 18px; height: 18px;
      display: flex; align-items: center; justify-content: center;
      cursor: pointer;
      flex-shrink: 0;
      color: #4a5568;
      font-size: 10px;
      transition: background .15s, color .15s;
      margin-left: 4px;
    }
    #toggle-btn:hover { background: rgba(255,255,255,0.12); color: #e8edf5; }

    /* ── Expanded body ── */
    #body {
      overflow: hidden;
      max-height: 0;
      transition: max-height .25s cubic-bezier(.4,0,.2,1);
    }
    #body.open { max-height: 200px; }

    #divider {
      height: 1px;
      background: rgba(255,255,255,0.06);
      margin: 0 12px;
    }

    #stats {
      padding: 10px 12px 12px;
      display: flex;
      flex-direction: column;
      gap: 8px;
    }

    /* Row: icon label | value */
    .stat-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 8px;
    }
    .stat-label {
      font-size: 10px;
      color: #4a5568;
      letter-spacing: .03em;
      text-transform: uppercase;
    }
    .stat-val {
      font-size: 11px;
      font-weight: 700;
      font-family: 'Courier New', monospace;
      color: #e8edf5;
    }
    .stat-val.accent { color: ${COLOR}; }

    /* Bar */
    .stat-bar-track {
      height: 3px;
      background: rgba(255,255,255,0.06);
      border-radius: 2px;
      overflow: hidden;
    }
    .stat-bar-fill {
      height: 100%;
      background: ${COLOR};
      border-radius: 2px;
      width: 0%;
      transition: width 1s cubic-bezier(.4,0,.2,1);
    }

    /* Footer hint */
    #footer {
      padding: 0 12px 8px;
      font-size: 9px;
      color: rgba(74,85,104,0.7);
      text-align: right;
      letter-spacing: .03em;
    }

    /* Close btn */
    #close-btn {
      position: absolute;
      top: -999px;
    }
  `;
  shadow.appendChild(style);

  // ── HTML ──────────────────────────────────────────────────
  const widget = document.createElement('div');
  widget.id = 'widget';
  widget.innerHTML = `
    <div id="topbar">
      <div id="site-dot"></div>
      <div id="site-name">${site.icon} ${site.name}</div>
      <div id="session-badge">00:00</div>
      <button id="toggle-btn" title="Mở rộng">▾</button>
    </div>
    <div id="body">
      <div id="divider"></div>
      <div id="stats">
        <div class="stat-row">
          <span class="stat-label">Phiên này</span>
          <span class="stat-val accent" id="stat-session">00:00</span>
        </div>
        <div class="stat-row">
          <span class="stat-label">Hôm nay</span>
          <span class="stat-val" id="stat-today">--</span>
        </div>
        <div class="stat-bar-track">
          <div class="stat-bar-fill" id="stat-bar"></div>
        </div>
        <div class="stat-row">
          <span class="stat-label">Tuần này</span>
          <span class="stat-val" id="stat-week">--</span>
        </div>
      </div>
      <div id="footer">AI Addiction Tracker</div>
    </div>
  `;
  shadow.appendChild(widget);

  // ── State ─────────────────────────────────────────────────
  let expanded = false;
  let todaySecs = 0;
  let weekSecs  = 0;
  const SESSION_WARN_SECS = 3600; // 1 giờ → bar đầy

  const elBadge   = shadow.getElementById('session-badge');
  const elSession = shadow.getElementById('stat-session');
  const elToday   = shadow.getElementById('stat-today');
  const elWeek    = shadow.getElementById('stat-week');
  const elBar     = shadow.getElementById('stat-bar');
  const elBody    = shadow.getElementById('body');
  const toggleBtn = shadow.getElementById('toggle-btn');

  // ── Toggle expand ─────────────────────────────────────────
  toggleBtn.addEventListener('click', e => {
    e.stopPropagation();
    expanded = !expanded;
    elBody.classList.toggle('open', expanded);
    widget.classList.toggle('collapsed', !expanded);
    toggleBtn.textContent = expanded ? '▴' : '▾';
    toggleBtn.title = expanded ? 'Thu gọn' : 'Mở rộng';
    if (expanded) loadStorage(); // refresh data khi mở
  });

  // ── Load data from storage ─────────────────────────────────
  async function loadStorage() {
    try {
      const result = await chrome.storage.local.get(['totalByDay', 'totalByWeek']);
      const byDay  = result.totalByDay  || {};
      const byWeek = result.totalByWeek || {};
      const today  = getDateKey();

      // Today
      const dayData = byDay[today] || {};
      todaySecs = Object.values(dayData).reduce((a, b) => a + b, 0);

      // This site today
      const siteToday = dayData[host] || 0;

      // Week
      const d = new Date();
      d.setHours(0,0,0,0);
      d.setDate(d.getDate() - d.getDay());
      const weekKey = 'week_' + d.toISOString().slice(0, 10);
      const weekData = byWeek[weekKey] || {};
      weekSecs = weekData[host] || 0;

      // Update UI
      elToday.textContent = fmtTotal(siteToday) || '0p';
      elWeek.textContent  = fmtTotal(weekSecs)  || '0p';

      // Bar: % of 1 giờ
      const pct = Math.min(100, Math.round((siteToday / SESSION_WARN_SECS) * 100));
      elBar.style.width = pct + '%';
    } catch { /* storage not available */ }
  }

  // ── Session timer (count up from 0 on page load) ───────────
  const pageLoadTime = Date.now();

  function tick() {
    const elapsed = Math.floor((Date.now() - pageLoadTime) / 1000);
    const timerStr = fmtTimer(elapsed);
    elBadge.textContent  = timerStr;
    elSession.textContent = timerStr;
  }

  loadStorage();
  tick();
  setInterval(tick, 1000);
  // Refresh storage data every 30s
  setInterval(loadStorage, 30000);

  // ── Drag ─────────────────────────────────────────────────
  let dragging = false;
  let dragStartX, dragStartY, origLeft, origBottom;

  widget.addEventListener('mousedown', e => {
    if (e.target === toggleBtn) return;
    dragging = true;
    dragStartX = e.clientX;
    dragStartY = e.clientY;
    const rect = host$.getBoundingClientRect();
    origLeft   = rect.left;
    origBottom = window.innerHeight - rect.bottom;
    widget.classList.add('dragging');
    e.preventDefault();
  });

  document.addEventListener('mousemove', e => {
    if (!dragging) return;
    const dx = e.clientX - dragStartX;
    const dy = e.clientY - dragStartY;
    const newLeft   = Math.max(0, Math.min(window.innerWidth  - host$.offsetWidth,  origLeft   + dx));
    const newBottom = Math.max(0, Math.min(window.innerHeight - host$.offsetHeight, origBottom - dy));
    host$.style.left   = newLeft   + 'px';
    host$.style.bottom = newBottom + 'px';
  });

  document.addEventListener('mouseup', () => {
    if (!dragging) return;
    dragging = false;
    widget.classList.remove('dragging');
  });

  // ── Touch drag (mobile / tablet) ──────────────────────────
  widget.addEventListener('touchstart', e => {
    if (e.target === toggleBtn) return;
    const t = e.touches[0];
    dragStartX = t.clientX;
    dragStartY = t.clientY;
    const rect = host$.getBoundingClientRect();
    origLeft   = rect.left;
    origBottom = window.innerHeight - rect.bottom;
  }, { passive: true });

  widget.addEventListener('touchmove', e => {
    const t = e.touches[0];
    const dx = t.clientX - dragStartX;
    const dy = t.clientY - dragStartY;
    const newLeft   = Math.max(0, Math.min(window.innerWidth  - host$.offsetWidth,  origLeft   + dx));
    const newBottom = Math.max(0, Math.min(window.innerHeight - host$.offsetHeight, origBottom - dy));
    host$.style.left   = newLeft   + 'px';
    host$.style.bottom = newBottom + 'px';
  }, { passive: true });

})();
