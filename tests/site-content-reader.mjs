/*
 * Shared source and stylesheet readers for the website site-content test files.
 */

import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

export const read = (path) => readFile(new URL(path, import.meta.url), 'utf8');
export const flat = async (path) => (await read(path)).replace(/\s+/g, ' ');

/*
 * The site's hand-written CSS, in six files: the element base, the quarantined
 * demo and diagram drawings, the code panels, the long-form prose, the article
 * column that places it, and the rules more than one of them draws from. A
 * guard that measures a rule reads the file that owns it. A guard that forbids
 * a rule reads all six, because the rule is as wrong in one file as in another.
 * scripts/audit-demo-stylesheet.mjs holds the demo boundary itself.
 */
export const STYLESHEETS = [
  '../src/styles/global.css',
  '../src/styles/demo.css',
  '../src/styles/shared.css',
  '../src/styles/code.css',
  '../src/styles/prose.css',
  '../src/styles/article.css',
];

export const stylesheets = async () => (await Promise.all(STYLESHEETS.map(read))).join('\n');

/*
 * Build-output assertions skip when dist/ is absent, so `npm test` still runs
 * on an unbuilt tree locally. In CI the workflow builds before it tests, so an
 * absent page there means the ordering regressed — and a plain skip would hide
 * exactly that. Every dist-reading guard calls this instead of returning bare:
 * locally it is a no-op, in CI it fails the test.
 */
export const skipUnbuilt = (page) => {
  assert.ok(
    !process.env.CI,
    `${page} is missing — CI builds before it tests, so a dist-reading assertion must never skip here`,
  );
};
