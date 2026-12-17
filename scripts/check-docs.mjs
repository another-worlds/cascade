#!/usr/bin/env node
// The docs check (ADR 0019). No dependencies; Node 18 or newer.
//
//   node scripts/check-docs.mjs            check the map and the links
//   node scripts/check-docs.mjs --pr-body  also check a pull request body,
//                                          read from the env var PR_BODY
//
// It fails when:
// - a folder under docs/ has no README.md;
// - a Markdown file in docs/ is not linked from its folder's README.md;
// - a folder under docs/ is not linked from its parent folder's README.md;
// - a relative link in docs/, in the root Markdown files or in the pull
//   request template points to a file or folder that does not exist;
// - a shared section (AGENTS.md and CONTRIBUTING.md) differs between its copies;
// - with --pr-body: a required section of the template is empty.

import { readFileSync, readdirSync, statSync, existsSync } from "node:fs";
import { join, dirname, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const docs = join(root, "docs");
const errors = [];
const rel = (p) => relative(root, p).split(sep).join("/");

// Markdown links outside code: [text](target) and [text]: target.
function links(text) {
  const out = [];
  let inFence = false;
  for (const line of text.split("\n")) {
    if (/^\s*(```|~~~)/.test(line)) { inFence = !inFence; continue; }
    if (inFence) continue;
    const plain = line.replace(/`[^`]*`/g, "");
    for (const m of plain.matchAll(/\]\(\s*<?([^)\s>]+)>?(?:\s+"[^"]*")?\s*\)/g)) out.push(m[1]);
    const ref = plain.match(/^\s*\[[^\]]+\]:\s*<?(\S+?)>?(\s|$)/);
    if (ref) out.push(ref[1]);
  }
  return out;
}

function isExternal(target) {
  return /^[a-z][a-z0-9+.-]*:/i.test(target) || target.startsWith("//");
}

// Where a relative link points, or null for an external link or an anchor.
function resolveLink(file, target) {
  if (isExternal(target) || target.startsWith("#")) return null;
  const path = decodeURIComponent(target.split("#")[0].split("?")[0]);
  if (!path) return null;
  return path.startsWith("/") ? join(root, path) : resolve(dirname(file), path);
}

function checkLinks(file) {
  const text = readFileSync(file, "utf8");
  for (const target of links(text)) {
    const to = resolveLink(file, target);
    if (to && !existsSync(to)) errors.push(`${rel(file)}: broken link "${target}"`);
  }
}

// The set of paths a README links to, as absolute paths; a folder link also
// counts as a link to its README.md.
function linkedFrom(readme) {
  const set = new Set();
  for (const target of links(readFileSync(readme, "utf8"))) {
    const to = resolveLink(readme, target);
    if (!to) continue;
    set.add(to.replace(/[\\/]+$/, ""));
    if (existsSync(to) && statSync(to).isDirectory()) set.add(join(to, "README.md"));
  }
  return set;
}

function walk(dir) {
  const readme = join(dir, "README.md");
  if (!existsSync(readme)) {
    errors.push(`${rel(dir)}/: no README.md; every folder in docs/ needs an index (ADR 0019)`);
  }
  const listed = existsSync(readme) ? linkedFrom(readme) : new Set();
  for (const name of readdirSync(dir).sort()) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) {
      if (!listed.has(path) && !listed.has(join(path, "README.md"))) {
        errors.push(`${rel(path)}/: not linked from ${rel(readme)}`);
      }
      walk(path);
    } else if (name.endsWith(".md")) {
      checkLinks(path);
      if (name !== "README.md" && !listed.has(path)) {
        errors.push(`${rel(path)}: not listed in ${rel(readme)}; add a line for it`);
      }
    }
  }
}

walk(docs);
for (const name of readdirSync(root)) {
  if (name.endsWith(".md")) checkLinks(join(root, name));
}
const template = join(root, ".github", "pull_request_template.md");
if (existsSync(template)) checkLinks(template);

// A shared section stands word for word in several files, so that every agent
// reads it at start (AGENTS.md) and people read it in CONTRIBUTING.md; the
// copies must not drift apart.
const SHARED = { slices: ["AGENTS.md", "CONTRIBUTING.md"] };
for (const [name, files] of Object.entries(SHARED)) {
  const start = `<!-- shared:${name}`, end = `<!-- /shared:${name} -->`;
  const copies = files.map((file) => {
    const text = existsSync(join(root, file)) ? readFileSync(join(root, file), "utf8").replace(/\r\n/g, "\n") : "";
    const from = text.indexOf(start), to = text.indexOf(end);
    if (from < 0 || to < from) errors.push(`${file}: no shared section "${name}" (${start} … ${end})`);
    return from < 0 || to < from ? null : text.slice(from, to);
  });
  if (copies.every((c) => c !== null) && copies.some((c) => c !== copies[0])) {
    errors.push(`shared section "${name}" differs between ${files.join(" and ")}: change every copy together`);
  }
}

// Required sections of the pull request template.
const REQUIRED = [
  "What the product request was",
  "What changes",
  "Rules and decisions",
  "How to check it in the greybox",
];

if (process.argv.includes("--pr-body")) {
  const body = (process.env.PR_BODY ?? "").replace(/<!--[\s\S]*?-->/g, "");
  const sections = new Map();
  let current = null;
  for (const line of body.split(/\r?\n/)) {
    const h = line.match(/^##\s+(.+?)\s*$/);
    if (h) { current = h[1]; sections.set(current, ""); continue; }
    if (current) sections.set(current, sections.get(current) + line + "\n");
  }
  for (const name of REQUIRED) {
    if (!sections.has(name)) {
      errors.push(`pull request: no section "## ${name}"; use .github/pull_request_template.md`);
    } else if (!sections.get(name).trim()) {
      errors.push(`pull request: section "## ${name}" is empty (AGENTS.md, How we work)`);
    }
  }
}

if (errors.length) {
  console.error(`check-docs: ${errors.length} problem(s)\n`);
  for (const e of errors) console.error(`- ${e}`);
  console.error("\nThe map is docs/README.md; how it works: docs/decisions/0019-docs-architecture.md");
  process.exit(1);
}
console.log("check-docs: the map is complete and every relative link resolves");
