import { generateJson } from "../services/gemini.js";
import { CATEGORIES } from "../shared/categories.js";

const SCHEMA = {
  type: "object",
  properties: {
    type: { type: "string", enum: ["hide_category", "hide_sender", "preference"] },
    value: { type: "string", description: "Category name, sender email/domain, or empty for preference" },
    summary: { type: "string", description: "Short clear rule in English, e.g. 'Hide Promotions emails'" },
  },
  required: ["type", "value", "summary"],
};

// Turn what the user said ("remember, don't show promotion mails") into a structured memory
export async function parseMemory(text) {
  try {
    const result = await generateJson(
      `You turn a user's "remember this" instruction for their Gmail assistant into a rule.
The user may write in English, Hindi or Hinglish.

Rule types:
- hide_category: the user does not want to see a category of email. value must be exactly one of: ${CATEGORIES.join(", ")}
- hide_sender: the user does not want emails from a person, email address or domain. value = the email address or domain (e.g. "newsletter@site.com" or "site.com")
- preference: anything else to remember. value = ""

User said: """${text}"""`,
      SCHEMA
    );
    if (result.type === "hide_category" && !CATEGORIES.includes(result.value)) {
      return { type: "preference", value: "", summary: result.summary || text };
    }
    return result;
  } catch (err) {
    console.error("Memory parse failed:", err.message);
    return { type: "preference", value: "", summary: text }; // still save it
  }
}
