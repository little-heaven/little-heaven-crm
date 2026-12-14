/** @type {import('tailwindcss').Config} */
export default {
  content: ["./app/**/*.{ts,tsx}", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        cream: "#FFF5E7",
        ink: "#2B2620",
        "ink-soft": "#5C554C",
        blue: {
          DEFAULT: "#5B7FA6",
          soft: "#DCE6EF",
        },
        sage: {
          DEFAULT: "#7C9878",
          soft: "#E3EBE1",
        },
        gold: {
          DEFAULT: "#B98A3E",
          soft: "#F3E7CF",
        },
        brick: {
          DEFAULT: "#B15A4A",
          soft: "#F3DCD6",
        },
      },
      fontFamily: {
        display: ["Fraunces", "Georgia", "serif"],
        body: ["\"Public Sans\"", "system-ui", "sans-serif"],
        mono: ["\"IBM Plex Mono\"", "monospace"],
      },
      borderRadius: {
        xl2: "1.25rem",
      },
      boxShadow: {
        soft: "0 1px 2px rgba(43, 38, 32, 0.04), 0 8px 24px -12px rgba(43, 38, 32, 0.12)",
      },
    },
  },
  plugins: [],
};
