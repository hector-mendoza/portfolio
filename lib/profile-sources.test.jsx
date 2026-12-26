import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import fs from "node:fs";
import path from "node:path";
import AboutPage from "@/app/about/page";
import HomePage from "@/app/page";
import { homeProjects } from "@/components/home/project-looks";
import { projects } from "@/lib/projects";
import { safeHref } from "@/lib/safe-href";
import { EDUCATION, EXPERIENCE, FAQ, PERSON } from "@/lib/site";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => "/",
  useSearchParams: () => new URLSearchParams(),
}));

afterEach(cleanup);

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

describe("about page", () => {
  it("prints the questions, experience, education and email from lib/site.js", () => {
    render(<AboutPage />);
    for (const { q, a } of FAQ) {
      expect(screen.getByText(q)).toBeInTheDocument();
      expect(screen.getByText(a)).toBeInTheDocument();
    }
    for (const { role, org, years, place } of EXPERIENCE) {
      const row = screen.getByRole("heading", { name: role }).closest("li");
      expect(row).toHaveTextContent(`${years}${role}${org}, ${place}`);
    }
    for (const { degree, school, years } of EDUCATION) {
      expect(screen.getByRole("heading", { name: degree }).closest("li")).toHaveTextContent(`${years}${degree}${school}`);
    }
    expect(screen.getByRole("link", { name: PERSON.email })).toHaveAttribute("href", `mailto:${PERSON.email}`);
  });

  it("has a face for every question", () => {
    const { container } = render(<AboutPage />);
    for (const { q } of FAQ) {
      fireEvent.click(screen.getByText(q));
      const faces = container.querySelectorAll("#questions img[data-on]");
      expect(faces, q).toHaveLength(1);
      const file = path.resolve(import.meta.dirname, `../public${faces[0].getAttribute("src")}`);
      expect(fs.existsSync(file), file).toBe(true);
    }
  });
});

describe("llms.txt profile", () => {
  const llms = fs.readFileSync(path.resolve(import.meta.dirname, "../public/llms.txt"), "utf8");

  it("repeats experience, education and email from lib/site.js, and every project in lib/projects.js", () => {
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
    for (const { title, url, description } of projects) expect(llms).toContain(`[${title}](${url}): ${description}`);
  });
});
