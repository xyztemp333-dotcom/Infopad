import { useEffect, useRef } from 'react';
import { burstAt } from '../../lib/burst.js';
import { formatTime } from '../../lib/text.js';
import ConfirmButton from '../ConfirmButton.jsx';
import Icon from '../Icon.jsx';

/** The recording bar and the list of clips. `voice` comes from useVoiceNotes. */
export default function VoiceNotes({ voice }) {
  const { voices, seconds, playing, progress } = voice;
  const listRef = useRef(null);
  const count = useRef(voices.length);

  useEffect(() => {
    if (voices.length > count.current) burstAt(listRef.current?.lastElementChild, 12);
    count.current = voices.length;
  }, [voices.length]);

  return (
    <>
      {seconds !== null && (
        <div className="recbar">
          <span className="rdot" aria-hidden="true" /><span>Recording</span><span>{formatTime(seconds)}</span>
          <span className="wave live" aria-hidden="true" ref={voice.waveRef}>{Array.from({ length: 24 }, (_, i) => <i key={i} />)}</span>
          <button type="button" className="btn sm" onClick={voice.stop}>Stop</button>
        </div>
      )}
      {voices.length > 0 && (
        <div className="voices" ref={listRef}>
          {voices.map((v, i) => {
            const active = playing === i;
            return (
              <div key={v.key} className={active ? 'vc play' : 'vc'}>
                <button type="button" className="vplay" aria-label={`${active ? 'Pause' : 'Play'} voice note ${i + 1}`} onClick={() => voice.togglePlay(i)}><Icon name={active ? 'pause' : 'play'} /></button>
                <div className="wave" aria-hidden="true">
                  {v.peaks.map((p, k) => <i key={k} className={active && k / v.peaks.length <= progress ? 'on' : undefined} style={{ height: `${Math.round(p * 100)}%` }} />)}
                </div>
                <span className="vt">{v.duration ? formatTime(v.duration) : 'Voice'}</span>
                <ConfirmButton className="vdel" ask="Delete?" aria-label={`Delete voice note ${i + 1}`} onConfirm={() => voice.remove(i)}>×</ConfirmButton>
              </div>
            );
          })}
        </div>
      )}
      <input type="file" accept="audio/*" hidden ref={voice.fileRef} onChange={voice.onFile} />
    </>
  );
}
