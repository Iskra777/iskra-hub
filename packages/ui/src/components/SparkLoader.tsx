"use client";

import { motion } from "framer-motion";

// Сигнатурный элемент бренда — используется как прелоадер и в пустых состояниях.
// Дуга по кругу "заряжается", а искра в центре вспыхивает в момент замыкания контура.
export function SparkLoader({ size = 48 }: { size?: number }) {
  const strokeWidth = Math.max(2, size / 16);
  const radius = size / 2 - strokeWidth;
  const circumference = 2 * Math.PI * radius;

  return (
    <div
      className="relative flex items-center justify-center"
      style={{ width: size, height: size }}
      role="status"
      aria-label="Завантаження"
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth={strokeWidth}
          className="stroke-line"
        />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="url(#spark-loader-gradient)"
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          animate={{ strokeDashoffset: [circumference, 0] }}
          transition={{ duration: 1.4, repeat: Infinity, ease: "easeInOut" }}
        />
        <defs>
          <linearGradient id="spark-loader-gradient" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#FFA500" />
            <stop offset="100%" stopColor="#FFC864" />
          </linearGradient>
        </defs>
      </svg>
      <motion.span
        className="absolute font-display leading-none"
        style={{ fontSize: size * 0.38 }}
        animate={{
          opacity: [0.3, 0.3, 1, 0.3],
          filter: [
            "drop-shadow(0 0 0px rgba(255,165,0,0))",
            "drop-shadow(0 0 0px rgba(255,165,0,0))",
            "drop-shadow(0 0 10px rgba(255,165,0,0.9))",
            "drop-shadow(0 0 0px rgba(255,165,0,0))",
          ],
        }}
        transition={{ duration: 1.4, repeat: Infinity, times: [0, 0.8, 0.95, 1], ease: "easeInOut" }}
      >
        ⚡
      </motion.span>
    </div>
  );
}
