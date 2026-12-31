#!/usr/bin/env node

import childProcess from 'child_process';
import fs from 'fs';
import path from 'path';

const rootDir = path.resolve(import.meta.dirname, '..');
const styles = /^(src|packages\/digitransit-component)\/.*\.scss$/;
const steps = [
  {
    label: 'translations',
    script: 'sort-translations',
    pattern:
      /^(src\/client\/translations\/[^/]+\.js|packages\/digitransit-component\/[^/]+\/src\/(helpers|utils)\/translations\.js)$/,
    command: ['run', 'sort-translations'],
  },
  {
    label: 'ESLint',
    script: 'eslint-fix',
    pattern: /\.(js|jsx|cjs)$/,
    command: ['exec', 'eslint', '--fix', '--'],
  },
  {
    label: 'Prettier styles',
    script: 'prettier-styles-fix',
    pattern: styles,
    command: ['exec', 'prettier', '--write', '--list-different', '--'],
  },
  {
    label: 'Prettier icons',
    script: 'prettier-icons-fix',
    pattern: /^src\/client\/assets\/icons\/.*\.svg$/,
    command: ['exec', 'prettier', '--write', '--list-different', '--'],
  },
  {
    label: 'Stylelint',
    script: 'stylelint-fix',
    pattern: styles,
    command: ['exec', 'stylelint', '--fix', '--'],
  },
];

function changedFiles() {
  const git = args =>
    childProcess.execFileSync('git', args, { cwd: rootDir, encoding: 'utf8' }).split('\0');
  return [
    ...new Set([
      ...git(['diff', '--name-only', '--diff-filter=ACMR', '-z']),
      ...git(['diff', '--cached', '--name-only', '--diff-filter=ACMR', '-z']),
      ...git(['ls-files', '--others', '--exclude-standard', '-z']),
    ]),
  ].filter(file => {
    const absolute = path.join(rootDir, file);
    return file && fs.existsSync(absolute) && fs.lstatSync(absolute).isFile();
  });
}

/** Run the existing formatter chain, optionally restricted to uncommitted files. */
export function format(args = []) {
  if (args.length > 1 || (args.length === 1 && args[0] !== '--changed')) {
    throw new Error('Usage: yarn format [--changed]');
  }

  const files = args.includes('--changed') ? changedFiles() : null;
  let ran = false;
  steps.forEach(step => {
    const selected = files?.filter(file => step.pattern.test(file));
    if (selected?.length === 0) {
      return;
    }

    console.log(`Format: ${step.label}`);
    const command = selected
      ? [...step.command, ...selected.map(file => `./${file}`)]
      : ['run', step.script];
    childProcess.execFileSync('yarn', command, { cwd: rootDir, stdio: 'inherit' });
    ran = true;
  });

  if (!ran) {
    console.log('No changed files to format.');
  }
}

if (import.meta.main) {
  try {
    format(process.argv.slice(2));
  } catch (error) {
    console.error(error.message);
    process.exitCode = error.status || 1;
  }
}
