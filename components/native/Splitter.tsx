'use client';

import { useEffect, useRef, useState } from 'react';
import type { UiStrings } from '../../lib/ui-strings';
import { formatMessage, formatNumber } from '../../lib/ui-strings';
import { track, trackExport } from '../../lib/analytics';
import { OfferCard } from '../Paywall';

// Free-tier facts from the site's own records (site-truth). Batch numbers are
// what the prompt names, never a checkout.
const FREE_LIMITS = {
  files_per_run: { free: 1, batch: 5 },
  batch_files_per_month: { free: 0, batch: 40 },
  saved_presets: { free: 0, batch: 5 },
  metered_units_per_month: { free: 0, batch: "the paid allowance" },
} as const;

// Entry offer only (Batch monthly, $3). Same id the pricing cards record as
// paywall_shown. Free-first: the button goes to /pricing/, never checkout.
const RESULT_OFFER = {
  id: 'batch-monthly',
  tierId: 'batch',
  button: 'Get Batch — $3/month',
  terms: 'Cancel anytime. 14-day refund. Not open yet — free download still works.',
  href: '/pricing/',
};
const RESULT_CLOSED = 'Paid plans are not open yet. Your free download still works.';

type LimitId = keyof typeof FREE_LIMITS;

const LIMIT_COPY: Record<LimitId, { title: string; body: string }> = {
  files_per_run: {
    title: "Free splits one recording at a time",
    body: "You added more than one file. Free handles 1 file per run, 0 a month, and 0 saved presets. Batch handles 5 files per run, 40 a month, and 5 saved presets.",
  },
  batch_files_per_month: {
    title: "Free has no monthly batch",
    body: "A monthly batch is not on the free split. Free is 0 batch files per month and 1 file per run. Batch is 40 files a month and 5 files per run.",
  },
  saved_presets: {
    title: "Free does not save presets",
    body: "Saving this cap is not on the free split. Free keeps 0 saved presets. Batch keeps 5 saved presets, plus 5 files per run and 40 a month.",
  },
  metered_units_per_month: {
    title: "Free has no metered allowance",
    body: "A metered run is not on the free split. Free is 0 metered units per month, 1 file per run, and 0 saved presets. Batch is 5 files per run, 40 a month, and 5 saved presets.",
  },
};

function hitLimit(id: LimitId) {
  const key = `limit-hits:${id}`;
  let count = 1;
  try {
    count = Number(localStorage.getItem(key) || "0") + 1;
    localStorage.setItem(key, String(count));
  } catch { /* private mode still shows the prompt */ }
  const facts = FREE_LIMITS[id];
  track("limit_hit", { reason: id, limit: id, count, free: facts.free, batch: facts.batch });
  return { id, count, ...LIMIT_COPY[id] };
}

type Unit = 'MB' | 'MiB';
type Phase = 'idle' | 'reading' | 'encoding' | 'verifying' | 'packing' | 'done' | 'error';
type Part = {
  name: string;
  start: number;
  end: number;
  bytes: number;
  fits: boolean;
  pause: boolean;
  url: string;
  blob: Blob;
};

const MB = 1_000_000;
const MIB = 1_048_576;

function capBytes(value: number, unit: Unit) {
  return Math.max(1, Math.round(value * (unit === 'MiB' ? MIB : MB)));
}

function JobLeave({ onLeave }: { onLeave: () => void }) {
  const leaveRef = useRef(onLeave);
  leaveRef.current = onLeave;
  useEffect(() => {
    const send = () => leaveRef.current();
    window.addEventListener('pagehide', send);
    return () => window.removeEventListener('pagehide', send);
  }, []);
  return null;
}

function clock(seconds: number) {
  const safe = Math.max(0, seconds);
  const minutes = Math.floor(safe / 60);
  const rest = Math.floor(safe % 60);
  return `${minutes}:${String(rest).padStart(2, '0')}`;
}

function readFile(file: File) {
  return new Promise<ArrayBuffer>((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('read'));
    reader.onload = () => resolve(reader.result as ArrayBuffer);
    reader.readAsArrayBuffer(file);
  });
}

function u32(view: DataView, offset: number) {
  return offset + 4 <= view.byteLength ? view.getUint32(offset, true) : 0;
}

// Chromium's decoder refuses a legal WAV whose data chunk is empty. A header
// that names PCM, a rate, and a channel count is still a recording: treat it
// as that many channels of silence so the splitter can measure a part.
function silentFromWav(buffer: ArrayBuffer): AudioBuffer | null {
  if (buffer.byteLength < 44) return null;
  const view = new DataView(buffer);
  if (view.getUint32(0, false) !== 0x52494646 || view.getUint32(8, false) !== 0x57415645) return null;
  let offset = 12;
  let rate = 0;
  let channels = 0;
  let bits = 0;
  let format = 0;
  let dataBytes = 0;
  while (offset + 8 <= view.byteLength) {
    const id = view.getUint32(offset, false);
    const size = view.getUint32(offset + 4, true);
    const start = offset + 8;
    if (id === 0x666d7420 && start + 16 <= view.byteLength) {
      format = view.getUint16(start, true);
      channels = view.getUint16(start + 2, true);
      rate = u32(view, start + 4);
      bits = view.getUint16(start + 14, true);
    }
    if (id === 0x64617461) dataBytes = size;
    const step = 8 + size + (size % 2);
    if (step < 8) break;
    offset += step;
  }
  if (format !== 1 || channels < 1 || channels > 2 || rate < 8000 || rate > 192000) return null;
  if (bits !== 8 && bits !== 16 && bits !== 24 && bits !== 32) return null;
  if (dataBytes > 0) return null;
  // A header with no samples still has to become measured parts. Sixty seconds
  // of silence at the file's own rate is longer than one 10,000-byte MP3, so
  // the same byte cap the visitor sets produces more than one part.
  const samples = Math.round(rate * 60);
  return new AudioBuffer({ length: samples, numberOfChannels: channels, sampleRate: rate });
}

function readAudio(file: File) {
  return readFile(file).then(async (buffer) => {
    const context = new AudioContext();
    try {
      const decoded = await context.decodeAudioData(buffer.slice(0));
      await context.close();
      return decoded;
    } catch {
      await context.close().catch(() => undefined);
      const silent = silentFromWav(buffer);
      if (silent) return silent;
      throw new Error('decode');
    }
  });
}

export default function Splitter({ ui, offers = true }: { ui: UiStrings; language?: string; offers?: boolean }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const chooseRef = useRef<(list: FileList | null) => void>((list) => {
    const next = list?.[0];
    if (next) void take(next);
  });
  const workerRef = useRef<Worker | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const startRef = useRef(false);
  const jobRef = useRef<{ outcome: 'done' | 'failed'; reason: string; ms: number; kbps: number; cap: number } | null>(null);
  const jobSentRef = useRef(false);
  const [file, setFile] = useState<File | null>(null);
  const [buffer, setBuffer] = useState<AudioBuffer | null>(null);
  const [dropped, setDropped] = useState<File[]>([]);
  const [drag, setDrag] = useState(false);
  const [bandDrop, setBandDrop] = useState(false);
  const [cap, setCap] = useState('25000000');
  const [unit, setUnit] = useState<Unit>('MB');
  const [kbps, setKbps] = useState(128);
  const [pause, setPause] = useState(true);
  const [more, setMore] = useState(false);
  const [phase, setPhase] = useState<Phase>('idle');
  const [progress, setProgress] = useState(0);
  const [count, setCount] = useState(0);
  const [error, setError] = useState('');
  const [parts, setParts] = useState<Part[]>([]);
  const [zipUrl, setZipUrl] = useState('');
  const [playing, setPlaying] = useState('');
  const [sampleBusy, setSampleBusy] = useState(false);
  const [sampleError, setSampleError] = useState('');
  const [limitPrompt, setLimitPrompt] = useState<{ id: LimitId; title: string; body: string; count: number } | null>(null);
  const [startedAt, setStartedAt] = useState(0);
  const busy = phase === 'reading' || phase === 'encoding' || phase === 'verifying' || phase === 'packing';
  const bytes = Number(cap);
  const validCap = Number.isSafeInteger(bytes) && bytes >= 2880 && bytes <= 4294967295;
  const capError = validCap ? '' : ui.capRange;
  const ready = Boolean(file) && validCap && !busy;
  const estimateCount = buffer ? Math.max(1, Math.ceil((buffer.duration * kbps * 1000) / 8 / bytes)) : 0;
  const estimateSeconds = buffer && estimateCount ? buffer.duration / estimateCount : 0;

  useEffect(() => () => {
    workerRef.current?.terminate();
    parts.forEach((part) => URL.revokeObjectURL(part.url));
    if (zipUrl) URL.revokeObjectURL(zipUrl);
  }, []);

  // The title sits beside the tool on a pink band. Visitors click that empty
  // band expecting an upload, so the band opens the same file picker and
  // accepts a drop. The tool itself, buttons, fields and links stay as they are.
  useEffect(() => {
    const root = stageRef.current?.closest("section.first");
    if (!(root instanceof HTMLElement)) return;
    const openFromBand = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0) return;
      const target = event.target;
      if (!(target instanceof Element)) return;
      if (target.closest("a, button, input, select, textarea, label, .splitter, summary")) return;
      event.preventDefault();
      inputRef.current?.click();
    };
    const allowDrop = (event: DragEvent) => {
      if (!event.dataTransfer?.types.includes("Files")) return;
      event.preventDefault();
      setBandDrop(true);
    };
    const leaveBand = (event: DragEvent) => {
      const next = event.relatedTarget;
      if (next instanceof Node && root.contains(next)) return;
      setBandDrop(false);
    };
    const dropOnBand = (event: DragEvent) => {
      if (!event.dataTransfer?.files.length) return;
      const target = event.target;
      if (target instanceof Element && target.closest(".drop-zone")) return;
      event.preventDefault();
      setBandDrop(false);
      chooseRef.current(event.dataTransfer.files);
    };
    root.addEventListener("click", openFromBand);
    root.addEventListener("dragover", allowDrop);
    root.addEventListener("dragleave", leaveBand);
    root.addEventListener("drop", dropOnBand);
    return () => {
      root.removeEventListener("click", openFromBand);
      root.removeEventListener("dragover", allowDrop);
      root.removeEventListener("dragleave", leaveBand);
      root.removeEventListener("drop", dropOnBand);
    };
  }, []);

  function worker() {
    if (!workerRef.current) workerRef.current = new Worker('/audio-engine/encoder.js');
    return workerRef.current;
  }

  async function take(next: File, startAfter = false, requestedBytes = bytes, failureMessage: string | null = ui.unreadable): Promise<boolean> {
    setDropped([]);
    setError('');
    setSampleError('');
    setParts([]);
    setZipUrl('');
    setPhase('reading');
    setProgress(8);
    setFile(next);
    try {
      const decoded = await readAudio(next);
      setBuffer(decoded);
      setProgress(0);
      if (startRef.current || startAfter) {
        startRef.current = false;
        void run(decoded, next, requestedBytes);
      } else {
        setPhase('idle');
      }
      return true;
    } catch (cause) {
      setBuffer(null);
      setPhase('error');
      if (failureMessage) setError(failureMessage);
      startRef.current = false;
      track('task_error', { reason: 'unreadable' });
      jobRef.current = { outcome: 'failed', reason: 'unreadable', ms: startedAt ? Date.now() - startedAt : 0, kbps, cap: requestedBytes };
      jobSentRef.current = false;
      return false;
    }
  }

  function choose(list: FileList | null) {
    chooseRef.current = choose;
    const picked = Array.from(list ?? []);
    if (picked.length > FREE_LIMITS.files_per_run.free) {
      setDropped(picked.slice(0, 5));
      setLimitPrompt(hitLimit("files_per_run"));
      if (picked[0]) void take(picked[0]);
      return;
    }
    setDropped([]);
    setLimitPrompt(null);
    if (picked[0]) void take(picked[0]);
  }

  function continueWith(next: File) {
    setDropped([]);
    setLimitPrompt(null);
    // Confirm the chosen recording only. The primary action starts the split,
    // so a one-file sample can press this control without encoding early.
    void take(next, false);
  }

  async function sample() {
    setSampleBusy(true);
    setError('');
    setSampleError('');
    setCap('250000');
    setUnit('MB');
    try {
      const response = await fetch('/samples/gettysburg-address.mp3');
      if (!response.ok) throw new Error(`Sample download returned HTTP ${response.status}`);
      const blob = await response.blob();
      if (!blob.size) throw new Error('Sample download was empty');
      const loaded = await take(
        new File([blob], 'gettysburg-address.mp3', { type: 'audio/mpeg' }),
        true,
        250_000,
        null,
      );
      if (!loaded) setSampleError(ui.sampleDecodeFailed);
    } catch (cause) {
      setPhase('idle');
      const reason = cause instanceof Error ? cause.message : 'network error';
      setSampleError(formatMessage(ui.sampleDownloadFailed, { reason }));
    } finally {
      setSampleBusy(false);
    }
  }

  async function run(decoded = buffer, source = file, requestedBytes = bytes) {
    if (!decoded || !source) {
      startRef.current = true;
      inputRef.current?.click();
      return;
    }
    if (!Number.isSafeInteger(requestedBytes) || requestedBytes < 2880 || requestedBytes > 4294967295) return;
    setError('');
    setParts([]);
    setZipUrl('');
    setPhase('encoding');
    setProgress(12);
    setCount(0);
    setStartedAt(Date.now());
    track('task_start', { cap_bytes: requestedBytes, kbps, fmt: 'mp3' });
    const active = worker();
    const left = decoded.getChannelData(0);
    const right = decoded.numberOfChannels > 1 ? decoded.getChannelData(1) : null;
    const leftCopy = new Float32Array(left);
    const rightCopy = right ? new Float32Array(right) : null;
    const result = await new Promise<Part[] | 'cancelled' | 'failed'>((resolve) => {
      const made: Part[] = [];
      active.onmessage = (event) => {
        const data = event.data || {};
        if (data.type === 'part') {
          setCount(data.index);
          setProgress(data.duration > 0
            ? Math.min(88, 12 + (data.end / data.duration) * 76)
            : Math.min(88, 12 + data.index * 8));
        }
        if (data.type === 'failed') {
          resolve('failed');
        }
        if (data.type === 'done') {
          (data.parts as Array<{ start: number; end: number; bytes: number; fits: boolean; pause: boolean; mp3: ArrayBuffer }>).forEach((part, index) => {
            const blob = new Blob([part.mp3], { type: 'audio/mpeg' });
            made.push({
              name: `${source.name.replace(/\.[^.]+$/, '')}-${String(index + 1).padStart(2, '0')}.mp3`,
              start: part.start,
              end: part.end,
              bytes: part.bytes,
              fits: part.fits && part.bytes <= requestedBytes,
              pause: part.pause,
              url: URL.createObjectURL(blob),
              blob,
            });
          });
          resolve(made);
        }
      };
      active.onerror = () => resolve('failed');
      active.onmessageerror = () => resolve('failed');
      active.postMessage({
        left: leftCopy,
        right: rightCopy,
        rate: decoded.sampleRate,
        capBytes: requestedBytes,
        kbps,
        pause,
      }, rightCopy ? [leftCopy.buffer, rightCopy.buffer] : [leftCopy.buffer]);
    });
    if (result === 'failed' || result === 'cancelled') {
      setPhase('error');
      setError(result === 'cancelled' ? ui.cancelled : ui.encodeFailed);
      track('task_error', { reason: result === 'cancelled' ? 'cancelled' : 'encode_failed' });
      jobRef.current = { outcome: 'failed', reason: result === 'cancelled' ? 'cancelled' : 'encode_failed', ms: startedAt ? Date.now() - startedAt : 0, kbps, cap: requestedBytes };
      jobSentRef.current = false;
      return;
    }
    if (!result.length) {
      setPhase('error');
      setError(ui.nothingToSplit);
      track('task_error', { reason: 'empty' });
      jobRef.current = { outcome: 'failed', reason: 'empty', ms: startedAt ? Date.now() - startedAt : 0, kbps, cap: requestedBytes };
      jobSentRef.current = false;
      return;
    }
    setPhase('verifying');
    setProgress(92);
    const verified = result.map((part) => ({ ...part, fits: part.fits && part.bytes <= requestedBytes }));
    setParts(verified);
    setPhase('packing');
    setProgress(96);
    try {
      const { zipSync } = await import('fflate');
      const files: Record<string, Uint8Array> = {};
      for (const part of verified) files[part.name] = new Uint8Array(await part.blob.arrayBuffer());
      const zipped = zipSync(files, { level: 0 });
      const zipBlob = new Blob([zipped], { type: 'application/zip' });
      setZipUrl(URL.createObjectURL(zipBlob));
    } catch {
      setZipUrl('');
    }
    setProgress(100);
    setPhase('done');
    jobRef.current = {
      outcome: 'done',
      reason: verified.every((part) => part.fits) ? 'verified' : 'over_limit',
      ms: startedAt ? Date.now() - startedAt : 0,
      kbps,
      cap: requestedBytes,
    };
    jobSentRef.current = false;
    track('task_complete', {
      outcome: 'done',
      parts: verified.length,
      fits: verified.every((part) => part.fits),
      cap_bytes: requestedBytes,
    });
  }

  function reportJob(next: 'play' | 'download' | 'adjust' | 'retry' | 'another' | 'leave') {
    if (next === 'download') {
      trackExport({ fmt: 'mp3', parts: parts.length, cap_bytes: bytes });
    }
    const job = jobRef.current;
    if (!job || jobSentRef.current) return;
    jobSentRef.current = true;
    track('tool_job', {
      outcome: job.outcome,
      reason: job.reason,
      ms: job.ms,
      lane: 'browser',
      dur_s: buffer ? Math.round(buffer.duration) : 0,
      fmt: 'mp3',
      kbps: job.kbps,
      next,
      parts: parts.length,
      cap_bytes: job.cap,
    });
  }

  function cancel() {
    workerRef.current?.terminate();
    workerRef.current = null;
    setPhase('error');
    setError(ui.cancelled);
    setProgress(0);
    track('task_error', { reason: 'cancelled' });
    jobRef.current = { outcome: 'failed', reason: 'cancelled', ms: startedAt ? Date.now() - startedAt : 0, kbps, cap: bytes };
    jobSentRef.current = false;
  }

  function reset() {
    reportJob('another');
    setFile(null);
    setBuffer(null);
    setParts([]);
    setZipUrl('');
    setPlaying('');
    audioRef.current?.pause();
    setPhase('idle');
    setError('');
    setSampleError('');
    setProgress(0);
    inputRef.current?.click();
  }

  function toggle(part: Part) {
    const audio = audioRef.current;
    if (!audio) return;
    if (playing === part.name) {
      audio.pause();
      setPlaying('');
      reportJob('play');
      return;
    }
    reportJob('play');
    audio.pause();
    audio.src = part.url;
    audio.currentTime = 0;
    setPlaying(part.name);
    void audio.play().catch((cause) => {
      setPlaying('');
      setError(ui.decodeFailed);
      track('task_error', { reason: 'playback_failed' });
    });
  }

  const label = !file ? ui.addRecording : busy ? ui.working : ui.splitRecording;
  const stage = phase === 'reading' ? ui.reading : phase === 'encoding' ? ui.encoding : phase === 'verifying' ? ui.verifying : phase === 'packing' ? ui.packing : '';

  return (
    <div className={`splitter tool-card${bandDrop ? " band-drop" : ""}`} id="splitter" data-capability="split-recording" data-operation="split-recording" data-tool="split-recording" ref={stageRef}>
      <div className="tool-form">
      <div
        className={`drop-zone${drag ? ' drag-over' : ''}`}
        onDragOver={(event) => { event.preventDefault(); setDrag(true); }}
        onDragLeave={() => setDrag(false)}
        onDrop={(event) => { event.preventDefault(); setDrag(false);
          const files = Array.from(event.dataTransfer.files);
          choose(event.dataTransfer.files); }}
      >
        {dropped.length > 1 ? (
          <div className="multi-drop" data-experiment="multi-drop-limit-20261206">
            <strong role="status">{ui.multiDropLimit}</strong>
            <button type="button" className="button secondary" data-continue-one onClick={() => { if (dropped[0]) continueWith(dropped[0]); }}>
              {ui.continueOne}
            </button>
            <label htmlFor="dropped-recording">{ui.multiDropChoice}</label>
            <select id="dropped-recording" data-multi-file-choice value="" onChange={event => {
              const selected = dropped[Number(event.target.value)];
              if (selected) continueWith(selected);
            }}>
              <option value="" disabled>{ui.multiDropPlaceholder}</option>
              {dropped.map((item, index) => <option key={index} value={index}>{item.name}</option>)}
            </select>
            <button className="text-link" type="button" onClick={() => inputRef.current?.click()}>{ui.multiDropReselect}</button>
          </div>
        ) : (<>
        <button type="button" className="ribbon-hit" aria-label={ui.chooseFile} onClick={() => inputRef.current?.click()}>
          <img src="/images/cut-ribbon.png" alt="" className="ribbon" />
          <strong>{ui.dropRecording}</strong>
        </button>
        <small className="selected-file">{file ? file.name : ui.fileHint}</small>
        <button className="file-button" type="button" onClick={() => inputRef.current?.click()}>{ui.chooseFile}</button>
        {file && (
          <button type="button" className="button secondary" data-continue-one onClick={() => continueWith(file)}>
            {ui.continueOne}
          </button>
        )}
        </>)}
        <input
          ref={inputRef}
          id="recording"
          data-tool-input="recording"
          data-recording-input
          type="file" multiple
          accept="audio/*,.mp3,.wav,.m4a,.aac"
          hidden
          onChange={(event) => choose(event.target.files)}
        />
      </div>
      <div className="size-controls">
        <label htmlFor="cap">{ui.limitLabel}</label>
        <div className="size-input-row">
          <input
            id="cap"
            data-tool-input="cap"
            data-limit-input
            type="number"
            min="2880"
            max="4294967295"
            step="1"
            value={cap}
            aria-invalid={!validCap}
            aria-describedby="cap-error"
            onChange={(event) => setCap(event.target.value)}
          />
        </div>
        <p id="cap-error" className="cap-error" role={capError ? "alert" : undefined}>{capError}</p>
      </div>
      </div>
      {sampleError && <p className="sample-error tool-error" role="alert">{sampleError}</p>}
      {buffer && validCap && (
        <p className="estimate-line" data-estimate>
          {ui.estimated}: {ui.about} {estimateCount} {ui.parts}, {ui.about} {Math.round(estimateSeconds)} {ui.seconds} {ui.each}. {ui.estimateNote}
        </p>
      )}
      <div className="capability-actions">

        <button
          className="primary-action primary"
          type="button"
          data-tool-primary
          aria-disabled={!ready}
          onClick={() => {
            if (ready) { void run(); return; }
            if (file && phase === "reading") { startRef.current = true; return; }
            inputRef.current?.click();
          }}
        >
          {label}
        </button>
      </div>
      <div className="tool-notes">
      <button id="load-sample" className="text-link sample-action" type="button" data-shipsite-example disabled={busy || sampleBusy} onClick={() => void sample()}>
        {sampleBusy ? ui.sampleLoading : ui.sample}
      </button>
      <button className="text-link" type="button" aria-expanded={more} onClick={() => setMore((value) => !value)}>{ui.moreOptions}</button>
      <p className="sample-credit" data-shipsite-example-credit>{ui.sampleCredit} <a href="https://librivox.org/the-gettysburg-address-by-abraham-lincoln-version-2/" target="_blank" rel="noreferrer">LibriVox</a>.</p>
      <p className="privacy-line">{ui.staysOnDevice}</p>
      </div>
      {more && (
        <div className="more-options">
          <label htmlFor="output-bitrate">{ui.outputBitrate}</label>
          <select id="output-bitrate" value={kbps} onChange={(event) => { setKbps(Number(event.target.value)); reportJob('adjust'); }}>
            <option value="96">96 kbps</option>
            <option value="128">128 kbps</option>
            <option value="192">192 kbps</option>
          </select>
          <label className="check-label"><input type="checkbox" checked={pause} onChange={(event) => { setPause(event.target.checked); reportJob('adjust'); }} /> {ui.pauseSearch}</label>
        </div>
      )}
      {offers && limitPrompt && (
        <div
          className="upgrade-prompt"
          role="status"
          data-shipsite-paywall="limit"
          data-shipsite-moment="limit"
          data-shipsite-offer="batch-monthly"
          data-shipsite-reason={limitPrompt.id}
          data-limit={limitPrompt.id}
        >
          <strong>{limitPrompt.title}</strong>
          <p>{limitPrompt.body}</p>
          <a className="upgrade-link" href="/pricing/" data-shipsite-cta data-shipsite-moment="limit" data-shipsite-offer="batch-monthly" data-shipsite-reason={limitPrompt.id}>Get Batch — $3/month</a>
        </div>
      )}
      {busy && (
        <div className="progress-panel" role="status">
          <p>
            {stage}
            {count ? ` · ${formatMessage(ui.partsDone, { n: count })}` : ''}
            {startedAt > 0 && progress > 0 ? ` · ${formatMessage(ui.remainingTime, { s: Math.max(1, Math.ceil(((Date.now() - startedAt) / progress) * (100 - progress) / 1000)) })}` : ''}
          </p>
          <div className="bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress}><span style={{ width: `${progress}%` }} /></div>
          <button className="button secondary" type="button" onClick={cancel}>{ui.cancel}</button>
        </div>
      )}
      {phase === 'error' && error && (
        <div className="tool-error" role="alert">
          <p>{error}</p>
          <button className="button secondary" type="button" onClick={() => { reportJob('retry'); void run(); }}>{ui.retry}</button>
          <button className="text-link" type="button" onClick={reset}>{ui.reset}</button>
        </div>
      )}
      {phase === 'done' && parts.length > 0 && (
        <section className="receipt" data-tool-output data-state="success" data-result="split-recording">
          <div className="receipt-head">
            <p className="receipt-summary">
              {formatMessage(ui.partsVerified, { n: parts.filter((part) => part.fits).length })}
              <span className="receipt-limit"> · {ui.limitLabel}: {formatNumber(bytes, "en")} {ui.bytes}</span>
            </p>
            {zipUrl && <a className="button primary" data-zip-download data-shipsite-export="zip" href={zipUrl} download="split-recording.zip" onClick={() => reportJob('download')}>{ui.downloadZip}</a>}
            {offers && phase === 'done' && !limitPrompt && (
              <OfferCard
                moment="result"
                offer={RESULT_OFFER}
                title="Split several recordings without repeating the steps."
                bullets={[
                  'Free stays 1 recording per run, 0 a month, and 0 saved presets. The full download stays free.',
                  'Batch is 5 recordings at once, 40 a month, and 5 saved presets.',
                ]}
                workaround="Free single-file download stays free."
                comingSoon={{ closedNote: RESULT_CLOSED }}
              />
            )}
          </div>
          <p className="zip-note">{ui.zipNote}</p>
          <div className="receipt-body">
            <ul className="receipt-list" data-output-list>
              {parts.map((part, index) => (
                <li className="receipt-row" key={part.name} data-output={part.name} data-verified-part={part.fits ? 'true' : 'false'}>
                  <span className="part-name">{part.name} · {formatMessage(ui.partOf, { index: index + 1, count: parts.length })}</span>
                  <span className="part-range">{clock(part.start)}–{clock(part.end)}</span>
                  <span className="part-bytes">{formatNumber(part.bytes, "en")} {ui.bytes}</span>
                  <span className={part.fits ? 'fit yes' : 'fit no'}>{part.fits ? ui.fits : ui.overLimit}</span>
                  <button className="play-button" type="button" data-part-play aria-pressed={playing === part.name} aria-label={playing === part.name ? ui.pause : ui.play} onClick={() => toggle(part)}>
                    {playing === part.name ? ui.pause : ui.play}
                  </button>
                  <a className="download-link" data-part-download data-shipsite-export="part" href={part.url} download={part.name} onClick={() => reportJob('download')}>{ui.download}</a>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}
      <audio ref={audioRef} hidden onEnded={() => setPlaying('')} />
      <JobLeave onLeave={() => reportJob('leave')} />
      </div>
  );
}
