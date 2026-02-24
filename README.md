# SmallTV Ultra Dashboard

<p align="center">
  <img src="docs/previews/crypto.jpg" width="160" alt="Crypto widget" />
  <img src="docs/previews/weather.jpg" width="160" alt="Weather widget" />
  <img src="docs/previews/transit.jpg" width="160" alt="Transit widget" />
  <img src="docs/previews/clock.jpg" width="160" alt="Clock widget" />
</p>

<p align="center">
  <strong>A modern companion dashboard for the GeekMagic SmallTV Ultra.</strong><br/>
  Push live data widgets directly to your device — no custom firmware, no flashing required.
</p>

<p align="center">
  <img alt="Next.js" src="https://img.shields.io/badge/Next.js-16-black?logo=next.js" />
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-5-blue?logo=typescript" />
  <img alt="License" src="https://img.shields.io/badge/license-MIT-green" />
  <img alt="Firmware" src="https://img.shields.io/badge/firmware-stock%20OG-orange" />
</p>

---

## Widgets

| Preview                               | Widget      | Data source                                             | API key   |
| ------------------------------------- | ----------- | ------------------------------------------------------- | --------- |
| ![Crypto](docs/previews/crypto.jpg)   | **Crypto**  | CoinGecko public API — live price, 24h sparkline, H/L   | None      |
| ![Weather](docs/previews/weather.jpg) | **Weather** | OpenWeatherMap — temp, conditions, feels like, humidity | Free tier |
| ![Transit](docs/previews/transit.jpg) | **Transit** | HAFAS public transport APIs — live departure board      | None      |
| ![Clock](docs/previews/clock.jpg)     | **Clock**   | System time — analog + digital, auto-refreshed          | None      |

Supports **10 coins** (BTC, ETH, SOL, BNB, XRP, ADA, DOGE, AVAX, LINK, DOT) across 5 currencies (USD, EUR, GBP, CHF, JPY).

---

## How it works

The stock firmware exposes a local HTTP API. This dashboard renders **240×240 JPEG widgets server-side** (Node.js + `@napi-rs/canvas`) and pushes them on demand or on a schedule.

```
POST http://<ip>/doUpload?dir=/image/          # upload JPEG
GET  http://<ip>/set?img=/image/file.jpg       # display single image
GET  http://<ip>/set?i_i=<s>&autoplay=1        # slideshow interval + start cycling
GET  http://<ip>/set?clear=image               # clear /image/ directory
GET  http://<ip>/set?brt=80                    # brightness 0–100
GET  http://<ip>/space.json                    # storage / online check
```

---

## Getting started

### 1 · Set up your device

1. Power on via USB-A
2. Connect to the **`GIFTV`** hotspot
3. Open `http://192.168.4.1` → enter your 2.4 GHz WiFi credentials
4. Device reboots and shows its local IP on screen
5. _(Optional)_ Flash the latest firmware via `http://<ip>/update` from [GeekMagicClock/smalltv-ultra](https://github.com/GeekMagicClock/smalltv-ultra)

> **Factory reset:** plug in → unplug during the progress bar, repeat 3× — the `GIFTV` hotspot reappears.

### 2 · Run the dashboard

```bash
cd dashboard
bun install
bun run dev
```

Open [http://localhost:3000](http://localhost:3000).

### 3 · Configure

1. **Device tab** → enter device IP → **Test Connection**
2. **Widgets tab** → select a widget, configure it → **Preview** to see a live render
3. **Push to Device** → sends a single widget immediately
4. **Push All as Slideshow** → clears `/image/`, uploads all widgets, starts cycling
5. _(Optional)_ Enable **Auto-push** in the Device tab to re-render and push on a schedule

---

## Push modes

### Single push

Renders the selected widget and displays it immediately via `set?img=`.

### Push All (Slideshow)

1. Clears `/image/` on the device (`set?clear=image`)
2. Renders all widgets in parallel
3. Uploads each sequentially (`crypto.jpg`, `weather.jpg`, `transit.jpg`, `clock.jpg`)
4. Activates Photo Album autoplay (`set?i_i=<seconds>&autoplay=1`)

Configure the **slideshow interval** (seconds per slide) in the Widgets tab.

### Auto-push

Re-renders and re-pushes the active widget on a timer (default: 30 s). Required to keep the clock widget live, since each push is a static JPEG snapshot.

---

## Transit setup

Uses free [HAFAS-compatible REST APIs](https://github.com/public-transport). No account required.

| Country          | API base URL                     |
| ---------------- | -------------------------------- |
| 🇩🇪 Deutsche Bahn | `https://v6.db.transport.rest`   |
| 🇦🇹 ÖBB           | `https://v6.oebb.transport.rest` |
| 🇨🇭 SBB           | `https://v6.vbl.transport.rest`  |

Find your station ID: `https://v6.db.transport.rest/stops?query=Berlin`

---

## Project structure

```
dashboard/
├── app/
│   └── api/
│       ├── render/       POST → render widget → return JPEG
│       ├── push/         POST → render + push single widget
│       ├── push-all/     POST → clear + upload all + activate slideshow
│       └── device/       GET ping | POST brightness
├── components/
│   ├── Dashboard.tsx     main UI
│   └── DevicePreview.tsx live preview panel
├── lib/
│   ├── renderer.ts       canvas widget rendering (240×240 JPEG)
│   ├── data-sources.ts   CoinGecko · OpenWeatherMap · HAFAS
│   ├── device.ts         HTTP push to SmallTV (raw TCP multipart)
│   └── config.ts         AppConfig type + defaults
└── scripts/
    └── render-previews.ts  generate docs/previews/*.jpg
```

---

## Development

```bash
bun run dev      # start dev server on :3000
bun run build    # production build
bun run lint     # eslint

# Regenerate widget preview images for docs
bun scripts/render-previews.ts
```

---

## Tech stack

| Layer           | Technology                                                       |
| --------------- | ---------------------------------------------------------------- |
| Framework       | Next.js 16 (App Router)                                          |
| Language        | TypeScript 5                                                     |
| UI              | Tailwind CSS + shadcn/ui + Lucide icons                          |
| Rendering       | `@napi-rs/canvas` (server-side, no browser)                      |
| Package manager | Bun                                                              |
| Device comms    | Raw TCP multipart (bypasses Node.js `http` duplicate header bug) |

---

## Links

- [GeekMagicClock/smalltv-ultra](https://github.com/GeekMagicClock/smalltv-ultra) — official firmware
- [adrienbrault/geekmagic-hacs](https://github.com/adrienbrault/geekmagic-hacs) — Home Assistant integration
- [bvweerd/geekmagic-tv-esp8266](https://github.com/bvweerd/geekmagic-tv-esp8266) — open-source alternative firmware
- [CoinGecko public API](https://www.coingecko.com/en/api)
- [OpenWeatherMap free API](https://openweathermap.org/api)
- [public-transport HAFAS APIs](https://github.com/public-transport)

---

## License

MIT
