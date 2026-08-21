/**
 * LiveVoice Relay Server (Node.js)
 *
 * Architecture:
 *   Speaker (mic) → Relay Server → Gemini Live API
 *                         ↓
 *                   200 Listeners (Hindi audio + subtitles)
 *
 * Usage:
 *   1. npm install ws
 *   2. node server.js
 *   3. Speaker opens http://localhost:8080
 *   4. Listeners open http://localhost:8080/listener
 */

const WebSocket = require('ws');
const http = require('http');
const fs = require('fs');
const path = require('path');

// Load .env file if present
const envPath = path.join(__dirname, '.env');
if (fs.existsSync(envPath)) {
  const lines = fs.readFileSync(envPath, 'utf8').split('\n');
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx > 0) {
      const key = trimmed.slice(0, eqIdx).trim();
      const val = trimmed.slice(eqIdx + 1).trim();
      if (!process.env[key]) process.env[key] = val;
    }
  }
}

const PORT = process.env.PORT || 8080;
const GEMINI_API_KEY = process.env.GEMINI_API_KEY || '';
const GEMINI_MODEL = process.env.GEMINI_MODEL || 'models/gemini-2.0-flash-realtime-exp';

const MIME_TYPES = {
  '.html': 'text/html',
  '.js': 'application/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.png': 'image/png',
  '.ico': 'image/x-icon'
};

const server = http.createServer((req, res) => {
  let filePath;
  if (req.url === '/' || req.url === '/index.html') {
    filePath = path.join(__dirname, 'index.html');
  } else if (req.url === '/listener' || req.url === '/listener.html') {
    filePath = path.join(__dirname, 'listener.html');
  } else {
    filePath = path.join(__dirname, req.url);
  }

  const ext = path.extname(filePath);
  const contentType = MIME_TYPES[ext] || 'application/octet-stream';

  fs.readFile(filePath, (err, data) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      res.end('Not found');
      return;
    }
    res.writeHead(200, { 'Content-Type': contentType });
    res.end(data);
  });
});

const wss = new WebSocket.Server({ server });

// Single room state
const state = {
  speakerWs: null,
  geminiWs: null,
  listeners: new Set(),
  voice: 'Kore'
};

function broadcastListenerCount() {
  const count = state.listeners.size;
  const msg = JSON.stringify({ listenerCount: count });
  for (const ws of state.listeners) {
    if (ws.readyState === WebSocket.OPEN) ws.send(msg);
  }
  if (state.speakerWs && state.speakerWs.readyState === WebSocket.OPEN) {
    state.speakerWs.send(JSON.stringify({ listenerCount: count }));
  }
}

function getApiKey(clientKey) {
  if (clientKey && clientKey.trim()) return clientKey.trim();
  if (process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim()) return process.env.GEMINI_API_KEY.trim();
  // Try reading from .env file if present
  try {
    const envPath = path.join(__dirname, '.env');
    if (fs.existsSync(envPath)) {
      const content = fs.readFileSync(envPath, 'utf8');
      const match = content.match(/GEMINI_API_KEY\s*=\s*["']?([^"'\r\n]+)["']?/);
      if (match && match[1]) return match[1].trim();
    }
  } catch (e) {}
  return '';
}

function connectToGemini(voice, apiKey, clientModel) {
  if (state.geminiWs) {
    try { state.geminiWs.close(); } catch (e) {}
  }

  const key = getApiKey(apiKey);
  if (!key) {
    console.error('[Error] GEMINI_API_KEY not found. Set it in .env or provide it in the web interface.');
    if (state.speakerWs && state.speakerWs.readyState === WebSocket.OPEN) {
      state.speakerWs.send(JSON.stringify({ error: 'GEMINI_API_KEY not found. Please set GEMINI_API_KEY in .env or enter it in the browser UI.' }));
    }
    return;
  }

  const targetModel = clientModel || GEMINI_MODEL || 'models/gemini-2.0-flash-realtime-exp';
  console.log(`[Connecting to Gemini Live] Model: ${targetModel}`);

  const geminiUrl = `wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent?key=${key}`;
  const geminiWs = new WebSocket(geminiUrl);
  state.geminiWs = geminiWs;

  geminiWs.on('open', () => {
    console.log('[Gemini Live Connected]');
    const setupMsg = {
      setup: {
        model: targetModel,
        generationConfig: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: {
                voiceName: voice || 'Kore'
              }
            }
          }
        },
        systemInstruction: {
          parts: [{
            text: 'You are an ultra-fast real-time simultaneous conference interpreter translating spoken English into spoken Hindi.\n\nCRITICAL SPEED & LATENCY RULES:\n1. STREAM TRANSLATIONS IMMEDIATELY: Do NOT wait for full sentences, paragraphs, or long silences.\n2. TRANSLATE PHRASE-BY-PHRASE: Start speaking the Hindi translation as soon as each short phrase or clause (3-6 words) is spoken, or after even a brief pause (300-500ms).\n3. FAST CONTINUOUS PACING: Speak concisely and naturally in Hindi at a steady, brisk pace to keep up with the English speaker.\n4. ZERO CONVERSATION: Output ONLY the translated Hindi speech. Never answer questions, never say hello, never ask for clarification, never explain.\n5. CONTEXT PRESERVATION: Maintain smooth flow across short segments so the translated speech sounds coherent.'
          }]
        }
      }
    };
    geminiWs.send(JSON.stringify(setupMsg));
  });

  geminiWs.on('message', (data) => {
    const msgStr = data.toString();

    // Notify speaker that setup is complete
    if (msgStr.includes('"setupComplete"')) {
      console.log('[Gemini Setup Completed]');
      if (state.speakerWs && state.speakerWs.readyState === WebSocket.OPEN) {
        state.speakerWs.send(JSON.stringify({ type: 'gemini_ready' }));
      }
    }

    // Fan-out Gemini response to all listeners
    for (const listener of state.listeners) {
      if (listener.readyState === WebSocket.OPEN) {
        listener.send(msgStr);
      }
    }

    // Also send back to speaker (so they can hear playback)
    if (state.speakerWs && state.speakerWs.readyState === WebSocket.OPEN) {
      state.speakerWs.send(msgStr);
    }
  });

  geminiWs.on('error', (err) => {
    console.error('[Gemini Error]', err.message);
    if (state.speakerWs && state.speakerWs.readyState === WebSocket.OPEN) {
      state.speakerWs.send(JSON.stringify({ error: 'Gemini connection error: ' + err.message }));
    }
  });

  geminiWs.on('close', (code, reason) => {
    const reasonStr = reason ? reason.toString() : '';
    console.log('[Gemini Disconnected]', code, reasonStr);
    state.geminiWs = null;
    if (state.speakerWs && state.speakerWs.readyState === WebSocket.OPEN) {
      state.speakerWs.send(JSON.stringify({
        type: 'gemini_disconnected',
        code: code,
        reason: reasonStr
      }));
    }
  });
}

wss.on('connection', (ws, req) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  const role = url.searchParams.get('role');

  if (role === 'speaker') {
    console.log('[Speaker Connected]');
    state.speakerWs = ws;

    ws.on('message', (msg) => {
      let parsed;
      try {
        parsed = JSON.parse(msg.toString());
      } catch (e) {
        return;
      }

      // Speaker sends config to server
      if (parsed.type === 'start') {
        state.voice = parsed.voice || 'Kore';
        connectToGemini(state.voice, parsed.apiKey, parsed.model);
        return;
      }

      if (parsed.type === 'stop') {
        if (state.geminiWs) {
          try { state.geminiWs.close(); } catch (e) {}
          state.geminiWs = null;
        }
        return;
      }

      // Forward audio chunks from speaker to Gemini
      if (state.geminiWs && state.geminiWs.readyState === WebSocket.OPEN) {
        state.geminiWs.send(msg.toString());
      }
    });

    ws.on('close', () => {
      console.log('[Speaker Disconnected]');
      state.speakerWs = null;
      if (state.geminiWs) {
        try { state.geminiWs.close(); } catch (e) {}
        state.geminiWs = null;
      }
    });

  } else {
    // Listener
    console.log('[Listener Connected] Total:', state.listeners.size + 1);
    state.listeners.add(ws);

    ws.on('close', () => {
      state.listeners.delete(ws);
      console.log('[Listener Disconnected] Total:', state.listeners.size);
      broadcastListenerCount();
    });

    // Send current listener count
    ws.send(JSON.stringify({ listenerCount: state.listeners.size }));
    broadcastListenerCount();
  }
});

server.listen(PORT, '0.0.0.0', () => {
  console.log('');
  console.log('=================================');
  console.log('  LiveVoice Relay Server');
  console.log('=================================');
  console.log(`  Speaker:  http://localhost:${PORT}`);
  console.log(`  Listeners: http://localhost:${PORT}/listener`);
  console.log('=================================');
  console.log('');
});
