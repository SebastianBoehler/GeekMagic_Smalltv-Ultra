import { renderCryptoWidget, renderWeatherWidget, renderClockWidget, renderTransitWidget } from "../lib/renderer";
import { fetchCryptoPrice, fetchCryptoSparkline } from "../lib/data-sources";
import { writeFileSync, mkdirSync } from "fs";

const OUT = "../docs/previews";
mkdirSync(OUT, { recursive: true });

// Clock
writeFileSync(`${OUT}/clock.jpg`, await renderClockWidget());
console.log("✓ clock.jpg");

// Crypto — live BTC via CoinGecko
const [crypto, sparkline] = await Promise.all([fetchCryptoPrice("bitcoin", "usd"), fetchCryptoSparkline("bitcoin")]);
writeFileSync(`${OUT}/crypto.jpg`, await renderCryptoWidget(crypto, sparkline));
console.log("✓ crypto.jpg");

// Weather — mock data (no API key needed for preview image)
writeFileSync(
  `${OUT}/weather.jpg`,
  await renderWeatherWidget({
    city: "Munich",
    temp: 8,
    feels_like: 5,
    humidity: 72,
    description: "partly cloudy",
    icon: "02d",
    unit: "C",
  }),
);
console.log("✓ weather.jpg");

// Transit — mock Berlin Hbf departures
writeFileSync(
  `${OUT}/transit.jpg`,
  await renderTransitWidget({
    station: "Berlin Hbf",
    departures: [
      { line: "ICE 595", direction: "München Hbf", departure: "12:49", delay: 0, platform: "7" },
      { line: "RE1", direction: "Magdeburg Hbf", departure: "12:51", delay: 3, platform: "14" },
      { line: "S5", direction: "Westkreuz", departure: "12:53", delay: 0, platform: "S3" },
      { line: "U55", direction: "Hbf (tief)", departure: "12:54", delay: 1, platform: "" },
      { line: "Bus 245", direction: "Kulturforum", departure: "12:55", delay: 0, platform: "" },
      { line: "FEX", direction: "Flughafen BER", departure: "12:57", delay: 0, platform: "1" },
    ],
  }),
);
console.log("✓ transit.jpg");

console.log("\nAll previews saved to docs/previews/");
