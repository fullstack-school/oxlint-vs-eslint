// The four lint setups. Each lints a copy of the API and returns the rules it reported.
import { execFile } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import type { Bug } from './bugs.ts';

const root = join(import.meta.dirname, '..');
const bin = (name: string) => join(root, 'node_modules/.bin', name);

export interface Finding {
  file: string;
  line: number;
  rule: string;
}
export interface Result {
  findings: Finding[];
  exit: number;
  /** Oxlint only: how many rules it ran. */
  rules?: number;
}
export interface Setup {
  id: 'eslint' | 'migrated' | 'migrated-type-aware' | 'default';
  label: string;
  run: (dir: string) => Promise<Result>;
}

/** A throwaway copy of api/, with a planted bug if one is given. */
export async function withCopy<T>(bug: Bug | null, use: (dir: string) => Promise<T>): Promise<T> {
  const dir = mkdtempSync(join(tmpdir(), 'lint-'));
  try {
    cpSync(join(root, 'api'), dir, { recursive: true });
    symlinkSync(join(root, 'node_modules'), join(dir, 'node_modules'));
    writeFileSync(join(dir, '.gitignore'), 'node_modules\n');
    if (bug) plant(dir, bug);
    return await use(dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

export function plant(dir: string, bug: Bug): void {
  const path = join(dir, bug.file);
  const before = readFileSync(path, 'utf8');
  if (before.split(bug.find).length !== 2)
    throw new Error(`${bug.id}: text to edit not found once`);
  let after = before.replace(bug.find, () => bug.replace);
  if (bug.id === 'foreach-async')
    after = after.replace('    }\n  }\n  return', '    }\n  });\n  return');
  writeFileSync(path, after);
}

export const run = (cmd: string, args: string[], cwd: string) =>
  new Promise<{ status: number; stdout: string }>((resolve) => {
    const child = execFile(cmd, args, { cwd, maxBuffer: 64 * 1024 * 1024 }, (_err, stdout) =>
      resolve({ status: child.exitCode ?? -1, stdout }),
    );
  });

/** Runs `job` over `items`, a few at a time, and keeps their order. */
export async function pool<T, R>(items: T[], size: number, job: (item: T) => Promise<R>) {
  const results: R[] = [];
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const i = next++;
      results[i] = await job(items[i]);
    }
  };
  await Promise.all(Array.from({ length: size }, worker));
  return results;
}

export async function eslint(dir: string): Promise<Result> {
  const r = await run(bin('eslint'), ['.', '--max-warnings', '0', '--format', 'json'], dir);
  const files = JSON.parse(r.stdout) as {
    filePath: string;
    messages: { ruleId: string | null; line: number }[];
  }[];
  return {
    exit: r.status,
    findings: files.flatMap((f) =>
      f.messages.map((m) => ({
        file: relative(dir, f.filePath),
        line: m.line,
        rule: (m.ruleId ?? 'fatal').replace(/^.*\//, ''),
      })),
    ),
  };
}

export async function oxlint(dir: string, args: string[] = []): Promise<Result> {
  const r = await run(bin('oxlint'), [...args, '--format', 'json'], dir);
  const out = JSON.parse(r.stdout) as {
    number_of_rules: number;
    diagnostics: { filename: string; code?: string; labels: { span: { line: number } }[] }[];
  };
  return {
    exit: r.status,
    rules: out.number_of_rules,
    findings: out.diagnostics.map((d) => ({
      file: d.filename,
      line: d.labels[0]?.span.line ?? 0,
      rule: (d.code ?? 'directive').replace(/^.*\((.*)\)$/, '$1'),
    })),
  };
}

const withConfig = (name: string) => (dir: string) => {
  cpSync(join(root, 'configs', name), join(dir, '.oxlintrc.json'));
  return oxlint(dir);
};

export const setups: Setup[] = [
  { id: 'eslint', label: 'ESLint', run: eslint },
  { id: 'migrated', label: 'Oxlint, migrated', run: withConfig('migrated.json') },
  {
    id: 'migrated-type-aware',
    label: 'Oxlint, migrated --type-aware',
    run: withConfig('migrated-type-aware.json'),
  },
  { id: 'default', label: 'Oxlint, no config', run: (dir) => oxlint(dir) },
];
