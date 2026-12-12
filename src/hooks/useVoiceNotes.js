import { useEffect, useRef, useState } from 'react';
import { LIMITS } from '../../shared/rules.js';
import { toVoiceNote } from '../lib/audio.js';
import { useLatest } from './useLatest.js';

/** Recording, adding, playing and deleting the voice notes of one note. */
export function useVoiceNotes({ initial = [], toast, onChange }) {
  // A clip has a `blob` when it was added here, and an `id` when it came from the server.
  const [voices, setVoices] = useState(initial);
  const [seconds, setSeconds] = useState(null); // null when not recording
  const [playing, setPlaying] = useState(-1);
  const [progress, setProgress] = useState(0);
  const fileRef = useRef(null); // <input type="file">, used when the microphone is blocked
  const waveRef = useRef(null); // the live recording bars
  const recording = useRef(null); // { recorder, stopMeter, discard }
  const player = useRef(null);
  const urls = useRef(new Map()); // clip key -> address of its blob
  const mounted = useRef(true);
  const changed = useLatest(onChange);
  const latest = useLatest(voices);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      player.current?.pause();
      urls.current.forEach(url => URL.revokeObjectURL(url));
      urls.current.clear();
      if (recording.current) {
        recording.current.discard = true;
        stop();
      }
    };
  }, [latest]);

  async function addClip(blob) {
    if (blob.size > LIMITS.voiceBytes) return toast('That clip is over 10 MB. Try a shorter one.');
    if (latest.current.length >= LIMITS.voicesPerNote) return toast(`A note can hold ${LIMITS.voicesPerNote} voice notes.`);
    const note = await toVoiceNote(blob);
    const tooLong = note.duration > LIMITS.voiceSeconds + 1;
    if (!mounted.current || tooLong) return tooLong && toast('A voice note can be up to 5 minutes.');
    setVoices(list => [...list, { ...note, key: crypto.randomUUID() }]);
    changed.current();
    toast('Voice note added');
  }

  function startMeter(stream) {
    const started = Date.now();
    setSeconds(0);
    const clock = setInterval(() => {
      const passed = (Date.now() - started) / 1000;
      setSeconds(passed);
      if (passed >= LIMITS.voiceSeconds) stop();
    }, 250);
    const ctx = new AudioContext();
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 64;
    ctx.createMediaStreamSource(stream).connect(analyser);
    const levels = new Uint8Array(analyser.frequencyBinCount);
    let frame;
    const draw = () => {
      analyser.getByteFrequencyData(levels);
      [...(waveRef.current?.children || [])].forEach((bar, k) => {
        bar.style.height = Math.max(8, (levels[k % levels.length] / 255) * 100) + '%';
      });
      frame = requestAnimationFrame(draw);
    };
    draw();
    return () => {
      clearInterval(clock);
      cancelAnimationFrame(frame);
      ctx.close();
    };
  }

  async function start() {
    if (recording.current) return stop();
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!mounted.current) return stream.getTracks().forEach(t => t.stop());
      const recorder = new MediaRecorder(stream);
      const parts = [];
      const session = { recorder, stopMeter: startMeter(stream), discard: false };
      recording.current = session;
      recorder.ondataavailable = e => parts.push(e.data);
      recorder.onstop = () => {
        stream.getTracks().forEach(t => t.stop());
        session.stopMeter();
        recording.current = null;
        if (session.discard) return;
        setSeconds(null);
        addClip(new Blob(parts, { type: parts[0]?.type || 'audio/webm' }));
      };
      recorder.start();
    } catch {
      toast('The microphone is blocked, so pick an audio file instead.');
      fileRef.current?.click();
    }
  }

  function stop() {
    const { recorder } = recording.current || {};
    if (recorder && recorder.state !== 'inactive') recorder.stop();
  }

  function onFile(e) {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    if (file.type.startsWith('audio/')) addClip(file);
    else toast('Choose an audio file, like .mp3 or .m4a');
  }

  function silence() {
    player.current?.pause();
    player.current = null;
    setPlaying(-1);
    setProgress(0);
  }

  function addressOf({ key, id, blob }) {
    if (!blob) return `/api/voices/${id}`;
    if (!urls.current.has(key)) urls.current.set(key, URL.createObjectURL(blob));
    return urls.current.get(key);
  }

  function togglePlay(i) {
    const again = playing === i;
    silence();
    if (again) return;
    const audio = new Audio(addressOf(voices[i]));
    player.current = audio;
    setPlaying(i);
    // Recordings often do not say how long they are, so the length measured when they were added is used.
    const length = () => (audio.duration && Number.isFinite(audio.duration) ? audio.duration : voices[i].duration);
    audio.ontimeupdate = () => player.current === audio && setProgress(length() ? audio.currentTime / length() : 0);
    audio.onended = silence;
    audio.play().catch(() => {
      if (player.current !== audio) return;
      silence();
      toast('That voice note could not be played.');
    });
  }

  function remove(i) {
    silence();
    setVoices(list => list.filter((v, k) => k !== i));
    changed.current();
  }

  return { voices, seconds, playing, progress, fileRef, waveRef, start, stop, onFile, togglePlay, remove };
}
