<div align="center">

# 🟣 AI Mail Agent

### Talk to your inbox. Meet **Pip**, the voice-first Gmail assistant.

![JavaScript](https://img.shields.io/badge/JavaScript-only-f7df1e?logo=javascript&logoColor=black)
![React](https://img.shields.io/badge/React-Vite-61dafb?logo=react&logoColor=black)
![Node](https://img.shields.io/badge/Node.js-Express-339933?logo=nodedotjs&logoColor=white)
![Gemini](https://img.shields.io/badge/AI-Google%20Gemini-8e75ff)
![Voice](https://img.shields.io/badge/Voice-Gemini%20%7C%20Groq%20%7C%20ElevenLabs-b98cff)
![Language](https://img.shields.io/badge/Language-English-informational)

</div>

AI Mail Agent is a multi-user web app where each person signs in with their own Google account and talks to **Pip**, a purple dot-sphere orb that reads, summarizes, writes, replies to and organizes their Gmail. Gemini does the thinking and listening. Pip's voice is your choice of Gemini, Groq or ElevenLabs.

> **Only JavaScript.** React (Vite) + advanced CSS on the frontend, Node.js (Express) on the backend. **English only** for replies, emails and speech.

---

## Table of contents

1. [Highlights](#highlights)
2. [Features](#features)
3. [Things you can say to Pip](#things-you-can-say-to-pip)
4. [Architecture](#architecture)
5. [Quick start](#quick-start)
6. [Google Cloud setup](#google-cloud-setup)
7. [Pip's voice (text to voice)](#pips-voice-text-to-voice)
8. [Settings page](#settings-page)
9. [Configuration reference](#configuration-reference)
10. [API reference](#api-reference)
11. [Project structure](#project-structure)
12. [Security and privacy](#security-and-privacy)
13. [Deploying to production](#deploying-to-production)
14. [Troubleshooting](#troubleshooting)
15. [Roadmap](#roadmap)

---

## Highlights

- 🎙️ **Voice-first.** Live speech-to-text through a WebSocket, spoken replies, and a purple dot-sphere orb that reacts to your voice.
- 🧠 **Gemini brain.** Understands what you mean, remembers the conversation, writes emails, spots scams.
- 🔊 **Pick your voice.** Gemini, Groq (Orpheus) or ElevenLabs, each with its own key and voice. Add a new provider with one file.
- ⚡ **Fast.** The reply is split so the first sentence is ready in about a second, and text appears the moment Pip starts speaking.
- 🛡️ **Safe by design.** Pip **never sends an email on his own**. You must say "send" and confirm, or tap Send.
- 👥 **Multi-user.** Every user connects their own Gmail. Memory is stored per user.
- 🧩 **Modular.** Every feature has its own folder in backend and frontend.

## Features

| Feature | What Pip does |
|---|---|
| **Talk to Pip** | Ask for anything by voice. Pip remembers the conversation and uses every feature below. |
| **Briefing** | Tells you what is new and what matters today. Spoken once per visit, then shown quietly. |
| **Compose** | You say what the email is about. Gemini writes the subject and message. You edit and send. |
| **Reply** | You say what you want to reply. Gemini writes a polished email. |
| **Summaries** | A long email or 20-message thread in 2-3 lines. |
| **Alerts** | Tells you right away about important emails. Newsletters wait. |
| **Clean inbox** | Finds newsletters you never open. Unsubscribe or archive in one tap. |
| **Smart memory** | Notices senders you ignore and offers to hide them. Say "remember..." to save your own rule. |
| **Follow-ups** | Emails nobody replied to, with a polite follow-up draft. |
| **Attachments** | Find any file by describing it in your own words. |
| **Calendar** | Remembers what and when. On that date Pip reminds you, and an email can be ready to send. |
| **Safety** | Gemini flags phishing, fake bank alerts and prize scams with a red warning. |
| **Privacy** | Pip never reads OTPs, passwords or bank details out loud. |
| **Settings** | Change keys, choose and test Pip's voice. |

## Things you can say to Pip

```text
"What's new in my inbox?"
"Read my important emails."
"Summarize the email from Dinesh."
"Write an email to dinesh at gmail dot com about tomorrow's meeting."
"Make it shorter."  ->  "Send."  ->  "Yes."
"Reply to this and say I'll be there at 5."
"Remember to hide Promotions emails."
"Forget that rule."
"Find the PDF invoice from last month."
"Which emails need a follow-up?"
"Remind me on Friday to send the report."
```

## Architecture

```mermaid
flowchart LR
  U[Browser: React + Pip orb] -- mic audio, WebSocket --> STT[Gemini live speech-to-text]
  U -- text command --> API[Express API]
  API --> VA[voice-assistant: intent + memory]
  VA --> G[Gemini text model]
  VA --> F[Feature modules: compose, reply, summaries, alerts...]
  F --> GM[Gmail API, per-user OAuth]
  API --> V[voices/ registry]
  V --> E[ElevenLabs]
  V --> Q[Groq Orpheus]
  V --> GV[Gemini voice, backup]
  V -- audio --> U
```

How a spoken command flows:

1. Your speech is transcribed by Gemini (live, over WebSocket).
2. The voice-assistant works out your intent and calls the right feature.
3. Gemini writes the reply. The reply is split into pieces and the voice provider starts making audio straight away.
4. The browser plays the first piece as soon as it arrives. The text and cards appear at that moment.

## Quick start

**Requirements:** Node.js 18+ and a Google account.

```bash
# 1. Backend
cd Backend
npm install
npm run dev            # http://localhost:3000

# 2. Frontend (new terminal)
cd Frontend
npm install
npm run build
npm run dev            # open http://localhost:5173
```

On first run, a **setup page** asks for:

1. Google Client ID and Secret (see the next section)
2. Gemini API key from [Google AI Studio](https://aistudio.google.com/apikey)
3. Optionally, a voice key (ElevenLabs). You can skip it and add voices later in Settings.

Keys are checked, then saved on your server in `Backend/config.json`. They are never sent back to the browser in full.

## Google Cloud setup

1. Open the [Google Cloud Console](https://console.cloud.google.com/) and create a project.
2. Enable the **Gmail API**.
3. Configure the **OAuth consent screen** (External). Add yourself and friends as **test users**.
4. Create **OAuth client ID** credentials of type **Web application**.
5. Add this **Authorized redirect URI**: `http://localhost:3000/auth/google/callback`
6. Paste the Client ID and Client Secret into the setup page.

> Never paste secrets in chat or commit them. If one leaks, create a new secret in Google Cloud and replace it in Settings.

## Pip's voice (text to voice)

Choose who speaks in **Settings → Pip's voice**. Each provider is one file in `Backend/src/voices/` and has its own key and voice.

| Provider | File | Key | Notes |
|---|---|---|---|
| **ElevenLabs** | `elevenLabsVoice.js` | its own key + voice ID | Most natural. Model `eleven_flash_v2_5` is made for fast conversation. |
| **Groq (Orpheus)** | `groqVoice.js` | its own key | Fast, free tier. Voices: hannah, autumn, diana, austin, daniel, troy. Accept the terms once in the Groq Playground. Long text is split at 200 characters. |
| **Gemini** | `geminiVoice.js` | your Gemini key | No extra key. Small free daily limit. |

How it behaves:

- Keys and choices live in `Backend/voice-settings.json`, separate from `config.json`, and are never committed.
- If the chosen voice fails (limit or bad key), **Gemini's voice is the backup** so Pip is never silent. A provider that hit its limit rests for a couple of minutes. Set `TTS_FALLBACK=off` to turn the backup off.
- Changing the provider, key or voice takes effect immediately with no restart.

### Add your own voice provider

1. Copy `Backend/src/voices/groqVoice.js` to a new file, for example `openaiVoice.js`.
2. Change the code inside. It exports `id`, `name`, `description`, `needsKey`, `voices`, `check(key)`, `ready()` and `speak(text, { key, voice })`.
3. Add it to the `PROVIDERS` list in `Backend/src/voices/index.js`.

It now appears in Settings with its own key box, voice picker and Test button. No frontend change is needed.

## Settings page

- Change the **Gemini key** and **Google client ID / secret**. Keys are validated before saving.
- Choose Pip's voice, save each provider's key, pick its voice, and press **Test voice**.
- Settings can only be **changed from the computer that runs the server**. From elsewhere you can see what is set, but not change it.

## Configuration reference

Most settings can be entered in the app. For advanced use, copy `Backend/.env.example` to `Backend/.env`. Values saved in the app win over `.env`.

| Variable | Purpose | Default |
|---|---|---|
| `PORT` | Backend port | `3000` |
| `FRONTEND_URL` | Where the React app runs | `http://localhost:5173` |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | Google sign-in | set in app |
| `GOOGLE_REDIRECT_URI` | OAuth callback | `http://localhost:3000/auth/google/callback` |
| `GEMINI_API_KEY` | Gemini key | set in app |
| `GEMINI_TEXT_MODEL` | Text model | `gemini-3.5-flash-lite` |
| `GEMINI_LIVE_STT_MODEL` | Live speech-to-text | `gemini-3.5-transcribe-live` |
| `GEMINI_TTS_MODEL` / `GEMINI_TTS_VOICE` | Gemini voice | `gemini-3.8-flash-tts` / `Kore` |
| `ELEVENLABS_API_KEY` / `ELEVENLABS_VOICE_ID` / `ELEVENLABS_MODEL` | ElevenLabs starting values | none |
| `GROQ_API_KEY` | Groq starting value | none |
| `TTS_FALLBACK` | Set to `off` to disable the Gemini backup voice | on |

If Gemini is busy, Pip retries once and then tries backup models (`gemini-2.5-flash-lite`, `gemini-2.5-flash`), and shows a friendly message if all are busy.

## API reference

**Auth and Gmail**

| Method | Route | What it does |
|---|---|---|
| GET | `/auth/google` | Sign in with Google |
| GET | `/auth/me` | Current user |
| POST | `/auth/logout` | Sign out |
| GET | `/api/gmail/messages?q=&max=` | List emails (Gmail search syntax) |
| GET | `/api/gmail/messages/:id` | Read one email |
| POST | `/api/gmail/send` | Send email `{ to, subject, body }` |

**Voice**

| Method | Route | What it does |
|---|---|---|
| POST | `/api/voice/stt` | Audio (field `audio`) → `{ text }` |
| POST | `/api/voice/tts` | `{ text }` → audio from the selected voice |
| WS | `/api/voice/live` | Live speech-to-text |
| GET | `/api/voice-settings` | Providers, selected one, key hints |
| PUT | `/api/voice-settings/select` | Choose the voice `{ provider }` |
| PUT / DELETE | `/api/voice-settings/:id/key` | Save / remove a provider's key |
| PUT | `/api/voice-settings/:id/voice` | Choose a provider's voice |
| POST | `/api/voice-settings/:id/test` | Play a test sentence |

**Setup, keys, features**

| Method | Route | What it does |
|---|---|---|
| GET / POST | `/api/setup/status`, `/api/setup` | First-run setup |
| GET / PUT / DELETE | `/api/keys[/:name]` | Gemini and Google keys |
| POST | `/api/features/voice-assistant/command` | Talk to Pip |
| * | `/api/features/<name>/...` | Each feature's own routes |
| * | `/api/memory/...` | Per-user memory rules |

## Project structure

```text
Backend/
  src/
    server.js                 app, sessions, routes
    config.js                 keys: config.json > .env
    features/<name>/          one folder per feature (routes + logic)
      voice-assistant/        intent, search, conversation
      compose/ reply/ summaries/ alerts/ unsubscribe/
      smart-memory/ follow-ups/ attachments/ safety/
      privacy/ calendar/ briefing/ inbox/ mail-lists/
    voices/                   one file per voice provider + registry
    services/                 gemini, tts cache, speech text, key checks
    routes/                   setup, keys, voice, voice-settings
  data/                       per-user JSON memory (not committed)
  config.json                 saved keys (not committed)
  voice-settings.json         voice choice + voice keys (not committed)

Frontend/
  src/
    features/<name>/          one folder per page (+ its own css)
    features/registry.js      list of features shown in the app
    features/voice-orb/       the purple dot-sphere orb
    features/mail-deck/       horizontal card stack
    components/               shared UI
```

## Security and privacy

- **Pip never sends email by himself.** The code checks your exact words ("send", then "yes") or the Send button.
- API keys stay on the server. The browser only sees a short hint like `••••ab12`.
- Keys can be changed only from the server's own computer (localhost).
- `Backend/config.json`, `Backend/voice-settings.json`, `.env` and `Backend/data/` are in `.gitignore`. Check `git status` before every push.
- Pip never speaks OTPs, passwords or bank details.
- Gmail access uses each user's own OAuth consent. Users can revoke it any time in their Google account.

## Deploying to production

- `gmail.modify` is a **restricted** Gmail scope. In testing mode only your test users (up to 100) can sign in. To open it to everyone, Google requires **app verification and a security assessment**.
- Sessions are stored in files. Move them to a database or Redis before a large launch.
- Serve over HTTPS and set `NODE_ENV=production`.
- Build and run:

```bash
cd Frontend && npm run build
cd ../Backend && NODE_ENV=production npm start   # serves the built site
```

- Update the Google redirect URI to your real domain.

## Troubleshooting

| Problem | Fix |
|---|---|
| `EADDRINUSE :3000` | An old backend is still running. Stop it with Ctrl+C, or end the process using port 3000. |
| `invalid_client` on Google sign-in | The client secret is wrong. Create a new secret in Google Cloud and replace it in Settings. |
| Gemini says "high demand" (503) | Wait a moment. Pip retries and uses backup models automatically. |
| Pip is silent | Open Settings → Pip's voice and press **Test voice**. Check the key and limits. |
| Groq voice fails | Accept the Orpheus terms once in the Groq Playground. |
| ElevenLabs voice not available | Use a voice from your own account (free plans can't use library voices through the API). |
| Git push rejected | `git pull --rebase origin main`, then `git push origin main`. |

---

<div align="center">

Built with React, Express and Gemini. Made for people who would rather talk to their inbox than scroll it.

</div>
