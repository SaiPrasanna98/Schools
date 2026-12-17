import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./lib/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: {
          950: "#0b1220",
          900: "#121a2b",
          800: "#1c2740",
          700: "#2a3655",
        },
        board: {
          50: "#f3f6f8",
          100: "#e6edf2",
          200: "#c9d7e2",
          600: "#2f6f8f",
          700: "#245a74",
          800: "#1b4559",
        },
        pine: {
          700: "#1f5c4a",
          800: "#174738",
        },
      },
      fontFamily: {
        display: ["var(--font-display)", "Georgia", "serif"],
        sans: ["var(--font-sans)", "Segoe UI", "sans-serif"],
      },
      boxShadow: {
        panel: "0 1px 0 rgba(15, 23, 42, 0.04), 0 12px 32px rgba(15, 23, 42, 0.06)",
      },
    },
  },
  plugins: [],
};

export default config;
