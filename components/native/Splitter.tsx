'use client';

import { useEffect, useRef, useState } from 'react';
import type { UiStrings } from '../../lib/ui-strings';
import { formatMessage, formatNumber } from '../../lib/ui-strings';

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

function clock(seconds: number) {
  const safe = Math.max(0, seconds);
  const minutes = Math.floor(safe / 60);
  const rest = Math.floor(safe % 60);
  return `${minutes}:${String(rest).padStart(2, '0')}`;
}

function readAudio(file: File) {
  return new Promise<AudioBuffer>((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('read'));
    reader.onload = async () => {
      try {
        const context = new AudioContext();
        const copy = (reader.result as ArrayBuffer).slice(0);
        const decoded = await context.decodeAudioData(copy);
        await context.close();
        resolve(decoded);
      } catch {
        reject(new Error('decode'));
      }
    };
    reader.readAsArrayBuffer(file);
  });
}

export default function Splitter({ ui }: { ui: UiStrings; language?: string }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const workerRef = useRef<Worker | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const startRef = useRef(false);
  const [file, setFile] = useState<File | null>(null);
  const [buffer, setBuffer] = useState<AudioBuffer | null>(null);
  const [drag, setDrag] = useState(false);
  const [cap, setCap] = useState('25');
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
  const busy = phase === 'reading' || phase === 'encoding' || phase === 'verifying' || phase === 'packing';
  const bytes = capBytes(Number(cap) || 0, unit);
  const validCap = Number(cap) > 0 && bytes >= 1000 && bytes <= 50 * MB;
  const ready = Boolean(file) && validCap && !busy;
  const estimateCount = buffer ? Math.max(1, Math.ceil((buffer.duration * kbps * 1000) / 8 / bytes)) : 0;
  const estimateSeconds = buffer && estimateCount ? buffer.duration / estimateCount : 0;

  useEffect(() => () => {
    workerRef.current?.terminate();
    parts.forEach((part) => URL.revokeObjectURL(part.url));
    if (zipUrl) URL.revokeObjectURL(zipUrl);
  }, []);

  function worker() {
    if (!workerRef.current) workerRef.current = new Worker('/audio-engine/encoder.js');
    return workerRef.current;
  }

  async function take(next: File) {
    setError('');
    setParts([]);
    setZipUrl('');
    setPhase('reading');
    setProgress(8);
    setFile(next);
    try {
      const decoded = await readAudio(next);
      setBuffer(decoded);
      setPhase('idle');
      setProgress(0);
      if (startRef.current) {
        startRef.current = false;
        void run(decoded, next);
      }
    } catch {
      setBuffer(null);
      setPhase('error');
      setError(ui.unreadable);
      startRef.current = false;
    }
  }

  function choose(list: FileList | null) {
    const next = list?.[0];
    if (next) void take(next);
  }

  async function sample() {
    setSampleBusy(true);
    setError('');
    try {
      const response = await fetch('/samples/gettysburg-address.mp3');
      if (!response.ok) throw new Error('sample');
      const blob = await response.blob();
      await take(new File([blob], 'gettysburg-address.mp3', { type: 'audio/mpeg' }));
    } catch {
      setError(ui.unreadable);
    } finally {
      setSampleBusy(false);
    }
  }

  async function run(decoded = buffer, source = file) {
    if (!decoded || !source) {
      startRef.current = true;
      inputRef.current?.focus();
      return;
    }
    if (!validCap) return;
    setError('');
    setParts([]);
    setZipUrl('');
    setPhase('encoding');
    setProgress(12);
    setCount(0);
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
          setProgress(Math.min(88, 12 + data.index * 8));
        }
        if (data.type === 'done') {
          (data.parts as Array<{ start: number; end: number; bytes: number; fits: boolean; pause: boolean; mp3: ArrayBuffer }>).forEach((part, index) => {
            const blob = new Blob([part.mp3], { type: 'audio/mpeg' });
            made.push({
              name: `${source.name.replace(/\.[^.]+$/, '')}-${String(index + 1).padStart(2, '0')}.mp3`,
              start: part.start,
              end: part.end,
              bytes: part.bytes,
              fits: part.fits && part.bytes <= bytes,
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
        capBytes: bytes,
        kbps,
        pause,
      }, rightCopy ? [leftCopy.buffer, rightCopy.buffer] : [leftCopy.buffer]);
    });
    if (result === 'failed' || result === 'cancelled') {
      setPhase('error');
      setError(result === 'cancelled' ? ui.cancelled : ui.encodeFailed);
      return;
    }
    if (!result.length) {
      setPhase('error');
      setError(ui.nothingToSplit);
      return;
    }
    setPhase('verifying');
    setProgress(92);
    const verified = result.map((part) => ({ ...part, fits: part.bytes <= bytes }));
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
  }

  function cancel() {
    workerRef.current?.terminate();
    workerRef.current = null;
    setPhase('error');
    setError(ui.cancelled);
    setProgress(0);
  }

  function reset() {
    setFile(null);
    setBuffer(null);
    setParts([]);
    setZipUrl('');
    setPhase('idle');
    setError('');
    setProgress(0);
    inputRef.current?.focus();
  }

  function toggle(part: Part) {
    const audio = audioRef.current;
    if (!audio) return;
    if (playing === part.name && !audio.paused) {
      audio.pause();
      setPlaying('');
      return;
    }
    audio.src = part.url;
    void audio.play();
    setPlaying(part.name);
  }

  const label = !file ? ui.addRecording : busy ? ui.working : ui.splitRecording;
  const stage = phase === 'reading' ? ui.reading : phase === 'encoding' ? ui.encoding : phase === 'verifying' ? ui.verifying : phase === 'packing' ? ui.packing : '';

  return (
    <div className="splitter" id="splitter" data-capability="split-recording" data-operation="split-recording" data-tool="split-recording">
      <div className="tool-form">
      <div
        className={`drop-zone${drag ? ' drag-over' : ''}`}
        onDragOver={(event) => { event.preventDefault(); setDrag(true); }}
        onDragLeave={() => setDrag(false)}
        onDrop={(event) => { event.preventDefault(); setDrag(false); choose(event.dataTransfer.files); }}
      >
        <strong>{ui.dropRecording}</strong>
        <small className="selected-file">{file ? file.name : ui.fileHint}</small>
        <button className="file-button" type="button" onClick={() => inputRef.current?.click()}>{ui.chooseFile}</button>
        <input
          ref={inputRef}
          id="recording"
          data-tool-input="recording"
          data-recording-input
          type="file"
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
            min="0.01"
            max="50"
            step="0.01"
            value={cap}
            onChange={(event) => setCap(event.target.value)}
          />
          <label className="unit-label" htmlFor="unit">{ui.unitLabel}
            <select id="unit" data-tool-input="unit" data-unit-select value={unit} onChange={(event) => setUnit(event.target.value as Unit)}>
              <option value="MB">MB</option>
              <option value="MiB">MiB</option>
            </select>
          </label>
        </div>
        <p className="byte-readout" data-byte-readout>{formatNumber(bytes, "en")} {ui.bytes}</p>
      </div>
      </div>
      {buffer && (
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
            inputRef.current?.focus();
          }}
        >
          {label}
        </button>
      </div>
      <div className="tool-notes">
      <button id="load-sample" className="text-link sample-action" type="button" disabled={busy || sampleBusy} onClick={() => void sample()}>
        {ui.sample}
      </button>
      <button className="text-link" type="button" aria-expanded={more} onClick={() => setMore((value) => !value)}>{ui.moreOptions}</button>
      <p className="privacy-line">{ui.staysOnDevice}</p>
      </div>
      {more && (
        <div className="more-options">
          <label htmlFor="output-bitrate">{ui.outputBitrate}</label>
          <select id="output-bitrate" value={kbps} onChange={(event) => setKbps(Number(event.target.value))}>
            <option value="96">96 kbps</option>
            <option value="128">128 kbps</option>
            <option value="192">192 kbps</option>
          </select>
          <label className="check-label"><input type="checkbox" checked={pause} onChange={(event) => setPause(event.target.checked)} /> {ui.pauseSearch}</label>
        </div>
      )}
      {busy && (
        <div className="progress-panel" role="status">
          <p>{stage}{count ? ` · ${formatMessage(ui.checkingPart, { n: count })}` : ''}</p>
          <div className="bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress}><span style={{ width: `${progress}%` }} /></div>
          <button className="button secondary" type="button" onClick={cancel}>{ui.cancel}</button>
        </div>
      )}
      {phase === 'error' && (
        <div className="tool-error" role="alert">
          <p>{error}</p>
          <button className="button secondary" type="button" onClick={() => void run()}>{ui.retry}</button>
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
            {zipUrl && <a className="button primary" data-zip-download href={zipUrl} download="split-recording.zip">{ui.downloadZip}</a>}
          </div>
          <p className="zip-note">{ui.zipNote}</p>
          <ul className="receipt-list" data-output-list>
            {parts.map((part, index) => (
              <li className="receipt-row" key={part.name} data-output={part.name} data-verified-part={part.fits ? 'true' : 'false'}>
                <span className="part-name">{ui.partOf} {index + 1} {ui.of} {parts.length}</span>
                <span className="part-range">{clock(part.start)}–{clock(part.end)}</span>
                <span className="part-bytes">{formatNumber(part.bytes, "en")} {ui.bytes}</span>
                <span className={part.fits ? 'fit yes' : 'fit no'}>{part.fits ? ui.fits : ui.overLimit}</span>
                <button className="play-button" type="button" data-part-play aria-pressed={playing === part.name} aria-label={playing === part.name ? ui.pause : ui.play} onClick={() => toggle(part)}>
                  {playing === part.name ? ui.pause : ui.play}
                </button>
                <a className="download-link" data-part-download href={part.url} download={part.name}>{ui.download}</a>
              </li>
            ))}
          </ul>
        </section>
      )}
      <audio ref={audioRef} hidden onEnded={() => setPlaying('')} />
      </div>
  );
}
