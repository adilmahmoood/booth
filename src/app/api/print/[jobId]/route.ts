import { NextRequest, NextResponse } from "next/server";
import { getPrintJob, updatePrintJobStatus } from "@/lib/store";
import { PrintJobStatus } from "@/lib/types";

function isAuthorized(req: NextRequest): boolean {
  const secret = process.env.PRINT_AGENT_SECRET;
  if (!secret) return true;
  return req.headers.get("x-agent-secret") === secret;
}

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ jobId: string }> }
) {
  const { jobId } = await context.params;
  const job = getPrintJob(jobId);
  if (!job) {
    return NextResponse.json({ error: "Print job not found." }, { status: 404 });
  }
  return NextResponse.json({ job });
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ jobId: string }> }
) {
  if (!isAuthorized(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { jobId } = await context.params;
  const body = (await req.json()) as {
    status?: PrintJobStatus;
    errorMessage?: string;
  };

  if (!body.status || !["queued", "printing", "completed", "failed"].includes(body.status)) {
    return NextResponse.json({ error: "Invalid status" }, { status: 400 });
  }

  const updated = updatePrintJobStatus(jobId, body.status, body.errorMessage);
  if (!updated) {
    return NextResponse.json({ error: "Print job not found." }, { status: 404 });
  }

  return NextResponse.json({ job: updated });
}
