import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const root = path.resolve(import.meta.dirname, "..");
const SKIP = new Set(["node_modules", ".next", ".open-next", ".wrangler", ".git", "public"]);
const CODE_EXT = new Set([".js", ".jsx", ".ts", ".tsx", ".mjs", ".cjs", ".css"]);

function walk(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (SKIP.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full));
    else out.push(full);
  }
  return out;
}

const files = walk(root);
const fileSet = new Set(files);

function resolveSpecifier(fromFile, spec) {
  let base;
  if (spec.startsWith("@/")) base = path.join(root, spec.slice(2));
  else if (spec.startsWith(".")) base = path.resolve(path.dirname(fromFile), spec);
  else return null;

  const candidates = ["", ".js", ".jsx", ".ts", ".tsx", ".mjs", ".css", ".json"];
  for (const ext of candidates) {
    const file = base + ext;
    if (fileSet.has(file)) return file;
  }
  for (const ext of [".js", ".jsx", ".ts", ".tsx"]) {
    const file = path.join(base, `index${ext}`);
    if (fileSet.has(file)) return file;
  }
  return null;
}

const IMPORT_RE = /(?:\bfrom\s+|\bimport\s*\(\s*|\brequire\s*\(\s*|\bimport\s+)['"]([^'"]+)['"]/g;

function importsOf(file) {
  const text = fs.readFileSync(file, "utf8");
  const found = [];
  for (const match of text.matchAll(IMPORT_RE)) {
    const resolved = resolveSpecifier(file, match[1]);
    if (resolved) found.push(resolved);
  }
  return found;
}

function isRoot(file) {
  const rel = path.relative(root, file);
  return /^(app|sanity)\//.test(rel) || !rel.includes(path.sep);
}

function unreachableModules() {
  const graph = new Map(files.filter((file) => CODE_EXT.has(path.extname(file))).map((file) => [file, importsOf(file)]));
  const reachable = new Set();
  const queue = [...graph.keys()].filter(isRoot);
  while (queue.length) {
    const current = queue.pop();
    if (reachable.has(current)) continue;
    reachable.add(current);
    for (const next of graph.get(current) ?? []) {
      if (!reachable.has(next)) queue.push(next);
    }
  }

  return [...graph.keys()]
    .filter((file) => {
      const rel = path.relative(root, file);
      if (!/^(components|lib)\//.test(rel)) return false;
      if (/\.test\./.test(rel)) return false;
      return !reachable.has(file);
    })
    .map((file) => path.relative(root, file))
    .sort();
}

function unusedDependencies() {
  const pkg = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));
  const used = new Set();
  const specRe = /(?:\bfrom\s+|\bimport\s*\(\s*|\brequire\s*\(\s*|\bimport\s+)['"]([^'"./][^'"]*)['"]/g;
  for (const file of files) {
    if (!CODE_EXT.has(path.extname(file))) continue;
    for (const match of fs.readFileSync(file, "utf8").matchAll(specRe)) {
      const spec = match[1];
      used.add(spec.startsWith("@") ? spec.split("/").slice(0, 2).join("/") : spec.split("/")[0]);
    }
  }
  // Next loads react-dom for the JSX runtime; app code never imports it by name.
  const allow = new Set(["react-dom"]);
  return Object.keys(pkg.dependencies).filter((name) => !used.has(name) && !allow.has(name)).sort();
}

// Split so this file does not look like an import of the banned package.
const FRAMER_MOTION = "framer-" + "motion";
const FRAMER_MOTION_IMPORT = new RegExp(
  String.raw`(?:\bfrom\s+|\bimport\s*\(\s*|\brequire\s*\(\s*)['"]${FRAMER_MOTION}(?:/[^'"]*)?['"]`,
);

function framerMotionDependency() {
  const pkg = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));
  const direct = [];
  for (const field of ["dependencies", "devDependencies", "optionalDependencies"]) {
    if (pkg[field]?.[FRAMER_MOTION]) direct.push(`${field}.${FRAMER_MOTION}`);
  }
  const importedBy = [];
  for (const file of files) {
    if (!CODE_EXT.has(path.extname(file))) continue;
    if (FRAMER_MOTION_IMPORT.test(fs.readFileSync(file, "utf8"))) {
      importedBy.push(path.relative(root, file));
    }
  }
  return { direct, importedBy: importedBy.sort() };
}

describe("module graph", () => {
  it("keeps every components/ and lib/ module on a path from app or sanity", () => {
    const dead = unreachableModules();
    expect(dead, "Delete the file, or import it from a route. Do not leave a second copy of a screen that no page renders.").toEqual([]);
  });

  it("imports every production dependency", () => {
    const unused = unusedDependencies();
    expect(unused, "Remove the dependency from package.json. A package only imported by deleted screens will be reinstalled by the next agent who copies one.").toEqual([]);
  });

  it("depends on motion, not a second copy under the framer-motion name", () => {
    const { direct, importedBy } = framerMotionDependency();
    expect(
      { direct, importedBy },
      "Import from motion/react and drop the framer-motion dependency. The two names are one library; depending on both nests a second copy.",
    ).toEqual({ direct: [], importedBy: [] });
  });

  it("keeps the Studio out of the Worker", () => {
    const studio = path.join(root, "app/studio/[[...tool]]/studio.jsx");
    const importedBy = files
      .filter((file) => CODE_EXT.has(path.extname(file)) && file !== studio && !/\.test\./.test(file))
      .filter((file) => /['"]next-sanity\/studio/.test(fs.readFileSync(file, "utf8")))
      .map((file) => path.relative(root, file));
    expect(importedBy, "Import next-sanity/studio only in studio.jsx, which skips the server. Anywhere else it triples the size of the Worker.").toEqual([]);
  });
});
