import fs from "fs";
import path from "path";
import crypto from "crypto";
import {
  AgentHeartbeat,
  BoothSession,
  CollabSessionData,
  LookId,
  PhotoFrameItem,
  PrintJob,
  PrintJobStatus,
  PrintLayoutMode,
  SplitHalf,
  StripThemeId,
} from "./types";

interface DatabaseState {
  sessions: Record<string, BoothSession>;
  jobs: Record<string, PrintJob>;
  agent?: AgentHeartbeat;
}

const DATA_DIR = path.join(process.cwd(), ".booth-data");
const PRINTS_DIR = path.join(DATA_DIR, "prints");
const COLLAB_DIR = path.join(DATA_DIR, "collab");
const DB_FILE = path.join(DATA_DIR, "db.json");

function ensureDirs() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(PRINTS_DIR)) fs.mkdirSync(PRINTS_DIR, { recursive: true });
  if (!fs.existsSync(COLLAB_DIR)) fs.mkdirSync(COLLAB_DIR, { recursive: true });
}

function readDb(): DatabaseState {
  ensureDirs();
  if (!fs.existsSync(DB_FILE)) {
    return { sessions: {}, jobs: {} };
  }
  try {
    const raw = fs.readFileSync(DB_FILE, "utf8");
    const parsed = JSON.parse(raw) as DatabaseState;
    return {
      sessions: parsed.sessions ?? {},
      jobs: parsed.jobs ?? {},
      agent: parsed.agent,
    };
  } catch {
    return { sessions: {}, jobs: {} };
  }
}

function writeDb(state: DatabaseState) {
  ensureDirs();
  fs.writeFileSync(DB_FILE, JSON.stringify(state, null, 2), "utf8");
}

function pruneOldRecords(state: DatabaseState) {
  const cutoff = Date.now() - 2 * 60 * 60 * 1000; // 2 hours
  for (const [id, job] of Object.entries(state.jobs)) {
    if (new Date(job.createdAt).getTime() < cutoff) {
      delete state.jobs[id];
      const imgPath = path.join(PRINTS_DIR, `${id}.png`);
      if (fs.existsSync(imgPath)) {
        try {
          fs.unlinkSync(imgPath);
        } catch {
          // ignore cleanup failure
        }
      }
    }
  }
  for (const [id, session] of Object.entries(state.sessions)) {
    if (new Date(session.createdAt).getTime() < cutoff) {
      delete state.sessions[id];
      const collabPath = path.join(COLLAB_DIR, `${id}.json`);
      if (fs.existsSync(collabPath)) {
        try {
          fs.unlinkSync(collabPath);
        } catch {
          // ignore
        }
      }
    }
  }
}

function getSafeCollabPath(sessionId: string): string {
  const safeId = sessionId.replace(/[^a-zA-Z0-9_-]/g, "_");
  return path.join(COLLAB_DIR, `${safeId}.json`);
}

export function getCollabSession(sessionId: string): CollabSessionData | null {
  ensureDirs();
  const filePath = getSafeCollabPath(sessionId);
  if (!fs.existsSync(filePath)) return null;
  try {
    return JSON.parse(fs.readFileSync(filePath, "utf8")) as CollabSessionData;
  } catch {
    return null;
  }
}

export function saveCollabHost(params: {
  sessionId: string;
  hostSide: SplitHalf;
  hostLook: LookId;
  hostPhotos: PhotoFrameItem[];
}): CollabSessionData {
  ensureDirs();
  getOrCreateSession(params.sessionId);

  const collab: CollabSessionData = {
    sessionId: params.sessionId,
    hostSide: params.hostSide,
    hostLook: params.hostLook,
    hostPhotos: params.hostPhotos,
    status: "waiting_for_guest",
    createdAt: new Date().toISOString(),
  };

  fs.writeFileSync(getSafeCollabPath(params.sessionId), JSON.stringify(collab), "utf8");
  return collab;
}

export function completeCollabGuest(params: {
  sessionId: string;
  guestPhotos: PhotoFrameItem[];
  mergedPhotos: PhotoFrameItem[];
}): CollabSessionData | null {
  const existing = getCollabSession(params.sessionId);
  if (!existing) return null;

  const updated: CollabSessionData = {
    ...existing,
    guestPhotos: params.guestPhotos,
    mergedPhotos: params.mergedPhotos,
    status: "completed",
    completedAt: new Date().toISOString(),
  };

  fs.writeFileSync(getSafeCollabPath(params.sessionId), JSON.stringify(updated), "utf8");
  return updated;
}

export function createSession(customId?: string): BoothSession {
  const db = readDb();
  pruneOldRecords(db);
  const id = customId || crypto.randomBytes(4).toString("hex");
  const existing = db.sessions[id];
  if (existing) return existing;

  const session: BoothSession = {
    id,
    createdAt: new Date().toISOString(),
  };
  db.sessions[id] = session;
  writeDb(db);
  return session;
}

export function getOrCreateSession(id: string): BoothSession {
  const db = readDb();
  if (db.sessions[id]) return db.sessions[id];
  return createSession(id);
}

export function enqueuePrintJob(params: {
  sessionId: string;
  imageBase64: string;
  layout: PrintLayoutMode;
  theme: StripThemeId;
  look: LookId;
  caption: string;
}): { job: PrintJob; alreadyPrinted: boolean } {
  const db = readDb();
  pruneOldRecords(db);

  const session = db.sessions[params.sessionId] ?? {
    id: params.sessionId,
    createdAt: new Date().toISOString(),
  };

  // Single-print idempotency guard per session
  if (session.printedJobId && db.jobs[session.printedJobId]) {
    return { job: db.jobs[session.printedJobId], alreadyPrinted: true };
  }

  const jobId = `job_${crypto.randomBytes(5).toString("hex")}`;
  const now = new Date().toISOString();

  // Strip data URL prefix if present and save PNG binary
  const cleanBase64 = params.imageBase64.replace(/^data:image\/\w+;base64,/, "");
  ensureDirs();
  fs.writeFileSync(path.join(PRINTS_DIR, `${jobId}.png`), Buffer.from(cleanBase64, "base64"));

  const job: PrintJob = {
    id: jobId,
    sessionId: params.sessionId,
    status: "queued",
    layout: params.layout,
    theme: params.theme,
    look: params.look,
    caption: params.caption,
    createdAt: now,
    updatedAt: now,
  };

  session.printedJobId = jobId;
  db.sessions[params.sessionId] = session;
  db.jobs[jobId] = job;
  writeDb(db);

  return { job, alreadyPrinted: false };
}

export function getPrintJob(jobId: string): PrintJob | null {
  const db = readDb();
  return db.jobs[jobId] ?? null;
}

export function getPrintJobImageBase64(jobId: string): string | null {
  ensureDirs();
  const imgPath = path.join(PRINTS_DIR, `${jobId}.png`);
  if (!fs.existsSync(imgPath)) return null;
  return fs.readFileSync(imgPath).toString("base64");
}

export function listRecentJobs(limit = 10): PrintJob[] {
  const db = readDb();
  return Object.values(db.jobs)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, limit);
}

export function listPendingJobs(): PrintJob[] {
  const db = readDb();
  return Object.values(db.jobs)
    .filter((j) => j.status === "queued")
    .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
}

export function updatePrintJobStatus(
  jobId: string,
  status: PrintJobStatus,
  errorMessage?: string
): PrintJob | null {
  const db = readDb();
  const job = db.jobs[jobId];
  if (!job) return null;

  job.status = status;
  job.updatedAt = new Date().toISOString();
  if (errorMessage) {
    job.errorMessage = errorMessage;
  }
  db.jobs[jobId] = job;
  writeDb(db);
  return job;
}

export function recordAgentHeartbeat(mode: "mock" | "system", printerName: string): AgentHeartbeat {
  const db = readDb();
  const heartbeat: AgentHeartbeat = {
    lastSeenAt: new Date().toISOString(),
    mode,
    printerName,
  };
  db.agent = heartbeat;
  writeDb(db);
  return heartbeat;
}

export function getAgentStatus(): { online: boolean; agent?: AgentHeartbeat } {
  const db = readDb();
  if (!db.agent) return { online: false };
  const ageMs = Date.now() - new Date(db.agent.lastSeenAt).getTime();
  return {
    online: ageMs < 15_000,
    agent: db.agent,
  };
}
