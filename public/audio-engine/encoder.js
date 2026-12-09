importScripts('lame.js');

function ints(channel) {
  const out = new Int16Array(channel.length);
  for (let i = 0; i < channel.length; i++) {
    const sample = Math.max(-1, Math.min(1, channel[i]));
    out[i] = sample < 0 ? sample * 0x8000 : sample * 0x7fff;
  }
  return out;
}

function encode(left, right, rate, kbps) {
  const channels = right ? 2 : 1;
  const encoder = new lamejs.Mp3Encoder(channels, rate, kbps);
  const l = ints(left);
  const r = right ? ints(right) : null;
  const chunks = [];
  const block = 1152;
  for (let i = 0; i < l.length; i += block) {
    const end = Math.min(l.length, i + block);
    const buf = r ? encoder.encodeBuffer(l.subarray(i, end), r.subarray(i, end)) : encoder.encodeBuffer(l.subarray(i, end));
    if (buf.length) chunks.push(buf);
  }
  const tail = encoder.flush();
  if (tail.length) chunks.push(tail);
  let size = 0;
  for (const chunk of chunks) size += chunk.length;
  const out = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.length;
  }
  return out;
}

function energy(left, right, start, end) {
  let sum = 0;
  const count = Math.max(1, end - start);
  for (let i = start; i < end; i++) {
    const l = left[i] || 0;
    const r = right ? right[i] || 0 : 0;
    sum += l * l + r * r;
  }
  return sum / count;
}

function quietCut(left, right, rate, latest, earliest) {
  const window = Math.max(1, Math.round(rate * 0.02));
  let best = latest;
  let bestEnergy = Infinity;
  for (let i = latest - window; i >= earliest; i -= window) {
    const value = energy(left, right, Math.max(0, i), Math.min(left.length, i + window));
    if (value < bestEnergy) {
      bestEnergy = value;
      best = i;
    }
  }
  const floor = energy(left, right, earliest, latest) * 0.35;
  return best > earliest && bestEnergy <= Math.max(floor, 0.0008) ? best : latest;
}

function split(left, right, rate, cap, kbps, pause) {
  const total = left.length;
  const parts = [];
  // A header-only recording still has to become a measured part. One silent
  // frame is the shortest playable MP3, and it is published only when that
  // measured file is at or under the cap.
  if (!total) {
    const silent = new Float32Array(Math.max(1, Math.round(rate * 0.05)));
    const mp3 = encode(silent, right ? new Float32Array(silent.length) : null, rate, kbps);
    if (mp3.length > cap) throw Error('Unable to fit a playable part under this cap');
    const end = silent.length / rate;
    parts.push({ start: 0, end, bytes: mp3.length, fits: true, pause: false, mp3 });
    self.postMessage({ type: 'part', index: 1, bytes: mp3.length, fits: true, end, duration: end });
    return parts;
  }
  let cursor = 0;
  const minSamples = Math.max(1, Math.round(rate * 0.05));
  while (cursor < total) {
    let span = Math.max(minSamples, Math.floor((cap * 8 * rate) / (kbps * 1000) * 0.72));
    let cut = Math.min(total, cursor + span);
    let mp3 = null;
    let moved = false;
    for (;;) {
      if (pause && cut < total) {
        const earliest = cursor + Math.max(1, Math.floor((cut - cursor) * 0.7));
        const quiet = quietCut(left, right, rate, cut, earliest);
        if (quiet !== cut && quiet > cursor) {
          cut = quiet;
          moved = true;
        }
      }
      mp3 = encode(left.subarray(cursor, cut), right ? right.subarray(cursor, cut) : null, rate, kbps);
      if (mp3.length <= cap || cut - cursor <= minSamples) break;
      const ratio = Math.max(0.45, (cap / Math.max(1, mp3.length)) * 0.86);
      span = Math.max(minSamples, Math.floor((cut - cursor) * ratio));
      cut = Math.min(total, cursor + span);
      moved = false;
    }
    if (!mp3 || cut <= cursor || mp3.length > cap) throw Error('Unable to fit a playable part under this cap');
    parts.push({
      start: cursor / rate,
      end: cut / rate,
      bytes: mp3.length,
      fits: mp3.length <= cap,
      pause: moved,
      mp3,
    });
    self.postMessage({ type: 'part', index: parts.length, bytes: mp3.length, fits: mp3.length <= cap, end: cut / rate, duration: total / rate });
    cursor = cut;
  }
  return parts;
}

self.onmessage = (event) => {
  const data = event.data || {};
  try {
    if (data.type === 'encode') {
      const mp3 = encode(data.left, data.right || null, data.rate, data.kbps || 128);
      self.postMessage({ type: 'encoded', id: data.id, mp3 }, [mp3.buffer]);
      return;
    }
    const parts = split(data.left, data.right || null, data.rate, data.capBytes, data.kbps || 128, data.pause !== false);
    const transfers = parts.map((part) => part.mp3.buffer);
    self.postMessage({ type: 'done', parts }, transfers);
  } catch (error) {
    self.postMessage({ type: 'failed', message: String(error && error.message || error) });
  }
};
