import { createCanvas, CanvasRenderingContext2D } from "@napi-rs/canvas";
import type { CryptoData, WeatherData, TransitData, SparklineData } from "./data-sources";

const W = 240;
const H = 240;

function hexToRgb(hex: string) {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `${r}, ${g}, ${b}`;
}

// Draw a rounded rectangle path
function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.arcTo(x + w, y, x + w, y + r, r);
  ctx.lineTo(x + w, y + h - r);
  ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
  ctx.lineTo(x + r, y + h);
  ctx.arcTo(x, y + h, x, y + h - r, r);
  ctx.lineTo(x, y + r);
  ctx.arcTo(x, y, x + r, y, r);
  ctx.closePath();
}

const CURRENCY_SYMBOLS: Record<string, string> = {
  usd: "$",
  eur: "€",
  gbp: "£",
  chf: "CHF ",
  jpy: "¥",
};

function currSym(currency: string) {
  return CURRENCY_SYMBOLS[currency.toLowerCase()] ?? currency.toUpperCase() + " ";
}

function formatPrice(price: number, currency = "usd"): string {
  const s = currSym(currency);
  if (price >= 1_000_000) return `${s}${(price / 1_000_000).toFixed(2)}M`;
  if (price >= 1000) return `${s}${(price / 1000).toFixed(1)}k`;
  if (price < 1) return `${s}${price.toFixed(4)}`;
  return `${s}${price.toFixed(2)}`;
}

function formatLargePrice(price: number, currency = "usd"): string {
  const s = currSym(currency);
  if (price >= 1_000_000) return `${s}${(price / 1_000_000).toFixed(2)}M`;
  if (price >= 1000) return `${s}${price.toLocaleString("en-US", { maximumFractionDigits: 0 })}`;
  if (price < 1) return `${s}${price.toFixed(4)}`;
  return `${s}${price.toFixed(2)}`;
}

// Coin accent colour map — fallback to orange
const COIN_COLORS: Record<string, string> = {
  bitcoin: "#f7931a",
  ethereum: "#627eea",
  solana: "#9945ff",
  binancecoin: "#f3ba2f",
  ripple: "#346aa9",
  cardano: "#0033ad",
  dogecoin: "#c2a633",
  "avalanche-2": "#e84142",
  chainlink: "#2a5ada",
  polkadot: "#e6007a",
};

// ── Crypto Widget ────────────────────────────────────────────────────────────
export async function renderCryptoWidget(coin: CryptoData, sparkline: SparklineData): Promise<Buffer> {
  const canvas = createCanvas(W, H);
  const ctx = canvas.getContext("2d");
  const accentColor = COIN_COLORS[coin.coinId] ?? "#f7931a";

  // Background
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, "#0f0c29");
  bg.addColorStop(1, "#1a1040");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Accent top bar
  ctx.fillStyle = accentColor;
  ctx.fillRect(0, 0, W, 3);

  // Ticker symbol as header
  ctx.font = "bold 14px sans-serif";
  ctx.fillStyle = accentColor;
  ctx.fillText(coin.symbol, 12, 23);

  // Timestamp
  const now = new Date();
  ctx.font = "10px sans-serif";
  ctx.fillStyle = "#6b7280";
  ctx.textAlign = "right";
  ctx.fillText(`${now.getHours().toString().padStart(2, "0")}:${now.getMinutes().toString().padStart(2, "0")}`, W - 12, 23);
  ctx.textAlign = "left";

  // Price
  ctx.font = "bold 30px sans-serif";
  ctx.fillStyle = "#ffffff";
  ctx.fillText(formatLargePrice(coin.price, coin.currency), 12, 60);

  // Change badge
  const positive = coin.change24h >= 0;
  const badgeColor = positive ? "#10b981" : "#ef4444";
  const changeText = `${positive ? "+" : ""}${coin.change24h.toFixed(2)}%`;

  ctx.font = "bold 11px sans-serif";
  const tw = ctx.measureText(changeText).width;
  roundRect(ctx, 12, 68, tw + 14, 18, 4);
  ctx.fillStyle = `rgba(${hexToRgb(badgeColor)}, 0.25)`;
  ctx.fill();
  ctx.strokeStyle = badgeColor;
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = badgeColor;
  ctx.fillText(changeText, 19, 81);

  // Sparkline chart
  const chartY = 98;
  const chartH = 80;
  const chartX = 10;
  const chartW = W - 20;
  const prices = sparkline.prices;
  const minP = Math.min(...prices);
  const maxP = Math.max(...prices);
  const range = maxP - minP || 1;

  const toX = (i: number) => chartX + (i / (prices.length - 1)) * chartW;
  const toY = (p: number) => chartY + chartH - ((p - minP) / range) * chartH;

  const rgb = hexToRgb(accentColor);
  const fillGrad = ctx.createLinearGradient(0, chartY, 0, chartY + chartH);
  fillGrad.addColorStop(0, `rgba(${rgb}, 0.35)`);
  fillGrad.addColorStop(1, `rgba(${rgb}, 0.0)`);

  ctx.beginPath();
  ctx.moveTo(toX(0), toY(prices[0]));
  for (let i = 1; i < prices.length; i++) ctx.lineTo(toX(i), toY(prices[i]));
  ctx.lineTo(toX(prices.length - 1), chartY + chartH);
  ctx.lineTo(toX(0), chartY + chartH);
  ctx.closePath();
  ctx.fillStyle = fillGrad;
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(toX(0), toY(prices[0]));
  for (let i = 1; i < prices.length; i++) ctx.lineTo(toX(i), toY(prices[i]));
  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 2;
  ctx.stroke();

  // 24h High / Low
  ctx.font = "10px sans-serif";
  ctx.fillStyle = "#6b7280";
  ctx.fillText("24h H", 12, 192);
  ctx.fillText("24h L", 120, 192);

  ctx.font = "bold 11px sans-serif";
  ctx.fillStyle = "#10b981";
  ctx.fillText(formatPrice(coin.high24h, coin.currency), 12, 206);
  ctx.fillStyle = "#ef4444";
  ctx.fillText(formatPrice(coin.low24h, coin.currency), 120, 206);

  ctx.strokeStyle = "#374151";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(12, 213);
  ctx.lineTo(W - 12, 213);
  ctx.stroke();

  ctx.font = "9px sans-serif";
  ctx.fillStyle = "#4b5563";
  ctx.fillText(`${coin.symbol} via CoinGecko · updates every 60s`, 12, 228);

  return canvas.toBuffer("image/jpeg", 92);
}

/** @deprecated use renderCryptoWidget */
export const renderBtcWidget = renderCryptoWidget;

// ── Weather Widget ──────────────────────────────────────────────────────────
export async function renderWeatherWidget(w: WeatherData): Promise<Buffer> {
  const canvas = createCanvas(W, H);
  const ctx = canvas.getContext("2d");

  // Background
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, "#0c1445");
  bg.addColorStop(1, "#1e3a5f");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Top accent
  const bar = ctx.createLinearGradient(0, 0, W, 0);
  bar.addColorStop(0, "#38bdf8");
  bar.addColorStop(1, "#0ea5e9");
  ctx.fillStyle = bar;
  ctx.fillRect(0, 0, W, 3);

  // City
  ctx.font = "bold 13px sans-serif";
  ctx.fillStyle = "#38bdf8";
  ctx.fillText("☁ " + w.city.toUpperCase(), 12, 22);

  // Time
  const now = new Date();
  ctx.font = "10px sans-serif";
  ctx.fillStyle = "#6b7280";
  ctx.textAlign = "right";
  ctx.fillText(`${now.getHours().toString().padStart(2, "0")}:${now.getMinutes().toString().padStart(2, "0")}`, W - 12, 22);
  ctx.textAlign = "left";

  // Big weather icon (emoji approximation via text)
  const iconMap: Record<string, string> = {
    "01d": "☀️",
    "01n": "🌙",
    "02d": "⛅",
    "02n": "⛅",
    "03d": "☁️",
    "03n": "☁️",
    "04d": "☁️",
    "04n": "☁️",
    "09d": "🌧️",
    "09n": "🌧️",
    "10d": "🌦️",
    "10n": "🌦️",
    "11d": "⛈️",
    "11n": "⛈️",
    "13d": "❄️",
    "13n": "❄️",
    "50d": "🌫️",
    "50n": "🌫️",
  };
  const icon = iconMap[w.icon] ?? "🌡️";

  ctx.font = "60px sans-serif";
  ctx.fillText(icon, 130, 100);

  // Temperature
  ctx.font = "bold 52px sans-serif";
  ctx.fillStyle = "#ffffff";
  ctx.fillText(`${w.temp}°`, 12, 100);

  // Unit
  ctx.font = "bold 18px sans-serif";
  ctx.fillStyle = "#38bdf8";
  ctx.fillText(w.unit, 12, 122);

  // Description
  ctx.font = "12px sans-serif";
  ctx.fillStyle = "#94a3b8";
  ctx.fillText(w.description.charAt(0).toUpperCase() + w.description.slice(1), 12, 142);

  // Divider
  ctx.strokeStyle = "#1e3a5f";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(12, 152);
  ctx.lineTo(W - 12, 152);
  ctx.stroke();

  // Feels like / Humidity row
  const stats = [
    { label: "Feels like", value: `${w.feels_like}°${w.unit}` },
    { label: "Humidity", value: `${w.humidity}%` },
  ];
  stats.forEach((s, i) => {
    const x = 12 + i * 110;
    ctx.font = "10px sans-serif";
    ctx.fillStyle = "#6b7280";
    ctx.fillText(s.label, x, 170);
    ctx.font = "bold 14px sans-serif";
    ctx.fillStyle = "#e2e8f0";
    ctx.fillText(s.value, x, 188);
  });

  // Divider
  ctx.strokeStyle = "#1e3a5f";
  ctx.beginPath();
  ctx.moveTo(12, 198);
  ctx.lineTo(W - 12, 198);
  ctx.stroke();

  // Footer
  ctx.font = "9px sans-serif";
  ctx.fillStyle = "#4b5563";
  ctx.fillText("via OpenWeatherMap · updates every 5min", 12, 213);

  // Date
  const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  ctx.font = "bold 11px sans-serif";
  ctx.fillStyle = "#38bdf8";
  ctx.fillText(`${days[now.getDay()]} ${now.getDate()} ${months[now.getMonth()]} ${now.getFullYear()}`, 12, 230);

  return canvas.toBuffer("image/jpeg", 92);
}

// ── Transit Widget ──────────────────────────────────────────────────────────
export async function renderTransitWidget(t: TransitData): Promise<Buffer> {
  const canvas = createCanvas(W, H);
  const ctx = canvas.getContext("2d");

  // Background
  ctx.fillStyle = "#0a0f1e";
  ctx.fillRect(0, 0, W, H);

  // Top accent
  const bar = ctx.createLinearGradient(0, 0, W, 0);
  bar.addColorStop(0, "#f59e0b");
  bar.addColorStop(1, "#d97706");
  ctx.fillStyle = bar;
  ctx.fillRect(0, 0, W, 3);

  // Station name
  ctx.font = "bold 11px sans-serif";
  ctx.fillStyle = "#f59e0b";
  ctx.fillText("🚌 " + t.station.toUpperCase().slice(0, 26), 8, 20);

  // Time
  const now = new Date();
  ctx.font = "10px sans-serif";
  ctx.fillStyle = "#6b7280";
  ctx.textAlign = "right";
  ctx.fillText(`${now.getHours().toString().padStart(2, "0")}:${now.getMinutes().toString().padStart(2, "0")}`, W - 8, 20);
  ctx.textAlign = "left";

  // Header row
  ctx.fillStyle = "#1f2937";
  ctx.fillRect(0, 26, W, 16);
  ctx.font = "bold 9px sans-serif";
  ctx.fillStyle = "#9ca3af";
  ctx.fillText("LINE", 8, 37);
  ctx.fillText("DIRECTION", 50, 37);
  ctx.fillText("DEP", 182, 37);
  ctx.fillText("DLY", 215, 37);

  // Departure rows
  const rowH = 31;
  const startY = 44;

  t.departures.slice(0, 6).forEach((dep, i) => {
    const y = startY + i * rowH;

    // Alternating row bg
    if (i % 2 === 0) {
      ctx.fillStyle = "rgba(255,255,255,0.03)";
      ctx.fillRect(0, y, W, rowH);
    }

    // Line badge
    const lineColors: Record<string, string> = {
      U: "#1d4ed8",
      S: "#16a34a",
      Bus: "#9333ea",
      Tram: "#dc2626",
    };
    const prefix = dep.line.match(/^[A-Za-z]+/)?.[0] ?? "Bus";
    const badgeColor = lineColors[prefix] ?? "#374151";

    roundRect(ctx, 6, y + 6, 36, 18, 4);
    ctx.fillStyle = badgeColor;
    ctx.fill();
    ctx.font = "bold 10px sans-serif";
    ctx.fillStyle = "#ffffff";
    ctx.textAlign = "center";
    ctx.fillText(dep.line.slice(0, 5), 24, y + 19);
    ctx.textAlign = "left";

    // Direction (truncated)
    ctx.font = "11px sans-serif";
    ctx.fillStyle = "#e5e7eb";
    ctx.fillText(dep.direction.slice(0, 15), 50, y + 15);

    // Platform
    if (dep.platform) {
      ctx.font = "9px sans-serif";
      ctx.fillStyle = "#6b7280";
      ctx.fillText(`Pl. ${dep.platform}`, 50, y + 26);
    }

    // Departure time
    ctx.font = "bold 12px sans-serif";
    ctx.fillStyle = dep.delay > 2 ? "#ef4444" : "#10b981";
    ctx.textAlign = "right";
    ctx.fillText(dep.departure, W - 40, y + 18);

    // Delay
    ctx.font = "10px sans-serif";
    ctx.fillStyle = dep.delay > 0 ? "#f59e0b" : "#6b7280";
    ctx.fillText(dep.delay > 0 ? `+${dep.delay}` : "On", W - 6, y + 18);
    ctx.textAlign = "left";

    // Row separator
    ctx.strokeStyle = "#1f2937";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, y + rowH);
    ctx.lineTo(W, y + rowH);
    ctx.stroke();
  });

  // Footer
  ctx.font = "9px sans-serif";
  ctx.fillStyle = "#374151";
  ctx.fillText("Live departures · updates every 60s", 8, 237);

  return canvas.toBuffer("image/jpeg", 92);
}

// ── Clock Widget ─────────────────────────────────────────────────────────────
export async function renderClockWidget(): Promise<Buffer> {
  const canvas = createCanvas(W, H);
  const ctx = canvas.getContext("2d");
  const now = new Date();

  // Background
  const bg = ctx.createRadialGradient(120, 120, 20, 120, 120, 130);
  bg.addColorStop(0, "#1a1a2e");
  bg.addColorStop(1, "#0d0d1a");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  const CX = 120;
  const CY = 100; // shifted up from 110 to give bottom text more room
  const R = 84; // slightly smaller radius

  // Clock circle
  ctx.beginPath();
  ctx.arc(CX, CY, R, 0, Math.PI * 2);
  ctx.strokeStyle = "#374151";
  ctx.lineWidth = 2;
  ctx.stroke();

  // Hour marks
  for (let i = 0; i < 12; i++) {
    const angle = (i * Math.PI) / 6 - Math.PI / 2;
    const inner = i % 3 === 0 ? R - 14 : R - 8;
    ctx.beginPath();
    ctx.moveTo(CX + Math.cos(angle) * inner, CY + Math.sin(angle) * inner);
    ctx.lineTo(CX + Math.cos(angle) * (R - 2), CY + Math.sin(angle) * (R - 2));
    ctx.strokeStyle = i % 3 === 0 ? "#6b7280" : "#374151";
    ctx.lineWidth = i % 3 === 0 ? 2 : 1;
    ctx.stroke();
  }

  const h = now.getHours() % 12;
  const m = now.getMinutes();
  const s = now.getSeconds();

  // Hour hand
  const hourAngle = ((h + m / 60) * Math.PI) / 6 - Math.PI / 2;
  ctx.beginPath();
  ctx.moveTo(CX, CY);
  ctx.lineTo(CX + Math.cos(hourAngle) * 50, CY + Math.sin(hourAngle) * 50);
  ctx.strokeStyle = "#e5e7eb";
  ctx.lineWidth = 4;
  ctx.lineCap = "round";
  ctx.stroke();

  // Minute hand
  const minAngle = ((m + s / 60) * Math.PI) / 30 - Math.PI / 2;
  ctx.beginPath();
  ctx.moveTo(CX, CY);
  ctx.lineTo(CX + Math.cos(minAngle) * 68, CY + Math.sin(minAngle) * 68);
  ctx.strokeStyle = "#e5e7eb";
  ctx.lineWidth = 3;
  ctx.stroke();

  // Second hand
  const secAngle = (s * Math.PI) / 30 - Math.PI / 2;
  ctx.beginPath();
  ctx.moveTo(CX, CY);
  ctx.lineTo(CX + Math.cos(secAngle) * 74, CY + Math.sin(secAngle) * 74);
  ctx.strokeStyle = "#f7931a";
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Center dot
  ctx.beginPath();
  ctx.arc(CX, CY, 5, 0, Math.PI * 2);
  ctx.fillStyle = "#f7931a";
  ctx.fill();

  // Digital time
  const hh = now.getHours().toString().padStart(2, "0");
  const mm = m.toString().padStart(2, "0");
  ctx.font = "bold 22px sans-serif";
  ctx.fillStyle = "#ffffff";
  ctx.textAlign = "center";
  ctx.fillText(`${hh}:${mm}`, CX, 208);

  // Date
  const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  ctx.font = "11px sans-serif";
  ctx.fillStyle = "#6b7280";
  ctx.fillText(`${days[now.getDay()]}, ${now.getDate()} ${months[now.getMonth()]} ${now.getFullYear()}`, CX, 226);
  ctx.textAlign = "left";

  return canvas.toBuffer("image/jpeg", 92);
}
