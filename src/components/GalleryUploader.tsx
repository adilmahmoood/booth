"use client";

import React, { useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Camera,
  ImagePlus,
  Sparkles,
  Trash2,
  Upload,
  ZoomIn,
} from "lucide-react";
import { getLookPreset } from "@/lib/filters";
import { normalizeUploadedImage, renderHalfFrame } from "@/lib/stripRenderer";
import { LookId, PhotoFrameItem } from "@/lib/types";
import { CollabCaptureConfig } from "./CameraBooth";
import { LookSelector } from "./LookSelector";

interface GalleryUploaderProps {
  initialPhotos?: (PhotoFrameItem | null)[];
  selectedLook: LookId;
  onLookChange: (look: LookId) => void;
  onComplete: (photos: PhotoFrameItem[]) => void;
  onSwitchToCamera: () => void;
  onBack: () => void;
  collabConfig?: CollabCaptureConfig;
}

export function GalleryUploader({
  initialPhotos,
  selectedLook,
  onLookChange,
  onComplete,
  onSwitchToCamera,
  onBack,
  collabConfig,
}: GalleryUploaderProps) {
  const bulkInputRef = useRef<HTMLInputElement | null>(null);
  const singleInputRef = useRef<HTMLInputElement | null>(null);

  const [slots, setSlots] = useState<(PhotoFrameItem | null)[]>(
    initialPhotos && initialPhotos.length === 4 ? initialPhotos : [null, null, null, null]
  );
  const [targetSingleSlot, setTargetSingleSlot] = useState<number>(0);
  const [selectedSlotForCrop, setSelectedSlotForCrop] = useState<number>(0);
  const [isProcessing, setIsProcessing] = useState(false);

  const dragStartRef = useRef<{ x: number; y: number; offsetX: number; offsetY: number } | null>(
    null
  );

  const handleFilesSelected = async (files: FileList | null, slotIndex?: number) => {
    if (!files || files.length === 0) return;
    setIsProcessing(true);

    try {
      const fileArray = Array.from(files).slice(0, 4);
      const converted = await Promise.all(
        fileArray.map(async (file) => {
          const dataUrl = await normalizeUploadedImage(file);
          return {
            id: `up_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            dataUrl,
            offsetX: 0,
            offsetY: 0,
            zoom: 1,
          } satisfies PhotoFrameItem;
        })
      );

      setSlots((prev) => {
        const next = [...prev];
        if (typeof slotIndex === "number") {
          next[slotIndex] = converted[0];
          setSelectedSlotForCrop(slotIndex);
        } else {
          let cursor = 0;
          for (const item of converted) {
            const emptyIdx = next.findIndex((s) => s === null);
            if (emptyIdx !== -1) {
              next[emptyIdx] = item;
              setSelectedSlotForCrop(emptyIdx);
            } else if (cursor < 4) {
              next[cursor] = item;
              setSelectedSlotForCrop(cursor);
              cursor++;
            }
          }
        }
        return next;
      });
    } finally {
      setIsProcessing(false);
    }
  };

  const moveSlot = (index: number, direction: -1 | 1) => {
    const swapIndex = index + direction;
    if (swapIndex < 0 || swapIndex > 3) return;
    setSlots((prev) => {
      const next = [...prev];
      const temp = next[index];
      next[index] = next[swapIndex];
      next[swapIndex] = temp;
      return next;
    });
    setSelectedSlotForCrop(swapIndex);
  };

  const updateCrop = (index: number, patch: Partial<Pick<PhotoFrameItem, "offsetX" | "offsetY" | "zoom">>) => {
    setSlots((prev) => {
      const next = [...prev];
      const item = next[index];
      if (!item) return prev;
      next[index] = {
        ...item,
        offsetX: Math.max(-1, Math.min(1, patch.offsetX ?? item.offsetX)),
        offsetY: Math.max(-1, Math.min(1, patch.offsetY ?? item.offsetY)),
        zoom: Math.max(1, Math.min(2.4, patch.zoom ?? item.zoom)),
      };
      return next;
    });
  };

  const filledCount = slots.filter(Boolean).length;
  const allComplete = filledCount === 4;
  const activeCropPhoto = slots[selectedSlotForCrop];
  const activePartnerPhoto = collabConfig?.partnerPhotos?.[selectedSlotForCrop];
  const preset = getLookPreset(selectedLook);

  const handleFinish = async () => {
    if (!allComplete || isProcessing) return;
    if (!collabConfig) {
      onComplete(slots as PhotoFrameItem[]);
      return;
    }
    setIsProcessing(true);
    try {
      const normalizedHalfFrames = await Promise.all(
        (slots as PhotoFrameItem[]).map((item) => renderHalfFrame(item))
      );
      onComplete(normalizedHalfFrames);
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Hidden file inputs */}
      <input
        ref={bulkInputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={(e) => {
          handleFilesSelected(e.target.files);
          e.target.value = "";
        }}
      />
      <input
        ref={singleInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          handleFilesSelected(e.target.files, targetSingleSlot);
          e.target.value = "";
        }}
      />

      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-booth-crimson">
            {collabConfig
              ? `SPLIT FRAME UPLOAD · ${collabConfig.mySide.toUpperCase()} HALF · ${filledCount}/4`
              : `GALLERY UPLOAD · ${filledCount}/4 SELECTED`}
          </span>
          <h2 className="font-display text-3xl font-bold uppercase tracking-tight text-booth-ink">
            {collabConfig?.partnerPhotos
              ? "UPLOAD YOUR HALF TO MATCH"
              : collabConfig
              ? "PICK 4 FOR YOUR HALF"
              : "PICK YOUR 4 FAVORITES"}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {collabConfig?.onSideChange && (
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
            onClick={onSwitchToCamera}
            className="inline-flex items-center gap-1.5 rounded-sm border border-booth-border bg-white px-3 py-1.5 text-xs font-semibold text-booth-ink hover:border-booth-ink"
          >
            <Camera className="h-3.5 w-3.5" />
            Use Camera Instead
          </button>
          <button
            type="button"
            onClick={onBack}
            className="rounded-sm border border-booth-border px-3 py-1.5 text-xs font-medium text-booth-muted hover:text-booth-ink"
          >
            Back
          </button>
        </div>
      </div>

      {/* Main Content */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: 4 Photo Grid + Bulk Upload */}
        <div className="space-y-4 lg:col-span-7">
          <button
            type="button"
            disabled={isProcessing}
            onClick={() => bulkInputRef.current?.click()}
            className="flex w-full items-center justify-center gap-2 rounded-sm border-2 border-dashed border-booth-crimson/60 bg-booth-parchment/60 px-4 py-4 text-sm font-semibold text-booth-crimson transition-colors hover:border-booth-crimson hover:bg-booth-parchment"
          >
            <Upload className="h-4 w-4" />
            {isProcessing
              ? "Processing photos..."
              : "Select up to 4 Photos from Gallery"}
          </button>

          <div className="grid grid-cols-2 gap-3">
            {slots.map((slot, idx) => {
              const isSelected = selectedSlotForCrop === idx;
              const partner = collabConfig?.partnerPhotos?.[idx];

              const renderMyTile = () =>
                slot ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={slot.dataUrl}
                    alt={`Upload ${idx + 1}`}
                    className="h-full w-full object-cover"
                    style={{
                      filter: preset.cssFilter,
                      transform: `scale(${slot.zoom}) translate(${slot.offsetX * 18}%, ${slot.offsetY * 18}%)`,
                    }}
                  />
                ) : (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setTargetSingleSlot(idx);
                      singleInputRef.current?.click();
                    }}
                    className="flex h-full w-full flex-col items-center justify-center gap-1 text-booth-muted hover:text-booth-crimson"
                  >
                    <ImagePlus className="h-5 w-5" />
                    <span className="font-mono text-[10px] font-bold">ADD 0{idx + 1}</span>
                  </button>
                );

              const renderPartnerTile = () =>
                partner ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={partner.dataUrl}
                    alt={`Friend pose ${idx + 1}`}
                    className="h-full w-full object-cover"
                    style={{ filter: preset.cssFilter }}
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center bg-booth-parchment/70 p-1 text-center font-mono text-[8px] font-bold uppercase text-booth-muted">
                    FRIEND
                  </div>
                );

              return (
                <div
                  key={idx}
                  onClick={() => slot && setSelectedSlotForCrop(idx)}
                  className={`relative overflow-hidden rounded-sm border bg-white p-1.5 transition-all ${
                    isSelected && slot
                      ? "border-2 border-booth-crimson shadow-sm"
                      : "border-booth-border"
                  }`}
                >
                  <div className="relative aspect-[4/3] w-full overflow-hidden bg-booth-cream">
                    {collabConfig ? (
                      <div className="grid h-full w-full grid-cols-2">
                        {collabConfig.mySide === "left" ? (
                          <>
                            <div className="h-full w-full overflow-hidden">{renderMyTile()}</div>
                            <div className="h-full w-full overflow-hidden border-l border-dashed border-booth-crimson/35">
                              {renderPartnerTile()}
                            </div>
                          </>
                        ) : (
                          <>
                            <div className="h-full w-full overflow-hidden border-r border-dashed border-booth-crimson/35">
                              {renderPartnerTile()}
                            </div>
                            <div className="h-full w-full overflow-hidden">{renderMyTile()}</div>
                          </>
                        )}
                      </div>
                    ) : (
                      renderMyTile()
                    )}

                    <span className="absolute left-1.5 top-1.5 rounded bg-black/65 px-1.5 py-0.5 font-mono text-[10px] font-bold text-white">
                      0{idx + 1}
                    </span>
                  </div>

                  {slot && (
                    <div className="mt-1.5 flex items-center justify-between px-0.5">
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={(e) => {
                            e.stopPropagation();
                            moveSlot(idx, -1);
                          }}
                          className="rounded border border-booth-border p-1 text-booth-ink hover:bg-booth-cream disabled:opacity-30"
                          title="Move earlier"
                        >
                          <ArrowLeft className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === 3}
                          onClick={(e) => {
                            e.stopPropagation();
                            moveSlot(idx, 1);
                          }}
                          className="rounded border border-booth-border p-1 text-booth-ink hover:bg-booth-cream disabled:opacity-30"
                          title="Move later"
                        >
                          <ArrowRight className="h-3 w-3" />
                        </button>
                      </div>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setTargetSingleSlot(idx);
                            singleInputRef.current?.click();
                          }}
                          className="rounded border border-booth-border px-2 py-0.5 font-mono text-[10px] text-booth-ink hover:bg-booth-cream"
                        >
                          Swap
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSlots((prev) => {
                              const next = [...prev];
                              next[idx] = null;
                              return next;
                            });
                          }}
                          className="rounded border border-booth-border p-1 text-booth-crimson hover:bg-red-50"
                          title="Remove"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <LookSelector selectedLook={selectedLook} onChange={onLookChange} />
        </div>

        {/* Right: Interactive Framing & CTA */}
        <div className="flex flex-col justify-between gap-4 rounded-sm border border-booth-border bg-booth-parchment/70 p-4 lg:col-span-5">
          <div className="space-y-3">
            <span className="font-mono text-[11px] font-bold uppercase tracking-[0.16em] text-booth-ink">
              ADJUST FRAMING · POSE 0{selectedSlotForCrop + 1}
            </span>

            {activeCropPhoto ? (
              <div className="space-y-3">
                <div
                  className="relative aspect-[4/3] w-full cursor-grab overflow-hidden rounded-sm border-2 border-booth-ink bg-black active:cursor-grabbing touch-none"
                  onPointerDown={(e) => {
                    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
                    dragStartRef.current = {
                      x: e.clientX,
                      y: e.clientY,
                      offsetX: activeCropPhoto.offsetX,
                      offsetY: activeCropPhoto.offsetY,
                    };
                  }}
                  onPointerMove={(e) => {
                    if (!dragStartRef.current) return;
                    const dx = (e.clientX - dragStartRef.current.x) / 90;
                    const dy = (e.clientY - dragStartRef.current.y) / 90;
                    updateCrop(selectedSlotForCrop, {
                      offsetX: dragStartRef.current.offsetX + dx,
                      offsetY: dragStartRef.current.offsetY + dy,
                    });
                  }}
                  onPointerUp={() => {
                    dragStartRef.current = null;
                  }}
                >
                  {collabConfig ? (
                    <div className="grid h-full w-full grid-cols-2">
                      {collabConfig.mySide === "left" ? (
                        <>
                          <div className="h-full w-full overflow-hidden">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={activeCropPhoto.dataUrl}
                              alt="Framing preview"
                              draggable={false}
                              className="h-full w-full select-none object-cover"
                              style={{
                                filter: preset.cssFilter,
                                transform: `scale(${activeCropPhoto.zoom}) translate(${activeCropPhoto.offsetX * 18}%, ${activeCropPhoto.offsetY * 18}%)`,
                              }}
                            />
                          </div>
                          <div className="h-full w-full overflow-hidden border-l border-dashed border-white/40 bg-[#231F1D]">
                            {activePartnerPhoto ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={activePartnerPhoto.dataUrl}
                                alt="Friend preview"
                                draggable={false}
                                className="h-full w-full select-none object-cover"
                                style={{ filter: preset.cssFilter }}
                              />
                            ) : (
                              <div className="flex h-full items-center justify-center font-mono text-[10px] uppercase text-white/60">
                                FRIEND&apos;S HALF
                              </div>
                            )}
                          </div>
                        </>
                      ) : (
                        <>
                          <div className="h-full w-full overflow-hidden border-r border-dashed border-white/40 bg-[#231F1D]">
                            {activePartnerPhoto ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={activePartnerPhoto.dataUrl}
                                alt="Friend preview"
                                draggable={false}
                                className="h-full w-full select-none object-cover"
                                style={{ filter: preset.cssFilter }}
                              />
                            ) : (
                              <div className="flex h-full items-center justify-center font-mono text-[10px] uppercase text-white/60">
                                FRIEND&apos;S HALF
                              </div>
                            )}
                          </div>
                          <div className="h-full w-full overflow-hidden">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={activeCropPhoto.dataUrl}
                              alt="Framing preview"
                              draggable={false}
                              className="h-full w-full select-none object-cover"
                              style={{
                                filter: preset.cssFilter,
                                transform: `scale(${activeCropPhoto.zoom}) translate(${activeCropPhoto.offsetX * 18}%, ${activeCropPhoto.offsetY * 18}%)`,
                              }}
                            />
                          </div>
                        </>
                      )}
                    </div>
                  ) : (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={activeCropPhoto.dataUrl}
                      alt="Framing preview"
                      draggable={false}
                      className="h-full w-full select-none object-cover"
                      style={{
                        filter: preset.cssFilter,
                        transform: `scale(${activeCropPhoto.zoom}) translate(${activeCropPhoto.offsetX * 18}%, ${activeCropPhoto.offsetY * 18}%)`,
                      }}
                    />
                  )}
                  <span className="pointer-events-none absolute bottom-2 right-2 rounded bg-black/60 px-2 py-0.5 font-mono text-[10px] text-white">
                    Drag to pan
                  </span>
                </div>

                <div className="flex items-center gap-3">
                  <ZoomIn className="h-4 w-4 shrink-0 text-booth-muted" />
                  <input
                    type="range"
                    min={1}
                    max={2.4}
                    step={0.05}
                    value={activeCropPhoto.zoom}
                    onChange={(e) =>
                      updateCrop(selectedSlotForCrop, { zoom: parseFloat(e.target.value) })
                    }
                    className="w-full accent-booth-crimson"
                  />
                  <span className="w-10 text-right font-mono text-xs text-booth-ink">
                    {activeCropPhoto.zoom.toFixed(1)}x
                  </span>
                </div>
              </div>
            ) : (
              <div className="flex aspect-[4/3] items-center justify-center rounded-sm border border-dashed border-booth-border bg-booth-cream/60 p-4 text-center text-xs text-booth-muted">
                Tap an uploaded photo on the left to adjust its zoom and framing.
              </div>
            )}
          </div>

          <button
            type="button"
            disabled={!allComplete || isProcessing}
            onClick={handleFinish}
            className="flex w-full items-center justify-center gap-2 rounded-sm bg-booth-crimson px-5 py-3.5 font-display text-lg font-bold uppercase tracking-wider text-booth-cream shadow-sm transition-colors hover:bg-booth-crimsonDark disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Sparkles className="h-5 w-5" />
            {collabConfig && !collabConfig.partnerPhotos
              ? "SHARE WITH FRIEND →"
              : collabConfig?.partnerPhotos
              ? "COMBINE & PREVIEW →"
              : "CREATE MY STRIP →"}
          </button>
        </div>
      </div>
    </div>
  );
}
