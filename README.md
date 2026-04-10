# 🧪 AI Addiction Tracker

> Bạn có nghiện AI không? Theo dõi thời gian dùng ChatGPT, Claude, Gemini — theo ngày/tuần/tháng.

## Tính năng

- **Real-time tracking** — đếm giây khi tab AI đang active
- **Addiction Score** — thang điểm 0–100% dựa trên thời gian dùng
- **Biểu đồ theo ngày/tuần/tháng**
- **Top sites** — site nào bạn dùng nhiều nhất
- **Mẹo giảm nghiện** — tips thực tế
- **Chia sẻ** — copy text để share lên mạng xã hội

## Sites được theo dõi

| Site | AI |
|---|---|
| chat.openai.com / chatgpt.com | ChatGPT |
| claude.ai | Claude |
| gemini.google.com | Gemini |
| copilot.microsoft.com | Copilot |
| perplexity.ai | Perplexity |
| poe.com | Poe |

## Cài đặt

### Chrome / Edge / Brave (Manifest V3)

1. Mở `chrome://extensions` (hoặc `edge://extensions`)
2. Bật **Developer mode** (góc trên phải)
3. Click **Load unpacked**
4. Chọn thư mục `ai-addiction-tracker/`
5. Done! Icon xuất hiện trên toolbar

### Firefox (Manifest V2)

1. Copy `manifest-firefox.json` → `manifest.json` (replace)
2. Mở `about:debugging`
3. Click **This Firefox** → **Load Temporary Add-on**
4. Chọn file `manifest.json`

Hoặc submit lên [addons.mozilla.org](https://addons.mozilla.org) với manifest-firefox.json.

## Publish lên Store

### Chrome Web Store
```bash
# Zip toàn bộ folder (dùng manifest.json MV3)
zip -r ai-addiction-tracker.zip . -x "*.git*" -x "manifest-firefox.json"
# Upload tại: https://chrome.google.com/webstore/devconsole
```

### Firefox Add-ons
```bash
# Rename manifest-firefox.json → manifest.json trước
zip -r ai-addiction-tracker-firefox.zip . -x "*.git*" -x "manifest.json.bak"
# Upload tại: https://addons.mozilla.org/developers/
```

### Microsoft Edge Add-ons
Dùng cùng file zip với Chrome Web Store.

## Scoring

| Score | Mức độ |
|---|---|
| 0–15% | 🌱 Người dùng lành mạnh |
| 15–35% | ☕ Dùng bình thường |
| 35–60% | ⚡ Đang quen dần |
| 60–85% | 🔥 Nghiện nặng |
| 85–100% | 💀 Nghiện cực kỳ nặng |
