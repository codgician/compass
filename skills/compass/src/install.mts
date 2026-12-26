import { spawnSync } from "node:child_process";
import {
  existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, symlinkSync, writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import tool from "../package.json" with { type: "json" };
import { errorMessage, ifPresent } from "./config.mts";
import { git, gitOutput } from "./git.mts";
import { hookEvents, type HookEvent } from "./hook.mts";

/** Where a repository keeps its copy of this tool. Agents, hooks and CI all run it from here. */
const toolPath = ".agents/skills/compass";
/** Claude Code reads skills only from here. */
const linkPath = ".claude/skills/compass";
export const cliPath = `${toolPath}/scripts/compass`;

const runningTool = fileURLToPath(new URL("..", import.meta.url));
const hookNames = Object.entries(hookEvents) as [HookEvent, string][];
const copilotEvents: Record<HookEvent, string> = {
  "session-start": "sessionStart",
  prompt: "userPromptSubmitted",
  stop: "agentStop",
};

const json = (value: unknown, indent: string | number = 2) => `${JSON.stringify(value, null, indent)}\n`;

const copilotHooks = json({
  version: 1,
  hooks: Object.fromEntries(hookNames.map(([event]) =>
    [copilotEvents[event], [{ type: "command", bash: `./${cliPath} hook ${event}`, timeoutSec: 30 }]])),
});

const extension = (host: string) => `export { default } from "../../${toolPath}/extensions/${host}.ts";\n`;

/** Files that belong to Compass alone. */
const ownFiles: [path: string, text: string][] = [
  [".github/hooks/compass.json", copilotHooks],
  [".omp/extensions/compass.ts", extension("omp")],
  [".pi/extensions/compass.ts", extension("pi")],
];

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Add Compass to a hooks file that Claude Code or Codex shares with other tools, keeping the rest of it. */
function withHooks(path: string, current: string | undefined, cli: string): string {
  let settings: unknown;
  try {
    settings = JSON.parse(current?.trim() ? current : "{}");
  } catch (error) {
    throw new Error(`Cannot add hooks to ${path}: ${errorMessage(error)}`);
  }
  const hooks = isObject(settings) ? settings.hooks ?? {} : undefined;
  if (!isObject(settings) || !isObject(hooks)) {
    throw new Error(`Cannot add hooks to ${path}: expected a JSON object whose "hooks" is an object`);
  }
  let changed = false;
  for (const [event, name] of hookNames) {
    const groups = hooks[name] ?? [];
    if (!Array.isArray(groups)) {
      throw new Error(`Cannot add hooks to ${path}: "hooks.${name}" is not an array`);
    }
    if (!JSON.stringify(groups).includes(`${cliPath}`)) {
      hooks[name] = [...groups, { hooks: [{ type: "command", command: `${cli} hook ${event}`, timeout: 30 }] }];
      changed = true;
    }
  }
  return changed || current === undefined ? json({ ...settings, hooks }, current?.match(/^\{\r?\n([ \t]+)/)?.[1]) : current;
}

/** Everything that connects agents to the tool. Throws, before anything is written, if a file is not ours to change. */
export function agentFiles(repo: string): [path: string, text: string][] {
  for (const path of [toolPath, linkPath]) {
    if (existsSync(join(repo, path)) && !existsSync(join(repo, path, "src/cli.mts"))) {
      throw new Error(`${path} exists and is not the Compass tool. Move it away, then try again.`);
    }
  }
  const read = (path: string) => ifPresent(() => readFileSync(join(repo, path), "utf8"));
  for (const [path] of ownFiles) {
    if (read(path)?.includes(toolPath) === false) {
      throw new Error(`${path} exists and does not come from Compass. Move it away, then try again.`);
    }
  }
  const prefix = git(repo, "rev-parse", "--show-prefix").stdout.trim();
  const shared: [path: string, cli: string][] = [
    [".claude/settings.json", `"$CLAUDE_PROJECT_DIR"/${cliPath}`],
    [".codex/hooks.json", `"$(git rev-parse --show-toplevel)/${prefix}${cliPath}"`],
  ];
  return [...shared.map(([path, cli]): [string, string] => [path, withHooks(path, read(path), cli)]), ...ownFiles];
}

/** Put the running version of the tool into the repository and return the paths written. */
export function installTool(repo: string): string[] {
  const target = join(repo, toolPath);
  const link = join(repo, linkPath);
  const written: string[] = [];
  const real = (path: string) => ifPresent(() => realpathSync(path));

  if (real(target) === realpathSync(runningTool)) {
    console.log(`kept     ${toolPath} (${tool.version})`);
  } else {
    const manifest = ifPresent(() => readFileSync(join(target, "package.json"), "utf8"));
    const previous = manifest?.match(/"version": "([^"]+)"/)?.[1];
    const put = (path: string, data: string | Buffer) => {
      mkdirSync(dirname(join(target, path)), { recursive: true });
      writeFileSync(join(target, path), data, { mode: path === "scripts/compass" ? 0o755 : 0o644 });
      written.push(`${toolPath}/${path}`);
    };
    rmSync(target, { recursive: true, force: true });
    for (const entry of readdirSync(runningTool, { recursive: true, withFileTypes: true })) {
      if (entry.isFile()) {
        const source = join(entry.parentPath, entry.name);
        put(relative(runningTool, source).replaceAll("\\", "/"), readFileSync(source));
      }
    }
    // Collapse the copy in GitHub diffs, and keep the launcher runnable where Git converts line endings.
    put(".gitattributes", "* text eol=lf linguist-generated\n");
    console.log(`installed ${toolPath} (${previous && previous !== tool.version ? `${previous} → ` : ""}${tool.version})`);
  }

  if (real(link) === real(target)) {
    console.log(`kept     ${linkPath}`);
  } else {
    rmSync(link, { recursive: true, force: true });
    mkdirSync(dirname(link), { recursive: true });
    symlinkSync(`../../${toolPath}`, link);
    written.push(linkPath);
    console.log(`created  ${linkPath}`);
  }
  return written;
}

/** Fetch the latest compatible release and let it install itself. */
export function update(repo: string): number {
  const [major = ""] = tool.version.split(".");
  const checkout = mkdtempSync(join(tmpdir(), "compass-update-"));
  try {
    gitOutput(repo, "clone", "--quiet", "--depth=1", "--branch", `v${major}`, tool.homepage, checkout);
    const { status, error } = spawnSync(
      process.execPath,
      [join(checkout, "skills/compass/src/main.mjs"), "init", "--repo", repo],
      { stdio: "inherit" },
    );
    if (error) {
      throw error;
    }
    return status ?? 1;
  } finally {
    rmSync(checkout, { recursive: true, force: true });
  }
}
