import { Router } from "express";
import inbox from "./inbox/routes.js";
import mailLists from "./mail-lists/routes.js";
import voiceAssistant from "./voice-assistant/routes.js";
import briefing from "./briefing/routes.js";
import reply from "./reply/routes.js";
import summaries from "./summaries/routes.js";
import alerts from "./alerts/routes.js";
import unsubscribe from "./unsubscribe/routes.js";
import smartMemory from "./smart-memory/routes.js";
import followUps from "./follow-ups/routes.js";
import attachments from "./attachments/routes.js";
import safety from "./safety/routes.js";
import privacy from "./privacy/routes.js";
import calendar from "./calendar/routes.js";
import compose from "./compose/routes.js";

// Every feature lives in its own folder and is added here.
// Add a new feature: import its routes.js and add router.use("/<feature-name>", ...)
const router = Router();
router.use("/inbox", inbox);
router.use("/mail-lists", mailLists);
router.use("/voice-assistant", voiceAssistant);
router.use("/briefing", briefing);
router.use("/reply", reply);
router.use("/summaries", summaries);
router.use("/alerts", alerts);
router.use("/unsubscribe", unsubscribe);
router.use("/smart-memory", smartMemory);
router.use("/follow-ups", followUps);
router.use("/attachments", attachments);
router.use("/safety", safety);
router.use("/privacy", privacy);
router.use("/calendar", calendar);
router.use("/compose", compose);

export default router;
