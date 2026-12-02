import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  darkMode: "class",
  theme: {
    extend: {
      colors: {
        espresso: {
          DEFAULT: "rgb(var(--rgb-espresso) / <alpha-value>)",
          50: "#322722",
          100: "#281F1B",
          200: "#221A17",
          300: "#1C1512",
          400: "#16100E",
          900: "#0D0A08",
        },
        cream: {
          DEFAULT: "rgb(var(--rgb-cream) / <alpha-value>)",
          light: "rgb(var(--rgb-cream-light) / <alpha-value>)",
          dark: "rgb(var(--rgb-cream-dark) / <alpha-value>)",
          100: "#FAF7F2",
          200: "#F7F2EA",
          300: "#EDE3D3",
          400: "#E3D5C0",
        },
        gold: {
          DEFAULT: "rgb(var(--rgb-gold) / <alpha-value>)",
          light: "rgb(var(--rgb-gold-light) / <alpha-value>)",
          accent: "rgb(var(--rgb-gold-accent) / <alpha-value>)",
          dark: "#8F6D3C",
          50: "#F8F3EC",
          100: "#EFE3D2",
          200: "#E0C8A4",
          300: "#D9B97E",
          400: "#C6A168",
          500: "#B38B54",
          600: "#997341",
          700: "#7A5930",
        },
        taupe: {
          DEFAULT: "rgb(var(--rgb-taupe) / <alpha-value>)",
          light: "#A4927E",
          dark: "#6B5A49",
        },
      },
      fontFamily: {
        arabic: ["var(--font-ar-body)", "system-ui", "sans-serif"],
        display: ["var(--font-ar-heading)", "var(--font-en-serif)", "Georgia", "serif"],
        serif: ["var(--font-ar-heading)", "var(--font-en-serif)", "Georgia", "serif"],
        sans: ["var(--font-ar-body)", "var(--font-en-body)", "system-ui", "sans-serif"],
        accent: ["var(--font-ar-ruqaa)", "var(--font-ar-heading)", "serif"],
      },
      animation: {
        "spin-slow": "spin 20s linear infinite",
        "pulse-subtle": "pulseSubtle 3s ease-in-out infinite",
        "float": "float 6s ease-in-out infinite",
      },
      keyframes: {
        pulseSubtle: {
          "0%, 100%": { opacity: "1", transform: "scale(1)" },
          "50%": { opacity: "0.85", transform: "scale(1.03)" },
        },
        float: {
          "0%, 100%": { transform: "translateY(0px)" },
          "50%": { transform: "translateY(-8px)" },
        },
      },
    },
  },
  plugins: [],
};

export default config;
