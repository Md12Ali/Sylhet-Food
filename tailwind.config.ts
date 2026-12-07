import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        // Original "tea garden" palette — green from Sylhet's tea estates, warm saffron accent.
        brand: {
          50: "#ecfdf3",
          100: "#d1fae0",
          200: "#a7f3c6",
          300: "#6ee7a4",
          400: "#34d37f",
          500: "#10b964",
          600: "#05964f",
          700: "#067642",
          800: "#0a5d37",
          900: "#0a4c2f",
          950: "#022b19",
        },
        saffron: {
          50: "#fff8eb",
          100: "#ffebc6",
          300: "#ffc35a",
          400: "#ffad2e",
          500: "#f98b0b",
          600: "#dd6506",
        },
        ink: "#0f1a14",
      },
      fontFamily: {
        sans: ["var(--font-sans)", "system-ui", "sans-serif"],
        display: ["var(--font-display)", "var(--font-sans)", "sans-serif"],
      },
      boxShadow: {
        card: "0 1px 2px rgba(15,26,20,.06), 0 8px 24px -12px rgba(15,26,20,.18)",
      },
    },
  },
  plugins: [],
};

export default config;
