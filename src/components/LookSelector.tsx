"use client";

import React from "react";
import { LOOK_PRESETS } from "@/lib/filters";
import { LookId } from "@/lib/types";

interface LookSelectorProps {
  selectedLook: LookId;
  onChange: (look: LookId) => void;
}

export function LookSelector({ selectedLook, onChange }: LookSelectorProps) {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <span className="font-mono text-[11px] font-bold uppercase tracking-[0.16em] text-booth-muted">
          SELECT YOUR LOOK
        </span>
        <span className="font-mono text-[11px] font-semibold uppercase text-booth-crimson">
          {LOOK_PRESETS.find((l) => l.id === selectedLook)?.label}
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-2.5">
        {LOOK_PRESETS.map((preset) => {
          const active = preset.id === selectedLook;
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => onChange(preset.id)}
              className={`group flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium transition-all ${
                active
                  ? "border-booth-crimson bg-booth-crimson text-booth-cream shadow-sm"
                  : "border-booth-border bg-white/80 text-booth-ink hover:border-booth-ink/50"
              }`}
            >
              <span
                className="h-3.5 w-3.5 rounded-full border border-black/20"
                style={{ backgroundColor: preset.swatchColor }}
              />
              <span>{preset.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
