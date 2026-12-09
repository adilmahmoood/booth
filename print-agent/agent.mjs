import fs from "fs";
import path from "path";
import { execFile } from "child_process";
import { promisify } from "util";

const execFileAsync = promisify(execFile);

// Load .env / .env.local if present so `npm run print-agent` works zero-config
for (const envName of [".env", ".env.local"]) {
  const envPath = path.join(process.cwd(), envName);
  if (fs.existsSync(envPath)) {
    const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const eqIdx = trimmed.indexOf("=");
      if (eqIdx === -1) continue;
      const key = trimmed.slice(0, eqIdx).trim();
      const val = trimmed.slice(eqIdx + 1).trim();
      if (!process.env[key]) {
        process.env[key] = val;
      }
    }
  }
}

const SERVER_URL = (process.env.BOOTH_SERVER_URL || "http://localhost:3000").replace(/\/$/, "");
const PRINTER_MODE = process.env.PRINTER_MODE === "system" ? "system" : "mock";
const PRINTER_NAME = process.env.PRINTER_NAME || "";
const AGENT_SECRET = process.env.PRINT_AGENT_SECRET || "";
const OUTPUT_DIR = path.join(process.cwd(), "printed_outputs");

function buildHeaders(extra = {}) {
  const headers = {
    "x-agent-mode": PRINTER_MODE,
    "x-printer-name": PRINTER_NAME || (PRINTER_MODE === "mock" ? "Mock Folder" : "System Default"),
    ...extra,
  };
  if (AGENT_SECRET) {
    headers["x-agent-secret"] = AGENT_SECRET;
  }
  return headers;
}

async function updateJobStatus(jobId, status, errorMessage) {
  await fetch(`${SERVER_URL}/api/print/${jobId}`, {
    method: "PATCH",
    headers: buildHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify({ status, errorMessage }),
  });
}

async function printPngSilently(filePath) {
  if (process.platform === "win32") {
    // Use built-in .NET System.Drawing.Printing for zero-dependency silent photo printing on Windows
    const escapedPath = filePath.replace(/'/g, "''");
    const printerLine = PRINTER_NAME
      ? `$doc.PrinterSettings.PrinterName = '${PRINTER_NAME.replace(/'/g, "''")}'`
      : "";

    const psScript = `
Add-Type -AssemblyName System.Drawing
$img = [System.Drawing.Image]::FromFile('${escapedPath}')
$doc = New-Object System.Drawing.Printing.PrintDocument
${printerLine}
$doc.OriginAtMargins = $false
$doc.add_PrintPage({
  param($sender, $e)
  $e.Graphics.DrawImage($img, $e.PageBounds)
  $e.HasMorePages = $false
})
$doc.Print()
$img.Dispose()
`;
    await execFileAsync("powershell", ["-NoProfile", "-Command", psScript]);
    return;
  }

  // macOS / Linux via CUPS `lp`
  const args = [];
  if (PRINTER_NAME) {
    args.push("-d", PRINTER_NAME);
  }
  args.push("-o", "fit-to-page", filePath);
  await execFileAsync("lp", args);
}

async function processJob(job) {
  console.log(`[Print Agent] Processing ${job.id} (layout: ${job.layout}, caption: "${job.caption}")`);
  await updateJobStatus(job.id, "printing");

  try {
    if (!fs.existsSync(OUTPUT_DIR)) {
      fs.mkdirSync(OUTPUT_DIR, { recursive: true });
    }
    const outputFile = path.join(OUTPUT_DIR, `${job.id}.png`);
    const buffer = Buffer.from(job.imageBase64, "base64");
    fs.writeFileSync(outputFile, buffer);

    if (PRINTER_MODE === "system") {
      await printPngSilently(outputFile);
      console.log(`[Print Agent] Sent ${job.id} silently to printer (${PRINTER_NAME || "default"}).`);
    } else {
      // Simulate brief printer spool time in mock mode
      await new Promise((r) => setTimeout(r, 1200));
      console.log(`[Print Agent] [MOCK] Saved strip to ${outputFile}`);
    }

    await updateJobStatus(job.id, "completed");
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error(`[Print Agent] Failed ${job.id}:`, message);
    await updateJobStatus(job.id, "failed", message);
  }
}

async function pollLoop() {
  console.log("==========================================");
  console.log("  SNAPSTRIP LOCAL PRINT AGENT");
  console.log(`  Server : ${SERVER_URL}`);
  console.log(`  Mode   : ${PRINTER_MODE.toUpperCase()}`);
  console.log(`  Printer: ${PRINTER_NAME || (PRINTER_MODE === "mock" ? "./printed_outputs/" : "System Default")}`);
  console.log("==========================================");

  while (true) {
    try {
      const res = await fetch(`${SERVER_URL}/api/print/pending`, {
        headers: buildHeaders(),
      });
      if (res.ok) {
        const data = await res.json();
        for (const job of data.jobs || []) {
          if (job.imageBase64) {
            await processJob(job);
          }
        }
      }
    } catch {
      // Server might still be starting; retry silently
    }
    await new Promise((r) => setTimeout(r, 2000));
  }
}

pollLoop();
