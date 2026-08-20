# LiveVoice AI Prototype (English ➔ Hindi Live Translation Relay)

This prototype provides an ultra-low latency real-time voice translation system inspired by **LiveVoice.io**, powered by Google's **Gemini Multimodal Live API**.

---

## 🚀 Quick Start (Instant Browser Test)

You can run the full real-time speech-to-speech translation **immediately** directly in your web browser:

1. Double-click or open [`index.html`](file:///C:/Users/MANOJ%20KUMAR/livevoice-gemini-prototype/index.html) in Google Chrome / Edge.
2. Enter your **Gemini API Key** from [Google AI Studio](https://aistudio.google.com/apikey).
3. Select your preferred Hindi voice style (e.g. *Kore*, *Puck*, *Fenrir*).
4. Click **Start Live** and allow microphone access.
5. Speak in English into your microphone:
   - Your speech is chunked into 16kHz PCM audio buffers.
   - Streamed over bidirectional WebSocket directly to Gemini Live.
   - You will hear the **live translated Hindi voice output** and see **real-time synchronized subtitles**.

---

## 🏗️ Production Architecture (1-to-Many Relay)

When scaling to hundreds of concurrent listeners (like LiveVoice):

```
[ Speaker Mic ] 
      │ (16kHz PCM Stream)
      ▼
[ Node.js / Python Relay Server ] ──► [ Gemini 2.0 Live API ]
      │                                       │ (24kHz Hindi PCM Audio)
      │◄──────────────────────────────────────┘
      │
      ▼ (WebRTC / LiveKit SFU or WebSocket Broadcast)
[ Multiple Listeners (Web / Mobile App) ]
```

### Components included:
* [`index.html`](file:///C:/Users/MANOJ%20KUMAR/livevoice-gemini-prototype/index.html): Interactive single-page test environment with VU visualizer, live audio playback, and subtitle transcription.
* `server.js`: Full room-based relay server template for multi-user broadcasting.
