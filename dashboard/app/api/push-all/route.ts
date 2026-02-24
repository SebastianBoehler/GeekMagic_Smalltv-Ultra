import { NextRequest, NextResponse } from "next/server";
import { renderCryptoWidget, renderWeatherWidget, renderTransitWidget, renderClockWidget } from "@/lib/renderer";
import { fetchCryptoPrice, fetchCryptoSparkline, fetchWeather, fetchTransit } from "@/lib/data-sources";
import { pushImageToDevice, activateSlideshow, clearImageDir } from "@/lib/device";

export const maxDuration = 60;

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { config } = body;

    if (!config.deviceIp) {
      return NextResponse.json({ error: "Device IP not configured" }, { status: 400 });
    }

    const results: { widget: string; ok: boolean; error?: string }[] = [];

    // Render all widgets in parallel
    const renders = await Promise.allSettled([
      (async () => {
        const [crypto, sparkline] = await Promise.all([
          fetchCryptoPrice(config.coinId ?? "bitcoin", config.cryptoCurrency ?? "usd"),
          fetchCryptoSparkline(config.coinId ?? "bitcoin"),
        ]);
        return { name: "crypto.jpg", buf: await renderCryptoWidget(crypto, sparkline) };
      })(),
      (async () => {
        if (!config.weatherApiKey) throw new Error("No weather API key");
        const weather = await fetchWeather(config.weatherCity, config.weatherApiKey, config.weatherUnit);
        return { name: "weather.jpg", buf: await renderWeatherWidget(weather) };
      })(),
      (async () => {
        const transit = await fetchTransit(config.transitStationId, config.transitApiBase);
        return { name: "transit.jpg", buf: await renderTransitWidget(transit) };
      })(),
      (async () => {
        return { name: "clock.jpg", buf: await renderClockWidget() };
      })(),
    ]);

    // Clear /image/ directory first so only our fresh widgets are cycled
    await clearImageDir(config.deviceIp);

    // Upload each rendered widget sequentially (ESP8266 can't handle parallel uploads)
    // uploadOnly=true: skip set?img= so the device doesn't lock to a single image
    for (const result of renders) {
      if (result.status === "fulfilled") {
        const { name, buf } = result.value;
        try {
          await pushImageToDevice(config.deviceIp, buf, name, true);
          results.push({ widget: name, ok: true });
        } catch (e) {
          results.push({ widget: name, ok: false, error: (e as Error).message });
        }
      } else {
        results.push({ widget: "unknown", ok: false, error: result.reason?.message });
      }
    }

    // Activate slideshow via theme_list API (sw_en=1, theme_interval in seconds)
    const intervalSeconds = config.slideshowIntervalSeconds ?? 10;
    await activateSlideshow(config.deviceIp, intervalSeconds);

    return NextResponse.json({ ok: true, results, intervalSeconds });
  } catch (err) {
    console.error("Push-all error:", err);
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
