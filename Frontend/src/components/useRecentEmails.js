import { useEffect, useState } from "react";
import { getJSON } from "../http.js";

// Recent inbox emails (memory rules applied) for pages that let you pick an email
export function useRecentEmails(user, q = "") {
  const [emails, setEmails] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => {
    if (!user) return;
    getJSON(`/api/features/inbox?${new URLSearchParams({ q })}`)
      .then((d) => setEmails(d.messages))
      .catch((e) => setError(e.message));
  }, [user, q]);
  return { emails, error };
}

export const senderName = (from = "") => from.replace(/<[^>]+>/, "").replace(/"/g, "").trim() || from;
export const shortDate = (d) => {
  const date = new Date(d);
  if (isNaN(date)) return "";
  return date.toDateString() === new Date().toDateString()
    ? date.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })
    : date.toLocaleDateString([], { day: "numeric", month: "short" });
};
