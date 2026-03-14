import { useState, useEffect, useRef, useCallback } from "react";

// ─── Google Fonts ─────────────────────────────────────────────────────────────
const fontLink = document.createElement("link");
fontLink.rel = "stylesheet";
fontLink.href = "https://fonts.googleapis.com/css2?family=Special+Elite&family=Playfair+Display:ital,wght@0,400;0,700;1,400&family=Courier+Prime:ital,wght@0,400;0,700;1,400&display=swap";
document.head.appendChild(fontLink);

// ─── Noir palette ─────────────────────────────────────────────────────────────
const N = {
  bg: "#0d0c0a", paper: "#1a1712", paperLight: "#231f19",
  gold: "#c9a84c", goldLight: "#e8c96e", cream: "#e8e0cc",
  muted: "#7a7060", dim: "#3a3528", red: "#8b2020",
};

// ─── Piano data ───────────────────────────────────────────────────────────────
const NOTES = [
  { note:"C4",   freq:261.63, key:"a", black:false },
  { note:"C#4",  freq:277.18, key:"w", black:true  },
  { note:"D4",   freq:293.66, key:"s", black:false },
  { note:"D#4",  freq:311.13, key:"e", black:true  },
  { note:"E4",   freq:329.63, key:"d", black:false },
  { note:"F4",   freq:349.23, key:"f", black:false },
  { note:"F#4",  freq:369.99, key:"t", black:true  },
  { note:"G4",   freq:392.00, key:"g", black:false },
  { note:"G#4",  freq:415.30, key:"y", black:true  },
  { note:"A4",   freq:440.00, key:"h", black:false },
  { note:"A#4",  freq:466.16, key:"u", black:true  },
  { note:"B4",   freq:493.88, key:"j", black:false },
  { note:"C5",   freq:523.25, key:"k", black:false },
  { note:"C#5",  freq:554.37, key:"o", black:true  },
  { note:"D5",   freq:587.33, key:"l", black:false },
  { note:"D#5",  freq:622.25, key:"p", black:true  },
  { note:"E5",   freq:659.25, key:";", black:false },
  { note:"C5hi", freq:523.25, key:"A", black:false, hi:true },
  { note:"D5hi", freq:587.33, key:"S", black:false, hi:true },
  { note:"E5hi", freq:659.25, key:"D", black:false, hi:true },
  { note:"F5hi", freq:698.46, key:"F", black:false, hi:true },
  { note:"G5hi", freq:783.99, key:"G", black:false, hi:true },
  { note:"A5hi", freq:880.00, key:"H", black:false, hi:true },
  { note:"B5hi", freq:987.77, key:"J", black:false, hi:true },
];
const SONG = ["a","a","s","a","f","d","a","a","s","a","g","f","a","a","A","h","f","d","e","h","h","f","d","g","f"];
const KW=52, KH=170, BW=32, BH=105;

// ─── Audio engine (shared singleton) ─────────────────────────────────────────
let _audioCtx = null;
function getCtx() {
  if (!_audioCtx) _audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  if (_audioCtx.state === "suspended") _audioCtx.resume();
  return _audioCtx;
}

// Ambient drone — deep noir film-score pad
function startAmbience() {
  const ctx = getCtx();
  const master = ctx.createGain();
  master.gain.setValueAtTime(0, ctx.currentTime);
  master.gain.linearRampToValueAtTime(0.08, ctx.currentTime + 4);
  master.connect(ctx.destination);

  const freqs = [55, 82.4, 110, 164.8]; // A1 E2 A2 E3
  const oscs = freqs.map((f, i) => {
    const o = ctx.createOscillator();
    o.type = i % 2 === 0 ? "sine" : "triangle";
    o.frequency.value = f;
    const g = ctx.createGain();
    g.gain.value = i === 0 ? 0.6 : 0.25;

    // Slow LFO for movement
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.07 + i * 0.03;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 1.5;
    lfo.connect(lfoGain);
    lfoGain.connect(o.frequency);
    lfo.start();

    o.connect(g);
    g.connect(master);
    o.start();
    return o;
  });

  // Occasional high shimmer
  let shimmerTimeout;
  function shimmer() {
    const ctx2 = getCtx();
    const o = ctx2.createOscillator();
    o.type = "sine";
    o.frequency.value = 880 + Math.random() * 440;
    const g = ctx2.createGain();
    g.gain.setValueAtTime(0, ctx2.currentTime);
    g.gain.linearRampToValueAtTime(0.015, ctx2.currentTime + 0.3);
    g.gain.exponentialRampToValueAtTime(0.0001, ctx2.currentTime + 2.5);
    o.connect(g); g.connect(ctx2.destination);
    o.start(); o.stop(ctx2.currentTime + 2.5);
    shimmerTimeout = setTimeout(shimmer, 3000 + Math.random() * 5000);
  }
  shimmerTimeout = setTimeout(shimmer, 2000);

  return () => {
    master.gain.linearRampToValueAtTime(0, ctx.currentTime + 2);
    clearTimeout(shimmerTimeout);
  };
}

// Click/tick sound for dial scroll
function playTick() {
  const ctx = getCtx();
  const buf = ctx.createBuffer(1, ctx.sampleRate * 0.04, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) {
    data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.006));
  }
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const g = ctx.createGain(); g.gain.value = 0.18;
  const filter = ctx.createBiquadFilter();
  filter.type = "bandpass"; filter.frequency.value = 1200; filter.Q.value = 2;
  src.connect(filter); filter.connect(g); g.connect(ctx.destination);
  src.start();
}

// Wrong code buzz
function playWrong() {
  const ctx = getCtx();
  const o = ctx.createOscillator();
  o.type = "sawtooth"; o.frequency.value = 120;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.18, ctx.currentTime);
  g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.35);
  const filter = ctx.createBiquadFilter();
  filter.type = "lowpass"; filter.frequency.value = 400;
  o.connect(filter); filter.connect(g); g.connect(ctx.destination);
  o.start(); o.stop(ctx.currentTime + 0.35);
}

// Lock open — triumphant mechanical click + shimmer
function playUnlock() {
  const ctx = getCtx();
  const t = ctx.currentTime;

  // Heavy clunk
  const buf = ctx.createBuffer(1, ctx.sampleRate * 0.2, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) {
    data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.025));
  }
  const src = ctx.createBufferSource(); src.buffer = buf;
  const g1 = ctx.createGain(); g1.gain.value = 0.5;
  const filt = ctx.createBiquadFilter(); filt.type = "lowpass"; filt.frequency.value = 800;
  src.connect(filt); filt.connect(g1); g1.connect(ctx.destination); src.start(t);

  // Rising chime sequence
  [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
    const o = ctx.createOscillator(); o.type = "sine"; o.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t + 0.1 + i * 0.1);
    g.gain.linearRampToValueAtTime(0.12, t + 0.14 + i * 0.1);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.6 + i * 0.1);
    o.connect(g); g.connect(ctx.destination);
    o.start(t + 0.1 + i * 0.1); o.stop(t + 0.8 + i * 0.1);
  });
}

// ─── ElevenLabs voice-over (Adam — deep male narrator for noir) ─────────────
// Uses /api/tts — Vercel serverless in prod, Vite proxy in dev
let _voAbortController = null;
async function speakWithElevenLabs(text, onError) {
  if (!text?.trim()) return;
  if (_voAbortController) _voAbortController.abort();
  _voAbortController = new AbortController();
  try {
    const res = await fetch("/api/tts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: text.trim(), model_id: "eleven_multilingual_v2" }),
      signal: _voAbortController.signal,
    });
    if (!res.ok) {
      const errBody = await res.text();
      console.error("Voice-over API error:", res.status, errBody);
      throw new Error(`Voice-over: ${res.status}. Check ELEVENLABS_API_KEY in Vercel.`);
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const audio = new Audio(url);
    audio.onended = () => URL.revokeObjectURL(url);
    await audio.play();
  } catch (e) {
    if (e.name !== "AbortError") {
      console.error("Voice-over failed:", e);
      onError?.(e);
    }
  }
}
function stopVoiceOver() {
  if (_voAbortController) _voAbortController.abort();
}

// Page transition — soft whoosh
function playWhoosh() {
  const ctx = getCtx();
  const buf = ctx.createBuffer(1, ctx.sampleRate * 0.4, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) {
    const env = Math.sin((i / data.length) * Math.PI);
    data[i] = (Math.random() * 2 - 1) * env * 0.3;
  }
  const src = ctx.createBufferSource(); src.buffer = buf;
  const g = ctx.createGain(); g.gain.value = 0.09;
  const f = ctx.createBiquadFilter(); f.type = "highpass"; f.frequency.value = 2000;
  src.connect(f); f.connect(g); g.connect(ctx.destination); src.start();
}

// ─── Helpers ──────────────────────────────────────────────────────────────────
function Typewriter({ text, speed = 22, onDone }) {
  const [shown, setShown] = useState("");
  const [done, setDone] = useState(false);
  useEffect(() => {
    setShown(""); setDone(false); let i = 0;
    const iv = setInterval(() => {
      i++; setShown(text.slice(0, i));
      if (i >= text.length) { clearInterval(iv); setDone(true); onDone && onDone(); }
    }, speed);
    return () => clearInterval(iv);
  }, [text]);
  return <span>{shown}{!done && <span style={{ animation: "blink .8s step-end infinite", color: N.gold }}>|</span>}</span>;
}

function CornerDeco({ color = N.dim }) {
  return <>{[["top", "left"], ["top", "right"], ["bottom", "left"], ["bottom", "right"]].map(([v, h], i) => (
    <div key={i} style={{
      position: "absolute", [v]: 10, [h]: 10, width: 16, height: 16,
      borderTop: v === "top" ? `2px solid ${color}` : "none",
      borderBottom: v === "bottom" ? `2px solid ${color}` : "none",
      borderLeft: h === "left" ? `2px solid ${color}` : "none",
      borderRight: h === "right" ? `2px solid ${color}` : "none",
    }} />
  ))}</>;
}

function GoldBtn({ children, onClick, style = {} }) {
  return (
    <button onClick={() => { playWhoosh(); onClick(); }} style={{
      background: "none", border: `1px solid ${N.gold}`, color: N.gold,
      fontFamily: "'Courier Prime',monospace", fontSize: 12, letterSpacing: "0.3em",
      padding: "10px 32px", cursor: "pointer", borderRadius: 3,
      textTransform: "uppercase", animation: "fadeIn .6s ease forwards",
      transition: "background .2s, color .2s",
      ...style,
    }}
      onMouseEnter={e => { e.currentTarget.style.background = "rgba(201,168,76,.12)"; }}
      onMouseLeave={e => { e.currentTarget.style.background = "none"; }}
    >{children}</button>
  );
}

// ─── Scroll-wheel dial ────────────────────────────────────────────────────────
function Dial({ chars, value, onChange }) {
  const idx = chars.indexOf(value);
  const prev = chars[(idx - 1 + chars.length) % chars.length];
  const next = chars[(idx + 1) % chars.length];
  const [animDir, setAnimDir] = useState(null); // 'up' | 'down'
  const [animKey, setAnimKey] = useState(0);

  const spin = (dir) => {
    setAnimDir(dir); setAnimKey(k => k + 1);
    playTick();
    if (dir === "up") onChange(chars[(idx - 1 + chars.length) % chars.length]);
    else onChange(chars[(idx + 1) % chars.length]);
    setTimeout(() => setAnimDir(null), 160);
  };

  const handleWheel = (e) => {
    e.preventDefault();
    spin(e.deltaY < 0 ? "up" : "down");
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", userSelect: "none" }}>
      {/* Up arrow */}
      <button onClick={() => spin("up")} style={{
        background: "none", border: "none", color: N.muted, cursor: "pointer",
        fontSize: 14, padding: "4px 8px", lineHeight: 1,
        transition: "color .15s",
      }}
        onMouseEnter={e => e.currentTarget.style.color = N.gold}
        onMouseLeave={e => e.currentTarget.style.color = N.muted}
      >▲</button>

      {/* Dial barrel */}
      <div onWheel={handleWheel} style={{
        width: 44, height: 62,
        background: "linear-gradient(180deg, #0a0806 0%, #1e1a10 35%, #2a2418 50%, #1e1a10 65%, #0a0806 100%)",
        borderRadius: 6,
        border: `1px solid ${N.dim}`,
        boxShadow: "inset 0 2px 8px rgba(0,0,0,.8), inset 0 -2px 8px rgba(0,0,0,.8), 0 2px 4px rgba(0,0,0,.5)",
        overflow: "hidden",
        position: "relative",
        cursor: "ns-resize",
      }}>
        {/* Groove lines */}
        {[0, 1, 2, 3, 4].map(i => (
          <div key={i} style={{
            position: "absolute", top: 10 + i * 10, left: 0, right: 0,
            height: 1, background: "rgba(0,0,0,.4)",
          }} />
        ))}
        {/* Active center band */}
        <div style={{
          position: "absolute", top: 18, left: 0, right: 0, height: 26,
          background: "linear-gradient(180deg, rgba(201,168,76,.08) 0%, rgba(201,168,76,.18) 50%, rgba(201,168,76,.08) 100%)",
          borderTop: `1px solid rgba(201,168,76,.3)`,
          borderBottom: `1px solid rgba(201,168,76,.3)`,
        }} />
        {/* Chars */}
        <div key={animKey} style={{
          position: "absolute", top: 0, left: 0, right: 0, bottom: 0,
          display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
          animation: animDir ? `dial${animDir === "up" ? "Up" : "Down"} .15s ease` : "none",
        }}>
          <div style={{ height: 20, display: "flex", alignItems: "center", justifyContent: "center",
            fontSize: 11, color: N.dim, fontFamily: "'Courier Prime',monospace" }}>{prev}</div>
          <div style={{ height: 24, display: "flex", alignItems: "center", justifyContent: "center",
            fontSize: 18, fontWeight: "bold", color: N.gold, fontFamily: "'Courier Prime',monospace",
            textShadow: `0 0 8px rgba(201,168,76,.5)` }}>{value}</div>
          <div style={{ height: 20, display: "flex", alignItems: "center", justifyContent: "center",
            fontSize: 11, color: N.dim, fontFamily: "'Courier Prime',monospace" }}>{next}</div>
        </div>
      </div>

      {/* Down arrow */}
      <button onClick={() => spin("down")} style={{
        background: "none", border: "none", color: N.muted, cursor: "pointer",
        fontSize: 14, padding: "4px 8px", lineHeight: 1, transition: "color .15s",
      }}
        onMouseEnter={e => e.currentTarget.style.color = N.gold}
        onMouseLeave={e => e.currentTarget.style.color = N.muted}
      >▼</button>
    </div>
  );
}

// ─── Padlock with scroll dials ────────────────────────────────────────────────
function Padlock({ code, validCodes, secretCode, onUnlock }) {
  // Support multiple valid codes (e.g. lock 2); use first as template for dial layout
  const template = (validCodes && validCodes.length > 0) ? validCodes[0] : code;
  const validSet = validCodes && validCodes.length > 0
    ? new Set(validCodes.map(c => c.toUpperCase()))
    : null;

  // Build charset per dial position
  const charsets = template.split("").map(c => {
    if (/[0-9]/.test(c)) return "0123456789".split("");
    if (/[A-Za-z]/.test(c)) return "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");
    return "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");
  });

  const [values, setValues] = useState(() => template.split("").map((c, i) => charsets[i][0]));
  const [unlocked, setUnlocked] = useState(false);
  const [wrong, setWrong] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const [shaking, setShaking] = useState(false);
  const [glowing, setGlowing] = useState(false);

  const setVal = (i, v) => {
    const next = [...values]; next[i] = v; setValues(next);
  };

  const attempt = () => {
    const entered = values.join("").toUpperCase();
    const isCorrect = validSet ? validSet.has(entered) : (entered === code.toUpperCase());
    if (isCorrect) {
      setGlowing(true);
      setTimeout(() => {
        setUnlocked(true);
        playUnlock();
        setTimeout(() => setRevealed(true), 1000);
      }, 300);
    } else {
      playWrong();
      setShaking(true); setWrong(true);
      setTimeout(() => { setShaking(false); setWrong(false); }, 600);
    }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 20 }}>
      {/* Lock body SVG */}
      <div style={{
        animation: shaking ? "shake .5s ease" : unlocked ? "unlockPop .7s ease forwards" : "none",
        filter: unlocked
          ? `drop-shadow(0 0 28px ${N.gold}) drop-shadow(0 0 8px ${N.goldLight})`
          : glowing ? `drop-shadow(0 0 12px ${N.gold})` : "none",
        transition: "filter .4s",
      }}>
        <svg width="130" height="90" viewBox="0 0 130 90">
          {/* Shackle */}
          <path
            d={unlocked
              ? "M 38 55 L 38 30 Q 38 8 65 8 Q 92 8 92 30 L 92 42"
              : "M 38 55 L 38 30 Q 38 8 65 8 Q 92 8 92 30 L 92 55"}
            fill="none"
            stroke={unlocked ? N.gold : "#5a5040"}
            strokeWidth="11" strokeLinecap="round"
            style={{ transition: "all .7s cubic-bezier(.4,2,.5,1)" }}
          />
          {/* Body */}
          <rect x="14" y="52" width="102" height="34" rx="6"
            fill={unlocked ? "#2a2010" : "#181410"}
            stroke={unlocked ? N.gold : "#3a3020"}
            strokeWidth="1.5"
            style={{ transition: "all .5s" }}
          />
          {/* Rivets */}
          {[[28, 59], [102, 59], [28, 79], [102, 79]].map(([cx, cy], i) => (
            <circle key={i} cx={cx} cy={cy} r="3.5"
              fill={unlocked ? N.gold : "#252018"}
              style={{ transition: "all .5s" }} />
          ))}
          {/* Keyhole */}
          <circle cx="65" cy="66" r="7"
            fill={unlocked ? N.gold : "#0a0806"}
            style={{ transition: "all .5s" }} />
          {!unlocked && <rect x="62" y="70" width="6" height="10" rx="2" fill="#0a0806" />}
          {/* Horizontal seam */}
          <line x1="14" y1="62" x2="116" y2="62" stroke={unlocked ? "rgba(201,168,76,.4)" : "rgba(0,0,0,.5)"} strokeWidth="1" />
        </svg>
      </div>

      {/* Dials */}
      <div style={{
        background: "linear-gradient(180deg,#1a1610 0%,#0e0b08 100%)",
        border: `2px solid ${unlocked ? N.gold : N.dim}`,
        borderRadius: 12,
        padding: "16px 20px",
        display: "flex",
        gap: 8,
        boxShadow: unlocked
          ? `0 0 24px rgba(201,168,76,.3), inset 0 2px 8px rgba(0,0,0,.6)`
          : "inset 0 2px 8px rgba(0,0,0,.6), 0 4px 16px rgba(0,0,0,.5)",
        transition: "border-color .5s, box-shadow .5s",
        pointerEvents: unlocked ? "none" : "auto",
        opacity: unlocked ? 0.7 : 1,
      }}>
        {values.map((v, i) => (
          <Dial key={i} chars={charsets[i]} value={v} onChange={val => setVal(i, val)} />
        ))}
      </div>

      {/* Secret code display */}
      <div style={{
        fontFamily: "'Courier Prime',monospace", fontSize: 13, color: N.muted,
        letterSpacing: "0.15em", textAlign: "center",
        border: `1px solid ${N.dim}`, padding: "8px 22px", borderRadius: 4,
        background: "rgba(0,0,0,.3)",
      }}>
        🔓 Fragment:&nbsp;
        <span style={{
          color: unlocked ? N.gold : N.dim,
          fontWeight: "bold", letterSpacing: "0.25em",
          filter: unlocked ? "none" : "blur(5px)",
          transition: "all .8s", userSelect: unlocked ? "auto" : "none",
        }}>{secretCode}</span>
      </div>

      {wrong && (
        <div style={{ color: N.red, fontFamily: "'Courier Prime',monospace", fontSize: 11, letterSpacing: "0.2em", animation: "fadeIn .2s" }}>
          ✗ INCORRECT — TRY AGAIN
        </div>
      )}

      {!unlocked
        ? <GoldBtn onClick={attempt}>Unlock</GoldBtn>
        : revealed
          ? <GoldBtn onClick={onUnlock} style={{ animation: "fadeIn .8s ease" }}>Continue →</GoldBtn>
          : null
      }
    </div>
  );
}

// ─── Chapter card ─────────────────────────────────────────────────────────────
function Chapter({ number, text, onContinue, voiceOver }) {
  const [done, setDone] = useState(false);
  const handleDone = () => setDone(true);
  const playChapterVO = () => { if (voiceOver) speakWithElevenLabs(text); };
  return (
    <div style={{ maxWidth: 560, margin: "0 auto", textAlign: "center", animation: "fadeIn .8s ease" }}>
      <div style={{ fontFamily: "'Special Elite',cursive", fontSize: 11, letterSpacing: "0.5em", color: N.gold, marginBottom: 12, textTransform: "uppercase" }}>
        Chapter {number}
      </div>
      <div style={{ background: N.paperLight, border: `1px solid ${N.dim}`, borderRadius: 8, padding: "32px 36px", boxShadow: "0 8px 32px rgba(0,0,0,.6)", marginBottom: 28, textAlign: "left", position: "relative" }}>
        <CornerDeco />
        <p style={{ fontFamily: "'Playfair Display',serif", fontSize: 15, lineHeight: 1.9, color: N.cream, margin: 0, fontStyle: "italic", whiteSpace: "pre-line" }}>
          <Typewriter text={text} speed={20} onDone={handleDone} />
        </p>
      </div>
      {done && (
        <div style={{ display: "flex", gap: 12, justifyContent: "center", flexWrap: "wrap" }}>
          <GoldBtn onClick={onContinue}>Continue →</GoldBtn>
          {voiceOver && (
            <button onClick={playChapterVO} style={{
              background: "none", border: `1px solid ${N.muted}`, color: N.muted,
              fontFamily: "'Courier Prime',monospace", fontSize: 11, letterSpacing: "0.2em",
              padding: "10px 20px", cursor: "pointer", borderRadius: 3,
            }}>🔊 Listen</button>
          )}
        </div>
      )}
    </div>
  );
}

// ─── Piano page ───────────────────────────────────────────────────────────────
function Piano({ onSolved }) {
  const nodesRef = useRef({});
  const masterRef = useRef(null);
  const reverbRef = useRef(null);
  const [activeKeys, setActiveKeys] = useState(new Set());
  const [wave, setWave] = useState("triangle");
  const [vol, setVol] = useState(0.6);
  const [rev, setRev] = useState(0.25);
  const progressRef = useRef(0);
  const [progress, setProgress] = useState(0);
  const [wrong, setWrong] = useState(false);
  const wrongTimer = useRef(null);

  const initMaster = useCallback(() => {
    const ctx = getCtx();
    if (!masterRef.current) {
      const m = ctx.createGain(); m.gain.value = vol; m.connect(ctx.destination); masterRef.current = m;
      const delay = ctx.createDelay(2); delay.delayTime.value = 0.12;
      const dg = ctx.createGain(); dg.gain.value = rev;
      delay.connect(dg); dg.connect(m); m.connect(delay);
      reverbRef.current = dg;
    }
    return ctx;
  }, []);

  const playNote = useCallback((n) => {
    const ctx = initMaster();
    if (nodesRef.current[n.note]) return;
    const gn = ctx.createGain(); gn.gain.setValueAtTime(0, ctx.currentTime); gn.gain.linearRampToValueAtTime(0.5, ctx.currentTime + 0.01); gn.connect(masterRef.current);
    const o1 = ctx.createOscillator(); o1.type = wave; o1.frequency.value = n.freq; o1.connect(gn); o1.start();
    const o2 = ctx.createOscillator(); o2.type = wave; o2.frequency.value = n.freq * 1.003;
    const g2 = ctx.createGain(); g2.gain.value = 0.35; o2.connect(g2); g2.connect(gn); o2.start();
    nodesRef.current[n.note] = { o1, o2, gn };
    setActiveKeys(p => new Set([...p, n.note]));
  }, [wave, initMaster]);

  const stopNote = useCallback((noteId) => {
    const nd = nodesRef.current[noteId]; if (!nd) return;
    const ctx = getCtx();
    const { o1, o2, gn } = nd; const t = ctx.currentTime;
    gn.gain.setValueAtTime(gn.gain.value, t); gn.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
    o1.stop(t + 0.45); o2.stop(t + 0.45);
    delete nodesRef.current[noteId];
    setActiveKeys(p => { const s = new Set(p); s.delete(noteId); return s; });
  }, []);

  const keyMap = useRef({});
  useEffect(() => { const m = {}; NOTES.forEach(n => { m[n.key] = n; }); keyMap.current = m; }, []);

  const handlePress = useCallback((ch) => {
    const n = keyMap.current[ch]; if (!n) return;
    playNote(n);
    const expected = SONG[progressRef.current];
    if (ch === expected) {
      progressRef.current += 1; setProgress(progressRef.current);
      if (progressRef.current >= SONG.length) setTimeout(() => onSolved(), 700);
    } else {
      if (wrongTimer.current) clearTimeout(wrongTimer.current);
      setWrong(true); progressRef.current = 0; setProgress(0);
      wrongTimer.current = setTimeout(() => setWrong(false), 1000);
    }
  }, [playNote, onSolved]);

  const handleRelease = useCallback((ch) => {
    const n = keyMap.current[ch]; if (n) stopNote(n.note);
  }, [stopNote]);

  useEffect(() => {
    const dn = (e) => { if (e.repeat) return; handlePress(e.shiftKey ? e.key.toUpperCase() : e.key.toLowerCase()); };
    const up = (e) => { handleRelease(e.key.toLowerCase()); handleRelease(e.key.toUpperCase()); };
    window.addEventListener("keydown", dn); window.addEventListener("keyup", up);
    return () => { window.removeEventListener("keydown", dn); window.removeEventListener("keyup", up); };
  }, [handlePress, handleRelease]);

  useEffect(() => { if (masterRef.current) masterRef.current.gain.value = vol; }, [vol]);
  useEffect(() => { if (reverbRef.current) reverbRef.current.gain.value = rev; }, [rev]);

  const whiteKeys = NOTES.filter(n => !n.black && !n.hi);
  const totalW = whiteKeys.length * KW;
  let wi = 0; const blackKeys = [];
  NOTES.filter(n => !n.hi).forEach(n => { if (!n.black) { wi++; } else { blackKeys.push({ ...n, x: (wi - 1) * KW + KW - BW / 2 }); } });

  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 22 }}>
      <div style={{ maxWidth: 520, textAlign: "center" }}>
        <div style={{ fontFamily: "'Courier Prime',monospace", fontSize: 12, color: N.muted, letterSpacing: "0.2em", marginBottom: 14 }}>THE FINAL PIECE</div>
        <p style={{ fontFamily: "'Playfair Display',serif", fontStyle: "italic", color: N.cream, fontSize: 15, lineHeight: 1.8, margin: 0 }}>
          The four fragments are assembled. The song is whole.<br />Now someone has to play it.
        </p>
      </div>

      <div style={{ background: N.paperLight, border: `1px solid ${N.dim}`, borderRadius: 6, padding: "16px 28px", fontFamily: "'Courier Prime',monospace", fontSize: 13, color: N.cream, letterSpacing: "0.15em", lineHeight: 2.3, textAlign: "center" }}>
        <div style={{ color: N.gold, fontSize: 10, letterSpacing: "0.4em", marginBottom: 10 }}>PLAY IN ORDER</div>
        <div>a &nbsp; a &nbsp; s &nbsp; a &nbsp; f &nbsp; d</div>
        <div>a &nbsp; a &nbsp; s &nbsp; a &nbsp; g &nbsp; f</div>
        <div>a &nbsp; a &nbsp; <span style={{ color: N.gold }}>A</span> &nbsp; h &nbsp; f &nbsp; d &nbsp; e &nbsp;<span style={{ color: N.muted, fontSize: 11 }}>(hold SHIFT for A)</span></div>
        <div>h &nbsp; h &nbsp; f &nbsp; d &nbsp; g &nbsp; f</div>
      </div>

      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 8 }}>
        <div style={{ fontSize: 10, letterSpacing: "0.3em", color: wrong ? N.red : N.muted, fontFamily: "'Courier Prime',monospace" }}>
          {wrong ? "✗ WRONG NOTE — TRY AGAIN" : `PROGRESS ${progress} / ${SONG.length}`}
        </div>
        <div style={{ display: "flex", gap: 4, flexWrap: "wrap", maxWidth: 420, justifyContent: "center" }}>
          {SONG.map((_, i) => (
            <div key={i} style={{ width: 10, height: 10, borderRadius: "50%", background: wrong ? N.red : i < progress ? N.gold : N.dim, transition: "background .2s" }} />
          ))}
        </div>
      </div>

      <div style={{ display: "flex", gap: 24, alignItems: "center", flexWrap: "wrap", justifyContent: "center" }}>
        <div style={{ textAlign: "center" }}>
          <div style={{ fontSize: 10, letterSpacing: "0.3em", color: N.muted, fontFamily: "'Courier Prime',monospace", marginBottom: 7 }}>TONE</div>
          <div style={{ display: "flex", gap: 5 }}>
            {["sine", "triangle", "square", "sawtooth"].map((w, i) => (
              <button key={w} onClick={() => setWave(w)} style={{
                padding: "5px 10px", borderRadius: 3, fontFamily: "'Courier Prime',monospace", fontSize: 11, cursor: "pointer",
                border: wave === w ? `1px solid ${N.gold}` : `1px solid ${N.dim}`,
                background: wave === w ? "rgba(201,168,76,.15)" : "rgba(255,255,255,.02)",
                color: wave === w ? N.goldLight : N.muted,
              }}>{["Sine", "Tri", "Sq", "Saw"][i]}</button>
            ))}
          </div>
        </div>
        <div style={{ textAlign: "center" }}>
          <div style={{ fontSize: 10, letterSpacing: "0.3em", color: N.muted, fontFamily: "'Courier Prime',monospace", marginBottom: 7 }}>VOL</div>
          <input type="range" min="0" max="1" step="0.01" value={vol} onChange={e => setVol(+e.target.value)} style={{ width: 88, accentColor: N.gold }} />
        </div>
        <div style={{ textAlign: "center" }}>
          <div style={{ fontSize: 10, letterSpacing: "0.3em", color: N.muted, fontFamily: "'Courier Prime',monospace", marginBottom: 7 }}>ECHO</div>
          <input type="range" min="0" max="0.8" step="0.01" value={rev} onChange={e => setRev(+e.target.value)} style={{ width: 88, accentColor: N.gold }} />
        </div>
      </div>

      <div style={{ background: "linear-gradient(180deg,#181410 0%,#0e0b08 100%)", borderRadius: 14, padding: "24px 24px 16px", boxShadow: `0 24px 64px rgba(0,0,0,.8),0 0 0 1px rgba(201,168,76,.14),inset 0 1px 0 rgba(255,255,255,.06)`, overflowX: "auto" }}>
        <div style={{ position: "relative", width: totalW, height: KH + 20, minWidth: totalW }}>
          {whiteKeys.map((n, i) => {
            const active = activeKeys.has(n.note);
            return (
              <div key={n.note}
                onMouseDown={() => { playNote(n); handlePress(n.key); }}
                onMouseUp={() => { stopNote(n.note); handleRelease(n.key); }}
                onMouseLeave={() => { if (activeKeys.has(n.note)) { stopNote(n.note); handleRelease(n.key); } }}
                onTouchStart={e => { e.preventDefault(); playNote(n); handlePress(n.key); }}
                onTouchEnd={() => { stopNote(n.note); handleRelease(n.key); }}
                style={{
                  position: "absolute", left: i * KW, top: 0, width: KW - 2, height: KH,
                  background: active ? `linear-gradient(180deg,${N.goldLight} 0%,${N.gold} 100%)` : "linear-gradient(180deg,#f5f0e8 0%,#e8e0d0 60%,#d4ccc0 100%)",
                  borderRadius: "0 0 6px 6px", border: active ? `1px solid ${N.gold}` : "1px solid #c0b8a8",
                  boxShadow: active ? `0 4px 14px rgba(201,168,76,.5)` : "2px 4px 8px rgba(0,0,0,.5)",
                  cursor: "pointer", transition: "background .05s",
                  display: "flex", alignItems: "flex-end", justifyContent: "center", paddingBottom: 10, zIndex: 1,
                }}>
                <div style={{ fontSize: 10, color: active ? "#5a3800" : "#8a8070", fontFamily: "monospace" }}>{n.key.toUpperCase()}</div>
              </div>
            );
          })}
          {blackKeys.map(n => {
            const active = activeKeys.has(n.note);
            return (
              <div key={n.note}
                onMouseDown={e => { e.stopPropagation(); playNote(n); handlePress(n.key); }}
                onMouseUp={e => { e.stopPropagation(); stopNote(n.note); handleRelease(n.key); }}
                onMouseLeave={() => { if (activeKeys.has(n.note)) { stopNote(n.note); handleRelease(n.key); } }}
                onTouchStart={e => { e.preventDefault(); e.stopPropagation(); playNote(n); handlePress(n.key); }}
                onTouchEnd={e => { e.stopPropagation(); stopNote(n.note); handleRelease(n.key); }}
                style={{
                  position: "absolute", left: n.x, top: 0, width: BW, height: BH,
                  background: active ? `linear-gradient(180deg,${N.gold} 0%,#8a6020 100%)` : "linear-gradient(180deg,#2a2218 0%,#18140c 60%,#0d0a06 100%)",
                  borderRadius: "0 0 5px 5px", border: active ? `1px solid ${N.gold}` : "1px solid #080604",
                  boxShadow: active ? `0 4px 16px rgba(201,168,76,.6)` : "2px 6px 12px rgba(0,0,0,.75)",
                  cursor: "pointer", zIndex: 2,
                  display: "flex", alignItems: "flex-end", justifyContent: "center", paddingBottom: 7,
                }}>
                <div style={{ fontSize: 9, color: active ? N.goldLight : "#4a4030", fontFamily: "monospace" }}>{n.key.toUpperCase()}</div>
              </div>
            );
          })}
        </div>
        <div style={{ marginTop: 14, height: 22, display: "flex", justifyContent: "center", gap: 6 }}>
          {[...activeKeys].filter(k => !k.endsWith("hi")).map(k => (
            <div key={k} style={{ padding: "2px 10px", borderRadius: 10, background: "rgba(201,168,76,.1)", border: `1px solid rgba(201,168,76,.3)`, color: N.gold, fontSize: 11, letterSpacing: "0.1em", fontFamily: "'Courier Prime',monospace" }}>{k}</div>
          ))}
        </div>
      </div>
      <div style={{ fontSize: 11, color: N.dim, letterSpacing: "0.15em", fontFamily: "'Courier Prime',monospace", textAlign: "center" }}>
        Click keys or use keyboard · Hold SHIFT for high note
      </div>
    </div>
  );
}

// ─── Finale ───────────────────────────────────────────────────────────────────
function Finale({ voiceOver }) {
  const finaleText = "Happy Birthday Kelly. You were the mystery all along. — Harlow";
  return (
    <div style={{ textAlign: "center", maxWidth: 520, margin: "0 auto", animation: "fadeIn 1.2s ease" }}>
      <div style={{ fontSize: 40, marginBottom: 20 }}>🎂</div>
      <div style={{ fontFamily: "'Special Elite',cursive", fontSize: 11, letterSpacing: "0.5em", color: N.gold, textTransform: "uppercase", marginBottom: 14 }}>Case Closed</div>
      <div style={{ background: N.paperLight, border: `2px solid ${N.gold}`, borderRadius: 10, padding: "40px 44px", boxShadow: `0 0 60px rgba(201,168,76,.25),0 16px 48px rgba(0,0,0,.7)`, position: "relative" }}>
        <CornerDeco color={N.goldLight} />
        <p style={{ fontFamily: "'Playfair Display',serif", fontSize: 26, fontWeight: 700, color: N.cream, marginBottom: 16, lineHeight: 1.4 }}>
          Happy Birthday<br /><span style={{ color: N.gold }}>Kelly.</span>
        </p>
        <div style={{ width: 60, height: 1, background: N.dim, margin: "0 auto 20px" }} />
        <p style={{ fontFamily: "'Playfair Display',serif", fontStyle: "italic", fontSize: 16, color: N.cream, lineHeight: 1.9, marginBottom: 24 }}>
          You were the mystery all along.
        </p>
        <div style={{ fontFamily: "'Courier Prime',monospace", fontSize: 13, color: N.muted, letterSpacing: "0.2em", marginBottom: 20 }}>— Harlow</div>
        {voiceOver && (
          <button onClick={() => speakWithElevenLabs(finaleText)} style={{
            background: "none", border: `1px solid ${N.gold}`, color: N.gold,
            fontFamily: "'Courier Prime',monospace", fontSize: 11, letterSpacing: "0.2em",
            padding: "10px 24px", cursor: "pointer", borderRadius: 3,
          }}>🔊 Hear message</button>
        )}
      </div>
    </div>
  );
}

// ─── Game data ────────────────────────────────────────────────────────────────
// Lock 2 (Playroom): 36 valid note patterns — any one unlocks
const LOCK2_VALID_PATTERNS = [
  "D5-F3-D4-D4-B4-D3", "D5-F3-D4-D4-D3-B4", "D5-F3-D4-B4-D4-D3", "D5-F3-D4-B4-D3-D4",
  "D5-F3-D4-D3-D4-B4", "D5-F3-D4-D3-B4-D4", "D5-D4-F3-D4-B4-D3", "D5-D4-F3-D4-D3-B4",
  "D5-D4-F3-B4-D4-D3", "D5-D4-F3-B4-D3-D4", "D5-D4-F3-D3-D4-B4", "D5-D4-F3-D3-B4-D4",
  "F3-D5-D4-D4-B4-D3", "F3-D5-D4-D4-D3-B4", "F3-D5-D4-B4-D4-D3", "F3-D5-D4-B4-D3-D4",
  "F3-D5-D4-D3-D4-B4", "F3-D5-D4-D3-B4-D4", "F3-D4-D5-D4-B4-D3", "F3-D4-D5-D4-D3-B4",
  "F3-D4-D5-B4-D4-D3", "F3-D4-D5-B4-D3-D4", "F3-D4-D5-D3-D4-B4", "F3-D4-D5-D3-B4-D4",
  "D4-D5-F3-D4-B4-D3", "D4-D5-F3-D4-D3-B4", "D4-D5-F3-B4-D4-D3", "D4-D5-F3-B4-D3-D4",
  "D4-D5-F3-D3-D4-B4", "D4-D5-F3-D3-B4-D4", "D4-F3-D5-D4-B4-D3", "D4-F3-D5-D4-D3-B4",
  "D4-F3-D5-B4-D4-D3", "D4-F3-D5-B4-D3-D4", "D4-F3-D5-D3-D4-B4", "D4-F3-D5-D3-B4-D4",
].map(p => p.replace(/-/g, "")); // "D5F3D4D4B4D3" format for dial entry

const LOCKS = [
  { code: "2534721", secret: "a a s a f d" },
  { validCodes: LOCK2_VALID_PATTERNS, secret: "a a s a g f" },
  { code: "17032000", secret: "a a A h f d e" },
  { code: "789245",   secret: "a h h f d g f" },
];

const CHAPTERS = [
  { n: 1, text: `The recipe on the counter looked innocent enough. But Harlow had been doing this long enough to know — not everything that looks like it belongs, belongs.\n\nHe crossed out the impostors. The real numbers revealed themselves.\n\nWhoever hid this clue knew the woman he was looking for. "She shows up for people," the voice had said. "Quietly. Without being asked." Harlow was beginning to understand.\n\nThe next lead was somewhere people go to play.` },
  { n: 2, text: `Two boards. Both mid-game. Nothing accidental about it.\n\nHarlow found the winning moves, mapped the coordinates, felt the second piece click into place.\n\nShe was becoming clearer to him now. Somebody who had fire underneath the quiet. The kind of person who climbs mountains alone just to feel something at the top.\n\nHe heard it then — a beat coming from the hall. He followed it.` },
  { n: 3, text: `The numbers were inside the music. You had to move to catch them.\n\nHarlow caught them.\n\nHe thought about her again. Stillness and chaos, both at home in the same person. Sober and still somehow the most alive one in the room. Small enough to underestimate. You'd be wrong to.\n\nOne piece left. Back to the gaming room.` },
  { n: 4, text: `The last piece clicked in and Harlow finally understood.\n\nIt takes a certain kind of person to sit with something incomplete and trust it will make sense eventually. In jigsaws and in life.\n\nHe closed his notebook. "It was always her," he said. "It was always Kelly. Now someone play her song."` },
];

const STAGE_LABELS = ["OPENING", "LOCK I", "CH. I", "LOCK II", "CH. II", "LOCK III", "CH. III", "LOCK IV", "CH. IV", "PIANO", "FINALE"];

// ─── App ──────────────────────────────────────────────────────────────────────
export default function App() {
  const [stage, setStage] = useState(0);
  const [twDone, setTwDone] = useState(false);
  const [ambientStarted, setAmbientStarted] = useState(false);
  const [voiceOver, setVoiceOver] = useState(true);
  const stopAmbientRef = useRef(null);

  const startGame = () => {
    if (!ambientStarted) {
      stopAmbientRef.current = startAmbience();
      setAmbientStarted(true);
    }
    stopVoiceOver();
    if (voiceOver) speakWithElevenLabs(opening); // User gesture unlocks autoplay
    playWhoosh();
    setStage(1);
  };

  const adv = () => {
    stopVoiceOver();
    playWhoosh();
    setStage(s => s + 1);
  };

  const handleOpeningDone = () => setTwDone(true);

  const opening = `Detective Harlow got a call at midnight. No name. Just a voice.\n\n"Find the song. It's been broken into four pieces and hidden across a single house. Someone deserves to hear it before the night is over."\n\nHarlow grabbed his coat. "Where do I start?"\n\n"The kitchen," the voice said. The line went dead.`;

  const playOpeningVO = () => {
    if (voiceOver) speakWithElevenLabs(opening);
  };

  return (
    <div style={{
      minHeight: "100vh",
      background: N.bg,
      backgroundImage: `radial-gradient(ellipse at 30% 20%,rgba(40,32,18,.5) 0%,transparent 55%),radial-gradient(ellipse at 70% 80%,rgba(20,16,10,.7) 0%,transparent 55%)`,
      display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
      padding: "48px 24px", fontFamily: "'Courier Prime',monospace",
    }}>
      <style>{`
        @keyframes fadeIn{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:translateY(0)}}
        @keyframes shake{0%,100%{transform:translateX(0)}20%{transform:translateX(-12px)}40%{transform:translateX(12px)}60%{transform:translateX(-8px)}80%{transform:translateX(8px)}}
        @keyframes unlockPop{0%{transform:scale(1) rotate(0deg)}30%{transform:scale(1.12)}60%{transform:scale(1.05) rotate(-3deg)}100%{transform:scale(1) rotate(0deg)}}
        @keyframes blink{50%{opacity:0}}
        @keyframes dialUp{0%{transform:translateY(6px);opacity:.4}100%{transform:translateY(0);opacity:1}}
        @keyframes dialDown{0%{transform:translateY(-6px);opacity:.4}100%{transform:translateY(0);opacity:1}}
      `}</style>

      {/* Top bar */}
      <div style={{ position: "fixed", top: 0, left: 0, right: 0, display: "flex", alignItems: "center", justifyContent: "space-between", padding: "13px 28px", background: "rgba(13,12,10,.96)", borderBottom: `1px solid ${N.dim}`, zIndex: 100 }}>
        <div style={{ fontFamily: "'Special Elite',cursive", fontSize: 13, color: N.gold, letterSpacing: "0.3em" }}>HARLOW INVESTIGATES</div>
        <div style={{ fontSize: 10, color: N.muted, letterSpacing: "0.3em" }}>{STAGE_LABELS[stage] || ""}</div>
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <button
            onClick={() => setVoiceOver(v => !v)}
            title={voiceOver ? "Voice-over on" : "Voice-over off"}
            style={{
              background: "none", border: `1px solid ${voiceOver ? N.gold : N.dim}`,
              color: voiceOver ? N.gold : N.muted, padding: "6px 10px", borderRadius: 4,
              cursor: "pointer", fontSize: 12, fontFamily: "'Courier Prime',monospace",
            }}
          >
            {voiceOver ? "🔊 VO" : "🔇 VO"}
          </button>
          <div style={{ display: "flex", gap: 10, fontSize: 11, fontFamily: "'Courier Prime',monospace" }}>
            {LOCKS.map((_, i) => (
              <span key={i} style={{ color: stage > i * 2 + 1 ? N.gold : N.dim, transition: "color .4s" }}>
                {stage > i * 2 + 1 ? "♪" : "○"}
              </span>
            ))}
          </div>
        </div>
      </div>

      <div style={{ width: "100%", maxWidth: 640, paddingTop: 50 }}>

        {/* Stage 0 — Opening */}
        {stage === 0 && (
          <div style={{ textAlign: "center", animation: "fadeIn .7s ease" }}>
            <div style={{ marginBottom: 32 }}>
              <div style={{ fontFamily: "'Special Elite',cursive", fontSize: 11, letterSpacing: "0.5em", color: N.gold, marginBottom: 10 }}>A MYSTERY IN FOUR PARTS</div>
              <h1 style={{ fontFamily: "'Playfair Display',serif", fontSize: 38, fontWeight: 400, color: N.cream, letterSpacing: "0.08em", textShadow: `0 0 30px rgba(201,168,76,.3)`, margin: 0 }}>The Missing Song</h1>
            </div>
            <div style={{ background: N.paperLight, border: `1px solid ${N.dim}`, borderRadius: 8, padding: "32px 36px", marginBottom: 32, textAlign: "left", position: "relative" }}>
              <CornerDeco />
              <p style={{ fontFamily: "'Playfair Display',serif", fontStyle: "italic", fontSize: 15, lineHeight: 1.9, color: N.cream, margin: 0, whiteSpace: "pre-line" }}>
                <Typewriter text={opening} speed={20} onDone={handleOpeningDone} />
              </p>
            </div>
            {twDone && (
              <div style={{ display: "flex", gap: 12, justifyContent: "center", flexWrap: "wrap", animation: "fadeIn .6s ease" }}>
                <button onClick={startGame} style={{
                  background: "none", border: `1px solid ${N.gold}`, color: N.gold,
                  fontFamily: "'Courier Prime',monospace", fontSize: 12, letterSpacing: "0.3em",
                  padding: "10px 36px", cursor: "pointer", borderRadius: 3,
                  textTransform: "uppercase",
                }}>Begin Investigation →</button>
                {voiceOver && (
                  <button onClick={playOpeningVO} style={{
                    background: "none", border: `1px solid ${N.muted}`, color: N.muted,
                    fontFamily: "'Courier Prime',monospace", fontSize: 11, letterSpacing: "0.2em",
                    padding: "10px 20px", cursor: "pointer", borderRadius: 3,
                  }}>🔊 Hear opening</button>
                )}
              </div>
            )}
          </div>
        )}

        {/* Lock stages */}
        {[1, 3, 5, 7].map((s, i) => stage === s && (
          <div key={s} style={{ textAlign: "center", animation: "fadeIn .7s ease" }}>
            <div style={{ marginBottom: 24 }}>
              <div style={{ fontSize: 10, color: N.muted, letterSpacing: "0.4em", marginBottom: 6 }}>LOCK {i + 1} OF 4</div>
              <div style={{ fontFamily: "'Playfair Display',serif", fontSize: 18, color: N.cream, fontStyle: "italic" }}>
                {["The Kitchen", "The Playroom", "The Hallway", "The Gaming Room"][i]}
              </div>
            </div>
            <Padlock
              code={LOCKS[i].code}
              validCodes={LOCKS[i].validCodes}
              secretCode={LOCKS[i].secret}
              onUnlock={adv}
            />
          </div>
        ))}

        {/* Chapter stages */}
        {[2, 4, 6, 8].map((s, i) => stage === s && (
          <Chapter key={s} number={i + 1} text={CHAPTERS[i].text} onContinue={adv} voiceOver={voiceOver} />
        ))}

        {stage === 9 && <Piano onSolved={adv} />}
        {stage === 10 && <Finale voiceOver={voiceOver} />}
      </div>

      {/* Fragment sidebar */}
      {stage >= 2 && stage < 10 && (
        <div style={{ position: "fixed", right: 16, top: "50%", transform: "translateY(-50%)", background: "rgba(13,12,10,.92)", border: `1px solid ${N.dim}`, borderRadius: 8, padding: "16px 14px", maxWidth: 158 }}>
          <div style={{ fontSize: 9, letterSpacing: "0.3em", color: N.dim, marginBottom: 8, fontFamily: "'Courier Prime',monospace" }}>FRAGMENTS</div>
          {LOCKS.map((l, i) => (
            <div key={i} style={{ fontSize: 11, color: stage > i * 2 + 1 ? N.gold : N.dim, fontFamily: "'Courier Prime',monospace", letterSpacing: "0.08em", borderLeft: `2px solid ${stage > i * 2 + 1 ? N.gold : N.dim}`, paddingLeft: 8, marginBottom: 8, transition: "all .4s" }}>
              {stage > i * 2 + 1 ? l.secret : "· · · · · ·"}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
