// background-mv2.js — Firefox MV2 compatible version
// Same logic as background.js but uses browser.* API with chrome.* fallback

const _api = typeof browser !== 'undefined' ? browser : chrome;

const AI_SITES = {
  'chat.openai.com':   { name: 'ChatGPT',    color: '#10a37f', icon: '🤖' },
  'chatgpt.com':       { name: 'ChatGPT',    color: '#10a37f', icon: '🤖' },
  'claude.ai':         { name: 'Claude',     color: '#d97757', icon: '🧠' },
  'gemini.google.com': { name: 'Gemini',     color: '#4285f4', icon: '✨' },
  'copilot.microsoft.com': { name: 'Copilot', color: '#0078d4', icon: '🪟' },
  'perplexity.ai':     { name: 'Perplexity', color: '#20b2aa', icon: '🔍' },
  'poe.com':           { name: 'Poe',        color: '#8b5cf6', icon: '💬' },
};

const CANONICAL = { 'chatgpt.com': 'chat.openai.com' };

let activeTabId = null, activeHostname = null, sessionStart = null;

function getCanonical(h) { return CANONICAL[h] || h; }
function getDateKey(d = new Date()) { return d.toISOString().slice(0,10); }
function getWeekKey(d = new Date()) {
  const x = new Date(d); x.setDate(x.getDate() - x.getDay());
  return 'week_' + x.toISOString().slice(0,10);
}
function getMonthKey(d = new Date()) { return 'month_' + d.toISOString().slice(0,7); }
function getHostname(url) { try { return new URL(url).hostname.replace('www.',''); } catch { return null; } }
function isAISite(h) { return h && (AI_SITES[h] || AI_SITES[CANONICAL[h]]); }

async function addTime(hostname, seconds) {
  if (seconds < 1) return;
  const canonical = getCanonical(hostname);
  const today = getDateKey(), week = getWeekKey(), month = getMonthKey();
  const result = await _api.storage.local.get(['totalByDay','totalByWeek','totalByMonth']);
  const byDay = result.totalByDay || {}, byWeek = result.totalByWeek || {}, byMonth = result.totalByMonth || {};
  const en = (obj, p, s) => { if (!obj[p]) obj[p]={}; if (!obj[p][s]) obj[p][s]=0; };
  en(byDay,today,canonical); en(byWeek,week,canonical); en(byMonth,month,canonical);
  byDay[today][canonical] += seconds;
  byWeek[week][canonical] += seconds;
  byMonth[month][canonical] += seconds;
  await _api.storage.local.set({ totalByDay: byDay, totalByWeek: byWeek, totalByMonth: byMonth });
}

function flushSession() {
  if (!activeHostname || !sessionStart) return;
  addTime(activeHostname, Math.floor((Date.now() - sessionStart) / 1000));
  sessionStart = null;
}

function startTracking(hostname) { flushSession(); activeHostname = hostname; sessionStart = Date.now(); }
function stopTracking() { flushSession(); activeHostname = null; }

_api.tabs.onActivated.addListener(async ({ tabId }) => {
  activeTabId = tabId;
  try {
    const tab = await _api.tabs.get(tabId);
    const h = getHostname(tab.url);
    isAISite(h) ? startTracking(h) : stopTracking();
  } catch { stopTracking(); }
});

_api.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (tabId !== activeTabId || changeInfo.status !== 'complete') return;
  const h = getHostname(tab.url);
  isAISite(h) ? startTracking(h) : stopTracking();
});

_api.tabs.onRemoved.addListener(tabId => { if (tabId === activeTabId) stopTracking(); });

_api.windows.onFocusChanged.addListener(windowId => {
  if (windowId === _api.windows.WINDOW_ID_NONE) { flushSession(); if (activeHostname) sessionStart = null; }
  else { if (activeHostname) sessionStart = Date.now(); }
});

// Heartbeat every 30s using setTimeout (MV2 background page)
setInterval(() => {
  if (activeHostname && sessionStart) {
    const elapsed = Math.floor((Date.now() - sessionStart) / 1000);
    if (elapsed > 0) { addTime(activeHostname, elapsed); sessionStart = Date.now(); }
  }
}, 30000);
