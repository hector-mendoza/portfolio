import { safeHref } from "./safe-href";

/** The three emails the second cursor can start. Brackets are for the visitor to fill in. */
export const MAIL_TOPICS = [
  { id: "website", label: "I need a website" },
  { id: "systems", label: "Two of my systems don't talk" },
  { id: "hello", label: "I just want to say hi" },
];

const HELLO = {
  won: "No project. I beat your cursor at tennis and wanted someone to know.",
  lost: "No project. I lost to your cursor at tennis and I want a rematch.",
};

/** `tennis` is "won", "lost" or null when no game was finished. */
export function mailDraft(topic, tennis = null) {
  switch (topic) {
    case "website":
      return {
        subject: "I need a website",
        body: "Hi Hector,\n\nI need a website for [my business]. People should be able to [book, buy, call me] on it.\n\nToday I have [nothing, or something old].\n\nWhen can we talk?",
      };
    case "systems":
      return {
        subject: "Two systems that won't talk",
        body: "Hi Hector,\n\nWe use [one system] and [another one], and somebody copies things between them by hand.\n\nCan you get them to agree?",
      };
    default:
      return { subject: "Hi", body: `Hi Hector,\n\n${HELLO[tennis] ?? "No project. I just liked the cursor."}` };
  }
}

export function mailtoHref(address, { subject, body }) {
  const query = [
    subject && `subject=${encodeURIComponent(subject)}`,
    body && `body=${encodeURIComponent(body)}`,
  ].filter(Boolean);
  return safeHref(`mailto:${address}${query.length ? `?${query.join("&")}` : ""}`);
}
