import React from "react";

export function BoothIllustration({ className = "" }: { className?: string }) {
  return (
    <div
      className={`relative mx-auto w-full max-w-[300px] select-none border border-booth-ink/80 bg-[#EDE6D8] p-3 shadow-[6px_6px_0px_rgba(30,27,24,0.12)] ${className}`}
    >
      {/* Top Marquee Sign */}
      <div className="mb-2 border border-booth-ink/70 bg-booth-crimson py-1 text-center">
        <span className="font-mono text-[10px] font-bold tracking-[0.25em] text-booth-cream">
          ✦ PHOTO BOOTH ✦
        </span>
      </div>

      {/* Main Cabinet Body */}
      <div className="grid grid-cols-12 gap-2">
        {/* Left Curtain Doorway */}
        <div className="relative col-span-7 h-52 overflow-hidden border border-booth-ink/80 bg-[#1B1817]">
          {/* Velvet Curtain */}
          <div className="absolute inset-y-0 left-0 w-3/5 bg-gradient-to-r from-[#821818] via-[#A32222] to-[#6E1212] shadow-inner">
            <div className="flex h-full w-full justify-evenly opacity-35">
              <div className="h-full w-[2px] bg-black/40" />
              <div className="h-full w-[2px] bg-white/20" />
              <div className="h-full w-[2px] bg-black/40" />
              <div className="h-full w-[2px] bg-white/20" />
            </div>
          </div>
          {/* Stool silhouette inside booth */}
          <div className="absolute bottom-2 right-4 flex flex-col items-center opacity-60">
            <div className="h-2 w-8 rounded-full bg-booth-parchment/70" />
            <div className="h-10 w-1.5 bg-booth-parchment/50" />
            <div className="h-1 w-6 bg-booth-parchment/40" />
          </div>
          {/* Subtle flash lamp */}
          <div className="absolute right-3 top-3 h-2.5 w-2.5 rounded-full bg-booth-cream/80 shadow-[0_0_10px_#FFF]" />
        </div>

        {/* Right Side Display & Dispenser */}
        <div className="col-span-5 flex flex-col justify-between">
          {/* Sample Strip Poster */}
          <div className="border border-booth-ink/60 bg-white p-1.5 shadow-sm">
            <div className="space-y-1">
              {[0, 1, 2, 3].map((idx) => (
                <div
                  key={idx}
                  className="flex h-6 items-center justify-center bg-[#DFD8CA] font-mono text-[7px] text-booth-muted"
                >
                  POSE {idx + 1}
                </div>
              ))}
            </div>
            <div className="mt-1 text-center font-mono text-[6px] tracking-widest text-booth-ink/70">
              4 POSES
            </div>
          </div>

          {/* Dispenser Tray */}
          <div className="border border-booth-ink/80 bg-[#D9D0BE] p-1.5">
            <div className="mb-1 text-center font-mono text-[8px] font-bold tracking-[0.2em] text-booth-ink">
              PHOTOS
            </div>
            <div className="h-5 border border-booth-ink/70 bg-[#211E1C] p-1">
              <div className="mx-auto h-full w-4/5 bg-gradient-to-b from-black/60 to-transparent" />
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Base */}
      <div className="mt-2 flex items-center justify-between border-t border-booth-ink/30 pt-1.5 font-mono text-[9px] uppercase tracking-widest text-booth-muted">
        <span>2×6 STRIP</span>
        <span>AUTO PRINT</span>
      </div>
    </div>
  );
}
