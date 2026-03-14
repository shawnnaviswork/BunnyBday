# 🎂 Kelly's Mystery Case — Happy Birthday

A noir detective mystery game built in React + Vite.

## Setup

**Requirements:** Node.js 16+

```bash
npm install
npm run dev
```

Open **http://localhost:5173**

### Voice-over (ElevenLabs)
- **Local:** Ensure `.env.local` has `ELEVENLABS_API_KEY=your_key` — the Vite proxy will use it.
- **Vercel:** Add `ELEVENLABS_API_KEY` in Project Settings → Environment Variables.

---

## Deploy to Vercel

Voice-over works on Vercel via a serverless function (API key stays server-side).

1. Push to GitHub and import the repo in [Vercel](https://vercel.com).
2. Add **Environment Variable:** `ELEVENLABS_API_KEY` = your ElevenLabs API key.
3. Deploy. The `/api/tts` route will proxy to ElevenLabs.

**Voice-over not working?**
- Ensure `ELEVENLABS_API_KEY` is set in Vercel → Project → Settings → Environment Variables.
- Redeploy after adding the env var.
- Use the **🔊 Hear opening** / **🔊 Listen** buttons (browsers require a click to play audio).

---

## How it works

Four locked chapters. Four musical fragments. One song. One Kelly.

### Lock codes (for your reference only — don't show Kelly!):
| Lock | Location | Code |
|------|----------|------|
| 1 | Kitchen | `2534721` |
| 2 | Playroom | 36 note patterns (e.g. `D5F3D4D4B4D3`) |
| 3 | Hallway | `17032000` |
| 4 | Gaming Room | `789245` |

### Piano — Happy Birthday keys:
```
a  a  s  a  f  d
a  a  s  a  g  f
a  a  [SHIFT+A]  h  f  d  e
h  h  f  d  g  f
```
> Hold **SHIFT** while pressing **A** for the high note in line 3.

Playing the full sequence correctly triggers the finale. 🎉
