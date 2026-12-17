/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        brand: {
          50: "#f0fdf7",
          100: "#dcfce9",
          200: "#bbf7d0",
          500: "#0f6b3f",
          600: "#0a5532",
          700: "#083f26",
          900: "#04291a",
        },
        surface: {
          base: "#fafaf9",
          raised: "#ffffff",
          sunken: "#f5f5f4",
        },
        line: {
          subtle: "#e7e5e4",
          strong: "#d6d3d1",
        },
        ink: {
          900: "#1c1917",
          700: "#44403c",
          500: "#78716c",
          400: "#a8a29e",
          300: "#d6d3d1",
        },
      },
      fontFamily: {
        sans: ["Inter", "system-ui", "sans-serif"],
        display: ["Sora", "system-ui", "sans-serif"],
        mono: ["JetBrains Mono", "monospace"],
      },
      boxShadow: {
        card: "0 1px 2px rgba(28,25,23,0.04), 0 1px 3px rgba(28,25,23,0.02)",
        pop: "0 4px 12px rgba(28,25,23,0.08), 0 1px 3px rgba(28,25,23,0.04)",
        modal: "0 24px 48px rgba(28,25,23,0.16), 0 8px 16px rgba(28,25,23,0.08)",
      },
      borderRadius: {
        DEFAULT: "8px",
      },
    },
  },
  plugins: [],
};