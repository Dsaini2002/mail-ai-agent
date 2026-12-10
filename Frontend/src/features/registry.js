// Every feature has its own folder and one page.
// To add a feature: create src/features/<name>/<Name>Page.jsx and add it here.
// nav: true = shown in the top menu. Every feature with a description is listed on the "All features" page.
import VoiceAssistantPage from "./voice-assistant/VoiceAssistantPage.jsx";
import BriefingPage from "./briefing/BriefingPage.jsx";
import CalendarPage from "./calendar/CalendarPage.jsx";
import ComposePage from "./compose/ComposePage.jsx";
import ReplyPage from "./reply/ReplyPage.jsx";
import SummariesPage from "./summaries/SummariesPage.jsx";
import AlertsPage from "./alerts/AlertsPage.jsx";
import CleanInboxPage from "./clean-inbox/CleanInboxPage.jsx";
import SmartMemoryPage from "./smart-memory/SmartMemoryPage.jsx";
import FollowUpsPage from "./follow-ups/FollowUpsPage.jsx";
import AttachmentsPage from "./attachments/AttachmentsPage.jsx";
import SafetyPage from "./safety/SafetyPage.jsx";
import PrivacyPage from "./privacy/PrivacyPage.jsx";
import SettingsPage from "./settings/SettingsPage.jsx";
import SoundAnalyzerPage from "./sound-analyzer/SoundAnalyzerPage.jsx";
import AlertWatcher from "./alerts/AlertWatcher.jsx";
import ReminderWatcher from "./calendar/ReminderWatcher.jsx";
// (Inbox and Mail Lists pages are kept in their folders but hidden from the website for now.)

export const features = [
  { path: "/features/voice-assistant", name: "Talk to Pip", nav: true, icon: "🤖", Page: VoiceAssistantPage,
    description: "Ask for anything by voice. Pip remembers the conversation and uses every feature below.", say: "Show interview emails… only this week… open the second one" },
  { path: "/features/briefing", name: "Briefing", nav: true, icon: "☀️", Page: BriefingPage,
    description: "One tap and Pip tells you what's new and what's important today.", say: "What's new in my inbox?" },
  { path: "/features/calendar", name: "Calendar", nav: true, icon: "📅", Page: CalendarPage,
    description: "Tell Pip what to remember and when. On that date Pip reminds you, and an email can be ready to send.", say: "Remind me to send the rent message on 10 December" },
  { path: "/features/compose", name: "Compose", nav: true, icon: "✍️", Page: ComposePage,
    description: "Say what the email is about. Gemini writes the subject and message, and you send it.", say: "Write a mail to my manager about 3 days vacation" },
  { path: "/features/reply", name: "Reply by voice", icon: "🗣️", Page: ReplyPage,
    description: "Say what you want to reply. Gemini writes a polished email, and you send it.", say: "Reply that Monday 11 works for me" },
  { path: "/features/summaries", name: "Smart summaries", icon: "✨", Page: SummariesPage,
    description: "Long email or 20-message thread? Get the point in 2–3 lines.", say: "Summarize this thread" },
  { path: "/features/alerts", name: "Important alerts", icon: "📬", Page: AlertsPage,
    description: "Pip tells you right away about emails that matter. Newsletters wait." },
  { path: "/features/clean-inbox", name: "Clean my inbox", icon: "🧹", Page: CleanInboxPage,
    description: "Find newsletters you never open. Unsubscribe or archive them in one tap.", say: "Pip, clean my inbox" },
  { path: "/features/smart-memory", name: "Pip learns", icon: "🧠", Page: SmartMemoryPage,
    description: "Pip notices senders you ignore and offers to hide them for you." },
  { path: "/features/follow-ups", name: "Follow-ups", icon: "⏳", Page: FollowUpsPage,
    description: "Emails nobody replied to. Pip drafts a polite follow-up.", say: "Who hasn't replied to me?" },
  { path: "/features/attachments", name: "Attachment finder", icon: "📎", Page: AttachmentsPage,
    description: "Find any file by describing it in your own words.", say: "Find the PDF my landlord sent last month" },
  { path: "/features/safety", name: "Scam check", icon: "🛡️", Page: SafetyPage,
    description: "Gemini flags fake bank alerts, prize scams and phishing with a red warning.", say: "Any scam emails?" },
  { path: "/features/settings", name: "Settings", nav: true, icon: "⚙️", Page: SettingsPage,
    description: "Change your Gemini, ElevenLabs and Google keys, pick Pip's voice, and test it." },
  { path: "/features/privacy", name: "Privacy mode", icon: "🔒", Page: PrivacyPage,
    description: "Pip never reads OTPs, passwords or bank details out loud." },
  { path: "/features/sound-analyzer", name: "Sound Analyzer", icon: "🎛️", Page: SoundAnalyzerPage,
    description: "Pip comes alive when you speak, and ignores background noise." },
];

// Background helpers that run on every page (alerts + reminders)
export const watchers = [AlertWatcher, ReminderWatcher];
