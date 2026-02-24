import { NextRequest, NextResponse } from "next/server";
import { renderCryptoWidget, renderWeatherWidget, renderTransitWidget, renderClockWidget } from "@/lib/renderer";
import { fetchCryptoPrice, fetchCryptoSparkline, fetchWeather, fetchTransit } from "@/lib/data-sources";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { widget, config } = body;

    let imageBuffer: Buffer;

    switch (widget) {
      case "crypto": {
        const [crypto, sparkline] = await Promise.all([
          fetchCryptoPrice(config.coinId ?? "bitcoin", config.cryptoCurrency ?? "usd"),
          fetchCryptoSparkline(config.coinId ?? "bitcoin"),
        ]);
        imageBuffer = await renderCryptoWidget(crypto, sparkline);
        break;
      }
      case "weather": {
        if (!config.weatherApiKey) {
          return NextResponse.json({ error: "OpenWeatherMap API key required" }, { status: 400 });
        }
        const weather = await fetchWeather(config.weatherCity, config.weatherApiKey, config.weatherUnit);
        imageBuffer = await renderWeatherWidget(weather);
        break;
      }
      case "transit": {
        const transit = await fetchTransit(config.transitStationId, config.transitApiBase);
        imageBuffer = await renderTransitWidget(transit);
        break;
      }
      case "clock": {
        imageBuffer = await renderClockWidget();
        break;
      }
      default:
        return NextResponse.json({ error: "Unknown widget" }, { status: 400 });
    }

    return new NextResponse(new Uint8Array(imageBuffer), {
      status: 200,
      headers: {
        "Content-Type": "image/jpeg",
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    console.error("Render error:", err);
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
