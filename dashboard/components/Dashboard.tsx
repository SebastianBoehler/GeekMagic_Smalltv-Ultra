"use client";
import React, { useState, useEffect, useCallback, useRef } from "react";
import {
  Wifi,
  Send,
  RefreshCw,
  Settings,
  Monitor,
  Bitcoin,
  Cloud,
  Bus,
  Clock,
  Sun,
  CheckCircle,
  XCircle,
  Loader2,
  ExternalLink,
  Zap,
  ChevronRight,
  Layers,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { DevicePreview } from "@/components/DevicePreview";
import { cn } from "@/lib/utils";
import type { AppConfig } from "@/lib/config";
import { DEFAULT_CONFIG } from "@/lib/config";
import { SUPPORTED_COINS } from "@/lib/data-sources";

type WidgetKey = "crypto" | "weather" | "transit" | "clock";
type TabKey = "widgets" | "device" | "settings";

interface PushLog {
  time: string;
  widget: string;
  ok: boolean;
  msg?: string;
}

const WIDGET_META: Record<
  WidgetKey,
  { label: string; icon: React.ReactNode; color: string; description: string }
> = {
  crypto: {
    label: "Crypto",
    icon: <Bitcoin className="h-5 w-5" />,
    color: "from-orange-500/20 to-orange-600/10 border-orange-500/30",
    description: "Live crypto price with 24h sparkline",
  },
  weather: {
    label: "Weather",
    icon: <Cloud className="h-5 w-5" />,
    color: "from-sky-500/20 to-sky-600/10 border-sky-500/30",
    description: "Current conditions via OpenWeatherMap",
  },
  transit: {
    label: "Transit",
    icon: <Bus className="h-5 w-5" />,
    color: "from-amber-500/20 to-amber-600/10 border-amber-500/30",
    description: "Live departure board for your station",
  },
  clock: {
    label: "Clock",
    icon: <Clock className="h-5 w-5" />,
    color: "from-violet-500/20 to-violet-600/10 border-violet-500/30",
    description: "Analog + digital clock widget",
  },
};

function useLocalConfig() {
  const [config, setConfigState] = useState<AppConfig>(() => {
    if (typeof window === "undefined") return DEFAULT_CONFIG;
    try {
      const saved = localStorage.getItem("smalltv-config");
      if (saved) return { ...DEFAULT_CONFIG, ...JSON.parse(saved) };
    } catch {}
    return DEFAULT_CONFIG;
  });
  const loaded = true;

  const setConfig = useCallback((updates: Partial<AppConfig>) => {
    setConfigState((prev) => {
      const next = { ...prev, ...updates };
      localStorage.setItem("smalltv-config", JSON.stringify(next));
      return next;
    });
  }, []);

  return { config, setConfig, loaded };
}

export default function Dashboard() {
  const { config, setConfig, loaded } = useLocalConfig();
  const [activeTab, setActiveTab] = useState<TabKey>("widgets");
  const [deviceStatus, setDeviceStatus] = useState<"unknown" | "online" | "offline">("unknown");
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [pushLoading, setPushLoading] = useState(false);
  const [logs, setLogs] = useState<PushLog[]>([]);
  const [brightness, setBrightnessLocal] = useState(80);
  const autoRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    setBrightnessLocal(config.brightness);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);  // intentional: sync once on mount

  const addLog = (widget: string, ok: boolean, msg?: string) => {
    const time = new Date().toLocaleTimeString();
    setLogs((prev) => [{ time, widget, ok, msg }, ...prev].slice(0, 20));
  };

  const checkDevice = useCallback(async () => {
    if (!config.deviceIp) { setDeviceStatus("offline"); return; }
    setDeviceStatus("unknown");
    try {
      const res = await fetch(`/api/device?ip=${encodeURIComponent(config.deviceIp)}`);
      const data = await res.json();
      setDeviceStatus(data.online ? "online" : "offline");
    } catch {
      setDeviceStatus("offline");
    }
  }, [config.deviceIp]);

  useEffect(() => { if (config.deviceIp) checkDevice(); }, [config.deviceIp, checkDevice]);

  const renderPreview = useCallback(async () => {
    setPreviewLoading(true);
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    try {
      const res = await fetch("/api/render", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ widget: config.activeWidget, config }),
      });
      if (!res.ok) {
        const err = await res.json();
        addLog(config.activeWidget, false, err.error);
        return;
      }
      const blob = await res.blob();
      setPreviewUrl(URL.createObjectURL(blob));
    } catch (e) {
      addLog(config.activeWidget, false, String(e));
    } finally {
      setPreviewLoading(false);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [config]);

  const pushToDevice = useCallback(async (silent = false) => {
    if (!silent) setPushLoading(true);
    try {
      const res = await fetch("/api/push", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ widget: config.activeWidget, config }),
      });
      const data = await res.json();
      if (!silent) addLog(config.activeWidget, !!data.ok, data.error);
    } catch (e) {
      if (!silent) addLog(config.activeWidget, false, String(e));
    } finally {
      if (!silent) setPushLoading(false);
    }
  }, [config]);

  const [pushAllLoading, setPushAllLoading] = useState(false);
  const pushAllToDevice = useCallback(async () => {
    setPushAllLoading(true);
    try {
      const res = await fetch("/api/push-all", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ config }),
      });
      const data = await res.json();
      if (data.results) {
        for (const r of data.results) {
          addLog(r.widget, r.ok, r.error);
        }
        if (data.ok) addLog("slideshow", true, `${data.results.filter((r: {ok: boolean}) => r.ok).length}/${data.results.length} widgets · ${data.intervalSeconds}s interval`);
      } else {
        addLog("push-all", false, data.error);
      }
    } catch (e) {
      addLog("push-all", false, String(e));
    } finally {
      setPushAllLoading(false);
    }
  }, [config]);

  useEffect(() => {
    if (autoRef.current) clearInterval(autoRef.current);
    if (config.autoPush && config.deviceIp) {
      autoRef.current = setInterval(() => pushToDevice(true), config.pushIntervalSeconds * 1000);
    }
    return () => { if (autoRef.current) clearInterval(autoRef.current); };
  }, [config.autoPush, config.deviceIp, config.pushIntervalSeconds, pushToDevice]);

  const handleBrightness = async (val: number) => {
    setBrightnessLocal(val);
    setConfig({ brightness: val });
    if (config.deviceIp) {
      await fetch("/api/device", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ip: config.deviceIp, brightness: val }),
      });
    }
  };

  if (!loaded) {
    return (
      <div className="flex h-screen items-center justify-center bg-[#0a0a0f]">
        <Loader2 className="h-8 w-8 animate-spin text-orange-500" />
      </div>
    );
  }

  const statusColor =
    deviceStatus === "online" ? "text-emerald-400" :
    deviceStatus === "offline" ? "text-red-400" : "text-yellow-400";
  const StatusIcon =
    deviceStatus === "online" ? CheckCircle :
    deviceStatus === "offline" ? XCircle : Loader2;

  const activeWidgetMeta = WIDGET_META[config.activeWidget];

  return (
    <div className="min-h-screen bg-[#0a0a0f] text-slate-100">
      {/* Header */}
      <header className="border-b border-white/5 bg-[#0d0d18]/80 backdrop-blur-sm sticky top-0 z-10">
        <div className="max-w-6xl mx-auto px-4 h-14 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-orange-500 to-amber-600 flex items-center justify-center">
              <Monitor className="h-4 w-4 text-white" />
            </div>
            <div>
              <h1 className="font-bold text-sm leading-none">SmallTV Ultra</h1>
              <p className="text-xs text-slate-500 leading-none mt-0.5">Companion Dashboard</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={checkDevice}
              className={cn(
                "flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-full border transition-all",
                deviceStatus === "online" ? "border-emerald-500/30 bg-emerald-500/10" :
                deviceStatus === "offline" ? "border-red-500/30 bg-red-500/10" :
                "border-yellow-500/30 bg-yellow-500/10"
              )}
            >
              <StatusIcon className={cn("h-3 w-3", statusColor, deviceStatus === "unknown" && "animate-spin")} />
              <span className={statusColor}>
                {deviceStatus === "online" ? config.deviceIp || "Online" :
                 deviceStatus === "offline" ? "Offline" : "Checking…"}
              </span>
            </button>
            <a
              href="https://github.com/GeekMagicClock/smalltv-ultra"
              target="_blank" rel="noreferrer"
              className="text-slate-500 hover:text-slate-300 transition-colors"
            >
              <ExternalLink className="h-4 w-4" />
            </a>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 py-6 grid grid-cols-1 lg:grid-cols-[1fr_280px] gap-6">
        {/* LEFT column */}
        <div className="space-y-5">
          {/* Tab nav */}
          <div className="flex gap-1 p-1 bg-white/5 rounded-lg w-fit">
            {(["widgets", "device", "settings"] as TabKey[]).map((t) => (
              <button
                key={t}
                onClick={() => setActiveTab(t)}
                className={cn(
                  "px-4 py-1.5 rounded-md text-sm font-medium capitalize transition-all",
                  activeTab === t ? "bg-white/10 text-white" : "text-slate-400 hover:text-slate-200"
                )}
              >
                {t}
              </button>
            ))}
          </div>

          {/* ── WIDGETS ── */}
          {activeTab === "widgets" && (
            <div className="space-y-4">
              <p className="text-sm text-slate-400">Select a widget to preview and push to your device.</p>
              <div className="grid grid-cols-2 gap-3">
                {(Object.keys(WIDGET_META) as WidgetKey[]).map((w) => {
                  const meta = WIDGET_META[w];
                  const active = config.activeWidget === w;
                  return (
                    <button
                      key={w}
                      onClick={() => setConfig({ activeWidget: w })}
                      className={cn(
                        "group relative text-left p-4 rounded-xl border bg-gradient-to-br transition-all",
                        active ? cn(meta.color, "ring-1 ring-white/20") :
                        "from-white/3 to-white/1 border-white/8 hover:border-white/15"
                      )}
                    >
                      {active && (
                        <div className="absolute top-2.5 right-2.5 w-2 h-2 rounded-full bg-emerald-400 shadow-[0_0_6px_#4ade80]" />
                      )}
                      <div className={cn("mb-2 w-8 h-8 rounded-lg flex items-center justify-center", active ? "bg-white/15" : "bg-white/8")}>
                        {meta.icon}
                      </div>
                      <div className="font-semibold text-sm">{meta.label}</div>
                      <div className="text-xs text-slate-400 mt-0.5">{meta.description}</div>
                    </button>
                  );
                })}
              </div>

              {/* Widget-specific config panels */}
              {config.activeWidget === "weather" && (
                <div className="p-4 rounded-xl border border-white/8 bg-white/3 space-y-3">
                  <h3 className="text-sm font-semibold flex items-center gap-2">
                    <Sun className="h-4 w-4 text-sky-400" /> Weather Settings
                  </h3>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <Label className="text-xs text-slate-400">City</Label>
                      <Input value={config.weatherCity} onChange={(e) => setConfig({ weatherCity: e.target.value })}
                        placeholder="Berlin, Munich…" className="bg-white/5 border-white/10 h-8 text-sm" />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs text-slate-400">Unit</Label>
                      <Select value={config.weatherUnit} onValueChange={(v) => setConfig({ weatherUnit: v as "metric" | "imperial" })}>
                        <SelectTrigger className="bg-white/5 border-white/10 h-8 text-sm"><SelectValue /></SelectTrigger>
                        <SelectContent className="bg-[#1a1a2e] border-white/10">
                          <SelectItem value="metric">Celsius (°C)</SelectItem>
                          <SelectItem value="imperial">Fahrenheit (°F)</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs text-slate-400">
                      OpenWeatherMap API Key{" "}
                      <a href="https://openweathermap.org/api" target="_blank" rel="noreferrer" className="text-sky-400 hover:underline">(free →)</a>
                    </Label>
                    <Input type="password" value={config.weatherApiKey} onChange={(e) => setConfig({ weatherApiKey: e.target.value })}
                      placeholder="xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx" className="bg-white/5 border-white/10 h-8 text-sm font-mono" />
                  </div>
                </div>
              )}

              {config.activeWidget === "crypto" && (
                <div className="p-4 rounded-xl border border-white/8 bg-white/3 space-y-3">
                  <h3 className="text-sm font-semibold flex items-center gap-2">
                    <Bitcoin className="h-4 w-4 text-orange-400" /> Crypto Settings
                  </h3>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <Label className="text-xs text-slate-400">Coin</Label>
                      <Select value={config.coinId} onValueChange={(v) => setConfig({ coinId: v })}>
                        <SelectTrigger className="bg-white/5 border-white/10 h-8 text-sm"><SelectValue /></SelectTrigger>
                        <SelectContent className="bg-[#1a1a2e] border-white/10">
                          {SUPPORTED_COINS.map((c) => (
                            <SelectItem key={c.id} value={c.id}>{c.label} ({c.symbol})</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs text-slate-400">vs Currency</Label>
                      <Select value={config.cryptoCurrency} onValueChange={(v) => setConfig({ cryptoCurrency: v })}>
                        <SelectTrigger className="bg-white/5 border-white/10 h-8 text-sm"><SelectValue /></SelectTrigger>
                        <SelectContent className="bg-[#1a1a2e] border-white/10">
                          <SelectItem value="usd">USD ($)</SelectItem>
                          <SelectItem value="eur">EUR (€)</SelectItem>
                          <SelectItem value="gbp">GBP (£)</SelectItem>
                          <SelectItem value="chf">CHF (₣)</SelectItem>
                          <SelectItem value="jpy">JPY (¥)</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  <p className="text-xs text-slate-500">Data via CoinGecko public API · No API key required</p>
                </div>
              )}

              {config.activeWidget === "transit" && (
                <div className="p-4 rounded-xl border border-white/8 bg-white/3 space-y-3">
                  <h3 className="text-sm font-semibold flex items-center gap-2">
                    <Bus className="h-4 w-4 text-amber-400" /> Transit Settings
                  </h3>
                  <div className="space-y-1">
                    <Label className="text-xs text-slate-400">
                      Transit API Base URL{" "}
                      <a href="https://github.com/public-transport" target="_blank" rel="noreferrer" className="text-amber-400 hover:underline">(HAFAS APIs →)</a>
                    </Label>
                    <Input value={config.transitApiBase} onChange={(e) => setConfig({ transitApiBase: e.target.value })}
                      placeholder="https://v5.db.transport.rest" className="bg-white/5 border-white/10 h-8 text-sm font-mono" />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs text-slate-400">Station ID</Label>
                    <Input value={config.transitStationId} onChange={(e) => setConfig({ transitStationId: e.target.value })}
                      placeholder="8011160 (Berlin Hbf)" className="bg-white/5 border-white/10 h-8 text-sm font-mono" />
                  </div>
                  <div className="text-xs text-slate-500 space-y-0.5">
                    <p>🇩🇪 DB: <code className="text-amber-400">https://v6.db.transport.rest</code></p>
                    <p>🇦🇹 ÖBB: <code className="text-amber-400">https://v6.oebb.transport.rest</code></p>
                    <p>🇨🇭 SBB: <code className="text-amber-400">https://v6.vbl.transport.rest</code></p>
                  </div>
                </div>
              )}

              {config.activeWidget === "clock" && (
                <div className="p-3 rounded-xl border border-violet-500/20 bg-violet-500/5 text-xs text-slate-400">
                  <span className="text-violet-400 font-medium">Clock is static per push.</span>{" "}
                  Enable <span className="text-white font-medium">Auto-push</span> in the Device tab (30s interval) to keep it live.
                </div>
              )}

              {/* Actions */}
              <div className="flex gap-3 flex-wrap">
                <Button onClick={renderPreview} disabled={previewLoading} variant="outline"
                  className="border-white/10 bg-white/5 hover:bg-white/10">
                  {previewLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
                  Preview
                </Button>
                <Button onClick={() => pushToDevice()} disabled={pushLoading || !config.deviceIp}
                  className="bg-orange-600 hover:bg-orange-500 text-white">
                  {pushLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                  Push to Device
                </Button>
                <Button onClick={pushAllToDevice} disabled={pushAllLoading || !config.deviceIp}
                  className="bg-violet-700 hover:bg-violet-600 text-white">
                  {pushAllLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Layers className="h-4 w-4" />}
                  Push All as Slideshow
                </Button>
                {!config.deviceIp && (
                  <p className="self-center text-xs text-slate-500">Set device IP in the Device tab first</p>
                )}
              </div>

              {/* Slideshow interval */}
              <div className="flex items-center gap-3">
                <Layers className="h-4 w-4 text-violet-400 shrink-0" />
                <span className="text-xs text-slate-400">Slideshow interval</span>
                <Input
                  type="number" min={5} max={3600} step={1}
                  value={config.slideshowIntervalSeconds}
                  onChange={(e) => setConfig({ slideshowIntervalSeconds: Number(e.target.value) })}
                  className="bg-white/5 border-white/10 h-7 text-sm w-20 text-center"
                />
                <span className="text-xs text-slate-500">seconds per slide</span>
              </div>

              {/* Push log */}
              {logs.length > 0 && (
                <div className="space-y-2">
                  <h3 className="text-xs font-medium text-slate-400 uppercase tracking-wider">Push Log</h3>
                  <div className="space-y-1 max-h-36 overflow-y-auto pr-1">
                    {logs.map((l, i) => (
                      <div key={i} className="flex items-center gap-2 text-xs py-1 px-2 rounded-md bg-white/3">
                        {l.ok ? <CheckCircle className="h-3 w-3 text-emerald-400 shrink-0" /> :
                                <XCircle className="h-3 w-3 text-red-400 shrink-0" />}
                        <span className="text-slate-500 font-mono">{l.time}</span>
                        <Badge variant={l.ok ? "success" : "destructive"} className="text-[10px] py-0">{l.widget}</Badge>
                        {l.msg && <span className="text-slate-400 truncate">{l.msg}</span>}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ── DEVICE ── */}
          {activeTab === "device" && (
            <div className="space-y-4">
              <div className="p-4 rounded-xl border border-white/8 bg-white/3 space-y-4">
                <h3 className="text-sm font-semibold flex items-center gap-2">
                  <Wifi className="h-4 w-4 text-emerald-400" /> Device Connection
                </h3>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <Label className="text-xs text-slate-400">Device IP Address</Label>
                    <Input value={config.deviceIp} onChange={(e) => setConfig({ deviceIp: e.target.value })}
                      placeholder="192.168.1.100" className="bg-white/5 border-white/10 h-8 text-sm font-mono" />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs text-slate-400">Device Name</Label>
                    <Input value={config.deviceName} onChange={(e) => setConfig({ deviceName: e.target.value })}
                      placeholder="SmallTV Ultra" className="bg-white/5 border-white/10 h-8 text-sm" />
                  </div>
                </div>
                <Button onClick={checkDevice} variant="outline" size="sm" className="border-white/10 bg-white/5">
                  <RefreshCw className="h-3.5 w-3.5" /> Test Connection
                </Button>
              </div>

              <div className="p-4 rounded-xl border border-white/8 bg-white/3 space-y-4">
                <h3 className="text-sm font-semibold">Display Brightness</h3>
                <div className="flex items-center gap-3">
                  <input type="range" min={0} max={100} value={brightness}
                    onChange={(e) => handleBrightness(Number(e.target.value))}
                    className="flex-1 accent-orange-500" />
                  <span className="text-sm font-mono w-10 text-right text-slate-300">{brightness}%</span>
                </div>
              </div>

              <div className="p-4 rounded-xl border border-white/8 bg-white/3 space-y-4">
                <h3 className="text-sm font-semibold flex items-center gap-2">
                  <Zap className="h-4 w-4 text-amber-400" /> Auto-Push
                </h3>
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-slate-300">Auto-push active widget</p>
                    <p className="text-xs text-slate-500">Automatically render and push on schedule</p>
                  </div>
                  <Switch checked={config.autoPush} onCheckedChange={(v) => setConfig({ autoPush: v })} />
                </div>
                {config.autoPush && (
                  <div className="space-y-1">
                    <Label className="text-xs text-slate-400">Push Interval (seconds)</Label>
                    <Input type="number" min={10} max={3600} value={config.pushIntervalSeconds}
                      onChange={(e) => setConfig({ pushIntervalSeconds: Number(e.target.value) })}
                      className="bg-white/5 border-white/10 h-8 text-sm w-32" />
                  </div>
                )}
              </div>

              <div className="p-4 rounded-xl border border-white/8 bg-white/3 space-y-3">
                <h3 className="text-sm font-semibold">Firmware</h3>
                <p className="text-xs text-slate-400">
                  This companion app uses the stock GeekMagic firmware. No flashing needed —
                  rendered JPEG images are pushed via the device&apos;s built-in HTTP API (<code className="text-slate-300">/doUpload</code> + <code className="text-slate-300">/set?img=</code>).
                </p>
                <div className="flex gap-2 flex-wrap">
                  <a href="https://github.com/GeekMagicClock/smalltv-ultra" target="_blank" rel="noreferrer">
                    <Badge variant="outline" className="cursor-pointer hover:bg-white/10 text-xs gap-1">
                      OG Firmware Repo <ExternalLink className="h-3 w-3" />
                    </Badge>
                  </a>
                  <Badge variant="success" className="text-xs">V9.0.45 bundled</Badge>
                </div>
              </div>
            </div>
          )}

          {/* ── SETTINGS ── */}
          {activeTab === "settings" && (
            <div className="space-y-4">
              <div className="p-4 rounded-xl border border-white/8 bg-white/3 space-y-3">
                <h3 className="text-sm font-semibold flex items-center gap-2">
                  <Settings className="h-4 w-4 text-slate-400" /> About This Project
                </h3>
                <Separator className="bg-white/8" />
                <div className="space-y-2 text-sm text-slate-400">
                  {[
                    ["Hardware", "GeekMagic SmallTV Ultra (ESP8266, 240×240)"],
                    ["Firmware strategy", "Stock OG firmware — no flashing required"],
                    ["Push method", "HTTP POST /doUpload → GET /set?img="],
                    ["BTC data", "CoinGecko public API (free, no key)"],
                    ["Weather data", "OpenWeatherMap API (free tier)"],
                    ["Transit data", "HAFAS-compatible public transport APIs"],
                    ["Rendering", "Node.js canvas → JPEG 240×240 server-side"],
                  ].map(([k, v]) => (
                    <div key={k} className="flex justify-between gap-4">
                      <span className="shrink-0">{k}</span>
                      <span className="text-slate-200 text-right">{v}</span>
                    </div>
                  ))}
                </div>
                <Separator className="bg-white/8" />
                <div className="flex gap-4 flex-wrap">
                  {[
                    { label: "OG Firmware", href: "https://github.com/GeekMagicClock/smalltv-ultra" },
                    { label: "GeekMagic Store", href: "https://www.aliexpress.com/item/1005006059166210.html" },
                    { label: "OpenWeatherMap", href: "https://openweathermap.org/api" },
                    { label: "HAFAS APIs", href: "https://github.com/public-transport" },
                    { label: "CoinGecko", href: "https://www.coingecko.com/en/api" },
                  ].map((l) => (
                    <a key={l.href} href={l.href} target="_blank" rel="noreferrer"
                      className="flex items-center gap-1 text-xs text-slate-400 hover:text-slate-200 transition-colors">
                      <ChevronRight className="h-3 w-3" />{l.label}
                    </a>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* RIGHT: preview panel */}
        <div className="hidden lg:block">
          <div className="sticky top-20 space-y-4">
            <DevicePreview
              previewUrl={previewUrl}
              loading={previewLoading}
              widgetLabel={activeWidgetMeta.label}
            />

            {/* Quick-push all widgets */}
            <div className="p-3 rounded-xl border border-white/8 bg-white/3 space-y-2">
              <p className="text-xs text-slate-400 font-medium">Quick Actions</p>
              <div className="grid grid-cols-2 gap-1.5">
                {(Object.keys(WIDGET_META) as WidgetKey[]).map((w) => (
                  <button
                    key={w}
                    onClick={() => { setConfig({ activeWidget: w }); renderPreview(); }}
                    className="flex items-center gap-1.5 text-xs px-2 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 transition-all text-slate-300"
                  >
                    {WIDGET_META[w].icon}
                    {WIDGET_META[w].label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
