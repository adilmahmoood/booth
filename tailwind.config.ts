import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        booth: {
          cream: "#F4F1EA",
          parchment: "#E9E0CE",
          crimson: "#9E2222",
          crimsonDark: "#7D1818",
          ink: "#1E1B18",
          muted: "#6E675F",
          border: "#D6CEBF",
        },
      },
      fontFamily: {
        display: ["var(--font-display)", "Impact", "sans-serif"],
        sans: ["var(--font-sans)", "system-ui", "sans-serif"],
        mono: ["var(--font-mono)", "monospace"],
      },
      keyframes: {
        dispenseStrip: {
          "0%": { transform: "translateY(-105%)", opacity: "0.4" },
          "20%": { opacity: "1" },
          "100%": { transform: "translateY(0%)", opacity: "1" },
        },
        cameraFlash: {
          "0%": { opacity: "0.95" },
          "100%": { opacity: "0" },
        },
      },
      animation: {
        "dispense-strip": "dispenseStrip 1.6s cubic-bezier(0.22, 1, 0.36, 1) forwards",
        "camera-flash": "cameraFlash 0.45s ease-out forwards",
      },
    },
  },
  plugins: [],
};

export default config;
