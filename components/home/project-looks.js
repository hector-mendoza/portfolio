import { projects } from "@/lib/projects";

/**
 * How each project looks on the home page, in the order of the wall.
 *
 * name: a shorter title, where the full one does not fit
 * what: the line under the name
 * line: what the second cursor says about it
 * bar: the title bar of its window on the first screen
 * columns: how many of the 12 columns its tile takes, with every project showing and with the wall filtered
 * phoneColumns: out of 2, on a phone
 * shape: what the tile shows. "desktop" and "phone" are screenshots, "files" the names in `files`, "zero" a countdown,
 *   "pets" the characters of Orbit
 */
const LOOKS = [
  {
    slug: "michoacan-auto",
    what: "Tires and repairs",
    line: "Tires, in two languages.",
    background: "#b8201a",
    color: "#fff",
    bar: "#b8201a",
    columns: [6, 7],
    phoneColumns: 2,
    shape: "desktop",
  },
  {
    slug: "milestone-massage",
    name: "Milestone Massage",
    what: "Massage therapy",
    line: "Pick a session, book it, lie down.",
    background: "#f5d2bd",
    color: "#1b2f45",
    bar: "#fff",
    columns: [3, 5],
    phoneColumns: 1,
    shape: "phone",
  },
  {
    slug: "vibe-theme",
    what: "Themes for VS Code",
    line: "Eight dark themes. Hector couldn't pick one.",
    background: "#4a33a3",
    color: "#fff",
    bar: "#2a2140",
    columns: [3, 5],
    phoneColumns: 1,
    shape: "phone",
  },
  {
    slug: "orbit",
    what: "Desktop pets for AI agents",
    line: "They stare. It's their job.",
    background: "#bfe6dc",
    color: "#10312b",
    columns: [7, 7],
    phoneColumns: 2,
    shape: "pets",
  },
  {
    slug: "cantera-diez",
    name: "Cantera Diez",
    what: "Boutique hotel",
    line: "I'd stay there. I don't need a room, though.",
    background: "#5a2148",
    color: "#fff",
    columns: [5, 7],
    phoneColumns: 1,
    shape: "desktop",
  },
  {
    slug: "astes",
    what: "Gas stations",
    line: "Gas stations, and a lot of permits.",
    background: "#143a6e",
    color: "#fff",
    bar: "#0f2d55",
    columns: [3, 5],
    phoneColumns: 1,
    shape: "phone",
  },
  {
    slug: "agent-ready",
    what: "Files that AI crawlers read",
    line: "This one is for my kind.",
    background: "#a9c8ff",
    color: "#10203f",
    columns: [5, 7],
    phoneColumns: 2,
    shape: "files",
    files: ["API catalog", "sitemap.xml", "llms.txt", "robots.txt"],
  },
  {
    slug: "emoji-of-the-day",
    what: "A made-up diagnosis",
    line: "It diagnosed me once. I'm fine.",
    background: "#ffd13d",
    color: "#14181d",
    columns: [4, 5],
    phoneColumns: 1,
    shape: "phone",
  },
  {
    slug: "mojito-cocktails",
    name: "Mojito",
    what: "Scroll animation",
    line: "Scroll it. Don't drink it.",
    background: "#174a35",
    color: "#fff",
    columns: [7, 7],
    phoneColumns: 1,
    shape: "desktop",
  },
  {
    slug: "our-wedding",
    what: "RSVPs and a countdown",
    line: "I wasn't invited. I'm not upset.",
    background: "#ffd9df",
    color: "#56182a",
    columns: [5, 5],
    phoneColumns: 2,
    shape: "zero",
  },
];

/** lib/projects.js and the looks above, joined. */
export const homeProjects = LOOKS.map((look) => {
  const project = projects.find(({ slug }) => slug === look.slug);
  return { ...project, name: project.title, ...look };
});

export const findProject = (slug) => homeProjects.find((project) => project.slug === slug);
