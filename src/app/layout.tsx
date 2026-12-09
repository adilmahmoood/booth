import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "SNAPSTRIP • Retro QR Photo Booth",
  description:
    "Scan the QR code, snap 4 poses or upload from your gallery, preview your strip, and auto-print instantly.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link
          href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=Oswald:wght@500;600;700&family=Space+Mono:wght@400;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-screen font-sans antialiased selection:bg-booth-crimson selection:text-booth-cream">
        {children}
      </body>
    </html>
  );
}
