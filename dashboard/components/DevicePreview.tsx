"use client";
import React from "react";
import { Loader2, Monitor } from "lucide-react";

interface Props {
  previewUrl: string | null;
  loading: boolean;
  widgetLabel: string;
}

export function DevicePreview({ previewUrl, loading, widgetLabel }: Props) {
  return (
    <div className="space-y-3">
      <h2 className="text-xs font-medium text-slate-400 uppercase tracking-wider">
        Device Preview (240×240)
      </h2>
      <div className="relative mx-auto" style={{ width: 260 }}>
        {/* Bezel */}
        <div className="rounded-2xl border-4 border-[#1e1e2e] bg-[#0a0a14] p-2 shadow-2xl shadow-black/60 ring-1 ring-white/5">
          {/* Screen area */}
          <div className="relative rounded-lg overflow-hidden bg-black" style={{ width: 240, height: 240 }}>
            {loading && (
              <div className="absolute inset-0 flex items-center justify-center bg-black/80 z-10">
                <Loader2 className="h-8 w-8 animate-spin text-orange-500" />
              </div>
            )}
            {previewUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={previewUrl}
                alt={`${widgetLabel} widget preview`}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center gap-2 text-slate-600">
                <Monitor className="h-10 w-10" />
                <p className="text-xs">Click Preview to render</p>
              </div>
            )}
          </div>
        </div>
        {/* Stand */}
        <div className="mx-auto mt-1 w-16 h-2 rounded-b-lg bg-[#1e1e2e]" />
        <div className="mx-auto w-24 h-1 rounded-b-sm bg-[#15151f]" />
      </div>
      <p className="text-center text-xs text-slate-600">
        {widgetLabel} · JPEG 240×240
      </p>
    </div>
  );
}
