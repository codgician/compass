import { appendFileSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { ifPresent, type Project } from "./config.mts";
import { projectAtRevision, resolveBase, revisionFile, revisionSources } from "./git.mts";
import { activeGoal, checkProject, loadGraph, type CompassRecord, type Graph, type Kind } from "./records.mts";

// What the owner decides comes first.
const kinds: Kind[] = ["principle", "decision", "spec", "fact"];

function ofKind({ records }: Graph, kind: Kind): CompassRecord[] {
  return [...records.values()].filter((record) => record.kind === kind);
}

/** Load the working tree, or throw everything that is wrong with it. */
function validGraph(project: Project): Graph {
  const graph = checkProject(project);
  if (graph.errors.length) {
    throw new Error(graph.errors.join("\n"));
  }
  return graph;
}

export function showCheck(project: Project): void {
  const graph = validGraph(project);
  const count = (kind: Kind) => `${String(ofKind(graph, kind).length)} ${kind}s`;
  console.log(`Compass check passed: ${count("principle")}, ${count("fact")}, ${count("decision")}, ${count("spec")}`);
  const cited = new Set([...graph.records.values()].flatMap(({ refs }) => refs.map(({ id }) => id)));
  for (const [label, kind] of [["uncited", "fact"], ["ungoverned", "spec"]] as const) {
    const unused = ofKind(graph, kind).map(({ id }) => id).filter((id) => !cited.has(id) && !(kind === "fact" && graph.specWords.has(id)));
    if (unused.length) {
      console.log(`Note: ${String(unused.length)} ${label} ${kind}${unused.length === 1 ? "" : "s"}: ${unused.join(", ")}`);
    }
  }
}

export function showContext(project: Project): void {
  const graph = validGraph(project);
  const goal = activeGoal(project);
  if (goal) {
    console.log(`Active Goal: ${goal}`);
  }
  for (const kind of kinds) {
    const records = ofKind(graph, kind).sort((a, b) => a.id.localeCompare(b.id));
    console.log(`${kind.charAt(0).toUpperCase()}${kind.slice(1)}s (${String(records.length)}):`);
    for (const { id, lead } of records) {
      console.log(`- ${id}: ${lead}`);
    }
  }
}

/** List what changed since `rev`, and the unchanged decisions that rely on something edited. */
export function showDiff(project: Project, rev: string | undefined): void {
  const head = validGraph(project);
  const revision = resolveBase(project.repo, rev);
  const baseProject = projectAtRevision(project, revision);
  const base = loadGraph(revisionSources(baseProject, revision));
  if (base.errors.length) {
    throw new Error(`Invalid Compass diff base ${revision}:\n${base.errors.join("\n")}`);
  }

  const items: string[] = [];
  const goals = ifPresent(() => readFileSync(resolve(project.repo, project.goals), "utf8"));
  if (goals !== revisionFile(project.repo, revision, baseProject.goals)) {
    items.push(`- **Changed** goals (\`${project.goals}\`)`);
  }
  const edited = new Set<string>();
  const added = new Set<string>();
  for (const kind of kinds) {
    for (const { id, path, text, lead, refs } of ofKind(head, kind)) {
      const before = base.records.get(id);
      if (!before) {
        added.add(id);
        const links = refs.map((ref) => `${ref.key} \`${ref.id}\``).join(", ");
        items.push(`- **Added** ${kind} \`${id}\` (\`${path}\`) — ${lead}${links ? ` · ${links}` : ""}`);
      } else if (before.text !== text) {
        edited.add(id);
        items.push(`- **Edited** ${kind} \`${id}\` (\`${path}\`)`);
      }
    }
    for (const { id, path, lead } of ofKind(base, kind).filter(({ id }) => !head.records.has(id))) {
      items.push(`- **Removed** ${kind} \`${id}\` (\`${path}\`) — ${lead}`);
    }
  }
  const affected = ofKind(head, "decision").flatMap(({ id, refs }) => {
    const inputs = edited.has(id) || added.has(id) ? [] : refs.filter((ref) => edited.has(ref.id));
    return inputs.length ? [`- \`${id}\` relies on ${inputs.map((ref) => `\`${ref.id}\``).join(", ")}`] : [];
  });

  const sections = ["# Compass review"];
  if (items.length) {
    sections.push(items.join("\n"));
  } else {
    sections.push("No records changed. Does this change alter a contract, rely on new external evidence, or make a lasting choice?");
  }
  if (affected.length) {
    sections.push("## Do these decisions still hold?", "They did not change, but something they rely on did.", affected.join("\n"));
  }
  const report = `${sections.join("\n\n")}\n`;
  process.stdout.write(report);
  if (process.env.GITHUB_STEP_SUMMARY) {
    appendFileSync(process.env.GITHUB_STEP_SUMMARY, report);
  }
}
