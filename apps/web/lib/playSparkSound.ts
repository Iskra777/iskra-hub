// Синтезує короткий "тріск електричного розряду" через Web Audio API —
// без зовнішнього аудіофайлу. Викликається з User Gesture (введення тексту),
// тож автоплей-політика браузера це пропускає; якщо ні — просто мовчки нічого не грає.
export function playSparkSound() {
  try {
    const AudioContextCtor = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioContextCtor) return;
    const ctx: AudioContext = new AudioContextCtor();
    const now = ctx.currentTime;

    // Шумовий "тріск"
    const bufferSize = Math.floor(ctx.sampleRate * 0.25);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize) ** 2;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const noiseFilter = ctx.createBiquadFilter();
    noiseFilter.type = "highpass";
    noiseFilter.frequency.value = 1800;

    const noiseGain = ctx.createGain();
    noiseGain.gain.setValueAtTime(0.35, now);
    noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);

    noise.connect(noiseFilter).connect(noiseGain).connect(ctx.destination);

    // Спадаючий високочастотний "дзвін" розряду
    const osc = ctx.createOscillator();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(1200, now);
    osc.frequency.exponentialRampToValueAtTime(180, now + 0.2);

    const oscGain = ctx.createGain();
    oscGain.gain.setValueAtTime(0.12, now);
    oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);

    osc.connect(oscGain).connect(ctx.destination);

    noise.start(now);
    noise.stop(now + 0.25);
    osc.start(now);
    osc.stop(now + 0.22);

    setTimeout(() => ctx.close().catch(() => {}), 400);
  } catch {
    // Web Audio недоступний або заблокований — тихо ігноруємо
  }
}
