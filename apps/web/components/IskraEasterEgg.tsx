"use client";

import { useEffect } from "react";
import { AnimatePresence, motion } from "framer-motion";

// Кілька ламаних "блискавок", що пробігають по екрану по діагоналі.
// viewBox довільний — preserveAspectRatio="none" розтягує їх під будь-який вʼюпорт.
const BOLTS = [
  "M60 0 L100 140 L50 190 L120 380 L70 440 L130 650 L90 800",
  "M320 0 L270 160 L330 220 L250 420 L310 480 L240 700 L280 800",
  "M200 0 L230 220 L180 300 L220 560 L170 800",
];

export function IskraEasterEgg({ show, onDone }: { show: boolean; onDone: () => void }) {
  useEffect(() => {
    if (!show) return;
    const timer = setTimeout(onDone, 1500);
    return () => clearTimeout(timer);
  }, [show, onDone]);

  return (
    <AnimatePresence>
      {show && (
        <motion.div
          className="pointer-events-none fixed inset-0 z-50 overflow-hidden"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
        >
          <motion.div
            className="absolute inset-0 bg-void"
            initial={{ opacity: 0 }}
            animate={{ opacity: [0, 0.55, 0.15, 0] }}
            transition={{ duration: 1.3, times: [0, 0.15, 0.5, 1], ease: "easeOut" }}
          />

          <svg className="absolute inset-0 h-full w-full" viewBox="0 0 400 800" preserveAspectRatio="none">
            {BOLTS.map((d, i) => (
              <motion.path
                key={d}
                d={d}
                fill="none"
                stroke="#FFC864"
                strokeWidth={2}
                strokeLinecap="round"
                style={{ filter: "drop-shadow(0 0 6px #FFA500)" }}
                initial={{ pathLength: 0, opacity: 0 }}
                animate={{ pathLength: [0, 1, 1], opacity: [0, 1, 0] }}
                transition={{ duration: 0.5, delay: i * 0.12, ease: "easeOut" }}
              />
            ))}
          </svg>

          <motion.div
            className="absolute inset-0 flex items-center justify-center"
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: [0, 1, 1, 0], scale: [0.8, 1.15, 1, 1] }}
            transition={{ duration: 1.2, delay: 0.2, times: [0, 0.3, 0.6, 1], ease: "easeOut" }}
          >
            <span className="font-display text-4xl font-bold text-ink drop-shadow-[0_0_30px_rgba(255,165,0,0.9)] sm:text-5xl">
              Iskra <span className="text-spark">⚡</span>
            </span>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
