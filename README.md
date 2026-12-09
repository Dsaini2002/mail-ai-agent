<div align="center">

# ✦ AI Mail Agent

### Talk to your inbox.

**Pip** is a voice-first Gmail assistant. Say what you need, and it finds, summarizes, writes, replies, reminds and protects, all hands-free.

<br/>

![React](https://img.shields.io/badge/React-19-61dafb?style=for-the-badge&logo=react&logoColor=black)
![Vite](https://img.shields.io/badge/Vite-6-646cff?style=for-the-badge&logo=vite&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-20+-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)
![Express](https://img.shields.io/badge/Express-4-000000?style=for-the-badge&logo=express&logoColor=white)
![Gemini](https://img.shields.io/badge/Google-Gemini-8e75ff?style=for-the-badge&logo=googlegemini&logoColor=white)
![Groq](https://img.shields.io/badge/Groq-Orpheus_TTS-f55036?style=for-the-badge)
![Gmail API](https://img.shields.io/badge/Gmail-API-ea4335?style=for-the-badge&logo=gmail&logoColor=white)

[Features](#-features) · [How it works](#-how-it-works) · [Quick start](#-quick-start) · [Architecture](#-architecture) · [Safety](#-safety-first) · [Roadmap](#-roadmap)

</div>

<br/>

<p align="center">
  <img src="docs/screenshots/talk.png" alt="Talk to Pip: the purple voice orb" width="10%"/>
</p>

---

## ✦ Why this exists

Email is slow: open, scroll, read, type, send. Pip turns it into a conversation.

> *"What's new in my inbox?"* → Pip reads out the important ones.
> *"Show me my interview emails."* → A stack of cards slides in.
> *"Write a mail to my manager about 3 days vacation from next Monday."* → A full email with subject and real dates is ready to review.
> *"Remember, don't show me promotional mails."* → Saved to memory, applied everywhere.

It listens by itself, answers out loud, and **never sends anything without your explicit confirmation**.

---

## ✦ Features

| | Feature | What it does |
|---|---|---|
| 🎙️ | **Hands-free voice chat** | Always-on listening that only streams when you speak. No push-to-talk. |
| 🔮 | **Living voice orb** | A 3D sphere of purple dots that ripples, swirls and pulses with your voice and Pip's. |
| 🃏 | **Card stack** | Results appear as a horizontal stack of cards. Swipe, use arrow keys, or just say "open the second one". |
| ☀️ | **Welcome briefing** | On launch, Pip tells you which emails matter, once per visit. |
| ✍️ | **Compose** | Describe an email, and Gemini writes the subject and message with tone options and quick rewrites. |
| ↩️ | **Reply by voice** | Say what you want to reply, and Gemini writes it in the same thread. |
| ✨ | **Smart summaries** | One email or a 20-message thread in two or three sentences. |
| 📅 | **Calendar & reminders** | "Remind me on 10 December…" Pip alerts you on the day, with an email ready to send. |
| 📬 | **Important alerts** | New mail is checked every 2 minutes, and only what matters interrupts you. |
| 🧹 | **Clean my inbox** | Finds newsletters you never open, with one-click unsubscribe or archive. |
| 🧠 | **Memory** | Lasting rules saved as JSON per user, like "hide promotions" or "hide emails from Swiggy". |
| ⏳ | **Follow-ups** | Sent emails nobody answered, with a drafted nudge. |
| 📎 | **Attachment finder** | "The PDF my landlord sent last month." |
| 🛡️ | **Scam check** | Gemini flags phishing and fake bank alerts. |
| 🔒 | **Privacy mode** | OTPs, passwords and bank details are never read aloud. |
| 📖 | **Email reader** | A slide-in reader with a dark-email mode, summarize, reply and read-aloud. |

<details>
<summary><b>See the screens</b></summary>
<br/>

| Card stack | Email reader |
|---|---|
<img src="./docs/screenshots/cards.png" alt="Horizontal card stack" width="48%">
<img src="./docs/screenshots/reader.png" alt="Email reader" width="48%">

| Compose |
|---|
| <img src="./docs/screenshots/compose.png" alt="Compose page" width="60%"> |

</details>

---

## ✦ How it works

```mermaid
flowchart LR
    A[🎤 Microphone] --> B[Local voice detector<br/>ignores silence and noise]
    B -->|only while you speak| C[Gemini Live<br/>speech to text]
    C --> D[Express backend]
    D --> E[Gemini<br/>understands the command]
    E --> F{Feature services}
    F --> G[Gmail API]
    F --> H[(Per-user JSON<br/>memory, reminders)]
    E --> I[Groq Orpheus<br/>text to speech]
    I --> J[🔊 Pip speaks]
```

1. **Listen.** A local detector learns your room's noise level and streams audio to Gemini Live only while a human voice is present, so silence and background noise never leave your computer.
2. **Understand.** The text and the conversation so far go to Gemini, which turns it into an action: search, open, summarize, reply, compose, remember, remind and more.
3. **Act.** The matching feature service talks to Gmail or to your saved data.
4. **Speak.** Groq turns the short reply into speech, and the orb moves with the audio. The full text always stays on screen.

### Which AI does what

| Job | Provider and model |
|---|---|
| Understanding commands, writing, summaries, sorting, scam check | **Gemini** `gemini-3.5-flash-lite` (with backups) |
| Live listening (speech to text) | **Gemini Live** `gemini-3.5-transcribe-live` |
| Pip's voice | **Groq** `canopylabs/orpheus-v1-english` |
| Backup voice | **Gemini** TTS models |

Pip speaks and writes in **English**. When Gemini is busy (503), the backend retries and switches to backup models automatically.

---

## ✦ Safety first

An assistant that touches your email has to be careful. These rules are enforced **in code**, not left to the AI:

- 🚫 **Voice can never send by itself.** You must say *"send"*, then confirm with *"yes"*, or tap the **Send** button. Anything else cancels.
- 🧾 **No invented addresses.** Placeholders like `name@example.com` are thrown away, and Pip asks for the real one. You can say *"dinesh at gmail dot com"*.
- 🔒 **Sensitive mail stays silent.** Privacy mode (on by default) never reads OTPs, passwords or bank details aloud.
- 🧱 **Emails open in a sandboxed frame,** so scripts inside an email can't run.
- 🗝️ **Keys stay on the server.** The Gemini and Groq keys never reach the browser.

---

## ✦ Quick start

**You need:** Node.js 20+, a Google account, and Chrome (best microphone support).

```bash
git clone https://github.com/Dsaini2002/mail-ai-agent.git
cd mail-ai-agent

# Terminal 1: backend  (http://localhost:3000)
cd Backend
npm install
npm run dev

# Terminal 2: frontend (http://localhost:5173)
cd Frontend
npm install
npm run dev
```

Open **http://localhost:5173**. On the first run, a **setup page** asks for your keys and saves them to `Backend/config.json`, so no manual `.env` editing is needed.

### Get your keys

<details>
<summary><b>1. Gemini API key</b> (required)</summary>

Create one at [Google AI Studio](https://aistudio.google.com/apikey).
</details>

<details>
<summary><b>2. Google sign-in for Gmail</b> (required)</summary>

1. Go to the [Google Cloud Console](https://console.cloud.google.com), create a project and enable the **Gmail API**.
2. Open the **OAuth consent screen**, choose **External**, and add your Gmail as a **Test user**.
3. Go to Credentials → Create credentials → **OAuth client ID** → **Web application**.
4. Add this redirect URI: `http://localhost:3000/auth/google/callback`
5. Copy the **Client ID** and **Client Secret** into the setup page.
</details>

<details>
<summary><b>3. Groq API key</b> (optional, for Pip's voice)</summary>

1. Create a key at [console.groq.com/keys](https://console.groq.com/keys). It starts with `gsk_`.
2. Open the Groq Playground, choose **Orpheus English**, and accept its terms once.

Skip this and Pip uses Gemini's voice instead, which has a small free daily limit.
</details>

Then click **Sign in with Google**, allow the microphone, and click the page once so your browser lets Pip speak.

---

## ✦ Configuration

All variables are optional. Put them in `Backend/.env`.

| Variable | Purpose | Default |
|---|---|---|
| `PORT` | Backend port | `3000` |
| `FRONTEND_URL` | Redirect after sign-in | `http://localhost:5173` |
| `GOOGLE_REDIRECT_URI` | OAuth redirect | `http://localhost:3000/auth/google/callback` |
| `GEMINI_TEXT_MODELS` | Comma list of text models, in order | built in |
| `GEMINI_LIVE_STT_MODEL` | Live listening model | `gemini-3.5-transcribe-live` |
| `GROQ_API_KEY` | Groq key (or use the setup page) | none |
| `GROQ_TTS_VOICE` | `hannah` `autumn` `diana` `austin` `daniel` `troy` | `hannah` |
| `TTS_FALLBACK` | Set to `off` to stop using Gemini's voice as a backup | on |

---

## ✦ Architecture

```
mail-ai-agent/
├── Backend/
│   └── src/
│       ├── server.js · config.js
│       ├── routes/            auth · gmail · voice · setup
│       ├── services/          google · gemini · groqTts · tts · gmailThreads · liveTranscribe
│       ├── shared/            userStore · senderStats · fileSessionStore
│       ├── memory/            per-user rules (JSON)
│       └── features/          one folder per feature: service.js + routes.js
│           voice-assistant · briefing · compose · reply · summaries · alerts
│           unsubscribe · smart-memory · follow-ups · attachments · safety
│           privacy · calendar · inbox · mail-lists
└── Frontend/
    └── src/
        ├── theme.css · App.jsx · Setup.jsx
        ├── components/        Nav · Toasts · MicButton
        └── features/          one folder per feature: Page.jsx + api.js + CSS
            voice-assistant · voice-orb · mail-deck · email-reader · compose
            briefing · calendar · reply · summaries · alerts · clean-inbox
            smart-memory · follow-ups · attachments · safety · privacy · hub
```

**Adding a feature takes two small steps:**

1. **Backend:** create `Backend/src/features/<name>/service.js` and `routes.js`, then add one line to `features/index.js`.
2. **Frontend:** create `Frontend/src/features/<name>/<Name>Page.jsx`, then add one entry to `features/registry.js`. `nav: true` puts it in the menu.

**Data** is stored as plain JSON, one file per user per collection, in `Backend/data/` (memory, calendar, settings, sessions). This is simple to run locally and easy to swap for a database.

---

## ✦ Troubleshooting

| Problem | Fix |
|---|---|
| `Failed to resolve import …` | Run `npm install` in that folder |
| Page waits for the backend | Start it with `npm run dev` in `Backend` |
| `Not signed in` | Click **Sign in with Google** again |
| Microphone blocked | Click the lock icon in the address bar, set Microphone to Allow, then refresh |
| Pip is silent | Click the page once, then **Hear again**. Read the red message under Pip |
| `429` quota exceeded | The free daily limit is used up. Wait for the reset, or turn on billing |
| `503` high demand | Gemini was busy. Say it again, since Pip retries automatically |
| Reminders didn't pop up | They fire only while the site is open. Missed ones show on your next visit |

---

## ✦ Roadmap

- [ ] Database (PostgreSQL) and Redis in place of JSON files
- [ ] Server-side reminders and push notifications, so they work while the site is closed
- [ ] Google OAuth verification and CASA security assessment for the `gmail.modify` scope
- [ ] Per-user usage limits, privacy policy and terms
- [ ] More languages, since Pip is English only today
- [ ] Automated tests and CI
- [ ] Mobile layout polish and installable PWA

---

## ✦ Project status and honesty notes

- This is an **early-stage project**. Features were tested against **simulated Gmail, Gemini and Groq servers** and in a test browser with a fake microphone. Always try new features with your own account first.
- Gmail's `gmail.modify` is a **restricted scope**. Until Google verifies the app, only the test users you add (up to 100) can sign in.
- Free AI plans have small daily limits. For real use, turn on billing.

---

## ✦ Security

- **Never commit** `Backend/config.json`, `.env` or `Backend/data/`. They hold your keys and users' data. The included `.gitignore` excludes them, so run `git status` before every commit.
- Found a vulnerability? Please open a private security advisory on GitHub instead of a public issue.

---

## ✦ Contributing

Contributions are welcome.

1. Fork the repo and create a branch: `git checkout -b feature/my-idea`
2. Keep each feature in its own folder, following the structure above.
3. Test with your own account, and make sure nothing sends email without confirmation.
4. Commit and open a pull request describing what changed and why.

---

## ✦ License

Choose a license (for example MIT) and add a `LICENSE` file, then update this line.

---

<div align="center">

**Built by [Dinesh Saini](https://github.com/Dsaini2002)**

If Pip made your inbox lighter, give the repo a ⭐

</div>
