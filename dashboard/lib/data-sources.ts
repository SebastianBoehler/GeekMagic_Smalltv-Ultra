// ── Crypto price via CoinGecko (no API key required for public endpoints) ──
export interface CryptoData {
  coinId: string;
  symbol: string;
  name: string;
  price: number;
  change24h: number;
  high24h: number;
  low24h: number;
  currency: string;
}

export const SUPPORTED_COINS: { id: string; symbol: string; label: string }[] = [
  { id: "bitcoin", symbol: "BTC", label: "Bitcoin" },
  { id: "ethereum", symbol: "ETH", label: "Ethereum" },
  { id: "solana", symbol: "SOL", label: "Solana" },
  { id: "binancecoin", symbol: "BNB", label: "BNB" },
  { id: "ripple", symbol: "XRP", label: "XRP" },
  { id: "cardano", symbol: "ADA", label: "Cardano" },
  { id: "dogecoin", symbol: "DOGE", label: "Dogecoin" },
  { id: "avalanche-2", symbol: "AVAX", label: "Avalanche" },
  { id: "chainlink", symbol: "LINK", label: "Chainlink" },
  { id: "polkadot", symbol: "DOT", label: "Polkadot" },
];

export async function fetchCryptoPrice(coinId = "bitcoin", currency = "usd"): Promise<CryptoData> {
  const res = await fetch(
    `https://api.coingecko.com/api/v3/coins/${coinId}?localization=false&tickers=false&market_data=true&community_data=false&developer_data=false`,
    { next: { revalidate: 60 } },
  );
  if (!res.ok) throw new Error("CoinGecko fetch failed");
  const data = await res.json();
  const md = data.market_data;
  return {
    coinId,
    symbol: (data.symbol as string).toUpperCase(),
    name: data.name as string,
    price: md.current_price[currency],
    change24h: md.price_change_percentage_24h,
    high24h: md.high_24h[currency],
    low24h: md.low_24h[currency],
    currency,
  };
}

/** @deprecated use fetchCryptoPrice */
export const fetchBtcPrice = (currency = "usd") => fetchCryptoPrice("bitcoin", currency);
export type BtcData = CryptoData;

// ── OpenWeatherMap ──
export interface WeatherData {
  city: string;
  temp: number;
  feels_like: number;
  humidity: number;
  description: string;
  icon: string;
  unit: "C" | "F";
}

export async function fetchWeather(city: string, apiKey: string, unit: "metric" | "imperial" = "metric"): Promise<WeatherData> {
  const res = await fetch(`https://api.openweathermap.org/data/2.5/weather?q=${encodeURIComponent(city)}&appid=${apiKey}&units=${unit}`, {
    next: { revalidate: 300 },
  });
  if (!res.ok) throw new Error("OpenWeatherMap fetch failed");
  const data = await res.json();
  return {
    city: data.name,
    temp: Math.round(data.main.temp),
    feels_like: Math.round(data.main.feels_like),
    humidity: data.main.humidity,
    description: data.weather[0].description,
    icon: data.weather[0].icon,
    unit: unit === "metric" ? "C" : "F",
  };
}

// ── Public transit via ÖPNV (Germany) / generic fallback ──
export interface Departure {
  line: string;
  direction: string;
  departure: string; // HH:MM or "X min"
  delay: number; // minutes
  platform?: string;
}

export interface TransitData {
  station: string;
  departures: Departure[];
}

export async function fetchTransit(stationId: string, apiBase: string): Promise<TransitData> {
  // Upgrade v5 base URLs to v6 automatically (v5 returns null)
  const base = apiBase.replace(/\/v5\./, "/v6.");
  const res = await fetch(`${base}/stops/${stationId}/departures?results=8&duration=90`, { next: { revalidate: 60 } });
  if (!res.ok) throw new Error(`Transit fetch failed (${res.status})`);
  const data = await res.json();

  const rows: Record<string, unknown>[] = Array.isArray(data) ? data : (data?.departures ?? []);
  if (!rows.length) throw new Error("No departures returned");

  const departures: Departure[] = rows.slice(0, 6).map((d) => {
    // `delay` field is in seconds in HAFAS v6
    const delaySec = typeof d.delay === "number" ? d.delay : 0;
    const delayMin = Math.round(delaySec / 60);
    const when = d.when ? new Date(d.when as string) : new Date(d.plannedWhen as string);
    const hh = when.getHours().toString().padStart(2, "0");
    const mm = when.getMinutes().toString().padStart(2, "0");
    const line = d.line as Record<string, unknown>;
    return {
      line: (line?.name as string) ?? "?",
      direction: (d.direction as string) ?? "",
      departure: `${hh}:${mm}`,
      delay: delayMin,
      platform: (d.platform ?? d.plannedPlatform) as string | undefined,
    };
  });

  // Station name: prefer stop.station.name, then stop.name, then stationId
  const firstStop = rows[0] as Record<string, unknown>;
  const stop = firstStop?.stop as Record<string, unknown> | undefined;
  const station = ((stop?.station as Record<string, unknown>)?.name as string) || (stop?.name as string) || stationId;

  return { station, departures };
}

// ── BTC sparkline (last 7 days) ──
export interface SparklineData {
  prices: number[];
  timestamps: number[];
}

export async function fetchCryptoSparkline(coinId = "bitcoin"): Promise<SparklineData> {
  const res = await fetch(
    `https://api.coingecko.com/api/v3/coins/${coinId}?localization=false&tickers=false&market_data=true&sparkline=true&community_data=false&developer_data=false`,
    { next: { revalidate: 300 } },
  );
  if (!res.ok) throw new Error("Sparkline fetch failed");
  const data = await res.json();
  const prices: number[] = data.market_data?.sparkline_7d?.price ?? [];
  const slice = prices.slice(-24);
  return {
    prices: slice,
    timestamps: slice.map((_, i) => Date.now() - (slice.length - 1 - i) * 3600_000),
  };
}

/** @deprecated use fetchCryptoSparkline */
export const fetchBtcSparkline = () => fetchCryptoSparkline("bitcoin");
