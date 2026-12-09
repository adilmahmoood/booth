import { NextRequest, NextResponse } from "next/server";
import {
  getPrintJobImageBase64,
  listPendingJobs,
  recordAgentHeartbeat,
} from "@/lib/store";

function isAuthorized(req: NextRequest): boolean {
  const secret = process.env.PRINT_AGENT_SECRET;
  if (!secret) return true;
  return req.headers.get("x-agent-secret") === secret;
}

export async function GET(req: NextRequest) {
  if (!isAuthorized(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const mode = req.headers.get("x-agent-mode") === "system" ? "system" : "mock";
  const printerName = req.headers.get("x-printer-name") || "Mock Folder (./printed_outputs)";
  recordAgentHeartbeat(mode, printerName);

  const pending = listPendingJobs().map((job) => ({
    ...job,
    imageBase64: getPrintJobImageBase64(job.id),
  }));

  return NextResponse.json({ jobs: pending });
}
