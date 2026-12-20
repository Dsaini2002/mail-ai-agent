// Actions about lasting rules: remember, forget_memory (stored in Backend/data/memory/<email>.json)
import { addMemory, loadMemory, deleteMemory } from "../../../memory/memoryStore.js";
import { parseMemory } from "../../../memory/memoryParser.js";

export const memoryActions = {
  async remember(plan, { text, user }) {
    const said = plan.instruction || text;
    const rule = await parseMemory(said);
    addMemory(user.email, { text: said, ...rule });
    const out = { memorySaved: rule.summary };
    if (rule.type === "hide_category") out.hideCategory = rule.value; // the page removes those cards right away
    out.reply =
      rule.type === "hide_category"
        ? `Got it. I'll hide ${rule.value} emails from now on. You can change this on the Memory page.`
        : rule.type === "hide_sender"
          ? `Got it. I won't show emails from ${rule.value} anymore.`
          : `Got it, I'll remember that: ${rule.summary}`;
    return out;
  },

  async forget_memory(plan, { text, user }) {
    const { memories } = loadMemory(user.email);
    const words = (plan.instruction || text).toLowerCase().split(/\W+/).filter((w) => w.length > 3);
    const match = memories.find((m) => words.some((w) => `${m.value} ${m.summary} ${m.text}`.toLowerCase().includes(w.replace(/s$/, ""))));
    if (!match) return { reply: "I couldn't find that in my memory. You can see everything I remember on the Memory page." };
    deleteMemory(user.email, match.id);
    return { reply: `Okay, I forgot: ${match.summary}` };
  },
};