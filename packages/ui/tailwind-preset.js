/** @type {import('tailwindcss').Config} */
module.exports = {
  theme: {
    extend: {
      colors: {
        void: "#09090B",       // базовый фон — почти чёрный, но не чистый #000 (мягче для глаз)
        graphite: "#121214",   // фон карточек/секций
        surface: "rgba(26, 26, 29, 0.6)", // стекло-поверхность (используется с backdrop-blur)
        line: "rgba(255, 255, 255, 0.07)", // тонкие разделители
        spark: {
          DEFAULT: "#FFA500",
          soft: "#FFC864",
          dim: "rgba(255, 165, 0, 0.15)",
        },
        ink: {
          DEFAULT: "#F4F4F6",
          dim: "#8D8D96",
        },
        danger: "#FF5C5C",
      },
      fontFamily: {
        display: ["var(--font-unbounded)", "sans-serif"],
        body: ["var(--font-manrope)", "sans-serif"],
        mono: ["var(--font-jetbrains)", "monospace"],
      },
      backgroundImage: {
        "spark-gradient": "linear-gradient(135deg, #FFA500 0%, #FFC864 100%)",
        "spark-glow": "radial-gradient(circle, rgba(255,165,0,0.25) 0%, rgba(255,165,0,0) 70%)",
      },
      keyframes: {
        "spark-pulse": {
          "0%, 100%": { opacity: 1, transform: "scale(1)" },
          "50%": { opacity: 0.6, transform: "scale(0.85)" },
        },
        "charge-line": {
          "0%": { backgroundPosition: "200% 0" },
          "100%": { backgroundPosition: "-200% 0" },
        },
      },
      animation: {
        "spark-pulse": "spark-pulse 2s ease-in-out infinite",
        "charge-line": "charge-line 1.2s linear infinite",
      },
    },
  },
};
