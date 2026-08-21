# LiveVoice AI - Live Simultaneous Translation Relay (Enhanced with Option A: Sound Mixer Support)

Ultra-low latency real-time voice translation system inspired by **LiveVoice.io**, powered by Google's **Gemini Multimodal Live API**.

---

## 🌟 Option A Enhancements (Sound Mixer & Podium Mic Integration)

In real-world live events, conferences, and auditoriums, the speaker speaks into a podium mic connected to a venue sound mixer. This enhanced version includes dedicated features tailored for live AV soundboard setups:

1. **🎛️ Audio Input Device Selector:**
   - Automatically enumerates all connected audio devices (USB Audio CODEC, Focusrite Scarlett, Behringer U-Phoria, Line In, Stereo Mix, etc.).
   - Instant "Refresh" button to detect hot-plugged USB audio interfaces.

2. **⚡ Mixer / Line-In DSP Bypass Mode:**
   - **Mixer Mode (Clean Line-In):** Disables browser-side echoCancellation, 
oiseSuppression, and utoGainControl to prevent volume pumping and spectral muffling. Provides 100% pure audio from the venue soundboard.
   - **Mic Mode:** Re-enables DSP filters when using built-in laptop microphones.

3. **🎚️ Software Gain / Pre-Amp Trim (+0 dB to +9.5 dB):**
   - Built-in Web Audio GainNode slider (0% – 300%) to trim low mixer aux signals digitally without needing to adjust physical rack gear during a live presentation.

4. **📊 Multi-Segment Professional VU Meter & Peak Clip Indicator:**
   - Real-time RMS volume meter with a flashing **CLIP** alarm to alert audio technicians if mixer output is overdriving / distorting.

5. **🎧 Pre-Broadcast Sound Check / Test Input:**
   - Test audio levels, adjust gain, and monitor mixer feed before going live or burning API tokens.

---

## 🔌 Hardware Setup Guide (Mixer ➔ Laptop)

`
[ Podium Mic (XLR / Wireless) ]
            │
            ▼
[ Venue Audio Mixer / Soundboard ]
            │
            ├─► [ Main PA Speakers / Hall Audio ]
            │
            └─► [ AUX 1 / REC OUT / Matrix Out (Pre-Fader) ]
                        │
                        ▼ (6.35mm TRS or RCA to USB)
            [ USB Audio Interface / USB CODEC ]
                        │ (USB Digital Audio)
                        ▼
            [ Laptop Running LiveVoice Speaker UI ]
                        │
                        ▼ (16kHz PCM over WebSocket)
            [ Gemini Multimodal Live API (English ➔ Hindi) ]
                        │
                        ▼ (24kHz Hindi PCM Audio + Subtitles)
            [ LiveVoice Relay Server ]
                        │
            ┌───────────┴───────────┐
            ▼                       ▼
      [ Listener 1 ]          [ Listener 200+ ]
     (Mobile / Browser)      (Mobile / Browser)
`

### 💡 Pro Sound Engineer Best Practices:
* **Use Pre-Fader Aux Send:** Configure the mixer Aux Send as *Pre-Fader* so adjustments to the house PA speaker volume do NOT affect the AI translation audio level.
* **Target Levels:** Adjust the mixer Aux master knob and the app gain slider until speech peaks comfortably in the green/yellow zone (-12 dB to -6 dB) on the VU meter. Avoid the red CLIP zone.
* **Ground Loop Prevention:** If using an analog connection that introduces 50Hz/60Hz electrical hum, use a balanced TRS cable, a passive DI box with Ground Lift, or a USB audio interface.

---

## 🚀 Quick Start Guide

### 1. Run the Relay Server (Node.js)
`ash
cd livevoice-gemini-prototype
npm install ws
npm start
`
*(Or set GEMINI_API_KEY=your_key in a .env file)*

### 2. Open Speaker Console
1. Open http://localhost:8080 in Chrome / Edge.
2. Select your **Audio Input Device** (e.g. USB Audio CODEC).
3. Set **Audio Source Mode** to 🎛️ Sound Mixer (Clean Line-In).
4. Click **Test Input (Sound Check)** to verify audio levels on the VU meter.
5. Click **Start Live** to begin real-time Hindi translation relay.

### 3. Share with Listeners
* Audience members connect to: http://localhost:8080/listener (or your LAN/domain IP).
* They receive instant live Hindi voice audio with synchronized subtitles on their phones or laptops.
