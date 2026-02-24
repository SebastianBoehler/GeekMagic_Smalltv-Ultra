export interface AppConfig {
  deviceIp: string;
  deviceName: string;
  brightness: number;
  weatherApiKey: string;
  weatherCity: string;
  weatherUnit: "metric" | "imperial";
  coinId: string;
  cryptoCurrency: string;
  transitStationId: string;
  transitApiBase: string;
  activeWidget: "crypto" | "weather" | "transit" | "clock";
  pushIntervalSeconds: number;
  autoPush: boolean;
  slideshowIntervalSeconds: number;
}

export const DEFAULT_CONFIG: AppConfig = {
  deviceIp: "",
  deviceName: "SmallTV Ultra",
  brightness: 80,
  weatherApiKey: "",
  weatherCity: "Berlin",
  weatherUnit: "metric",
  coinId: "bitcoin",
  cryptoCurrency: "usd",
  transitStationId: "8011160",
  transitApiBase: "https://v6.db.transport.rest",
  activeWidget: "crypto",
  pushIntervalSeconds: 30,
  autoPush: false,
  slideshowIntervalSeconds: 10,
};
