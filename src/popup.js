// popup.js — AI Addiction Tracker v1.1

const AI_SITES = {
  'chat.openai.com':       { name: 'ChatGPT',    color: '#10a37f', icon: '🤖' },
  'claude.ai':             { name: 'Claude',     color: '#d97757', icon: '🧠' },
  'gemini.google.com':     { name: 'Gemini',     color: '#4285f4', icon: '✨' },
  'copilot.microsoft.com': { name: 'Copilot',    color: '#0078d4', icon: '🪟' },
  'perplexity.ai':         { name: 'Perplexity', color: '#20b2aa', icon: '🔍' },
  'poe.com':               { name: 'Poe',        color: '#8b5cf6', icon: '💬' },
  'grok.com':              { name: 'Grok',       color: '#1da1f2', icon: '⚡' },
  'www.facebook.com':      { name: 'Facebook',   color: '#1877f2', icon: '📘' },
  'www.youtube.com':       { name: 'YouTube',    color: '#ff0000', icon: '▶️' },
};

// ── Formatters ─────────────────────────────────────────────

function fmt(seconds) {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  if (h > 0) return `${h}g ${m}p`;
  if (m > 0) return `${m}p ${s}s`;
  return `${s}s`;
}

function fmtShort(seconds) {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  if (h > 0) return `${h}g${m}p`;
  return `${m}p`;
}

function fmtTimer(seconds) {
  // HH:MM:SS for session live timer
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  const pad = n => String(n).padStart(2, '0');
  if (h > 0) return `${h}:${pad(m)}:${pad(s)}`;
  return `${pad(m)}:${pad(s)}`;
}

function getDateKey(offset = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return d.toISOString().slice(0, 10);
}

function getWeekKey(date = new Date()) {
  const d = new Date(date);
  d.setDate(d.getDate() - d.getDay());
  return 'week_' + d.toISOString().slice(0, 10);
}

function getMonthKey(date = new Date()) {
  return 'month_' + date.toISOString().slice(0, 7);
}

// ── Score ──────────────────────────────────────────────────

function calcScore(totalSecondsToday) {
  const hours = totalSecondsToday / 3600;
  if (hours < 0.5)  return Math.round(hours * 30);
  if (hours < 1)    return Math.round(15 + (hours - 0.5) * 40);
  if (hours < 2)    return Math.round(35 + (hours - 1) * 25);
  if (hours < 4)    return Math.round(60 + (hours - 2) * 12.5);
  return Math.min(100, Math.round(85 + (hours - 4) * 5));
}

function getScoreInfo(score) {
  if (score < 15)  return { label: '🌱 Người dùng lành mạnh', color: '#00e5a0', desc: 'Tuyệt vời! Bạn dùng AI rất điều độ.' };
  if (score < 35)  return { label: '☕ Dùng bình thường',   color: '#00d4ff', desc: 'Mức sử dụng hợp lý, trong tầm kiểm soát.' };
  if (score < 60)  return { label: '⚡ Đang quen dần',      color: '#ffb800', desc: 'Cẩn thận — AI đang chiếm khá nhiều thời gian.' };
  if (score < 85)  return { label: '🔥 Nghiện nặng',        color: '#ff6b35', desc: 'Bạn dành quá nhiều thời gian cho AI rồi!' };
  return           { label: '💀 Nghiện cực kỳ nặng',        color: '#ff4d6d', desc: 'Hãy đặt máy xuống và ra ngoài ngay!' };
}

// ── Storage ────────────────────────────────────────────────

async function loadData() {
  const data = await chrome.storage.local.get(['totalByDay', 'totalByWeek', 'totalByMonth']);
  return {
    byDay:   data.totalByDay   || {},
    byWeek:  data.totalByWeek  || {},
    byMonth: data.totalByMonth || {},
  };
}

function getTodayData(byDay) { return byDay[getDateKey()] || {}; }

function sumSites(siteMap) {
  return Object.values(siteMap).reduce((a, b) => a + b, 0);
}

function aggregateSites(periods, data) {
  const result = {};
  for (const period of periods) {
    const day = data[period] || {};
    for (const [site, secs] of Object.entries(day)) {
      result[site] = (result[site] || 0) + secs;
    }
  }
  return result;
}

// ── Render score ring ──────────────────────────────────────

function renderScore(score) {
  const info = getScoreInfo(score);
  const offset = 201 - (201 * score / 100);
  document.getElementById('scoreVal').textContent = score;
  document.getElementById('scoreLabel').textContent = info.label;
  document.getElementById('scoreDesc').textContent = info.desc;
  const ring = document.getElementById('ringFill');
  ring.style.stroke = info.color;
  setTimeout(() => { ring.style.strokeDashoffset = offset; }, 100);
}

// ── Render site bars ───────────────────────────────────────

function renderSiteBars(containerId, siteData) {
  const container = document.getElementById(containerId);
  const total = sumSites(siteData);
  if (total === 0) {
    container.innerHTML = `<div class="empty"><div class="empty-icon">😴</div>Chưa có dữ liệu.<br>Mở ChatGPT, Claude, Facebook hoặc YouTube để bắt đầu theo dõi.</div>`;
    return;
  }
  const sorted = Object.entries(siteData).sort((a, b) => b[1] - a[1]);
  container.innerHTML = sorted.map(([site, secs]) => {
    const info = AI_SITES[site] || { name: site, color: '#4a5568', icon: '🔗' };
    const pct = Math.round((secs / total) * 100);
    return `
      <div class="site-row">
        <div class="site-header">
          <div class="site-name">
            <div class="site-dot" style="background:${info.color}"></div>
            ${info.icon} ${info.name}
          </div>
          <div class="site-time">${fmt(secs)} · ${pct}%</div>
        </div>
        <div class="site-bar-track">
          <div class="site-bar-fill" data-pct="${pct}" style="background:${info.color}"></div>
        </div>
      </div>`;
  }).join('');
  setTimeout(() => {
    container.querySelectorAll('.site-bar-fill').forEach(el => {
      el.style.width = el.dataset.pct + '%';
    });
  }, 50);
}

// ── Render bar chart ───────────────────────────────────────

function renderBarChart(containerId, labels, values, totalId) {
  const container = document.getElementById(containerId);
  const max = Math.max(...values, 1);
  const total = values.reduce((a, b) => a + b, 0);
  if (totalId) document.getElementById(totalId).textContent = fmt(total) + ' tổng cộng';
  container.innerHTML = labels.map((label, i) => {
    const heightPct = (values[i] / max) * 100;
    const isToday = i === labels.length - 1;
    const color = isToday ? '#00d4ff' : '#1e3a5f';
    return `
      <div class="chart-col">
        <div class="chart-bar" data-tip="${label}: ${fmtShort(values[i])}"
          style="background:${color}; height: 0px;"
          data-h="${Math.max(2, Math.round(heightPct * 0.72))}px">
        </div>
        <div class="chart-label ${isToday ? 'today' : ''}">${label}</div>
      </div>`;
  }).join('');
  setTimeout(() => {
    container.querySelectorAll('.chart-bar').forEach(el => { el.style.height = el.dataset.h; });
  }, 100);
}

// ── Mini stats ─────────────────────────────────────────────

function renderMiniStats(todaySecs, weekSecs, longestSite) {
  document.getElementById('miniStats').innerHTML = `
    <div class="mini-card">
      <div class="mini-val" style="color:#00d4ff">${fmtShort(todaySecs)||'0p'}</div>
      <div class="mini-lbl">Hôm nay</div>
    </div>
    <div class="mini-card">
      <div class="mini-val" style="color:#ffb800">${fmtShort(weekSecs)||'0p'}</div>
      <div class="mini-lbl">Tuần này</div>
    </div>
    <div class="mini-card">
      <div class="mini-val" style="color:#d97757">${longestSite || '—'}</div>
      <div class="mini-lbl">Hay dùng nhất</div>
    </div>`;
}

// ── Tips ───────────────────────────────────────────────────

const TIPS = [
  { icon: '⏰', title: 'Đặt giới hạn thời gian', body: 'Quyết định trước khi mở AI: "Tôi chỉ dùng 15 phút cho việc này." Đặt đồng hồ bấm giờ.' },
  { icon: '🧠', title: 'Thử tự giải trước', body: 'Dành 10 phút tự suy nghĩ trước khi hỏi AI. Não bạn cần tập thể dục như cơ bắp.' },
  { icon: '📵', title: 'Ngày không AI', body: 'Chọn 1 ngày/tuần không dùng AI hoàn toàn. Bạn sẽ ngạc nhiên về khả năng của bản thân.' },
  { icon: '📝', title: 'Ghi lại lý do dùng', body: 'Mỗi lần mở AI, hỏi: "Tôi thực sự cần điều này không?" Awareness là bước đầu tiên.' },
  { icon: '🌳', title: 'Break 5-55', body: 'Cứ 55 phút làm việc → nghỉ 5 phút không nhìn màn hình. Ra ngoài, hít thở.' },
  { icon: '🤝', title: 'Hỏi đồng nghiệp trước', body: 'Trước khi hỏi AI, thử hỏi 1 người. Kết nối thật > kết nối ảo.' },
  { icon: '📚', title: 'Đọc docs gốc', body: 'AI có thể sai. Đọc documentation gốc giúp bạn hiểu sâu và nhớ lâu hơn.' },
  { icon: '🎯', title: 'Batch AI tasks', body: 'Gom tất cả câu hỏi AI lại → hỏi 1 lần/ngày thay vì liên tục interrupt workflow.' },
];

function renderTips(score) {
  const tips = score < 35 ? TIPS.slice(0, 4) : score < 70 ? TIPS.slice(0, 6) : TIPS;
  document.getElementById('tipsList').innerHTML = tips.map(t => `
    <div class="tip-card">
      <div class="tip-icon">${t.icon}</div>
      <div>
        <div class="tip-title">${t.title}</div>
        <div class="tip-body">${t.body}</div>
      </div>
    </div>`).join('');
}

// ── Share modal UI ─────────────────────────────────────────

function renderShareModal(score, weekSiteData) {
  const info = getScoreInfo(score);
  const el = document.getElementById('shareScore');
  el.textContent = score + '%';
  el.style.color = info.color;
  document.getElementById('shareLabel').textContent = info.label;

  // Date range
  const now = new Date();
  const from = new Date(now); from.setDate(now.getDate() - 6);
  const fmt2 = d => `${d.getDate()}/${d.getMonth()+1}`;
  document.getElementById('shareDate').textContent = `${fmt2(from)} – ${fmt2(now)}`;

  const total = sumSites(weekSiteData);
  const sorted = Object.entries(weekSiteData).sort((a, b) => b[1] - a[1]).slice(0, 5);
  document.getElementById('shareSites').innerHTML = sorted.map(([site, secs]) => {
    const si = AI_SITES[site] || { name: site, color: '#4a5568', icon: '🔗' };
    const pct = total > 0 ? Math.round((secs / total) * 100) : 0;
    return `
      <div class="share-card-site">
        <div class="share-card-site-left" style="color:${si.color}">
          <span>${si.icon}</span>
          <span>${si.name}</span>
        </div>
        <span style="color:#4a5568;font-family:'Space Mono',monospace;font-size:10px">${fmt(secs)} · ${pct}%</span>
      </div>`;
  }).join('');
}

// ── Canvas image generation ────────────────────────────────
// Vẽ share card thành PNG, không cần html2canvas

function hexToRgb(hex) {
  const r = parseInt(hex.slice(1,3),16);
  const g = parseInt(hex.slice(3,5),16);
  const b = parseInt(hex.slice(5,7),16);
  return { r, g, b };
}

async function generateShareImage(score, weekSiteData) {
  const canvas = document.getElementById('shareCanvas');
  const W = 600, H = 420;
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d');

  // --- Background ---
  ctx.fillStyle = '#080c14';
  ctx.fillRect(0, 0, W, H);

  // --- Header gradient ---
  const grad = ctx.createLinearGradient(0, 0, W, 160);
  grad.addColorStop(0, '#0a1628');
  grad.addColorStop(1, '#0d1f3c');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, 160);

  // --- Radial glow ---
  const glow = ctx.createRadialGradient(W-60, 20, 0, W-60, 20, 160);
  glow.addColorStop(0, 'rgba(0,212,255,0.10)');
  glow.addColorStop(1, 'rgba(0,212,255,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, 160);

  // --- Brand label ---
  ctx.fillStyle = '#4a5568';
  ctx.font = '600 11px "Courier New", monospace';
  ctx.letterSpacing = '2px';
  ctx.fillText('AI ADDICTION TRACKER', 36, 40);

  // --- Date range ---
  const now = new Date();
  const from = new Date(now); from.setDate(now.getDate() - 6);
  const fmt2 = d => `${d.getDate()}/${d.getMonth()+1}/${d.getFullYear()}`;
  ctx.fillStyle = '#4a5568';
  ctx.font = '10px "Courier New", monospace';
  ctx.fillText(`${fmt2(from)} – ${fmt2(now)}`, 36, 58);

  // --- Score ---
  const info = getScoreInfo(score);
  ctx.fillStyle = info.color;
  ctx.font = 'bold 80px Arial, sans-serif';
  ctx.fillText(score + '%', 36, 140);

  // --- Score label ---
  ctx.fillStyle = '#a0aec0';
  ctx.font = '14px Arial, sans-serif';
  // strip emoji for canvas (emoji rendering varies)
  const labelText = info.label.replace(/[\u{1F300}-\u{1FFFF}]/gu, '').trim();
  ctx.fillText(labelText, 36, 162);

  // --- Divider ---
  ctx.strokeStyle = '#1e2a40';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(36, 180); ctx.lineTo(W - 36, 180);
  ctx.stroke();

  // --- Site bars ---
  const total = sumSites(weekSiteData);
  const sorted = Object.entries(weekSiteData).sort((a, b) => b[1] - a[1]).slice(0, 6);
  const barAreaX = 36;
  const barAreaW = W - 72;
  const rowH = 36;
  const startY = 196;

  sorted.forEach(([site, secs], i) => {
    const si = AI_SITES[site] || { name: site, color: '#4a5568', icon: '' };
    const pct = total > 0 ? secs / total : 0;
    const y = startY + i * rowH;

    // Site name
    ctx.fillStyle = '#e8edf5';
    ctx.font = 'bold 12px Arial, sans-serif';
    ctx.fillText(`${si.name}`, barAreaX, y + 13);

    // Time
    const timeStr = fmt(secs) + '  ' + Math.round(pct * 100) + '%';
    ctx.fillStyle = '#4a5568';
    ctx.font = '11px "Courier New", monospace';
    const tw = ctx.measureText(timeStr).width;
    ctx.fillText(timeStr, barAreaX + barAreaW - tw, y + 13);

    // Bar track
    ctx.fillStyle = '#161d2e';
    ctx.beginPath();
    ctx.roundRect(barAreaX, y + 18, barAreaW, 5, 3);
    ctx.fill();

    // Bar fill
    const { r, g, b } = hexToRgb(si.color);
    ctx.fillStyle = si.color;
    const fillW = Math.max(4, Math.round(pct * barAreaW));
    ctx.beginPath();
    ctx.roundRect(barAreaX, y + 18, fillW, 5, 3);
    ctx.fill();
  });

  // --- Footer ---
  ctx.fillStyle = '#1e2a40';
  ctx.fillRect(0, H - 36, W, 36);
  ctx.fillStyle = '#4a5568';
  ctx.font = '10px "Courier New", monospace';
  ctx.fillText('Được tạo bởi AI Addiction Tracker v1.1  ·  7 ngày qua', 36, H - 14);
  ctx.fillStyle = '#00d4ff';
  ctx.fillText(score + '%', W - 60, H - 14);

  return canvas;
}

// ── Share text ─────────────────────────────────────────────

function getShareText(score, weekSiteData) {
  const info = getScoreInfo(score);
  const sorted = Object.entries(weekSiteData).sort((a, b) => b[1] - a[1]).slice(0, 4);
  const lines = sorted.map(([site, secs]) => {
    const s = AI_SITES[site] || { name: site, icon: '' };
    return `  ${s.icon} ${s.name}: ${fmt(secs)}`;
  }).join('\n');
  return `🧪 AI Addiction Tracker\n\nMức độ nghiện của tôi: ${score}% — ${info.label}\n\n7 ngày qua:\n${lines}\n\n#AIAddiction #productivity`;
}

// ── Time Widget ────────────────────────────────────────────
// Đếm lên từ 00:00:00 kể từ khi popup mở
// + phiên đang active + total hôm nay

let _todaySecsStored = 0; // populated after loadData

function startTimeWidget() {
  const elTime = document.getElementById('twTime');
  const elDate = document.getElementById('twDate');
  const elDot  = document.getElementById('twDot');
  const elSite = document.getElementById('twSite');
  const elSessionTime = document.getElementById('twSessionTime');
  const elTotal = document.getElementById('twTotal');

  const popupOpenedAt = Date.now(); // stopwatch origin

  const dayNames = ['CN','T2','T3','T4','T5','T6','T7'];

  async function tick() {
    // Stopwatch: đếm từ 00:00:00 kể từ khi popup mở
    const elapsed = Math.floor((Date.now() - popupOpenedAt) / 1000);
    elTime.textContent = fmtTimer(elapsed);

    // Ngày hiện tại (vẫn hiện ngày để context)
    const now = new Date();
    const mo = now.getMonth() + 1;
    elDate.textContent = `${dayNames[now.getDay()]} ${now.getDate()}/${mo < 10 ? '0'+mo : mo}`;

    // Active session from background
    try {
      const resp = await chrome.runtime.sendMessage({ type: 'GET_ACTIVE' });
      if (resp && resp.hostname && resp.sessionStart) {
        const si = AI_SITES[resp.hostname] || { name: resp.hostname, color: '#00d4ff', icon: '🔗' };
        const sessionElapsed = Math.floor((Date.now() - resp.sessionStart) / 1000);
        elDot.className = 'tw-dot live';
        elSite.innerHTML = `<span style="color:${si.color}">${si.icon} ${si.name}</span>`;
        elSessionTime.textContent = `Phiên hiện tại: ${fmtTimer(sessionElapsed)}`;

        const liveTotal = _todaySecsStored + sessionElapsed;
        elTotal.textContent = fmt(liveTotal) + ' hôm nay';
      } else {
        elDot.className = 'tw-dot';
        elSite.innerHTML = `<span class="tw-idle">Không có phiên nào đang chạy</span>`;
        elSessionTime.textContent = '';
        elTotal.textContent = fmt(_todaySecsStored) + ' hôm nay';
      }
    } catch {
      elDot.className = 'tw-dot';
      elSite.innerHTML = `<span class="tw-idle">—</span>`;
      elTotal.textContent = fmt(_todaySecsStored) + ' hôm nay';
    }
  }

  tick();
  setInterval(tick, 1000);
}

// ── Main ───────────────────────────────────────────────────

async function main() {
  const { byDay, byWeek, byMonth } = await loadData();

  // Today
  const todayData = getTodayData(byDay);
  const todaySecs = sumSites(todayData);
  _todaySecsStored = todaySecs;
  document.getElementById('todayTotal').textContent = fmt(todaySecs) + ' hôm nay';

  // Score
  const score = calcScore(todaySecs);
  renderScore(score);

  // Week aggregate
  const thisWeek = getWeekKey();
  const weekData = byWeek[thisWeek] || {};
  const weekSecs = sumSites(weekData);

  // Top site this week
  const topSite = Object.entries(weekData).sort((a, b) => b[1] - a[1])[0];
  const longestName = topSite ? (AI_SITES[topSite[0]] || { name: topSite[0] }).name : '—';

  // Render all panels
  renderMiniStats(todaySecs, weekSecs, longestName);
  renderSiteBars('todaySites', todayData);

  // Week chart
  const weekLabels = [], weekValues = [];
  const dayNames = ['CN','T2','T3','T4','T5','T6','T7'];
  for (let i = 6; i >= 0; i--) {
    const key = getDateKey(-i);
    const d = new Date(); d.setDate(d.getDate() - i);
    weekLabels.push(i === 0 ? 'Hôm nay' : dayNames[d.getDay()]);
    weekValues.push(sumSites(byDay[key] || {}));
  }
  renderBarChart('weekChart', weekLabels, weekValues, 'weekTotal');

  const last7 = Array.from({length:7}, (_, i) => getDateKey(-i));
  const weekAggregate = aggregateSites(last7, byDay);
  renderSiteBars('weekSites', weekAggregate);

  // Month chart
  const monthLabels = ['T-4','T-3','T-2','T-1','T.này'];
  const monthValues = [0,0,0,0,0];
  for (let i = 29; i >= 0; i--) {
    const key = getDateKey(-i);
    const slot = 4 - Math.min(4, Math.floor(i / 7));
    monthValues[slot] += sumSites(byDay[key] || {});
  }
  renderBarChart('monthChart', monthLabels, monthValues, 'monthTotal');

  const last30 = Array.from({length:30}, (_, i) => getDateKey(-i));
  const monthAggregate = aggregateSites(last30, byDay);
  renderSiteBars('monthSites', monthAggregate);

  renderTips(score);
  renderShareModal(score, weekAggregate);

  // ── Tabs ──────────────────────────────────────────────
  document.querySelectorAll('.tab').forEach(tab => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
      document.querySelectorAll('.panel').forEach(p => p.classList.remove('active'));
      tab.classList.add('active');
      document.getElementById('panel-' + tab.dataset.tab).classList.add('active');
    });
  });

  // ── Share modal ────────────────────────────────────────
  document.getElementById('shareBtn').addEventListener('click', () => {
    document.getElementById('modalOverlay').classList.add('open');
  });
  document.getElementById('closeModal').addEventListener('click', () => {
    document.getElementById('modalOverlay').classList.remove('open');
  });
  document.getElementById('modalOverlay').addEventListener('click', e => {
    if (e.target === e.currentTarget) e.currentTarget.classList.remove('open');
  });

  // Copy text button
  document.getElementById('copyBtn').addEventListener('click', async () => {
    const btn = document.getElementById('copyBtn');
    const text = getShareText(score, weekAggregate);
    try {
      await navigator.clipboard.writeText(text);
      btn.textContent = '✅ Đã copy!';
    } catch {
      // Fallback for extension context
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      btn.textContent = '✅ Đã copy!';
    }
    setTimeout(() => { btn.textContent = '📋 Copy text'; }, 2500);
  });

  // Download image button — FIX: dùng Canvas thay vì html2canvas
  document.getElementById('imgBtn').addEventListener('click', async () => {
    const btn = document.getElementById('imgBtn');
    btn.textContent = '⏳ Đang tạo...';
    btn.disabled = true;
    try {
      const canvas = await generateShareImage(score, weekAggregate);
      canvas.toBlob(blob => {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `ai-addiction-${getDateKey()}.png`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        btn.textContent = '✅ Đã tải!';
        setTimeout(() => {
          btn.textContent = '🖼 Tải ảnh';
          btn.disabled = false;
        }, 2500);
      }, 'image/png');
    } catch (err) {
      console.error('Image generation error:', err);
      btn.textContent = '❌ Lỗi';
      btn.disabled = false;
      setTimeout(() => { btn.textContent = '🖼 Tải ảnh'; }, 2000);
    }
  });

  // ── Time widget ────────────────────────────────────────
  startTimeWidget();
}

main();
