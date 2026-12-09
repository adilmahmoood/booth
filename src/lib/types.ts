export type LookId = "original" | "warm-film" | "bw-noir" | "soft-glow" | "vintage";

export type StripThemeId = "cream" | "white" | "midnight" | "crimson";

export type PrintLayoutMode = "4x6-double" | "2x6-single";

export type PrintJobStatus = "queued" | "printing" | "completed" | "failed";

export type SplitHalf = "left" | "right";

export interface PhotoFrameItem {
  id: string;
  dataUrl: string;
  /** Pan offset normalized (-1 to 1) relative to available overflow */
  offsetX: number;
  offsetY: number;
  /** Zoom factor >= 1 */
  zoom: number;
  mirrored?: boolean;
}

export interface CollabSessionData {
  sessionId: string;
  hostSide: SplitHalf;
  hostLook: LookId;
  hostPhotos: PhotoFrameItem[];
  guestPhotos?: PhotoFrameItem[];
  mergedPhotos?: PhotoFrameItem[];
  status: "waiting_for_guest" | "completed";
  createdAt: string;
  completedAt?: string;
}

export interface BoothSession {
  id: string;
  createdAt: string;
  printedJobId?: string;
}

export interface PrintJob {
  id: string;
  sessionId: string;
  status: PrintJobStatus;
  layout: PrintLayoutMode;
  theme: StripThemeId;
  look: LookId;
  caption: string;
  createdAt: string;
  updatedAt: string;
  errorMessage?: string;
}

export interface AgentHeartbeat {
  lastSeenAt: string;
  mode: "mock" | "system";
  printerName: string;
}
