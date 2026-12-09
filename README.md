# SNAPSTRIP — QR Retro Photo Booth

A mobile-first, QR-triggered photo booth web app with **Live Camera**, **Gallery Upload**, **Animated Strip Dispenser Reveal**, **Preview & Approval**, and **Silent Automatic Printing** via a lightweight local print agent.

## Features
- **Kiosk QR Screen (`/kiosk`)**: Displays a dynamic session QR code, auto-rotates after a completed print, and monitors the live print queue & local print agent status.
- **Guest Booth (`/booth/[sessionId]`)**:
  - **Live Camera Mode**: Front/rear camera switch, mirror toggle, rule-of-thirds grid, 3s/5s timer, screen flash + shutter audio, live look filters (`Original`, `Warm Film`, `B&W Noir`, `Soft Glow`, `Vintage`), and single-pose retake.
  - **Gallery Upload Mode**: Multi-select 4 photos or upload slot-by-slot, drag-to-pan + zoom framing per pose, reorder poses, and apply retro looks.
  - **Dispenser Reveal & Approval Gate**: 300 DPI HTML5 Canvas rendering (`600×1800` 2×6" strip or `1200×1800` 4×6" 2-up print sheet) with strip paper themes & custom footer caption. Guests inspect before tapping **Confirm & Print**.
- **Local Print Agent (`print-agent/agent.mjs`)**: Polls for confirmed jobs and either saves PNGs to `./printed_outputs/` (`PRINTER_MODE=mock`) or prints silently to your connected Windows/macOS printer (`PRINTER_MODE=system`).

## Quick Start

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Start the web app:**
   ```bash
   npm run dev
   ```

3. **Start the local print agent (in a second terminal):**
   ```bash
   npm run print-agent
   ```

4. Open `http://localhost:3000/kiosk` on your booth screen and scan/open the guest URL!

## Using With Phones & Real Printers
- **Mobile Camera Requirement (HTTPS):** Mobile browsers block camera access over plain `http://` LAN IPs. Deploy the web app to HTTPS (Vercel/Render/Railway) or expose `localhost:3000` with an HTTPS tunnel (e.g. Cloudflare Tunnel / ngrok), and point `BOOTH_SERVER_URL` in `.env` to that URL for `print-agent/agent.mjs`.
- **Real Silent Printing:** Copy `.env.example` to `.env`, set `PRINTER_MODE=system`, and optionally set `PRINTER_NAME` to your Windows/macOS photo printer name (e.g., `Canon SELPHY CP1500`).
