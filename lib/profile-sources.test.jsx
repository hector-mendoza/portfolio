import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import fs from "node:fs";
import path from "node:path";
import HomePage from "@/app/page";
import PortfolioHome from "@/components/portfolio-home";
import { projects } from "@/lib/projects";
import { EDUCATION, EXPERIENCE, PERSON, PROJECTS } from "@/lib/site";

vi.mock("@/components/hairline-terminal", () => ({
  default: () => null,
  HairlineBranches: () => null,
  HairlineCabinet: () => null,
  HairlineKeyboard: () => null,
  HairlinePhone: () => null,
  HairlinePlot: () => null,
  HairlineRiffle: () => null,
}));
vi.mock("@/components/hairline-logo", () => ({ default: () => null }));
vi.mock("@/components/site-chrome", () => ({ SiteHeader: () => null, SiteFooter: () => null }));

describe("home page", () => {
  it("links every project once, the email, and each profile", () => {
    render(<HomePage />);
    const hrefs = screen.getAllByRole("link").map((link) => link.getAttribute("href"));
    for (const url of [...projects.map((project) => project.url), `mailto:${PERSON.email}`, ...PERSON.sameAs]) {
      expect(hrefs.filter((href) => href === url), url).toHaveLength(1);
    }
    for (const project of projects) expect(screen.getByText(project.description)).toBeInTheDocument();
  });
});

describe("classic page profile", () => {
  it("prints experience and email from lib/site.js", () => {
    render(<PortfolioHome />);
    for (const job of EXPERIENCE) {
      expect(screen.getByText(job.role)).toBeInTheDocument();
      expect(screen.getByText(job.years)).toBeInTheDocument();
    }
    for (const org of new Set(EXPERIENCE.map((job) => job.org))) {
      expect(screen.getAllByText(org).length).toBeGreaterThan(0);
    }
    const mail = screen.getAllByRole("link").filter((link) => link.getAttribute("href") === `mailto:${PERSON.email}`);
    expect(mail.length).toBeGreaterThan(0);
  });
});

describe("llms.txt profile", () => {
  const llms = fs.readFileSync(path.resolve(import.meta.dirname, "../public/llms.txt"), "utf8");

  it("repeats experience, education, projects, and email from lib/site.js", () => {
    expect(llms).toContain(PERSON.email);
    for (const job of EXPERIENCE) {
      expect(llms).toContain(job.role);
      expect(llms).toContain(job.org);
      expect(llms).toContain(job.years);
    }
    for (const school of EDUCATION) {
      expect(llms).toContain(school.degree);
      expect(llms).toContain(school.years);
    }
    for (const project of PROJECTS) {
      expect(llms).toContain(project.name);
      expect(llms).toContain(project.url);
    }
  });
});
