// Set up or update Compass in a repository: node install.mts [<directory>] [--root <record directory>]
// This file is not copied. `compass update` runs the one from the version it fetches.
import {
  appendFileSync, existsSync, mkdirSync, readdirSync, readFileSync, realpathSync, rmSync, symlinkSync, writeFileSync,
} from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import tool from "./skills/compass/package.json" with { type: "json" };
import {
  configFile, configVersion, defaultRoot, errorMessage, findProject, ifPresent, projectAt, requireRoot, type Project,
} from "./skills/compass/src/config.mts";
import { defaultBranch, git } from "./skills/compass/src/git.mts";
import { checkProject } from "./skills/compass/src/records.mts";

/** Where a repository keeps its copy. Agents, hooks and CI all run it from here. */
const toolPath = ".agents/skills/compass";
/** Claude Code reads skills only from here. */
const linkPath = ".claude/skills/compass";
const cliPath = `${toolPath}/scripts/compass`;

const here = dirname(fileURLToPath(import.meta.url));
const source = join(here, "skills/compass");
const commit = process.env.COMPASS_COMMIT ?? git(here, "describe", "--always", "--dirty", "--exclude=*").stdout.trim();
const version = `${tool.version}${commit ? `+${commit}` : ""}`;

const goalsTemplate = `# Goals

<!-- One heading per goal: "Active — <goal>" for the current one, "Next — <goal>" after it. List exit criteria as a checklist. -->
`;

const agentsSection = ({ root, goals, principles }: Project) => `## Compass

This repository records its goals, principles, facts, decisions and specs in \`${root}/\` with [Compass](${tool.homepage}).

- Before changing behavior, use the \`compass\` skill and read \`${goals}\`, \`${principles}\`, and the decisions and specs you touch.
- What someone has to know when they change certain code is a comment there, in words. Records hold what nobody would see there: goals and priorities, demands and conventions for other code, what was ruled out, and promises to others. Do not repeat records in this file or in other Markdown.
- Before handing off, run \`${cliPath} check\`.
`;

const workflow = (branch: string) => `name: Compass

on:
  pull_request:
  push:
    branches: [${branch}]

permissions:
  contents: read

jobs:
  compass:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v7
        with:
          fetch-depth: 0
          persist-credentials: false
      - uses: actions/setup-node@v7
        with:
          node-version: 24
          package-manager-cache: false
      - run: ${cliPath} check
      # Adds what changed in the records, and the decisions it affects, to the job summary.
      - if: \${{ !github.event.created && !github.event.forced }}
        run: ${cliPath} diff --base \${{ github.event_name == 'push' && github.event.before || 'HEAD^1' }}
`;

const json = (value: unknown, indent: string | number = 2) => `${JSON.stringify(value, null, indent)}\n`;
const extension = (host: string) => `export { default } from "../../${toolPath}/extensions/${host}.ts";\n`;

/** Files that belong to Compass alone. */
const ownFiles: [path: string, text: string][] = [
  [".github/hooks/compass.json", json({
    version: 1,
    hooks: {
      sessionStart: [{ type: "command", bash: `./${cliPath} hook session-start`, timeoutSec: 30 }],
    },
  })],
  [".omp/extensions/compass.ts", extension("omp")],
  [".pi/extensions/compass.ts", extension("pi")],
];

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Add the hook to a file that Claude Code or Codex shares with other tools, keeping the rest of it. */
function withHooks(path: string, current: string | undefined, cli: string): string {
  let settings: unknown;
  try {
    settings = JSON.parse(current?.trim() || "{}");
  } catch (error) {
    throw new Error(`Cannot add hooks to ${path}: ${errorMessage(error)}`);
  }
  const hooks = isObject(settings) ? settings.hooks ?? {} : undefined;
  if (!isObject(settings) || !isObject(hooks)) {
    throw new Error(`Cannot add hooks to ${path}: expected a JSON object whose "hooks" is an object`);
  }
  const { SessionStart: starts = [], Stop: stops } = hooks;
  if (!Array.isArray(starts)) {
    throw new Error(`Cannot add hooks to ${path}: "hooks.SessionStart" is not an array`);
  }
  const ours = (value: unknown) => JSON.stringify(value).includes(cliPath);
  let changed = false;
  if (!ours(starts)) {
    hooks.SessionStart = [...starts, { hooks: [{ type: "command", command: `${cli} hook session-start`, timeout: 30 }] }];
    changed = true;
  }
  // Earlier versions also ran when an agent finished.
  if (Array.isArray(stops) && ours(stops)) {
    const others: unknown[] = stops.filter((group) => !(isObject(group) && Array.isArray(group.hooks) && ours(group) && group.hooks.every(ours)));
    changed ||= others.length < stops.length;
    if (others.length) {
      hooks.Stop = others;
    } else {
      delete hooks.Stop;
    }
  }
  return changed || current === undefined ? json({ ...settings, hooks }, current?.match(/^\{\r?\n([ \t]+)/)?.[1]) : current;
}

/** Everything that makes agents run the copy. Throws, before anything is written, if a file is not ours to change. */
function agentFiles(repo: string): [path: string, text: string][] {
  for (const path of [toolPath, linkPath]) {
    if (existsSync(join(repo, path)) && !existsSync(join(repo, path, "src/cli.mts"))) {
      throw new Error(`${path} exists and is not Compass. Move it away, then try again.`);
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

/** Replace the repository's copy with this version and return the paths written. */
function copyTool(repo: string): string[] {
  const target = join(repo, toolPath);
  const link = join(repo, linkPath);
  const written: string[] = [];
  const real = (path: string) => ifPresent(() => realpathSync(path));

  if (real(target) === realpathSync(source)) {
    console.log(`kept     ${toolPath}`);
  } else {
    const previous = ifPresent(() => readFileSync(join(target, "package.json"), "utf8"))?.match(/"version": "([^"]+)"/)?.[1];
    const put = (path: string, data: string | Buffer) => {
      mkdirSync(dirname(join(target, path)), { recursive: true });
      writeFileSync(join(target, path), data, { mode: path === "scripts/compass" ? 0o755 : 0o644 });
      written.push(`${toolPath}/${path}`);
    };
    rmSync(target, { recursive: true, force: true });
    for (const entry of readdirSync(source, { recursive: true, withFileTypes: true })) {
      if (entry.isFile()) {
        const file = join(entry.parentPath, entry.name);
        put(relative(source, file), readFileSync(file));
      }
    }
    put("package.json", json({ ...tool, version }));
    // Collapse the copy in GitHub diffs, and keep the launcher runnable where Git converts line endings.
    put(".gitattributes", "* text eol=lf linguist-generated\n");
    console.log(`copied   ${toolPath} (${previous && previous !== version ? `${previous} → ` : ""}${version})`);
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

/** Never overwrites records or other tools' settings. */
function install(start: string, requestedRoot: string | undefined): void {
  const toplevel = git(start, "rev-parse", "--show-toplevel");
  if (toplevel.status !== 0) {
    throw new Error(`${start} is not in a Git repository`);
  }
  const existing = findProject(start);
  if (existing && requestedRoot !== undefined && requestedRoot !== existing.root) {
    throw new Error(`${configFile} already sets root to ${JSON.stringify(existing.root)}`);
  }
  const project = existing ?? projectAt(toplevel.stdout.trim(), requireRoot(requestedRoot ?? defaultRoot));
  const { repo } = project;

  // Adopting files another tool owns would leave a repository whose first check fails.
  const { errors } = checkProject(project);
  if (errors.length && !existing) {
    throw new Error(`${project.root}/ already has files that are not Compass records:\n${errors.join("\n")}\nChoose another directory, for example: --root ${project.root}/compass`);
  }
  const agents = agentFiles(repo);
  const written = copyTool(repo);

  function put(path: string, text: string, overwrite = false): void {
    const destination = join(repo, path);
    const current = ifPresent(() => readFileSync(destination, "utf8"));
    if (current !== undefined && (!overwrite || current === text)) {
      console.log(`kept     ${path}`);
      return;
    }
    mkdirSync(dirname(destination), { recursive: true });
    writeFileSync(destination, text);
    written.push(path);
    console.log(`${current === undefined ? "created " : "updated "} ${path}`);
  }

  function append(path: string, text: string, present: RegExp): void {
    const current = ifPresent(() => readFileSync(join(repo, path), "utf8"));
    if (!current || present.test(current)) {
      put(path, text, current === "");
    } else {
      appendFileSync(join(repo, path), `${current.endsWith("\n") ? "" : "\n"}${text.startsWith("#") ? "\n" : ""}${text}`);
      console.log(`updated  ${path}`);
    }
  }

  for (const [path, text] of agents) {
    put(path, text, true);
  }
  put(configFile, json({ version: configVersion, root: project.root }));
  put(project.goals, goalsTemplate);
  put(project.principles, "# Principles\n");
  append(".gitignore", ".compass/\n", /^\/?\.compass\/?\s*$/m);
  append("AGENTS.md", agentsSection(project), /^## Compass\s*$/m);
  if (existsSync(join(repo, ".git")) && git(repo, "remote", "-v").stdout.includes("github.com")) {
    put(".github/workflows/compass.yml", workflow(defaultBranch(repo).replace(/^origin\//, "")));
  } else {
    console.log("skipped  .github/workflows/compass.yml (not the root of a GitHub repository)");
  }

  const ignored = written.length ? git(repo, "check-ignore", "--", ...written).stdout.trim() : "";
  if (ignored) {
    console.log(`\nGit ignores these files, so other clones will not get them. Add exceptions to .gitignore:\n${ignored}`);
  }
}

try {
  const { values, positionals: [directory = ".", ...extra] } = parseArgs({ options: { root: { type: "string" } }, allowPositionals: true });
  if (extra.length) {
    throw new Error("Usage: install.mts [<directory>] [--root <record directory>]");
  }
  install(resolve(directory), values.root);
} catch (error) {
  console.error(errorMessage(error));
  process.exitCode = 1;
}
