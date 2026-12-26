import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import {
  cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readlinkSync, realpathSync, rmSync, symlinkSync, writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test, type TestContext } from "node:test";
import { fileURLToPath } from "node:url";
import omp from "../skills/compass/extensions/omp.ts";
import pi from "../skills/compass/extensions/pi.ts";
import tool from "../skills/compass/package.json" with { type: "json" };

const source = fileURLToPath(new URL("../skills/compass", import.meta.url));
const launcher = join(source, "scripts/compass");
/** The launcher of a repository's own copy. */
const installed = ".agents/skills/compass/scripts/compass";
const env: NodeJS.ProcessEnv = { ...process.env };
for (const key of Object.keys(env)) {
  if (/^(?:GITHUB_|COPILOT_|INPUT_)/.test(key)) {
    delete env[key];
  }
}

const broken = "# Principles\n\n## Not A Slug\n";
const decision = "---\ndate: 2024-02-29\nprinciples: [clean-use]\n---\n\n# open\n\n**Choice.** Keep it local.\n";
const principles = "# Principles\n\n## clean-use\n\nKeep usage clear.\n\n- Boundary: Stay lean.\n";

function fixture(t: TestContext, files: Record<string, string> = {}): string {
  const repo = realpathSync(mkdtempSync(join(tmpdir(), "compass-test-")));
  t.after(() => {
    rmSync(repo, { recursive: true, force: true });
  });
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(repo, path)), { recursive: true });
    writeFileSync(join(repo, path), text);
  }
  return repo;
}

function run(cwd: string, args: string[], { input = "", extraEnv = {}, command = launcher } = {}) {
  const result = spawnSync(command, args, { cwd, input, encoding: "utf8", env: { ...env, ...extraEnv } });
  if (result.error) {
    throw result.error;
  }
  return result;
}

function git(cwd: string, ...args: string[]): string {
  return execFileSync("git", args, { cwd, encoding: "utf8" }).trim();
}

function commit(repo: string): string {
  git(repo, "add", "--all");
  git(repo, "-c", "user.name=Compass Test", "-c", "user.email=compass@example.invalid",
    "-c", `core.hooksPath=${join(repo, ".disabled-hooks")}`, "commit", "--quiet", "--allow-empty", "--no-gpg-sign", "-m", "Snapshot");
  return git(repo, "rev-parse", "HEAD");
}

void test("a symlinked launcher runs the check instead of passing silently", (t) => {
  const repo = fixture(t, { "compass.json": '{"version":1}', "docs/principles.md": broken });
  mkdirSync(join(repo, "bin"));
  symlinkSync(launcher, join(repo, "bin/first"));
  symlinkSync("first", join(repo, "bin/second"));
  const result = run(repo, ["check"], { command: join(repo, "bin/second") });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /docs\/principles\.md:3: malformed H2/);
});

void test("commands find the project from a subdirectory and fail where there is none", (t) => {
  const repo = fixture(t, { "compass.json": '{"version":1}', "docs/principles.md": broken, "src/deep/file": "", "vendor/tool/file": "" });
  assert.match(run(join(repo, "src/deep"), ["check"]).stderr, /docs\/principles\.md:3: malformed H2/);

  git(join(repo, "vendor/tool"), "init", "--quiet");
  const nested = run(join(repo, "vendor/tool"), ["check"]);
  assert.equal(nested.status, 1);
  assert.equal(nested.stdout, "");
  assert.match(nested.stderr, /No compass\.json found for .*vendor\/tool.*compass init/);
});

void test("compass.json rejects newer formats, typos and directories outside the repository", (t) => {
  for (const [config, error] of [
    ['{"version":2}', /format version 2 needs a newer Compass/],
    ['{"version":1,"rot":"docs"}', /unknown key "rot"/],
    ['{"version":1,"root":"../docs"}', /inside the repository/],
    ['{"version":1,"root":"/docs"}', /inside the repository/],
    ['{"root":"docs"}', /version must be 1/],
    ["{", /^compass\.json: /],
  ] as const) {
    const result = run(fixture(t, { "compass.json": config }), ["check"]);
    assert.equal(result.status, 1, config);
    assert.match(result.stderr, error);
  }
});

void test("a project below the Git root compares and traces its own records", (t) => {
  const repo = fixture(t, { "app/compass.json": '{"version":1}', "app/docs/principles.md": principles, "app/docs/decisions/open.md": decision });
  git(repo, "init", "--quiet", "--initial-branch=master");
  const base = commit(repo);
  git(repo, "update-ref", "refs/remotes/origin/master", base);
  writeFileSync(join(repo, "app/docs/decisions/open.md"), decision.replace("local", "remote"));
  const app = join(repo, "app");

  const diff = run(app, ["diff"], { extraEnv: { GITHUB_SERVER_URL: "https://github.com", GITHUB_REPOSITORY: "o/r", GITHUB_SHA: "abc" } });
  assert.equal(diff.status, 0, diff.stderr);
  assert.match(diff.stdout, /\*\*Edited\*\* `open`.*\(<https:\/\/github\.com\/o\/r\/blob\/abc\/app\/docs\/principles\.md#clean-use>\)/);

  git(repo, "rm", "--quiet", "--force", "app/docs/decisions/open.md");
  mkdirSync(join(app, "docs/decisions"), { recursive: true });
  writeFileSync(join(app, "docs/decisions/next.md"), decision.replace("clean-use]", "clean-use]\nsupersedes: [open]").replace("# open", "# next"));
  commit(repo);
  assert.match(run(app, ["history", "open"]).stdout, /Replacement chain: open -> next \(active at docs\/decisions\/next\.md:1\)/);
});

void test("diff follows a moved record directory", (t) => {
  const repo = fixture(t, { "compass.json": '{"version":1}', "docs/principles.md": principles });
  git(repo, "init", "--quiet");
  const base = commit(repo);
  mkdirSync(join(repo, "docs/compass"));
  git(repo, "mv", "docs/principles.md", "docs/compass/principles.md");
  writeFileSync(join(repo, "compass.json"), '{"version":1,"root":"docs/compass"}');
  const result = run(repo, ["diff", "--base", base]);
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /\*\*Edited\*\* `clean-use` \(`docs\/principles\.md` → `docs\/compass\/principles\.md`\)/);
});

void test("init sets up a repository that passes its first check, and changes nothing when repeated", (t) => {
  const repo = fixture(t, { "AGENTS.md": "# Agents\n\nUse tabs.", ".gitignore": "dist/", "src/file": "" });
  git(repo, "init", "--quiet", "--initial-branch=trunk");
  git(repo, "remote", "add", "origin", "git@github.com:o/r.git");
  const base = commit(repo);
  git(repo, "update-ref", "refs/remotes/origin/trunk", base);
  git(repo, "symbolic-ref", "refs/remotes/origin/HEAD", "refs/remotes/origin/trunk");

  const first = run(join(repo, "src"), ["init", "--root", "docs/compass"]);
  assert.equal(first.status, 0, first.stderr);
  assert.deepEqual(JSON.parse(readFileSync(join(repo, "compass.json"), "utf8")), { version: 1, root: "docs/compass" });
  assert.match(readFileSync(join(repo, "AGENTS.md"), "utf8"), /^# Agents\n\nUse tabs\.\n\n## Compass\n[\s\S]*`docs\/compass\/goals\.md`/);
  assert.equal(readFileSync(join(repo, ".gitignore"), "utf8"), "dist/\n.compass/\n");
  assert.match(readFileSync(join(repo, ".github/workflows/compass.yml"), "utf8"), /branches: \[trunk\]/);
  assert.equal(run(repo, ["check"]).status, 0);

  commit(repo);
  for (const command of [launcher, join(repo, installed)]) {
    const again = run(repo, ["init"], { command });
    assert.equal(again.status, 0, again.stderr);
    assert.equal(git(repo, "status", "--porcelain"), "", command);
  }
  assert.match(run(repo, ["init", "--root", "docs"]).stderr, /already sets root to "docs\/compass"/);
});

void test("init refuses a directory with foreign records and writes nothing", (t) => {
  const repo = fixture(t, { "docs/decisions/0001-use-postgres.md": "# 1. Use Postgres\n\nAccepted.\n" });
  const refused = run(repo, ["init"]);
  assert.equal(refused.status, 1);
  assert.match(refused.stderr, /0001-use-postgres\.md:1:[\s\S]*--root docs\/compass/);
  assert.equal(existsSync(join(repo, "compass.json")), false);
  assert.equal(existsSync(join(repo, "docs/goals.md")), false);
  assert.equal(run(repo, ["init", "--root", "docs/compass"]).status, 0);
  assert.equal(run(repo, ["check"]).status, 0);
});

/** Run every hook command that a hooks file defines for an event, the way its agent would. */
function runHooks(repo: string, file: string, event: string, payload: object, extraEnv = {}): string {
  const { hooks } = JSON.parse(readFileSync(join(repo, file), "utf8")) as {
    hooks: Record<string, { command?: string; bash?: string; hooks?: { command: string }[] }[]>;
  };
  const commands = (hooks[event] ?? []).flatMap((entry) => entry.hooks?.map(({ command }) => command) ?? entry.bash ?? []);
  return commands.map((command) => {
    const result = run(repo, ["-c", command], {
      command: "sh", input: JSON.stringify({ cwd: repo, ...payload }), extraEnv: { CLAUDE_PROJECT_DIR: repo, ...extraEnv },
    });
    assert.equal(result.status, 0, result.stderr);
    return result.stdout;
  }).join("");
}

void test("a fresh clone runs every integration from its own copy, whatever its package type", async (t) => {
  const origin = fixture(t, { "package.json": '{"type":"commonjs"}', ".gitignore": "bin/\ndist/\nlib/\n" });
  git(origin, "init", "--quiet");
  assert.equal(run(origin, ["init"]).status, 0);
  commit(origin);
  const clone = join(fixture(t), "clone with spaces");
  git(origin, "clone", "--quiet", origin, clone);

  assert.equal(run(clone, ["check"], { command: join(clone, installed) }).status, 0);
  assert.equal(run(clone, ["check"], { command: join(clone, ".claude/skills/compass/scripts/compass") }).status, 0);
  const orientation = new RegExp(`CLI: ${clone}/${installed}`);
  assert.match(runHooks(clone, ".claude/settings.json", "SessionStart", {}), orientation);
  assert.match(runHooks(clone, ".codex/hooks.json", "SessionStart", {}), orientation);
  assert.match(runHooks(clone, ".github/hooks/compass.json", "sessionStart", { sessionId: "s" }), orientation);

  // omp and pi load the forwarding file with their own TypeScript loaders; Node.js can only load its target.
  for (const host of ["omp", "pi"]) {
    const forward = join(clone, `.${host}/extensions/compass.ts`);
    const [, target = ""] = /from "([^"]+)"/.exec(readFileSync(forward, "utf8")) ?? [];
    const extension = (await import(join(dirname(forward), target))) as { default: unknown };
    assert.equal(typeof extension.default, "function", host);
  }
});

void test("Copilot CLI gets one answer although it also runs Claude Code's hooks", (t) => {
  const repo = fixture(t);
  git(repo, "init", "--quiet");
  assert.equal(run(repo, ["init"]).status, 0);
  writeFileSync(join(repo, "docs/principles.md"), broken);
  const copilot = { COPILOT_HOOK_DEPTH: "1" };
  for (const [event, shared] of [["sessionStart", "SessionStart"], ["userPromptSubmitted", "UserPromptSubmit"], ["agentStop", "Stop"]] as const) {
    const prompt = "always use tabs";
    const own = runHooks(repo, ".github/hooks/compass.json", event, { sessionId: "s", prompt }, copilot);
    assert.match(own, event === "agentStop" ? /^\{"decision":"block"/ : /^\{"additionalContext":/);
    assert.equal(runHooks(repo, ".claude/settings.json", shared, { hook_event_name: shared, session_id: "s", prompt }, copilot), "", shared);
  }
});

void test("init adds its hooks to shared settings and leaves everything else in them alone", (t) => {
  const settings = { permissions: { allow: ["Bash(ls)"] }, hooks: { Stop: [{ hooks: [{ type: "command", command: "./mine" }] }] } };
  const repo = fixture(t, { ".claude/settings.json": `${JSON.stringify(settings, null, "\t")}\n` });
  assert.equal(run(repo, ["init"]).status, 0);
  const text = readFileSync(join(repo, ".claude/settings.json"), "utf8");
  const merged = JSON.parse(text) as { permissions: unknown; hooks: Record<string, unknown[]> };
  assert.match(text, /^\{\n\t"permissions"/);
  assert.deepEqual(merged.permissions, settings.permissions);
  assert.deepEqual(merged.hooks.Stop?.[0], settings.hooks.Stop[0]);
  assert.equal(merged.hooks.Stop?.length, 2);

  // An owner may tune the hook that Compass added.
  const tuned = text.replaceAll('"timeout": 30', '"timeout": 5');
  writeFileSync(join(repo, ".claude/settings.json"), tuned);
  assert.equal(run(repo, ["init"]).status, 0);
  assert.equal(readFileSync(join(repo, ".claude/settings.json"), "utf8"), tuned);
});

void test("init stops before writing when a file is not its own to change", (t) => {
  for (const [path, text] of [
    [".claude/settings.json", "{ // comment\n}"],
    [".claude/settings.json", '{"hooks":{"Stop":{}}}'],
    [".codex/hooks.json", "[]"],
    [".agents/skills/compass/SKILL.md", "Another skill"],
    [".claude/skills/compass/SKILL.md", "Another skill"],
    [".omp/extensions/compass.ts", "export default () => {};"],
  ] as const) {
    const repo = fixture(t, { [path]: text });
    git(repo, "init", "--quiet");
    commit(repo);
    const result = run(repo, ["init"]);
    assert.equal(result.status, 1, path);
    assert.match(result.stderr, new RegExp(path.replace("/SKILL.md", "")));
    assert.equal(git(repo, "status", "--porcelain"), "", path);
  }
});

void test("init accepts a shared skills directory and warns about files Git ignores", (t) => {
  const repo = fixture(t, { ".gitignore": ".pi/\n", ".agents/skills/other/SKILL.md": "Other" });
  mkdirSync(join(repo, ".claude"));
  symlinkSync("../.agents/skills", join(repo, ".claude/skills"));
  git(repo, "init", "--quiet");
  const result = run(repo, ["init"]);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(readlinkSync(join(repo, ".claude/skills")), "../.agents/skills");
  assert.equal(existsSync(join(repo, ".agents/skills/other/SKILL.md")), true);
  assert.match(result.stdout, /Git ignores these files[^\n]*\n\.pi\/extensions\/compass\.ts\n$/);
});

void test("init below the Git root installs next to that compass.json", (t) => {
  const repo = fixture(t, { "app/compass.json": '{"version":1}' });
  git(repo, "init", "--quiet");
  const app = join(repo, "app");
  assert.equal(run(app, ["init"]).status, 0);
  assert.equal(existsSync(join(repo, "compass.json")), false);
  assert.match(runHooks(app, ".codex/hooks.json", "SessionStart", {}), /app\/\.agents\/skills\/compass/);
});

void test("update replaces the copy with the latest release of the same major version", (t) => {
  const repo = fixture(t);
  git(repo, "init", "--quiet");
  assert.equal(run(repo, ["init"]).status, 0);
  writeFileSync(join(repo, "docs/principles.md"), principles);
  writeFileSync(join(repo, ".agents/skills/compass/src/stale.mts"), "");

  const release = fixture(t);
  cpSync(source, join(release, "skills/compass"), { recursive: true });
  const manifest = join(release, "skills/compass/package.json");
  writeFileSync(manifest, readFileSync(manifest, "utf8").replace(tool.version, "1.99.0"));
  git(release, "init", "--quiet");
  commit(release);
  const gitConfig = { GIT_CONFIG_COUNT: "1", GIT_CONFIG_KEY_0: `url.file://${release}.insteadOf`, GIT_CONFIG_VALUE_0: tool.homepage };
  const update = () => run(repo, ["update"], { command: join(repo, installed), extraEnv: gitConfig });

  const missing = update();
  assert.equal(missing.status, 1);
  assert.match(missing.stderr, /git clone failed: .*v1 not found/);
  assert.equal(run(repo, ["--version"], { command: join(repo, installed) }).stdout.trim(), tool.version);

  git(release, "tag", "--no-sign", "v1");
  const updated = update();
  assert.equal(updated.status, 0, updated.stderr);
  assert.match(updated.stdout, new RegExp(`installed \\.agents/skills/compass \\(${tool.version} → 1\\.99\\.0\\)`));
  assert.equal(run(repo, ["--version"], { command: join(repo, installed) }).stdout.trim(), "1.99.0");
  assert.equal(existsSync(join(repo, ".agents/skills/compass/src/stale.mts")), false);
  assert.equal(readFileSync(join(repo, "docs/principles.md"), "utf8"), principles);
});

void test("accepting a staged spec keeps the owner's words until the spec exists", (t) => {
  const repo = fixture(t, { "compass.json": '{"version":1}' });
  const input = JSON.stringify({ kind: "spec", slug: "session", summary: "Demo", quote: "owner said so", body: "Long contract" });
  assert.equal(run(repo, ["inbox", "add"], { input }).status, 0);
  const early = run(repo, ["inbox", "resolve", "spec:session", "--accept"]);
  assert.equal(early.status, 1);
  assert.match(early.stderr, /Add "## session" to docs\/specs\/<area>\.md[\s\S]*owner said so[\s\S]*Long contract/);
  assert.match(run(repo, ["inbox", "list"]).stdout, /spec:session/);

  mkdirSync(join(repo, "docs/specs"), { recursive: true });
  writeFileSync(join(repo, "docs/specs/app.md"), "## session\n\nLong contract\n");
  assert.equal(run(repo, ["inbox", "resolve", "spec:session", "--accept"]).status, 0);
  assert.match(run(repo, ["inbox", "list"]).stdout, /empty/);

  assert.equal(run(repo, ["inbox", "add"], { input: '{"kind":"goal","slug":"ship","summary":"Ship","quote":"by May"}' }).status, 0);
  assert.match(run(repo, ["inbox", "resolve", "goal:ship", "--accept"]).stdout, /docs\/goals\.md[\s\S]*by May/);
});

void test("hooks stay silent outside Compass repositories", (t) => {
  const cwd = fixture(t);
  for (const event of ["session-start", "prompt", "stop"]) {
    const result = run(cwd, ["hook", event], { input: JSON.stringify({ cwd, prompt: "always use tabs" }) });
    assert.deepEqual([result.status, result.stdout, result.stderr], [0, "", ""], event);
  }
});

void test("hooks answer each host in the shape it accepts", (t) => {
  const cwd = fixture(t, { "compass.json": '{"version":1}', "docs/goals.md": "# Goals\n\n## Active — Core\n" });
  const start = (payload: object): unknown =>
    JSON.parse(run(cwd, ["hook", "session-start"], { input: JSON.stringify({ cwd, ...payload }) }).stdout);
  const text = /^\[Compass\] [\s\S]*Current goal: Active — Core\n/;

  // Codex rejects unknown fields and Copilot ignores nested ones, so compare the exact shape.
  const claude = start({}) as { hookSpecificOutput: { additionalContext: string } };
  assert.match(claude.hookSpecificOutput.additionalContext, text);
  assert.deepEqual(claude, { hookSpecificOutput: { hookEventName: "SessionStart", additionalContext: claude.hookSpecificOutput.additionalContext } });
  const additionalContext = claude.hookSpecificOutput.additionalContext;
  assert.deepEqual(start({ sessionId: "s" }), { additionalContext });

  const prompt = (text: string) => run(cwd, ["hook", "prompt"], { input: JSON.stringify({ cwd, prompt: text }) }).stdout;
  assert.match(prompt("以后都不用 npm"), /"hookEventName":"UserPromptSubmit"/);
  assert.equal(prompt("fix the typo"), "");
});

void test("the stop hook blocks once per turn on invalid records or a broken compass.json", (t) => {
  const cwd = fixture(t, { "compass.json": '{"version":1}', "docs/principles.md": broken });
  const stop = (payload: object) => run(cwd, ["hook", "stop"], { input: JSON.stringify({ cwd, ...payload }) }).stdout;
  assert.match(stop({ stop_hook_active: false }), /^\{"decision":"block","reason":.*malformed H2/);
  assert.equal(stop({ stop_hook_active: true }), "");
  writeFileSync(join(cwd, "compass.json"), "{");
  assert.match(stop({}), /compass\.json: /);
  writeFileSync(join(cwd, "compass.json"), '{"version":1}');
  writeFileSync(join(cwd, "docs/principles.md"), principles);
  assert.equal(stop({}), "");
});

void test("a missing or old Node.js is reported", (t) => {
  const repo = fixture(t, { "compass.json": '{"version":1}', "path/node": "#!/bin/sh\nexit 78\n" });
  const tools = join(repo, "path");
  for (const tool of ["readlink", "dirname"]) {
    symlinkSync(execFileSync("sh", ["-c", `command -v ${tool}`], { encoding: "utf8" }).trim(), join(tools, tool));
  }
  const sh = execFileSync("sh", ["-c", "command -v sh"], { encoding: "utf8" }).trim();
  execFileSync("chmod", ["+x", join(tools, "node")]);
  for (const kind of ["old", "missing"]) {
    if (kind === "missing") {
      rmSync(join(tools, "node"));
    }
    const result = run(repo, [launcher, "hook", "stop"], { command: sh, extraEnv: { PATH: tools } });
    assert.equal(result.status, 1, kind);
    assert.match(result.stderr, /Node\.js 22\.18 or newer is required/);
  }
});

void test("the pi and omp extensions nudge once per turn, then let the agent finish", (t) => {
  const cwd = fixture(t, { "compass.json": '{"version":1}', "docs/principles.md": broken });
  type Handler = (...args: unknown[]) => unknown;
  const host = () => {
    const handlers = new Map<string, Handler>();
    return {
      handlers,
      call: (event: string, ...args: unknown[]) => handlers.get(event)?.(...args),
      api: { on: (event: string, handler: Handler) => handlers.set(event, handler), setLabel() {}, registerCommand() {} },
    };
  };

  const forPi = host();
  pi(forPi.api as unknown as Parameters<typeof pi>[0]);
  for (let turn = 0; turn < 2; turn++) {
    const opening = forPi.call("before_agent_start", { messageType: "user", prompt: "hi" }, { cwd });
    assert.equal(opening !== undefined, turn === 0, "orientation belongs to the first prompt only");
    assert.match(JSON.stringify(forPi.call("agent_before_settle", { entries: ["kept"] }, { cwd })), /^\{"entries":\["kept",.*malformed H2.*"continue":true\}$/);
    assert.equal(forPi.call("agent_before_settle", { entries: [] }, { cwd }), undefined);
  }

  const forOmp = host();
  omp(forOmp.api as unknown as Parameters<typeof omp>[0]);
  const ctx = { cwd, agent: { kind: "main" } };
  assert.match(JSON.stringify(forOmp.call("session_stop", { stop_hook_active: false }, ctx)), /"decision":"block"/);
  assert.equal(forOmp.call("session_stop", { stop_hook_active: true }, ctx), undefined);
});

void test("the omp extension asks for a review only when code changed and records did not", (t) => {
  const cwd = fixture(t, { "compass.json": '{"version":1}' });
  const handlers = new Map<string, (...args: unknown[]) => unknown>();
  omp({ on: (event: string, handler: (...args: unknown[]) => unknown) => handlers.set(event, handler), setLabel() {}, registerCommand() {} } as unknown as Parameters<typeof omp>[0]);
  const ctx = { cwd, agent: { kind: "main" } };
  const turn = (...edits: string[]) => {
    handlers.get("before_agent_start")?.({ reason: "prompt", prompt: "go" }, ctx);
    for (const input of edits) {
      handlers.get("tool_result")?.({ toolName: "edit", input: { input }, isError: false }, ctx);
    }
    return handlers.get("session_stop")?.({ stop_hook_active: false }, ctx);
  };
  const open = (path: string) => `@@:open ${path}\n@@:find\na\n@@:rep\nb\n`;
  assert.match(JSON.stringify(turn(open("lib/a.py"))), /code changed and no record was reviewed/);
  assert.equal(turn(open("lib/a.py") + open(join(cwd, "docs/specs/a.md"))), undefined);
  assert.equal(turn(open("README.md"), open("/elsewhere/a.py"), open("local://plan.txt")), undefined);
});
