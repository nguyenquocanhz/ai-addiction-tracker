// background.js — AI Addiction Tracker v1.1
// Track thời gian active: AI, Facebook, YouTube

const AI_SITES = {
  'chat.openai.com':        { name: 'ChatGPT',    color: '#10a37f', icon: '🤖', group: 'ai' },
  'chatgpt.com':            { name: 'ChatGPT',    color: '#10a37f', icon: '🤖', group: 'ai' },
  'claude.ai':              { name: 'Claude',     color: '#d97757', icon: '🧠', group: 'ai' },
  'gemini.google.com':      { name: 'Gemini',     color: '#4285f4', icon: '✨', group: 'ai' },
  'copilot.microsoft.com':  { name: 'Copilot',    color: '#0078d4', icon: '🪟', group: 'ai' },
  'perplexity.ai':          { name: 'Perplexity', color: '#20b2aa', icon: '🔍', group: 'ai' },
  'poe.com':                { name: 'Poe',        color: '#8b5cf6', icon: '💬', group: 'ai' },
  'grok.com':               { name: 'Grok',       color: '#1da1f2', icon: '⚡', group: 'ai' },
  'www.facebook.com':       { name: 'Facebook',   color: '#1877f2', icon: '📘', group: 'social' },
  'facebook.com':           { name: 'Facebook',   color: '#1877f2', icon: '📘', group: 'social' },
  'www.youtube.com':        { name: 'YouTube',    color: '#ff0000', icon: '▶️', group: 'video' },
  'youtube.com':            { name: 'YouTube',    color: '#ff0000', icon: '▶️', group: 'video' },
};

// Merge aliases → canonical key
const CANONICAL = {
  'chatgpt.com':      'chat.openai.com',
  'facebook.com':     'www.facebook.com',
  'youtube.com':      'www.youtube.com',
};

let activeTabId  = null;
let activeHostname = null;
let sessionStart = null;

// ── Helpers ────────────────────────────────────────────────

function getCanonical(h) { return CANONICAL[h] || h; }

function getDateKey(d = new Date())  { return d.toISOString().slice(0, 10); }
function getWeekKey(d = new Date())  {
  const x = new Date(d); x.setHours(0,0,0,0); x.setDate(x.getDate() - x.getDay());
  return 'week_' + x.toISOString().slice(0, 10);
}
function getMonthKey(d = new Date()) { return 'month_' + d.toISOString().slice(0, 7); }

function getHostname(url) {
  try { return new URL(url).hostname.replace(/^www\.(?!facebook|youtube)/, ''); }
  catch { return null; }
}

// Keep www. for facebook/youtube so canonical works
function getHostnameRaw(url) {
  try { return new URL(url).hostname; } catch { return null; }
}

function isTracked(hostname) {
  return hostname && (AI_SITES[hostname] || AI_SITES[CANONICAL[hostname]]);
}

// ── Storage ────────────────────────────────────────────────

async function addTime(hostname, seconds) {
  if (seconds < 1) return;
  const canonical = getCanonical(hostname);
  const today = getDateKey();
  const week  = getWeekKey();
  const month = getMonthKey();

  const result = await chrome.storage.local.get(['totalByDay','totalByWeek','totalByMonth','sessions']);
  const byDay   = result.totalByDay   || {};
  const byWeek  = result.totalByWeek  || {};
  const byMonth = result.totalByMonth || {};
  const sessions = result.sessions    || {};

  const nest = (obj, p, s) => { if (!obj[p]) obj[p]={}; if (!obj[p][s]) obj[p][s]=0; };
  nest(byDay,   today, canonical);
  nest(byWeek,  week,  canonical);
  nest(byMonth, month, canonical);

  byDay[today][canonical]   += seconds;
  byWeek[week][canonical]   += seconds;
  byMonth[month][canonical] += seconds;

  if (!sessions[today]) sessions[today] = [];
  sessions[today].push({ site: canonical, seconds, ts: Date.now() });
  if (sessions[today].length > 500) sessions[today] = sessions[today].slice(-500);

  // Prune > 90 days
  const cutoff = new Date(); cutoff.setDate(cutoff.getDate() - 90);
  const cutStr = cutoff.toISOString().slice(0, 10);
  Object.keys(byDay).forEach(k => { if (k < cutStr) delete byDay[k]; });

  await chrome.storage.local.set({ totalByDay: byDay, totalByWeek: byWeek, totalByMonth: byMonth, sessions });
}

// ── Session management ─────────────────────────────────────

function flushSession() {
  if (!activeHostname || !sessionStart) return;
  const elapsed = Math.floor((Date.now() - sessionStart) / 1000);
  if (elapsed > 0) addTime(activeHostname, elapsed);
  sessionStart = null;
}

function startTracking(hostname) {
  flushSession();
  activeHostname = hostname;
  sessionStart = Date.now();
}

function stopTracking() {
  flushSession();
  activeHostname = null;
}

// ── Tab events ─────────────────────────────────────────────

chrome.tabs.onActivated.addListener(async ({ tabId }) => {
  activeTabId = tabId;
  try {
    const tab = await chrome.tabs.get(tabId);
    const h = getHostnameRaw(tab.url);
    isTracked(h) ? startTracking(h) : stopTracking();
  } catch { stopTracking(); }
});

chrome.tabs.onUpdated.addListener((tabId, info, tab) => {
  if (tabId !== activeTabId || info.status !== 'complete') return;
  const h = getHostnameRaw(tab.url);
  isTracked(h) ? startTracking(h) : stopTracking();
});

chrome.tabs.onRemoved.addListener(tabId => {
  if (tabId === activeTabId) stopTracking();
});

chrome.windows.onFocusChanged.addListener(windowId => {
  if (windowId === chrome.windows.WINDOW_ID_NONE) {
    flushSession();
    if (activeHostname) sessionStart = null; // pause
  } else {
    if (activeHostname) sessionStart = Date.now(); // resume
  }
});

// ── Heartbeat every 30s ────────────────────────────────────

chrome.alarms.create('heartbeat', { periodInMinutes: 0.5 });
chrome.alarms.onAlarm.addListener(alarm => {
  if (alarm.name === 'heartbeat' && activeHostname && sessionStart) {
    const elapsed = Math.floor((Date.now() - sessionStart) / 1000);
    if (elapsed > 0) { addTime(activeHostname, elapsed); sessionStart = Date.now(); }
  }
});

// ── Message API ────────────────────────────────────────────

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.type === 'GET_SITES')    { sendResponse({ sites: AI_SITES }); }
  if (msg.type === 'GET_ACTIVE')   { sendResponse({ hostname: activeHostname, sessionStart }); }
  return true;
});
