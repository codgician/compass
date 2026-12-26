import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import tool from "../package.json" with { type: "json" };
import { configFile, configVersion, defaultRoot, findProject, ifPresent, projectAt, requireRoot, type Project } from "./config.mts";
import { defaultBranch, git } from "./git.mts";
import { agentFiles, cliPath, installTool } from "./install.mts";
import { checkProject } from "./records.mts";

const goalsTemplate = `# Goals

<!--
Keep one current slice, with its exit criteria as a checklist:

  ## Active — <slice>
  - [ ] <criterion>

  ## Next — <slice>

\`compass advance\` marks the finished slice Done and starts the next one.
-->
`;

const agentsSection = ({ root, goals, principles }: Project) => `## Compass

This repository records its goals, principles, facts, decisions and specs in \`${root}/\` with [Compass](${tool.homepage}).

- Before changing behavior, use the \`compass\` skill and read \`${goals}\`, \`${principles}\`, and the decisions and specs you touch.
- When the owner states a lasting constraint, record it there instead of adding it to this file.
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
          fetch-depth: 2
          persist-credentials: false
      - uses: actions/setup-node@v7
        with:
          node-version: 24
          package-manager-cache: false
      - run: ${cliPath} check
      # Adds the changed records, and the decisions they affect, to the job summary.
      - if: github.event_name == 'pull_request'
        run: ${cliPath} diff --base HEAD^1
`;

/**
 * Install the running version and set up records for the project containing `start`, or for its Git repository
 * (or `start` itself outside Git) when there is none. Records and other tools' settings are never overwritten.
 */
export function init(start: string, requestedRoot: string | undefined): void {
  const toplevel = git(start, "rev-parse", "--show-toplevel");
  const inGit = toplevel.status === 0;
  const existing = findProject(start);
  const repo = existing?.repo ?? (inGit ? toplevel.stdout.trim() : resolve(start));
  if (existing && requestedRoot !== undefined && requestedRoot !== existing.root) {
    throw new Error(`${configFile} already sets root to ${JSON.stringify(existing.root)}`);
  }
  const project = existing ?? projectAt(repo, requireRoot(requestedRoot ?? defaultRoot));

  // Adopting files another tool owns would leave a repository whose first check fails.
  const { errors } = checkProject(project).graph;
  if (errors.length && !existing) {
    throw new Error(`${project.root}/ already has files that are not Compass records:\n${errors.join("\n")}\nChoose another directory with --root, for example: --root ${project.root}/compass`);
  }
  const agents = agentFiles(repo);
  const written = installTool(repo);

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
    if (current === undefined) {
      put(path, text);
    } else if (present.test(current)) {
      console.log(`kept     ${path}`);
    } else {
      const separator = !current ? "" : `${current.endsWith("\n") ? "" : "\n"}${text.startsWith("#") ? "\n" : ""}`;
      appendFileSync(join(repo, path), separator + text);
      console.log(`updated  ${path}`);
    }
  }

  for (const [path, text] of agents) {
    put(path, text, true);
  }
  put(configFile, `${JSON.stringify({ version: configVersion, root: project.root }, null, 2)}\n`);
  put(project.goals, goalsTemplate);
  put(project.principles, "# Principles\n");
  put(project.facts, "# Facts\n");
  append(".gitignore", ".compass/\n", /^\/?\.compass\/?\s*$/m);
  append("AGENTS.md", agentsSection(project), /^## Compass\s*$/m);
  const onGitHub = existsSync(join(repo, ".github/workflows")) || git(repo, "remote", "-v").stdout.includes("github.com");
  if (inGit && onGitHub && existsSync(join(repo, ".git"))) {
    put(".github/workflows/compass.yml", workflow(defaultBranch(repo).replace(/^origin\//, "")));
  } else {
    console.log("skipped  .github/workflows/compass.yml (not the root of a GitHub repository)");
  }

  const ignored = written.length ? git(repo, "check-ignore", "--", ...written).stdout.trim() : "";
  if (ignored) {
    console.log(`\nGit ignores these files, so other clones will not get them. Add exceptions to .gitignore:\n${ignored}`);
  }
}
