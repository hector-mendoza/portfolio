import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import fs from "node:fs";
import path from "node:path";
import HomePage from "@/app/page";
import PortfolioHome from "@/components/portfolio-home";
import { homeProjects } from "@/components/home/project-looks";
import { projects } from "@/lib/projects";
import { safeHref } from "@/lib/safe-href";
import { EDUCATION, EXPERIENCE, PERSON, PROJECTS } from "@/lib/site";

vi.mock("next/font/google", () => ({ Onest: () => ({ variable: "font-onest" }) }));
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
    // The project pages are in the document but closed, so their links count as hidden.
    const hrefs = screen.getAllByRole("link", { hidden: true }).map((link) => link.getAttribute("href"));
    // safeHref writes https://example.com as https://example.com/
    for (const url of [...projects.map((project) => safeHref(project.url)), `mailto:${PERSON.email}`, ...PERSON.sameAs]) {
      expect(hrefs.filter((href) => href === url), url).toHaveLength(1);
    }
    for (const project of projects) expect(screen.getByText(project.description)).toBeInTheDocument();
  });

  it("shows every project in lib/projects.js, with its pictures", () => {
    expect(homeProjects.map((project) => project.slug).sort()).toEqual(projects.map((project) => project.slug).sort());
    const { container } = render(<HomePage />);
    for (const { slug } of projects) {
      expect(container.querySelector(`[data-tile="${slug}"]`), slug).toHaveAttribute("href", `#${slug}`);
      expect(container.querySelector(`article#${slug}`), slug).not.toBeNull();
    }
    const files = [...container.querySelectorAll("img")].flatMap((image) => [
      image.getAttribute("src"),
      ...(image.getAttribute("srcset")?.split(",").map((source) => source.trim().split(" ")[0]) ?? []),
    ]);
    expect(files.length).toBeGreaterThan(0);
    for (const file of files) expect(fs.existsSync(path.resolve(import.meta.dirname, `../public${file}`)), file).toBe(true);
  });

  it("opens a project at its own address and closes it again", async () => {
    const { container } = render(<HomePage />);
    const { slug, title } = projects[0];
    const panel = container.querySelector('[role="dialog"]');
    fireEvent.click(container.querySelector(`[data-tile="${slug}"]`));
    await waitFor(() => expect(panel).toHaveAttribute("aria-label", title));
    expect(window.location.hash).toBe(`#${slug}`);
    fireEvent.keyDown(document.activeElement, { key: "Escape" });
    await waitFor(() => expect(panel).not.toHaveAttribute("data-open"));
    expect(window.location.hash).toBe("");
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
