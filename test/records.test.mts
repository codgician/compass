import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test, type TestContext } from "node:test";
import { fileURLToPath } from "node:url";

const script = fileURLToPath(new URL("../skills/compass/src/main.mjs", import.meta.url));
const env: NodeJS.ProcessEnv = { ...process.env };
delete env.GITHUB_STEP_SUMMARY;
delete env.GITHUB_SHA;
delete env.GITHUB_SERVER_URL;
delete env.GITHUB_REPOSITORY;

function fixture(t: TestContext): string {
  const repo = mkdtempSync(join(tmpdir(), "compass-test-"));
  writeFileSync(join(repo, "compass.json"), JSON.stringify({ version: 1 }));
  t.after(() => {
    rmSync(repo, { recursive: true, force: true });
  });
  return repo;
}

function put(repo: string, file: string, text: string): void {
  const path = join(repo, file);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, text);
}

function git(repo: string, ...args: string[]): string {
  return execFileSync("git", args, { cwd: repo, encoding: "utf8" }).trim();
}

function commit(repo: string, message = "Test snapshot"): string {
  git(repo, "add", "--all");
  git(repo, "-c", "user.name=Compass Test", "-c", "user.email=compass@example.invalid",
    "-c", `core.hooksPath=${join(repo, ".disabled-hooks")}`, "commit", "--quiet",
    "--allow-empty", "--no-gpg-sign", "-m", message);
  return git(repo, "rev-parse", "HEAD");
}

function compass(repo: string, ...args: string[]) {
  const result = spawnSync(process.execPath, [script, ...args], { cwd: repo, encoding: "utf8", env });
  if (result.error) {
    throw result.error;
  }
  return result;
}

const principles = "# Principles\n\n## clean-use\n\nLet owners use the session. Limit friction.\n\n- Boundary: Local access\n";
const facts = "# Client\n\n## obs\n\nThe session starts quickly.\n\n- Context: 2024-02-29; Client v1 on Linux\n- Evidence: Cold-start measurements\n";
const specs = "# Session\n\n## session\n\n### Startup\n\n- Requirement: Open the session on demand.\n";

function decision(id: string, ...metadata: string[]): string {
  return [
    "---", "date: 2024-02-29", "principles: [clean-use]", ...metadata, "---", "",
    `# ${id}`, "", "**Choice.** Open the session on demand. Keep it local.", "",
  ].join("\n");
}

void test("check accepts empty ledgers before the first commit", (t) => {
  const repo = fixture(t);
  git(repo, "init", "--quiet");
  put(repo, "docs/principles.md", "# Principles\n");
  put(repo, "docs/facts/client.md", "# Client\n");
  const result = compass(repo, "check");
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stdout.trim(), "Compass check passed: 0 principles, 0 facts, 0 decisions, 0 specs");
});

void test("check ignores fenced H2s and treats spec bullets as prose", (t) => {
  const repo = fixture(t);
  put(repo, "docs/principles.md", [
    "# Principles", "", "## clean-use", "", "Let owners use the session.", "",
    "````md", "## This is not a record", "```", "~~~", "## also-hidden", "````", "",
    "~~~md", "## tilde-hidden", "~~~~", "", "- Boundary: Local access", "", "",
  ].join("\n"));
  put(repo, "docs/goals.md", "# Goals & Scope\n\n## Current Goals\n\nSupport local session access.\n\n## clean-use\n\nThis heading is not a principle record.\n");
  put(repo, "docs/facts/client.md", facts);
  put(repo, "docs/facts/nested/not-a-ledger.md", "## Outside the Compass glob\n");
  put(repo, "docs/decisions/open.md", decision("open", "facts: [obs]", "specs: [session]"));
  put(repo, "docs/decisions/nested/not-a-decision.md", "Outside the Compass glob\n");
  put(repo, "docs/specs/session.md", specs);
  put(repo, "docs/specs/nested/not-a-ledger.md", "## Outside the Compass glob\n");
  const result = compass(repo, "check");
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stdout.trim(), "Compass check passed: 1 principles, 1 facts, 1 decisions, 1 specs");
});

void test("check reports malformed records and fences at their source lines", (t) => {
  const repo = fixture(t);
  put(repo, "docs/principles.md", [
    "# Principles", "## Invalid Heading", "## clean-use", "Use the session.", "- Boundary: Local access",
    "## bad--slug", "## empty", "- Boundary: Local access", "",
    "## fenced-prose", "```", "Text inside the fence is not prose.", "```", "- Boundary: Local access", "",
  ].join("\n"));
  put(repo, "docs/facts/client.md", facts.replace("2024-02-29", "2026-02-30"));
  put(repo, "docs/decisions/bad-date.md", decision("bad-date").replace("2024-02-29", "2026-02-30"));
  put(repo, "docs/decisions/no-date.md", decision("no-date").replace("date: 2024-02-29\n", ""));
  put(repo, "docs/specs/a.md", specs);
  put(repo, "docs/specs/b.md", "# Duplicate\n## session\nDuplicate body.\n");
  put(repo, "docs/specs/c.md", "# Examples\n~~~~md\n## Hidden\n~~~\n");
  const result = compass(repo, "check");
  assert.equal(result.status, 1, result.stdout);
  assert.match(result.stderr, /docs\/principles\.md:2: .*malformed H2/);
  assert.match(result.stderr, /docs\/principles\.md:6: .*malformed H2/);
  assert.match(result.stderr, /docs\/principles\.md:7: .*non-empty prose/);
  assert.match(result.stderr, /docs\/principles\.md:10: .*non-empty prose/);
  assert.match(result.stderr, /docs\/facts\/client\.md:7: Context .*valid calendar date/);
  assert.match(result.stderr, /docs\/decisions\/bad-date\.md:2: date must be a valid calendar date/);
  assert.match(result.stderr, /docs\/decisions\/no-date\.md:1: no-date is missing date frontmatter/);
  assert.match(result.stderr, /docs\/specs\/b\.md:2: duplicate ID session/);
  assert.match(result.stderr, /docs\/specs\/c\.md:2: unclosed code fence/);
});

void test("check requires globally unique slugs across record homes", (t) => {
  const repo = fixture(t);
  put(repo, "docs/principles.md", principles);
  put(repo, "docs/facts/client.md", facts.replace("## obs", "## clean-use"));
  put(repo, "docs/decisions/clean-use.md", decision("clean-use"));
  put(repo, "docs/specs/session.md", specs.replace("## session", "## clean-use"));

  const result = compass(repo, "check");
  assert.equal(result.status, 1, result.stdout);
  assert.match(result.stderr, /docs\/facts\/client\.md:3: duplicate ID clean-use \(first defined at docs\/principles\.md:3\)/);
  assert.match(result.stderr, /docs\/decisions\/clean-use\.md:1: duplicate ID clean-use \(first defined at docs\/principles\.md:3\)/);
  assert.match(result.stderr, /docs\/specs\/session\.md:3: duplicate ID clean-use \(first defined at docs\/principles\.md:3\)/);
});

void test("check rejects duplicate and unknown metadata and bad IDs", (t) => {
  const repo = fixture(t);
  put(repo, "docs/principles.md", `${principles}- Boundary: Another boundary\n- Unexpected: Value\n`);
  put(repo, "docs/specs/session.md", specs);
  put(repo, "docs/decisions/first.md", [
    "---", "date: 2024-02-29", "principles: [clean-use., , session]", "principles: [clean-use]", "other: value",
    "facts: []", "specs: [session,]", "depends: parent", "supersedes:", "  - old", "---", "",
    "# first", "", "Start here.", "",
  ].join("\n"));
  const result = compass(repo, "check");
  assert.equal(result.status, 1, result.stdout);
  assert.match(result.stderr, /docs\/principles\.md:8: duplicate metadata key Boundary/);
  assert.match(result.stderr, /docs\/principles\.md:9: unknown metadata key Unexpected/);
  assert.match(result.stderr, /docs\/decisions\/first\.md:3: principles expects lowercase kebab-case IDs; got "clean-use\."/);
  assert.match(result.stderr, /docs\/decisions\/first\.md:3: principles expects lowercase kebab-case IDs; got ""/);
  assert.match(result.stderr, /docs\/decisions\/first\.md:3: principles references session, which is not a principle/);
  assert.match(result.stderr, /docs\/decisions\/first\.md:4: duplicate frontmatter key principles/);
  assert.match(result.stderr, /docs\/decisions\/first\.md:5: unknown frontmatter key other/);
  assert.match(result.stderr, /docs\/decisions\/first\.md:6: facts must be a non-empty inline list/);
  assert.match(result.stderr, /docs\/decisions\/first\.md:7: specs .*without a trailing comma/);
  assert.match(result.stderr, /docs\/decisions\/first\.md:8: depends must be a non-empty inline list/);
  assert.match(result.stderr, /docs\/decisions\/first\.md:10: frontmatter fields must be single-line/);
});

void test("check rejects invalid decision filenames, delimiters, headings and empty bodies", (t) => {
  const repo = fixture(t);
  put(repo, "docs/principles.md", principles);
  put(repo, "docs/decisions/bad--slug.md", decision("bad--slug"));
  put(repo, "docs/decisions/no-opener.md", `\n${decision("no-opener")}`);
  put(repo, "docs/decisions/unclosed.md", decision("unclosed").replace("\n---\n", "\n"));
  put(repo, "docs/decisions/mismatch.md", decision("other"));
  put(repo, "docs/decisions/empty.md", decision("empty").replace(/\*\*Choice\..*\n/, "```md\nNot prose.\n```\n"));

  const result = compass(repo, "check");
  assert.equal(result.status, 1, result.stdout);
  assert.match(result.stderr, /docs\/decisions\/bad--slug\.md:1: invalid decision filename/);
  assert.match(result.stderr, /docs\/decisions\/no-opener\.md:1: decision frontmatter must start/);
  assert.match(result.stderr, /docs\/decisions\/unclosed\.md:1: unclosed decision frontmatter/);
  assert.match(result.stderr, /docs\/decisions\/mismatch\.md:6: decision body must start with '# mismatch'/);
  assert.match(result.stderr, /docs\/decisions\/empty\.md:6: .*must have a non-empty prose body/);
});

void test("check accepts superseding a retired decision but rejects keeping it active", (t) => {
  const repo = fixture(t);
  put(repo, "docs/principles.md", principles);
  put(repo, "docs/decisions/current.md", decision("current", "supersedes: [old]"));
  const retired = compass(repo, "check");
  assert.equal(retired.status, 0, retired.stderr);

  const old = decision("old", "facts: [removed-fact]", "specs: [removed-spec]").replace("clean-use", "removed-principle");
  put(repo, "docs/decisions/old.md", old);
  const stillActive = compass(repo, "check");
  assert.equal(stillActive.status, 1, stillActive.stdout);
  assert.match(stillActive.stderr, /docs\/decisions\/current\.md:4: superseded decision 'old' must be removed from active docs\/decisions\//);
  assert.match(stillActive.stderr, /principles references missing record removed-principle/);
  assert.match(stillActive.stderr, /facts references missing record removed-fact/);
  assert.match(stillActive.stderr, /specs references missing record removed-spec/);
});

void test("check resolves Depends only to other active decisions", (t) => {
  const repo = fixture(t);
  put(repo, "docs/principles.md", principles);
  put(repo, "docs/decisions/policy.md", decision("policy"));
  put(repo, "docs/decisions/access.md", decision("access", "supersedes: [retired]"));
  put(repo, "docs/decisions/open.md", decision("open", "depends: [policy, access]"));
  const valid = compass(repo, "check");
  assert.equal(valid.status, 0, valid.stderr);

  put(repo, "docs/decisions/open.md", decision("open", "depends: [retired, open, clean-use]"));
  const invalid = compass(repo, "check");
  assert.equal(invalid.status, 1, invalid.stdout);
  assert.match(invalid.stderr, /docs\/decisions\/open\.md:4: depends references missing record retired/);
  assert.match(invalid.stderr, /docs\/decisions\/open\.md:4: depends cannot reference itself \(open\)/);
  assert.match(invalid.stderr, /docs\/decisions\/open\.md:4: depends references clean-use, which is not a decision/);
});

void test("check counts spec prose but not fenced examples or partial IDs as fact citations", (t) => {
  const repo = fixture(t);
  put(repo, "docs/facts/client.md", `${facts}\n## runtime\n\nRuntime is limited.\n\n- Context: 2024-02-29; Client v1 on Linux\n- Evidence: Runtime measurements\n`);
  put(repo, "docs/specs/session.md", `${specs}\nSee \`obs\`, pre-runtime, runtime-summary, pre_runtime, and runtime_summary.\n\n\`\`\`\nruntime\n\`\`\`\n`);
  const result = compass(repo, "check");
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /^Note: 1 fact that nothing cites: runtime$/m);
});

void test("check rejects multiple Active goals but ignores examples in code", (t) => {
  const repo = fixture(t);
  put(repo, "docs/goals.md", "# Goals\n\n```md\n## Active — Example\n```\n\n## Active — One\n\nDo A.\n\n## Active — Two\n\nDo B.\n");
  const result = compass(repo, "check");
  assert.equal(result.status, 1);
  assert.equal(result.stderr.trim(), "docs/goals.md:11: multiple Active slices in docs/goals.md; keep at most one Active slice at a time");
});

void test("check follows marks in code to records", (t) => {
  // Spelled apart so that this repository's own check does not read them.
  const mark = (id: string) => ["@compass", id].join(" ");
  const repo = fixture(t);
  git(repo, "init", "--quiet");
  put(repo, ".gitignore", "build/\n");
  put(repo, "docs/facts/client.md", facts);
  put(repo, "docs/guide.md", `${mark("not-searched")}\n`);
  put(repo, "build/out.js", `${mark("ignored")}\n`);
  put(repo, ".agents/skills/compass/src/hook.mts", `// ${mark("other-repository")}\n`);
  put(repo, "src/start.nix", `# Wait for it. ${mark("obs")}.\n`);
  const valid = compass(repo, "check");
  assert.equal(valid.status, 0, valid.stderr);
  assert.doesNotMatch(valid.stdout, /nothing cites/);

  put(repo, "src/stop.nix", `{ }\n# ${mark("obs")} ${mark("retired")}\n`);
  const dangling = compass(repo, "check");
  assert.equal(dangling.status, 1);
  assert.equal(dangling.stderr, "src/stop.nix:2: marked record retired does not exist\n");

  put(repo, "docs/principles.md", principles);
  put(repo, "docs/decisions/next.md", decision("next", "supersedes: [retired]"));
  assert.equal(compass(repo, "check").stderr,
    "src/stop.nix:2: marked record retired was replaced by next; point the mark there once that record explains this code\n");
});

void test("check notes specs that no decision cites", (t) => {
  const repo = fixture(t);
  put(repo, "docs/specs/session.md", specs);
  const result = compass(repo, "check");
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /^Note: 1 spec that no decision cites: session$/m);
});

void test("check accepts a decision without a principle and says nothing about it", (t) => {
  const repo = fixture(t);
  put(repo, "docs/principles.md", principles);
  put(repo, "docs/decisions/taste.md", decision("taste").replace("principles: [clean-use]\n", ""));
  const result = compass(repo, "check");
  assert.equal(result.status, 0, result.stderr);
  assert.doesNotMatch(result.stdout, /^Note/m);
});

void test("context lists the active goal and the first sentence of every record", (t) => {
  const repo = fixture(t);
  put(repo, "docs/goals.md", "# Goals\n\n## Active — Core\n\n- [ ] Ship.\n");
  put(repo, "docs/principles.md", principles);
  put(repo, "docs/facts/client.md", facts);
  put(repo, "docs/decisions/open.md", decision("open"));
  put(repo, "docs/specs/session.md", specs);
  const result = compass(repo, "context");
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stdout, [
    "Active Goal: ## Active — Core",
    "Principles (1):", "- clean-use: Let owners use the session.",
    "Decisions (1):", "- open: **Choice.** Open the session on demand.",
    "Specs (1):", "- session: Requirement: Open the session on demand.",
    "Facts (1):", "- obs: The session starts quickly.", "",
  ].join("\n"));
});

void test("context lists the records in spite of mistakes, and the mistakes after them", (t) => {
  const repo = fixture(t);
  put(repo, "docs/principles.md", `${principles}\n## Not A Slug\n`);
  put(repo, "docs/decisions/open.md", decision("open", "facts: [later]"));
  const result = compass(repo, "context");
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stdout, [
    "Principles (1):", "- clean-use: Let owners use the session.",
    "Decisions (1):", "- open: **Choice.** Open the session on demand.",
    "Specs (0):", "Facts (0):",
    "Mistakes (2):",
    '- docs/principles.md:9: malformed H2; expected a lowercase kebab-case record ID, got "Not A Slug"',
    "- docs/decisions/open.md:4: facts references missing record later", "",
  ].join("\n"));
});

void test("diff against an empty base lists every record and appends to the job summary", (t) => {
  const repo = fixture(t);
  git(repo, "init", "--quiet");
  const base = commit(repo);
  put(repo, "docs/goals.md", "# Goals\n");
  put(repo, "docs/principles.md", principles);
  put(repo, "docs/facts/client.md", facts);
  put(repo, "docs/decisions/open.md", decision("open", "facts: [obs]", "specs: [session]", "supersedes: [old]"));
  put(repo, "docs/specs/session.md", specs);
  const summary = join(repo, "summary.md");
  writeFileSync(summary, "Previous step.\n\n");

  env.GITHUB_STEP_SUMMARY = summary;
  const result = compass(repo, "diff", "--base", base);
  delete env.GITHUB_STEP_SUMMARY;
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stdout, [
    "# Compass review", "",
    "- **Changed** goals (`docs/goals.md`)", "  ```diff", "  + # Goals", "  ```",
    "- **Added** principle `clean-use` (`docs/principles.md`) — Let owners use the session.",
    "- **Added** decision `open` (`docs/decisions/open.md`) — **Choice.** Open the session on demand. · principles `clean-use`, facts `obs`, specs `session`, supersedes `old`",
    "- **Added** spec `session` (`docs/specs/session.md`) — Requirement: Open the session on demand.",
    "- **Added** fact `obs` (`docs/facts/client.md`) — The session starts quickly.", "",
  ].join("\n"));
  assert.equal(readFileSync(summary, "utf8"), `Previous step.\n\n${result.stdout}`);
});

void test("diff asks about unchanged decisions that rely on something edited", (t) => {
  const repo = fixture(t);
  git(repo, "init", "--quiet");
  put(repo, "docs/principles.md", principles);
  put(repo, "docs/facts/client.md", facts);
  put(repo, "docs/specs/session.md", specs);
  put(repo, "docs/decisions/policy.md", decision("policy"));
  put(repo, "docs/decisions/access.md", decision("access", "facts: [obs]", "depends: [policy]"));
  put(repo, "docs/decisions/open.md", decision("open", "specs: [session]"));
  put(repo, "docs/decisions/old.md", decision("old", "facts: [obs]"));
  const base = commit(repo);

  put(repo, "docs/facts/client.md", facts.replace("quickly", "in under one second"));
  put(repo, "docs/decisions/policy.md", decision("policy").replace("Keep it local.", "Require confirmation."));
  rmSync(join(repo, "docs/decisions/old.md"));
  put(repo, "docs/decisions/new.md", decision("new", "facts: [obs]", "supersedes: [old]"));
  const result = compass(repo, "diff", "--base", base);
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /\*\*Edited\*\* decision `policy`/);
  assert.match(result.stdout, /\*\*Edited\*\* fact `obs`/);
  assert.match(result.stdout, /\*\*Removed\*\* decision `old` \(`docs\/decisions\/old\.md`\)\. Other records say all of it\./);
  // `new` was written against the current fact, and nothing `open` relies on changed.
  assert.match(result.stdout, /still hold\?\n\n[^\n]+\n\n- `access` relies on `obs`, `policy`\n$/);
});

void test("diff shows the sentences that changed, next to each other", (t) => {
  const repo = fixture(t);
  git(repo, "init", "--quiet");
  put(repo, "docs/principles.md", principles);
  put(repo, "docs/facts/client.md", facts);
  put(repo, "docs/decisions/open.md", decision("open"));
  const spec = "# Session\n\n## session\n\nIt opens on demand. It needs a\nfingerprint. It closes when idle.\n\n1. Ask first. Then connect.\n\n```sh\nopen --now\n```\n";
  put(repo, "docs/specs/session.md", spec);
  const base = commit(repo);

  put(repo, "docs/decisions/open.md", decision("open", "facts: [obs]"));
  put(repo, "docs/specs/session.md", spec
    .replace("It needs a\nfingerprint.", "It needs a fingerprint or a\ntrusted authority.")
    .replace("Then connect.", "Then connect. Never retry.")
    .replace("--now", "--later"));
  const result = compass(repo, "diff", "--base", base);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stdout, [
    "# Compass review", "",
    "- **Edited** decision `open` (`docs/decisions/open.md`)", "  ```diff", "  + facts: [obs]", "  ```",
    "- **Edited** spec `session` (`docs/specs/session.md`)", "  ```diff",
    "  - It needs a fingerprint.", "  + It needs a fingerprint or a trusted authority.",
    "  + Never retry.",
    "  - open --now", "  + open --later", "  ```", "",
  ].join("\n"));
});

void test("diff lists what a removed record said and no other record says", (t) => {
  const repo = fixture(t);
  git(repo, "init", "--quiet");
  put(repo, "docs/principles.md", principles);
  put(repo, "docs/decisions/old.md", `${decision("old")}\nThe odd name is\ndeliberate. It starts fast.\n`);
  const base = commit(repo);

  rmSync(join(repo, "docs/decisions/old.md"));
  put(repo, "docs/decisions/new.md", decision("new", "supersedes: [old]").replace("Keep it local.", "Allow remote use."));
  put(repo, "docs/specs/session.md", "# Session\n\n## session\n\nIt starts fast.\n");
  const result = compass(repo, "diff", "--base", base);
  assert.equal(result.status, 0, result.stderr);
  assert.ok(result.stdout.includes([
    "- **Removed** decision `old` (`docs/decisions/old.md`). Not carried over:", "  ```diff",
    "  - Keep it local.", "  - The odd name is deliberate.", "  ```", "",
  ].join("\n")), result.stdout);
});

void test("diff ignores changes to the layout only", (t) => {
  const repo = fixture(t);
  git(repo, "init", "--quiet");
  put(repo, "docs/principles.md", principles);
  const base = commit(repo);
  put(repo, "docs/principles.md", principles
    .replace("# Principles\n", "# Product Principles\n\n")
    .replace("use the session. Limit", "use\nthe session.\nLimit"));
  const result = compass(repo, "diff", "--base", base);
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /^# Compass review\n\nNo records changed\. .*make a lasting choice\?\n$/);
});

void test("check rejects text that belongs to no record", (t) => {
  const repo = fixture(t);
  put(repo, "docs/principles.md", principles.replace("# Principles\n", "# Principles\n\nIn order of weight.\n"));
  put(repo, "docs/facts/client.md", facts.replace("# Client", "Samples only."));
  put(repo, "docs/specs/session.md", specs.replace("# Session\n", "# Session\n\n### Not wanted\n\nAnything remote.\n"));
  put(repo, "docs/specs/empty.md", "# Later\n\nNothing is promised yet.\n");
  put(repo, "docs/specs/title.md", "\n# Later\n");
  put(repo, "docs/specs/untitled.md", "## untitled\n\nWorks without a title.\n");
  const result = compass(repo, "check");
  assert.equal(result.status, 1);
  assert.deepEqual(result.stderr.trim().split("\n").map((line) => line.replace(/ before the first record;.*/, "")), [
    "docs/principles.md:3: only a title may come",
    "docs/facts/client.md:1: only a title may come",
    "docs/specs/empty.md:3: only a title may come",
    "docs/specs/session.md:3: only a title may come",
  ]);
});

void test("diff needs a usable base, and lists mistakes in the records", (t) => {
  const repo = fixture(t);
  git(repo, "init", "--quiet");
  put(repo, "docs/principles.md", principles);
  put(repo, "docs/decisions/open.md", decision("open").replace("date: 2024-02-29\n", ""));
  const base = commit(repo);
  put(repo, "docs/decisions/open.md", decision("open"));
  const repaired = compass(repo, "diff", "--base", base);
  assert.equal(repaired.status, 0, repaired.stderr);
  assert.match(repaired.stdout, /\*\*Edited\*\* decision `open`.*\n  ```diff\n  \+ date: 2024-02-29\n  ```\n/);
  assert.match(repaired.stdout, /had mistakes\n\n[^\n]+\n\n- docs\/decisions\/open\.md:1: open is missing date frontmatter\n$/);
  assert.match(compass(repo, "diff", "--base", "missing").stderr, /^Cannot compare with missing\. Fetch .*--base <rev>/);
  assert.match(compass(repo, "diff").stderr, /^Cannot compare with origin\/main\./);

  put(repo, "docs/principles.md", `${principles}\n## Invalid heading\n`);
  const invalid = compass(repo, "diff", "--base", base);
  assert.equal(invalid.status, 0, invalid.stderr);
  assert.match(invalid.stdout, /\n## The records have mistakes\n\n[^\n]+\n\n- docs\/principles\.md:9: malformed H2[^\n]+\n\n## The earlier/);
});
