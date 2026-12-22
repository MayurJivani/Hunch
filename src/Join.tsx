import { useEffect, useRef, useState } from 'react';
import { announceRoom, listenForRoom, parseRoomCode } from './knock.ts';

const Beta = () => <span className="beta">Beta</span>;

/** Host: plays the room code as near-ultrasound until toggled off or the lobby closes. */
export function KnockAnnounce({ code }: { code: string }) {
  const [on, setOn] = useState(false);
  const [failed, setFailed] = useState(false);
  const tx = useRef<{ stop(): void } | null>(null);
  const gone = useRef(false);
  useEffect(() => {
    gone.current = false;
    return () => { gone.current = true; tx.current?.stop(); tx.current = null; };
  }, []);

  async function toggle() {
    if (tx.current) { tx.current.stop(); tx.current = null; return setOn(false); }
    setFailed(false);
    try {
      const t = await announceRoom(code);
      if (gone.current) return t.stop();
      tx.current = t;
      setOn(true);
    } catch {
      setFailed(true);
    }
  }

  return (
    <div className="knock">
      <button type="button" className={`btn ghost ${on ? 'live' : ''}`} aria-pressed={on} onClick={toggle}>
        {on ? 'Announcing to phones nearby' : 'Announce by sound'}<Beta />
      </button>
      <span className="knock-note">{failed ? 'This device would not play the signal. Share the code instead.' : 'Silent, above hearing. Players tap Listen on the join screen.'}</span>
    </div>
  );
}

type Listening = 'idle' | 'starting' | 'listening' | 'unusable' | 'denied' | 'blocked';
const LABEL: Record<Listening, string> = {
  idle: 'Listen', starting: 'Starting...', listening: 'Listening, hold near the host', unusable: 'This browser cannot hear it',
  denied: 'Microphone permission needed', blocked: 'Audio setup failed',
};
const HELP: Partial<Record<Listening, string>> = {
  unusable: 'Firefox resamples the microphone too low to hear the signal. Scan or type the code.',
  denied: 'Allow microphone access, or scan or type the code instead.',
  blocked: 'The browser refused the audio processor. Reload, or scan or type the code.',
};

/** Joiner: opt-in, since it opens the microphone. Stops on the first room heard. */
export function KnockListen({ onCode }: { onCode: (code: string) => void }) {
  const [state, setState] = useState<Listening>('idle');
  const rx = useRef<{ stop(): void } | null>(null);
  const gone = useRef(false);
  const stop = () => { rx.current?.stop(); rx.current = null; };
  useEffect(() => {
    gone.current = false;
    return () => { gone.current = true; stop(); };
  }, []);

  async function toggle() {
    if (rx.current) { stop(); return setState('idle'); }
    setState('starting');
    try {
      const r = await listenForRoom((code) => {
        // The host repeats its frame, so only the first hit counts.
        if (!rx.current) return;
        stop();
        setState('idle');
        onCode(code);
      });
      if (gone.current) return r.stop();
      rx.current = r;
      if (!r.usable) { stop(); return setState('unusable'); }
      setState('listening');
    } catch (err) {
      // The mic opens before the worklet, so a granted mic can still fail here: only name permission errors as such.
      const name = (err as { name?: string })?.name;
      setState(name === 'NotAllowedError' || name === 'NotFoundError' ? 'denied' : 'blocked');
    }
  }

  return (
    <div className="knock">
      <button type="button" className={`btn ghost ${state === 'listening' ? 'live' : ''}`} aria-pressed={state === 'listening'}
        disabled={state === 'starting'} onClick={toggle}>
        {LABEL[state]}<Beta />
      </button>
      {HELP[state] && <span className="knock-note" role="status">{HELP[state]}</span>}
    </div>
  );
}

type Detector = { detect(source: CanvasImageSource): Promise<{ rawValue: string }[]> };
type DetectorCtor = new (options: { formats: string[] }) => Detector;

/** Camera scanner on the browser's own BarcodeDetector; says so plainly where that is missing. */
export function QrScanner({ onScan, onClose }: { onScan: (code: string) => void; onClose: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [error, setError] = useState<string | null>(null);
  const found = useRef(onScan);
  found.current = onScan;

  useEffect(() => {
    let active = true;
    let stream: MediaStream | null = null;
    let frame = 0;
    const Ctor = (globalThis as { BarcodeDetector?: DetectorCtor }).BarcodeDetector;
    if (typeof Ctor !== 'function') {
      setError('This browser cannot scan QR codes. Type the code instead.');
      return;
    }
    const detector = new Ctor({ formats: ['qr_code'] });
    const tick = async () => {
      if (!active) return;
      const v = video.current;
      if (v && v.readyState === v.HAVE_ENOUGH_DATA) {
        try {
          for (const r of await detector.detect(v)) {
            const code = parseRoomCode(r.rawValue);
            if (code) { active = false; return found.current(code); }
          }
        } catch { /* a blurry frame; try the next */ }
      }
      frame = requestAnimationFrame(tick);
    };
    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
        if (!active || !video.current) return stream.getTracks().forEach((t) => t.stop());
        video.current.srcObject = stream;
        await video.current.play();
        tick();
      } catch (err) {
        setError((err as { name?: string })?.name === 'NotAllowedError'
          ? 'Camera permission denied. Type the code instead.' : 'Could not open the camera. Type the code instead.');
      }
    })();
    return () => { active = false; cancelAnimationFrame(frame); stream?.getTracks().forEach((t) => t.stop()); };
  }, []);

  return (
    <div className="scanner">
      <div className="scanner-view">
        <video ref={video} playsInline muted aria-label="Camera viewfinder" />
        {error && <p role="alert">{error}</p>}
      </div>
      <span className="knock-note">Point at the room's QR code.</span>
      <button type="button" className="btn ghost" onClick={onClose}>Cancel</button>
    </div>
  );
}
