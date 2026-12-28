import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { FAQ, SITE_URL, articleJsonLd, breadcrumbJsonLd, faqJsonLd, jsonLdHtml, siteGraph } from "./site";

const root = path.resolve(import.meta.dirname, "..");

function filesWithCopiedSiteUrl() {
  const literal = "https://www.hectormendoza.me";
  const found = [];
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (entry.name === "node_modules" || entry.name === ".next" || entry.name === ".git") continue;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(full);
        continue;
      }
      if (!/\.(js|jsx|ts|tsx|mjs)$/.test(entry.name)) continue;
      const text = fs.readFileSync(full, "utf8");
      if (text.includes(literal)) found.push(path.relative(root, full));
    }
  };
  walk(path.join(root, "app"));
  return found.sort();
}

function filesWithCopiedEscape() {
  const found = [];
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (entry.name === "node_modules" || entry.name === ".next" || entry.name === ".git") continue;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(full);
        continue;
      }
      if (!/\.(js|jsx|ts|tsx)$/.test(entry.name)) continue;
      if (full.endsWith(`${path.sep}lib${path.sep}site.js`) || full.endsWith(`${path.sep}lib${path.sep}site.test.js`)) continue;
      const text = fs.readFileSync(full, "utf8");
      if (text.includes("\\\\u003c") || text.includes('.replace(/</g')) found.push(path.relative(root, full));
    }
  };
  walk(root);
  return found.sort();
}

describe("structured data", () => {
  it("links the website to the person by @id", () => {
    const [person, site] = siteGraph()["@graph"];
    expect(person["@type"]).toBe("Person");
    expect(site.publisher["@id"]).toBe(person["@id"]);
  });

  it("mirrors the FAQ one to one", () => {
    const ld = faqJsonLd();
    expect(ld.mainEntity).toHaveLength(FAQ.length);
    expect(ld.mainEntity[0].acceptedAnswer.text).toBe(FAQ[0].a);
  });

  it("numbers breadcrumbs from 1", () => {
    const ld = breadcrumbJsonLd([{ name: "Home", url: SITE_URL }, { name: "About", url: `${SITE_URL}/about` }]);
    expect(ld.itemListElement.map((i) => i.position)).toEqual([1, 2]);
  });

  it("describes a post as a BlogPosting by the site's person", () => {
    const ld = articleJsonLd({ slug: "x", title: "T", description: "D", publishedAt: "2026-01-01" });
    expect(ld["@type"]).toBe("BlogPosting");
    expect(ld.url).toBe(`${SITE_URL}/blog/x`);
    expect(ld.author["@id"]).toContain("#person");
  });

  it("keeps < out of JSON-LD so a value cannot close the script tag", () => {
    const html = jsonLdHtml({ name: "</script><script>alert(1)</script>" });
    expect(html).not.toContain("</");
    expect(html).toContain("\\u003c/script");
  });

  it("escapes < only inside jsonLdHtml", () => {
    expect(
      filesWithCopiedEscape(),
      "Call jsonLdHtml from lib/site.js. Do not copy the </script> escape into another file.",
    ).toEqual([]);
  });

  it("keeps the production URL in lib/site.js only", () => {
    expect(
      filesWithCopiedSiteUrl(),
      "Import SITE_URL from lib/site.js. Do not copy the production URL into app/.",
    ).toEqual([]);
  });
});
