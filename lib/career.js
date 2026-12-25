import { EDUCATION, EXPERIENCE } from "./site";

/** The years the home page's dial runs through. The last one is always the year still to come. */
export const FIRST_YEAR = 2013;
export const LAST_YEAR = 2027;

/** "2017–2023" → { from: 2017, to: 2023 }. A single year has no length, so it is drawn a little over half a year wide. */
export function parseYears(years) {
  const [from, to] = years.split("–");
  const start = Number(from);
  if (to === undefined) return { from: start, to: start + 0.6 };
  return { from: start, to: to === "Present" ? LAST_YEAR : Number(to) };
}

/** One bar per company, from the first role there to the last. */
function jobSpans() {
  const spans = new Map();
  for (const { org, years } of EXPERIENCE) {
    const { from, to } = parseYears(years);
    const known = spans.get(org);
    spans.set(org, known ? { from: Math.min(known.from, from), to: Math.max(known.to, to) } : { from, to });
  }
  return [...spans].map(([org, span]) => ({ label: org.replace(/ (Inc\.|Michoacán)$/, ""), ...span }));
}

const jobs = jobSpans().sort((a, b) => a.from - b.from);
const isShort = (span) => span.to - span.from < 1;

/** Three rows for the timeline: school, short jobs, long jobs. */
export const CAREER_LANES = [
  EDUCATION.map(({ degree, years }) => ({
    label: degree.startsWith("Master") ? "Master's" : "University",
    kind: "school",
    ...parseYears(years),
  })).sort((a, b) => a.from - b.from),
  jobs.filter(isShort).map((job) => ({ ...job, kind: "short" })),
  jobs.filter((job) => !isShort(job)).map((job) => ({ ...job, kind: job.to === LAST_YEAR ? "now" : "before" })),
];

export const YEAR_LINES = {
  2013: "I start computer science at Universidad Vasco de Quiroga.",
  2014: "Second year. Still computer science.",
  2015: "Third year. You can see where this is going.",
  2016: "Nearly done.",
  2017: "I graduate, work at COPARMEX Michoacán, and join Once Interactive as a senior web developer.",
  2018: "Same job. I also go back to school, for a master's.",
  2019: "Same company, more keys: office manager and lead developer. Still studying.",
  2020: "The master's is done, in mobile app development. Same job.",
  2021: "Same job.",
  2022: "Same job. I did warn you.",
  2023: "After six years, I change jobs. Web services developer at UrVenue.",
  2024: "Head of Web Integrations at UrVenue. I also build the site for Astes.",
  2025: "Same job, three client sites and one wedding site. The wedding was my own.",
  2026: "Same job, and five side projects: Orbit, Agent Ready, Vibe Theme, Emoji of the Day and Mojito.",
  2027: "Too early to say. Write to me and we'll find out.",
};
