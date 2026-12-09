"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Camera,
  Check,
  FlipHorizontal2,
  Grid3X3,
  ImagePlus,
  RefreshCw,
  RotateCcw,
  Sparkles,
  SwitchCamera,
} from "lucide-react";
import { getLookPreset } from "@/lib/filters";
import { playCountdownBeep, playShutterSound } from "@/lib/shutterSound";
import { HALF_FRAME_HEIGHT, HALF_FRAME_WIDTH } from "@/lib/stripRenderer";
import { LookId, PhotoFrameItem, SplitHalf } from "@/lib/types";
import { LookSelector } from "./LookSelector";

export interface CollabCaptureConfig {
  mySide: SplitHalf;
  partnerPhotos?: PhotoFrameItem[];
  onSideChange?: (side: SplitHalf) => void;
}

interface CameraBoothProps {
  initialPhotos?: (PhotoFrameItem | null)[];
  selectedLook: LookId;
  onLookChange: (look: LookId) => void;
  onComplete: (photos: PhotoFrameItem[]) => void;
  onSwitchToUpload: () => void;
  onBack: () => void;
  collabConfig?: CollabCaptureConfig;
}

export function CameraBooth({
  initialPhotos,
  selectedLook,
  onLookChange,
  onComplete,
  onSwitchToUpload,
  onBack,
  collabConfig,
}: CameraBoothProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const sequenceAbortRef = useRef(false);

  const [slots, setSlots] = useState<(PhotoFrameItem | null)[]>(
    initialPhotos && initialPhotos.length === 4 ? initialPhotos : [null, null, null, null]
  );
  const [facingMode, setFacingMode] = useState<"user" | "environment">("user");
  const [mirrored, setMirrored] = useState(true);
  const [showGrid, setShowGrid] = useState(false);
  const [countdownSeconds, setCountdownSeconds] = useState<3 | 5>(3);
  const [activeCountdown, setActiveCountdown] = useState<number | null>(null);
  const [capturingSlot, setCapturingSlot] = useState<number | null>(null);
  const [flashActive, setFlashActive] = useState(false);
  const [isRunningSequence, setIsRunningSequence] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [cameraReady, setCameraReady] = useState(false);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraReady(false);
  }, []);

  const startCamera = useCallback(async () => {
    stopCamera();
    setCameraError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError(
        "Camera access requires HTTPS or a supported mobile browser. You can upload photos from your gallery instead."
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode,
          width: { ideal: 1280 },
          height: { ideal: 960 },
        },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCameraReady(true);
    } catch {
      setCameraError(
        "Could not access your camera (permission denied or camera in use). Switch to Gallery Upload anytime."
      );
    }
  }, [facingMode, stopCamera]);

  useEffect(() => {
    startCamera();
    return () => {
      sequenceAbortRef.current = true;
      stopCamera();
    };
  }, [startCamera, stopCamera]);

  const snapFrame = useCallback((): PhotoFrameItem | null => {
    const video = videoRef.current;
    if (!video || video.videoWidth === 0 || video.videoHeight === 0) return null;

    const canvas = document.createElement("canvas");
    const targetW = collabConfig ? HALF_FRAME_WIDTH : video.videoWidth;
    const targetH = collabConfig ? HALF_FRAME_HEIGHT : video.videoHeight;
    canvas.width = targetW;
    canvas.height = targetH;

    const ctx = canvas.getContext("2d");
    if (!ctx) return null;

    if (mirrored) {
      ctx.translate(targetW, 0);
      ctx.scale(-1, 1);
    }

    if (collabConfig) {
      // Object-cover crop into half-frame dimensions (400x576)
      const videoRatio = video.videoWidth / video.videoHeight;
      const boxRatio = targetW / targetH;
      let drawW: number;
      let drawH: number;
      if (videoRatio > boxRatio) {
        drawH = targetH;
        drawW = drawH * videoRatio;
      } else {
        drawW = targetW;
        drawH = drawW / videoRatio;
      }
      const drawX = (targetW - drawW) / 2;
      const drawY = (targetH - drawH) / 2;
      ctx.drawImage(video, drawX, drawY, drawW, drawH);
    } else {
      ctx.drawImage(video, 0, 0, targetW, targetH);
    }

    setFlashActive(true);
    playShutterSound();
    setTimeout(() => setFlashActive(false), 450);

    return {
      id: `cam_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      dataUrl: canvas.toDataURL("image/jpeg", 0.92),
      offsetX: 0,
      offsetY: 0,
      zoom: 1,
      mirrored: false, // already baked into capture
    };
  }, [collabConfig, mirrored]);

  const waitWithCountdown = async (seconds: number): Promise<boolean> => {
    for (let s = seconds; s >= 1; s--) {
      if (sequenceAbortRef.current) return false;
      setActiveCountdown(s);
      playCountdownBeep(s === 1);
      await new Promise((r) => setTimeout(r, 950));
    }
    setActiveCountdown(null);
    return !sequenceAbortRef.current;
  };

  const runFourPoseSequence = async () => {
    if (!cameraReady || isRunningSequence) return;
    sequenceAbortRef.current = false;
    setIsRunningSequence(true);

    // Determine which slots are empty, or reset all 4 if all filled
    const allFilled = slots.every((s) => s !== null);
    const workingSlots = allFilled ? [null, null, null, null] : [...slots];
    if (allFilled) {
      setSlots([null, null, null, null]);
    }

    for (let i = 0; i < 4; i++) {
      if (workingSlots[i] !== null) continue;
      if (sequenceAbortRef.current) break;

      setCapturingSlot(i);
      const ok = await waitWithCountdown(countdownSeconds);
      if (!ok) break;

      const shot = snapFrame();
      if (shot) {
        workingSlots[i] = shot;
        setSlots([...workingSlots]);
      }

      // Brief pause between poses so user sees the flash & prepares next pose
      if (i < 3) {
        await new Promise((r) => setTimeout(r, 700));
      }
    }

    setCapturingSlot(null);
    setActiveCountdown(null);
    setIsRunningSequence(false);
  };

  const retakeSingleSlot = async (slotIndex: number) => {
    if (!cameraReady || isRunningSequence) return;
    sequenceAbortRef.current = false;
    setIsRunningSequence(true);
    setCapturingSlot(slotIndex);

    const ok = await waitWithCountdown(countdownSeconds);
    if (ok) {
      const shot = snapFrame();
      if (shot) {
        setSlots((prev) => {
          const next = [...prev];
          next[slotIndex] = shot;
          return next;
        });
      }
    }

    setCapturingSlot(null);
    setActiveCountdown(null);
    setIsRunningSequence(false);
  };

  const filledCount = slots.filter(Boolean).length;
  const allComplete = filledCount === 4;
  const preset = getLookPreset(selectedLook);
  const nextEmptyIdx = slots.findIndex((s) => s === null);
  const activePreviewPoseIdx =
    capturingSlot !== null ? capturingSlot : nextEmptyIdx !== -1 ? nextEmptyIdx : 3;
  const activePartnerPhoto = collabConfig?.partnerPhotos?.[activePreviewPoseIdx];

  return (
    <div className="space-y-5">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-booth-crimson">
            {collabConfig
              ? `SPLIT FRAME · ${collabConfig.mySide.toUpperCase()} HALF · ${filledCount}/4 POSES`
              : `LIVE BOOTH · ${filledCount}/4 POSES`}
          </span>
          <h2 className="font-display text-3xl font-bold uppercase tracking-tight text-booth-ink">
            {collabConfig?.partnerPhotos
              ? "POSE WITH YOUR FRIEND"
              : collabConfig
              ? "TAKE YOUR HALF OF THE FRAME"
              : "SIT PRETTY & POSE"}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {collabConfig?.onSideChange && !isRunningSequence && (
            <button
              type="button"
              onClick={() =>
                collabConfig.onSideChange?.(collabConfig.mySide === "left" ? "right" : "left")
              }
              className="rounded-sm border border-booth-crimson/50 bg-booth-parchment px-3 py-1.5 font-mono text-[11px] font-bold uppercase text-booth-crimson hover:bg-booth-crimson hover:text-white"
            >
              Side: {collabConfig.mySide} (Swap)
            </button>
          )}
          <button
            type="button"
            onClick={onSwitchToUpload}
            disabled={isRunningSequence}
            className="inline-flex items-center gap-1.5 rounded-sm border border-booth-border bg-white px-3 py-1.5 text-xs font-semibold text-booth-ink hover:border-booth-ink disabled:opacity-50"
          >
            <ImagePlus className="h-3.5 w-3.5" />
            Upload Instead
          </button>
          <button
            type="button"
            onClick={onBack}
            disabled={isRunningSequence}
            className="rounded-sm border border-booth-border px-3 py-1.5 text-xs font-medium text-booth-muted hover:text-booth-ink disabled:opacity-50"
          >
            Back
          </button>
        </div>
      </div>

      {/* Main Grid: Viewfinder + 4 Pose Slots */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* Viewfinder */}
        <div className="space-y-3 lg:col-span-8">
          <div className="relative overflow-hidden rounded-sm border-2 border-booth-ink bg-[#1A1817] shadow-[6px_6px_0px_rgba(30,27,24,0.12)]">
            {/* Top Viewfinder Status Strip */}
            <div className="flex items-center justify-between border-b border-white/10 bg-black/50 px-3 py-2">
              <div className="flex items-center gap-1.5">
                {[0, 1, 2, 3].map((dot) => (
                  <span
                    key={dot}
                    className={`h-2.5 w-2.5 rounded-full transition-colors ${
                      capturingSlot === dot
                        ? "animate-pulse bg-booth-crimson"
                        : slots[dot]
                        ? "bg-emerald-400"
                        : "bg-white/25"
                    }`}
                  />
                ))}
              </div>
              <span className="font-mono text-[10px] uppercase tracking-widest text-white/75">
                {capturingSlot !== null
                  ? `POSE ${capturingSlot + 1} OF 4`
                  : allComplete
                  ? "4 POSES READY"
                  : "READY FOR FLASH"}
              </span>
            </div>

            {/* Video Container (4:3 aspect ratio matching strip frames) */}
            <div className="relative aspect-[4/3] w-full overflow-hidden bg-black">
              {cameraError ? (
                <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center text-white">
                  <Camera className="h-10 w-10 text-booth-crimson" />
                  <p className="max-w-sm text-sm text-white/85">{cameraError}</p>
                  <div className="flex flex-wrap justify-center gap-2">
                    <button
                      type="button"
                      onClick={startCamera}
                      className="inline-flex items-center gap-1.5 rounded-sm bg-white/15 px-3 py-2 text-xs font-semibold text-white hover:bg-white/25"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      Retry Camera
                    </button>
                    <button
                      type="button"
                      onClick={onSwitchToUpload}
                      className="inline-flex items-center gap-1.5 rounded-sm bg-booth-crimson px-4 py-2 text-xs font-semibold text-white hover:bg-booth-crimsonDark"
                    >
                      <ImagePlus className="h-3.5 w-3.5" />
                      Upload From Gallery
                    </button>
                  </div>
                </div>
              ) : collabConfig ? (
                <div className="grid h-full w-full grid-cols-2">
                  {collabConfig.mySide === "left" ? (
                    <>
                      <video
                        ref={videoRef}
                        playsInline
                        muted
                        autoPlay
                        className="h-full w-full object-cover"
                        style={{
                          transform: mirrored ? "scaleX(-1)" : "none",
                          filter: preset.cssFilter,
                        }}
                      />
                      <div className="relative h-full w-full overflow-hidden border-l border-dashed border-white/45 bg-[#231F1D]">
                        {activePartnerPhoto ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={activePartnerPhoto.dataUrl}
                            alt={`Friend pose ${activePreviewPoseIdx + 1}`}
                            className="h-full w-full object-cover"
                            style={{ filter: preset.cssFilter }}
                          />
                        ) : (
                          <div className="flex h-full flex-col items-center justify-center p-4 text-center text-white/75">
                            <span className="font-mono text-xs font-bold uppercase tracking-widest text-booth-parchment">
                              FRIEND&apos;S HALF
                            </span>
                            <span className="mt-1 text-[11px] text-white/50">
                              Shared after you snap 4 poses
                            </span>
                          </div>
                        )}
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="relative h-full w-full overflow-hidden border-r border-dashed border-white/45 bg-[#231F1D]">
                        {activePartnerPhoto ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={activePartnerPhoto.dataUrl}
                            alt={`Friend pose ${activePreviewPoseIdx + 1}`}
                            className="h-full w-full object-cover"
                            style={{ filter: preset.cssFilter }}
                          />
                        ) : (
                          <div className="flex h-full flex-col items-center justify-center p-4 text-center text-white/75">
                            <span className="font-mono text-xs font-bold uppercase tracking-widest text-booth-parchment">
                              FRIEND&apos;S HALF
                            </span>
                            <span className="mt-1 text-[11px] text-white/50">
                              Shared after you snap 4 poses
                            </span>
                          </div>
                        )}
                      </div>
                      <video
                        ref={videoRef}
                        playsInline
                        muted
                        autoPlay
                        className="h-full w-full object-cover"
                        style={{
                          transform: mirrored ? "scaleX(-1)" : "none",
                          filter: preset.cssFilter,
                        }}
                      />
                    </>
                  )}
                </div>
              ) : (
                <video
                  ref={videoRef}
                  playsInline
                  muted
                  autoPlay
                  className="h-full w-full object-cover"
                  style={{
                    transform: mirrored ? "scaleX(-1)" : "none",
                    filter: preset.cssFilter,
                  }}
                />
              )}

              {/* Grid Overlay */}
              {showGrid && !cameraError && (
                <div className="pointer-events-none absolute inset-0 grid grid-cols-3 grid-rows-3">
                  {Array.from({ length: 9 }).map((_, idx) => (
                    <div key={idx} className="border border-white/20" />
                  ))}
                </div>
              )}

              {/* Countdown Overlay */}
              {activeCountdown !== null && (
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/25">
                  <span className="font-display text-8xl font-bold text-white drop-shadow-[0_4px_18px_rgba(0,0,0,0.65)]">
                    {activeCountdown}
                  </span>
                </div>
              )}

              {/* Flash Overlay */}
              {flashActive && (
                <div className="animate-camera-flash pointer-events-none absolute inset-0 bg-white" />
              )}
            </div>

            {/* Bottom Viewfinder Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 bg-[#23201E] px-3 py-2 text-xs text-white/85">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const next = facingMode === "user" ? "environment" : "user";
                    setFacingMode(next);
                    setMirrored(next === "user");
                  }}
                  disabled={isRunningSequence}
                  className="inline-flex items-center gap-1 rounded bg-white/10 px-2.5 py-1 hover:bg-white/20 disabled:opacity-40"
                >
                  <SwitchCamera className="h-3.5 w-3.5" />
                  Flip
                </button>
                <button
                  type="button"
                  onClick={() => setMirrored((m) => !m)}
                  disabled={isRunningSequence}
                  className={`inline-flex items-center gap-1 rounded px-2.5 py-1 disabled:opacity-40 ${
                    mirrored ? "bg-booth-crimson text-white" : "bg-white/10 hover:bg-white/20"
                  }`}
                >
                  <FlipHorizontal2 className="h-3.5 w-3.5" />
                  Mirror
                </button>
                <button
                  type="button"
                  onClick={() => setShowGrid((g) => !g)}
                  className={`inline-flex items-center gap-1 rounded px-2.5 py-1 ${
                    showGrid ? "bg-booth-crimson text-white" : "bg-white/10 hover:bg-white/20"
                  }`}
                >
                  <Grid3X3 className="h-3.5 w-3.5" />
                  Grid
                </button>
              </div>

              <div className="flex items-center gap-1 font-mono text-[11px]">
                <span className="text-white/60">TIMER:</span>
                {([3, 5] as const).map((sec) => (
                  <button
                    key={sec}
                    type="button"
                    disabled={isRunningSequence}
                    onClick={() => setCountdownSeconds(sec)}
                    className={`rounded px-2 py-0.5 ${
                      countdownSeconds === sec
                        ? "bg-white text-booth-ink font-bold"
                        : "bg-white/10 text-white/80 hover:bg-white/20"
                    }`}
                  >
                    {sec}s
                  </button>
                ))}
              </div>
            </div>
          </div>

          <LookSelector selectedLook={selectedLook} onChange={onLookChange} />
        </div>

        {/* Right Column: 4 Pose Thumbnails & Actions */}
        <div className="flex flex-col justify-between gap-4 rounded-sm border border-booth-border bg-booth-parchment/70 p-4 lg:col-span-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[11px] font-bold uppercase tracking-[0.16em] text-booth-ink">
                YOUR 4 POSES
              </span>
              {filledCount > 0 && !isRunningSequence && (
                <button
                  type="button"
                  onClick={() => setSlots([null, null, null, null])}
                  className="inline-flex items-center gap-1 font-mono text-[11px] text-booth-crimson hover:underline"
                >
                  <RotateCcw className="h-3 w-3" />
                  Reset
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              {slots.map((slot, idx) => {
                const partner = collabConfig?.partnerPhotos?.[idx];
                return (
                  <div
                    key={idx}
                    className={`group relative aspect-[4/3] overflow-hidden rounded-sm border bg-booth-cream ${
                      capturingSlot === idx
                        ? "border-2 border-booth-crimson ring-2 ring-booth-crimson/30"
                        : "border-booth-border"
                    }`}
                  >
                    {slot ? (
                      <>
                        {collabConfig && partner ? (
                          <div className="grid h-full w-full grid-cols-2">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={collabConfig.mySide === "left" ? slot.dataUrl : partner.dataUrl}
                              alt={`Pose ${idx + 1} left`}
                              className="h-full w-full object-cover"
                              style={{ filter: preset.cssFilter }}
                            />
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={collabConfig.mySide === "left" ? partner.dataUrl : slot.dataUrl}
                              alt={`Pose ${idx + 1} right`}
                              className="h-full w-full object-cover"
                              style={{ filter: preset.cssFilter }}
                            />
                          </div>
                        ) : (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={slot.dataUrl}
                            alt={`Pose ${idx + 1}`}
                            className="h-full w-full object-cover"
                            style={{ filter: preset.cssFilter }}
                          />
                        )}
                        <button
                          type="button"
                          disabled={isRunningSequence}
                          onClick={() => retakeSingleSlot(idx)}
                          className="absolute inset-0 flex items-center justify-center bg-black/55 font-mono text-[10px] font-bold uppercase tracking-wider text-white opacity-0 transition-opacity group-hover:opacity-100 focus:opacity-100"
                        >
                          Retake #{idx + 1}
                        </button>
                      </>
                    ) : (
                      <div className="flex h-full flex-col items-center justify-center text-booth-muted">
                        <span className="font-mono text-xs font-bold">0{idx + 1}</span>
                        <span className="text-[10px]">
                          {capturingSlot === idx ? "Get ready..." : "Empty"}
                        </span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
            {filledCount > 0 && !isRunningSequence && (
              <p className="text-[11px] text-booth-muted">
                Tip: Tap any photo above to retake just that single pose.
              </p>
            )}
          </div>

          <div className="space-y-2.5 pt-2">
            {!allComplete ? (
              <button
                type="button"
                disabled={!cameraReady || isRunningSequence}
                onClick={runFourPoseSequence}
                className="flex w-full items-center justify-center gap-2 rounded-sm bg-booth-crimson px-5 py-3.5 font-display text-lg font-bold uppercase tracking-wider text-booth-cream shadow-sm transition-colors hover:bg-booth-crimsonDark disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Camera className="h-5 w-5" />
                {isRunningSequence
                  ? "CAPTURING..."
                  : filledCount === 0
                  ? "START 4 POSES →"
                  : `CAPTURE REMAINING (${4 - filledCount}) →`}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onComplete(slots as PhotoFrameItem[])}
                className="flex w-full items-center justify-center gap-2 rounded-sm bg-booth-crimson px-5 py-3.5 font-display text-lg font-bold uppercase tracking-wider text-booth-cream shadow-sm transition-colors hover:bg-booth-crimsonDark"
              >
                <Sparkles className="h-5 w-5" />
                {collabConfig && !collabConfig.partnerPhotos
                  ? "SHARE WITH FRIEND →"
                  : collabConfig?.partnerPhotos
                  ? "COMBINE & PREVIEW →"
                  : "CREATE MY STRIP →"}
              </button>
            )}

            {allComplete && (
              <button
                type="button"
                disabled={isRunningSequence}
                onClick={runFourPoseSequence}
                className="flex w-full items-center justify-center gap-1.5 rounded-sm border border-booth-border bg-white px-4 py-2 text-xs font-semibold text-booth-ink hover:border-booth-ink"
              >
                <Check className="h-3.5 w-3.5 text-booth-crimson" />
                Retake All 4 Poses
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
