import { describe, expect, it } from "vitest";
import { MAIL_TOPICS, mailDraft, mailtoHref } from "./mail-draft";

describe("mailDraft", () => {
  it("has a subject and a message for every topic", () => {
    for (const { id } of MAIL_TOPICS) {
      const { subject, body } = mailDraft(id);
      expect(subject, id).not.toBe("");
      expect(body, id).toMatch(/^Hi Hector,\n\n/);
    }
  });

  it("mentions the tennis result only when a game was finished", () => {
    expect(mailDraft("hello", "won").body).toContain("I beat your cursor");
    expect(mailDraft("hello", "lost").body).toContain("rematch");
    expect(mailDraft("hello").body).not.toContain("tennis");
  });
});

describe("mailtoHref", () => {
  it("is the bare address until something is written", () => {
    expect(mailtoHref("a@b.co", { subject: "", body: "" })).toBe("mailto:a@b.co");
  });

  it("survives characters that mean something in a link", () => {
    const mail = { subject: "Tables & chairs?", body: "50% off\nñ #1 +2" };
    const url = new URL(mailtoHref("a@b.co", mail));
    expect(url.pathname).toBe("a@b.co");
    const read = (key) => decodeURIComponent(url.search.match(new RegExp(`[?&]${key}=([^&]*)`))[1]);
    expect({ subject: read("subject"), body: read("body") }).toEqual(mail);
  });
});
