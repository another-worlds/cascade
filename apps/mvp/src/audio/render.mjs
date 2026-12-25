// Render a few seconds of the mix offline (OfflineAudioContext), stepping
// the game (or only the director) between render quanta with suspend(), so
// a check can measure levels, clipping and NaN, and save a WAV to listen to.
import {createEngine} from './engine.mjs';

export async function renderMix({director, settings, seconds = 3, sampleRate = 44100, dt = 1 / 30, step}) {
  const OAC = globalThis.OfflineAudioContext ?? globalThis.webkitOfflineAudioContext;
  if (!OAC) return {error: 'no OfflineAudioContext'};
  const oc = new OAC(2, Math.ceil(seconds * sampleRate), sampleRate);
  const eng = createEngine(oc, settings);
  const prev = director.attach(eng);
  const n = Math.floor(seconds / dt);
  const snaps = [];
  const errors = [];
  let buf;
  try {
    for (let i = 0; i < n; i++) {
      oc.suspend(i * dt).then(() => {
        try { (step ?? ((d) => director.update(d)))(dt); } catch (err) { errors.push(String(err)); }
        if (i % Math.max(1, Math.round(0.5 / dt)) === 0) snaps.push(director.list(0.5));
        oc.resume();
      });
    }
    buf = await oc.startRendering();
  } finally {
    director.attach(prev);
  }
  return {...measure(buf), snaps, errors, wav: wavBase64(buf)};
}

/** Peak, RMS (whole and the loudest 100 ms), NaN and clipped samples. */
export function measure(buf) {
  let peak = 0, sum = 0, nan = 0, clip = 0, count = 0, winMax = 0, dc = 0;
  const win = Math.floor(buf.sampleRate * 0.1);
  const L = buf.getChannelData(0), R = buf.numberOfChannels > 1 ? buf.getChannelData(1) : L;
  let ws = 0, wn = 0;
  for (let i = 0; i < L.length; i++) {
    for (const x of [L[i], R[i]]) {
      if (!Number.isFinite(x)) { nan++; continue; }
      const a = Math.abs(x);
      if (a > peak) peak = a;
      if (a >= 0.99) clip++;
      sum += x * x; ws += x * x; count++; dc += x;
    }
    if (++wn >= win) { winMax = Math.max(winMax, Math.sqrt(ws / (2 * wn))); ws = 0; wn = 0; }
  }
  return {
    seconds: +(L.length / buf.sampleRate).toFixed(2), sampleRate: buf.sampleRate,
    peak: +peak.toFixed(4), rms: +Math.sqrt(sum / Math.max(1, count)).toFixed(4), rmsMax100ms: +winMax.toFixed(4),
    nan, clip, dc: +(dc / Math.max(1, count)).toFixed(5),
  };
}

/** 16-bit stereo PCM WAV as base64. */
export function wavBase64(buf) {
  const ch = buf.numberOfChannels, n = buf.length, sr = buf.sampleRate;
  const bytes = new Uint8Array(44 + n * ch * 2);
  const v = new DataView(bytes.buffer);
  const str = (o, s) => { for (let i = 0; i < s.length; i++) bytes[o + i] = s.charCodeAt(i); };
  str(0, 'RIFF'); v.setUint32(4, 36 + n * ch * 2, true); str(8, 'WAVE'); str(12, 'fmt ');
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, ch, true); v.setUint32(24, sr, true);
  v.setUint32(28, sr * ch * 2, true); v.setUint16(32, ch * 2, true); v.setUint16(34, 16, true);
  str(36, 'data'); v.setUint32(40, n * ch * 2, true);
  const data = [];
  for (let c = 0; c < ch; c++) data.push(buf.getChannelData(c));
  let o = 44;
  for (let i = 0; i < n; i++) for (let c = 0; c < ch; c++) {
    const x = Number.isFinite(data[c][i]) ? Math.max(-1, Math.min(1, data[c][i])) : 0;
    v.setInt16(o, Math.round(x * 32767), true); o += 2;
  }
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(s);
}
