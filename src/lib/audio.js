const BARS = 40;
const round = v => Math.round(v * 1000) / 1000;

async function readPeaks(blob) {
  try {
    const ctx = new AudioContext();
    const buffer = await ctx.decodeAudioData(await blob.arrayBuffer());
    const samples = buffer.getChannelData(0);
    const step = Math.floor(samples.length / BARS) || 1;
    const peaks = Array.from({ length: BARS }, (_, i) => {
      let max = 0;
      for (let j = i * step; j < (i + 1) * step && j < samples.length; j += 16) max = Math.max(max, Math.abs(samples[j]));
      return max;
    });
    const loudest = Math.max(...peaks) || 1;
    ctx.close();
    return { peaks: peaks.map(v => round(Math.max(0.08, v / loudest))), duration: round(buffer.duration) };
  } catch {
    return { peaks: Array.from({ length: BARS }, (_, i) => round(0.25 + 0.6 * Math.abs(Math.sin(i * 1.7)))), duration: 0 };
  }
}

/** Prepares a recording or audio file for the editor. Call URL.revokeObjectURL(src) when it is removed. */
export async function toVoiceNote(blob) {
  return { blob, src: URL.createObjectURL(blob), ...(await readPeaks(blob)) };
}
