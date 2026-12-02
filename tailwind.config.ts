import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./lib/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  darkMode: "class",
  theme: {
    extend: {
      fontFamily: {
        sans: ["system-ui", "-apple-system", "Segoe UI", "Noto Sans", "sans-serif"],
        // Loaded in app/[lang]/layout.tsx via next/font; "Noto Nastaliq Urdu"
        // here is only a fallback if the webfont fails to load.
        urdu: ["var(--font-urdu)", "Noto Nastaliq Urdu", "Noto Naskh Arabic", "serif"],
      },
    },
  },
  plugins: [],
};

export default config;
