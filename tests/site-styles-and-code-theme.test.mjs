/*
 * Layout, spacing scale, typography, contrast, Shiki syntax highlighting, and
 * install-terminal styling contracts.
 */

import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import test from 'node:test';
import tokens from '@open-e2ee/design/tokens' with { type: 'json' };
import { codeSurfaces, codeThemes, shellSurface } from '../src/lib/code-theme.mjs';
import { snippetVariants } from '../src/lib/hero-snippet.mjs';
import { cssRules, ruleFor } from './css-rules.mjs';
import { read, STYLESHEETS, stylesheets } from './site-content-reader.mjs';

test('keeps a narrowed container on the same left edge as everything else', async () => {
  const recipes = await read('../src/lib/recipes.ts');
  const measured = recipes.match(/export const CONTAINER_MEASURE = `([^`]*)`;/)?.[1];
  assert.ok(measured, 'CONTAINER_MEASURE is no longer one template string');

  /* The container centers its box and the measure narrows it, so composed
   * naively they center a narrow box: five page heroes started a quarter of the
   * way across the page while the wordmark above and the bands below started at
   * the gutter. The recipe restates the edge the container would have had. */
  assert.match(measured, /\bms-\[max\(0px,calc\(\(100%-73\.75rem\)\/2\)\)\]/);
  assert.match(measured, /\bme-auto\b/);

  /* And restates it in a property nothing else in the recipe sets. `mx-auto`
   * and an arbitrary `mx-[…]` both set `margin-inline`; two utilities on one
   * property resolve by the order of the generated sheet, where `.mx-auto` is
   * written last, so the restated edge lost to the centering it replaces and
   * the recipe rendered exactly the defect it names. */
  assert.doesNotMatch(measured, /(?:^|\s)-?mx-/, 'the recipe sets margin-inline twice');
  assert.doesNotMatch(measured, /\$\{CONTAINER\}/, 'the recipe composes the centering back in');

  /* The cap is in `ch`, which resolves against the font of whatever carries it.
   * Pushing it to the children stops it capping a 60px heading at all. */
  const cap = recipes.match(/export const MEASURE = '([^']*)';/)?.[1];
  assert.match(cap ?? '', /^max-w-\[min\(100%,var\(--oe-content-measure\)\)\]!$/);
});

test('lets the diagram switch compositions outrank the rule that sizes them', async () => {
  /* Comments stripped first: the one below quotes the selector it forbids. All
     three stylesheets, because a rule that loses the cascade loses it wherever
     it is written. */
  const css = (await stylesheets()).replace(/\/\*[\s\S]*?\*\//g, '');

  /* `.diagram svg { display: block }` is (0,1,1). A media query adds no
   * specificity, so `.signature-diagram { display: none }` at (0,1,0) lost the
   * cascade and the page drew the wide and the stacked composition at every
   * width — a 512px drawing scrolling sideways inside a 356px column, with the
   * phone drawing underneath it. Both selectors have to keep `.diagram`. */
  for (const composition of ['signature-diagram', 'signature-diagram-stacked']) {
    const rules = [...css.matchAll(new RegExp(`^\\s*([^\\n{]*\\.${composition})\\s*\\{`, 'gm'))];
    assert.ok(rules.length > 0, `no rule targets .${composition}`);
    for (const [, selector] of rules) {
      assert.match(selector, /\.diagram\s/, `${selector.trim()} does not outrank .diagram svg`);
    }
  }
});

test('steps the headings down under a headline that cannot climb', async () => {
  const index = await read('../src/pages/index.astro');
  const css = (await read('../src/styles/global.css')).replace(/\/\*[\s\S]*?\*\//g, '');

  /* Two declarations that are only correct together. The hero headline stops at
   * 2.625rem — it has to, or a 57-character sentence sets three lines — while
   * the global h2 clamp keeps climbing to 2.25rem, so above 74rem, where both
   * are pinned, the display headline and every section heading under it arrive
   * 42px against 36px. That is a ratio of 1.17: one voice, at two sizes nobody
   * can tell apart. The same pair is 1.30 apart at 390px, so it is a defect of
   * width.
   *
   * They therefore have to move together: raise the hero's h1 ceiling and this
   * step-down is over-correction, drop the ceiling further and it is not enough.
   * Both are written in the page that breaks the ramp, one line apart, which is
   * the whole of why they are asserted in one test. */
  assert.match(
    index,
    /const HERO_HEADLINE = '\[&_h1\]:text-\[clamp\(2\.0625rem,1\.15rem\+3\.1vw,2\.625rem\)\]';/,
  );
  assert.match(index, /const HERO_RAMP = 'min-\[74rem\]:\[&_h2\]:text-\[1\.75rem\]';/);

  /* And that both reach the page. A constant nothing writes onto an element is
   * a declaration that never runs, and Tailwind will not even emit the class
   * for it — which is the failure mode this file has had before, and it reads
   * exactly like a correct definition. */
  assert.match(index, /<section class:list=\{\[HERO, HERO_HEADLINE\]\}>/);
  assert.ok(
    (index.match(/HERO_RAMP\]?\}/g) ?? []).length >= 3,
    'the step-down no longer reaches every band under the headline',
  );

  /* And that nothing re-caps the headline somewhere else at the same width. A
   * second `text-[…]` on the hero section would settle on generated-sheet
   * order, and the assertion above would still read correctly. */
  const heroSection = index.slice(index.indexOf('  <section class:list={[HERO'));
  assert.doesNotMatch(
    heroSection.slice(0, heroSection.indexOf('</section>')),
    /<h1 class/,
    'the headline sets its own size, so the ceiling above it decides nothing',
  );

  /* Scoped, and it stays scoped. Measured at 1440px every other page runs its
   * 60px h1 against the same 36px h2 for a ratio of 1.67, which is right;
   * re-capping the global clamp would flatten six healthy pages to correct one.
   * The bare `h2` rule keeps its ceiling, and the bare `h1` keeps the ceiling
   * the hero is held back from. */
  assert.match(css, /\n  h2 \{\s*font-size: var\(--oe-chrome-section-size\);/);
  assert.match(css, /\n  h1 \{\s*font-size: var\(--oe-chrome-title-size\);/);

  /* The two ceilings the paragraph above reasons about are now in the shared
     chrome layer, so they are read from the installed package rather than from
     this stylesheet. Asserting the rule alone would leave the whole argument
     resting on a value this repository no longer states: a chrome release that
     raised the h2 ceiling to 2.5rem would flatten the ramp against the hero's
     2.625rem and nothing here would notice. */
  const chrome = await readFile(
    new URL('../node_modules/@open-e2ee/design/packages/design/dist/css/tokens.css', import.meta.url),
    'utf8',
  );
  assert.match(chrome, /--oe-chrome-section-size: clamp\(1\.625rem, 1\.25rem \+ 1\.6vw, 2\.25rem\);/);
  assert.match(chrome, /--oe-chrome-title-size: clamp\(2\.125rem, 1\.35rem \+ 3\.4vw, 3\.75rem\);/);
});

test('enlarges the hero code without enlarging code that has no room', async () => {
  const css = (await read('../src/styles/code.css')).replace(/\/\*[\s\S]*?\*\//g, '');

  /* The hero panel is the page's primary evidence and is read rather than
   * skimmed, so it sets its own size. Every other panel keeps the token.
   *
   * The scoping is not a preference. /product's recorded file was measured at
   * 13.50px maximum for the column it sits in — its 83-character longest line
   * against a 671px client — so raising `--oe-code-size` itself trades one
   * legible panel for a scrollbar in another. The failure would be invisible
   * from the homepage, which is where anyone changing this is looking. */
  assert.match(
    css,
    /\.hero-snippet\.code-block pre \{\s*font-size: clamp\(0\.8125rem, 1\.8cqi, 1\.125rem\);\s*\}/,
  );
  assert.doesNotMatch(css, /--oe-code-size:/);

  const tokenCss = await read('../node_modules/@open-e2ee/design/packages/design/dist/css/tokens.css');
  assert.match(tokenCss, /--oe-code-size: 0\.84375rem;/);

  /* The container the middle term resolves against, which is the part of this
   * that fails silently. `cqi` with no query container above it does not throw
   * and does not fall back to the clamp floor — it resolves against the small
   * viewport, so 1.8cqi would become 1.8vw and the panel would be sized by the
   * window rather than by itself. At 1440 that is 25.9px against a 1132px panel:
   * every line overruns, at every width, and the declaration above still reads
   * exactly as it does now. So the container is asserted next to the unit that
   * needs it. */
  assert.match(
    await read('../src/pages/index.astro'),
    /const HERO_DEMO = '[^']*\[container-type:inline-size\]/,
  );

  /* 1.8 is a fit constraint rather than a taste, and the margin in it is thin
   * enough to be worth writing down. The longest of the five variants is 91
   * characters, the painted advance of this face is 0.552px per px of size, the
   * gutter is 4.75ch at 0.5576px per px, and the panel spends 30px on padding
   * and borders — so the code fits while size <= (panel - 30) / 52.876, which is
   * 1.89cqi less about half a pixel. 1.8 clears that at every width; 1.9 does
   * not. Measured at 1440/1180/1024/900/800/768 with no overrun on any variant.
   *
   * The floor and ceiling are the ends of that line rather than independent
   * choices: 18px is where the ceiling stops the code outgrowing the 20px lead
   * beside it, and 13px is where 1.8cqi lands on the narrowest viewport that
   * still shows the panel at all. Below 48rem the disclosure closes it.
   *
   * Every `cqi` in the file rather than this one, because a container-relative
   * size that appears without being argued for is the way this arithmetic goes
   * wrong: the ceiling above is thin, and a second length competing for the
   * same width would eat the margin silently.
   *
   * There are two now. The 2 is the terminal row above this panel, and it is
   * admitted here rather than the list being widened to fit it, because the
   * question this assertion asks — does the new length compete with the code's
   * fit? — has an answer and it is no. They are separate stacked panels, not
   * two claims on one line box, and the terminal row's own fit ceiling is about
   * 25px at 48rem against a 19px cap. What the shared unit buys is the
   * relationship: 2/1.8 is a constant 1.111x at every width, so the command
   * stays a step above the code instead of the gap between them opening and
   * closing across the range. A flat size on either side is what this list is
   * really guarding against.
   *
   * `100cqi` is excluded from that census and counted on its own below. It is
   * not a rate competing for the same width — it *is* the width, the whole of
   * the container, read so the terminal row can subtract its chrome and solve
   * for a size that fits. Leaving it in the list would mean re-deriving the
   * 1.89 ceiling every time the row's fit term is touched, which is a false
   * coupling: nothing about the code panel's arithmetic changes. */
  /* Sorted, and that is not tidying away a property. What this census asks is
     which rates compete for the panel's width, and a rate is the same
     competitor wherever in the file it is written — the two swapped places when
     the code rules moved into their own stylesheet, and nothing about the
     arithmetic changed. Sorting is what keeps this measuring the rates rather
     than the order somebody put two blocks in. */
  assert.deepEqual(
    [...css.replace(/100cqi/g, '').matchAll(/([\d.]+)cqi/g)]
      .map((m) => Number(m[1]))
      .sort((a, b) => a - b),
    [1.8, 2],
    'a cqi length moved or a third appeared; re-derive against the 1.89 ceiling before changing this',
  );

  /* And the two that were excluded are the two the exclusion was written for:
   * the terminal row's fit term, and its restatement inside the phone query. */
  assert.equal(
    [...css.matchAll(/100cqi/g)].length,
    2,
    'a `100cqi` appeared outside the terminal row’s fit term, or one of the two is gone',
  );

  /* The gutter term of that constraint, pinned here so the two cannot drift.
   * Widening it lowers the ceiling, and the ceiling is what the 1.8 above is
   * held back from — so a gutter change with no matching re-derivation is the
   * way this arithmetic goes quietly stale. */
  assert.match(css, /\.code-block \.astro-code \.line \{[^}]*padding-left: 4\.75ch;/);

  /* And no width band left behind. Both hero wrap queries existed because a
   * fixed size met a variable panel and lost through a range of viewports — one
   * of them painted nothing for two builds through a specificity tie while
   * reading correctly. A size solved against the panel's own width has no band,
   * so the queries are gone; this is what stops one coming back instead of the
   * next size being solved. */
  assert.doesNotMatch(css, /@media \(max-width: 5[26]rem\)/);
});

test('spends only spacing steps the scale actually has', async () => {
  /* The spacing scale is 1, 2, 3, 4, 6, 8, 12, 16, 24 — it skips 5, and asking
   * for the step that is not there fails in the quietest way CSS has.
   * `var(--oe-space-5)` resolves to nothing, `gap: ` with nothing after it is
   * an invalid declaration, and the property keeps its initial value: for a
   * grid, `normal`, which is zero. No warning, no fallback, no visual clue
   * except a gap that is missing — and if the element it governs is below the
   * fold, as the since-cut `.hero-objections` was, the missing gap is not
   * visible from any screenshot the loop takes by default. It shipped for
   * exactly one build and ran the hero's two citation rules end to end on a
   * phone.
   *
   * Checked against the package rather than a list written here, so a scale
   * that gains or loses a step arrives as a failure instead of as a stale
   * duplicate of itself. */
  /* Comments stripped first, or this fails on the comment above the fix that
   * quotes the broken declaration. A token named in prose paints nothing. */
  const css = (await read('../src/styles/global.css')).replace(/\/\*[\s\S]*?\*\//g, '');
  const declared = new Set(
    [...(await read('../node_modules/@open-e2ee/design/packages/design/dist/css/tokens.css'))
      .matchAll(/(--oe-space-\d+):/g)].map((m) => m[1]),
  );
  assert.ok(declared.size >= 8, 'found almost no spacing tokens — the token file has moved');

  const used = new Set([...css.matchAll(/var\((--oe-space-\d+)\)/g)].map((m) => m[1]));
  assert.ok(used.size > 0, 'the stylesheet names no spacing token — this test is measuring nothing');
  const missing = [...used].filter((name) => !declared.has(name));
  assert.deepEqual(missing, [], `spacing steps that do not exist: ${missing.join(', ')}`);
});

test('never sets text in the border color', async () => {
  /* `--oe-subtle` is `--oe-border-control` under another name, and the design
   * system holds it to 3:1 — a line's threshold, not a word's. It reaches
   * 3.41–4.60 across the six surfaces, so it fails 4.5:1 on six of the eight
   * surface-and-mode pairs. Sixteen rules had it as `color`, among them the
   * maturity caveat and the terms under the primary button: the two places
   * the page states its own limits were the two hardest on it to read.
   *
   * Over all five stylesheets, because the invariant is about text on this
   * site rather than about one file. */
  assert.doesNotMatch(await stylesheets(), /color: var\(--oe-subtle\)/);
});

/* Relative luminance, then the WCAG ratio. Small enough to inline, and the
 * point of the test is that nothing between the palette and the page gets to
 * decide the answer. */
const luminance = (hex) => {
  const channels = [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
};

const ratio = (a, b) => {
  const [x, y] = [luminance(a), luminance(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
};

/*
 * Every color the two shipped snippets actually emit, per theme.
 *
 * The old version of this measured the theme's declared roles, which was the
 * right shape for a theme we wrote: it had five, we chose all five, and
 * checking them checked the page. It is the wrong shape for a stock theme.
 * Dark+ declares hundreds of rules for languages this site never prints, and
 * no stock theme clears AA across all of them on any background — a whole-
 * theme sweep bottoms out around 1.04 and would fail every candidate,
 * including the one VS Code ships. What the page owes AA on is the tokens it
 * puts in front of a reader, so this asks the highlighter what those are
 * rather than asking the theme what it could produce.
 *
 * It runs the real highlighter over the real snippets, which is also what
 * makes it catch a theme swap, a shiki upgrade that restyles a scope, and a
 * change to the recorded capture that introduces a token type the page has
 * not shown before.
 */
const emittedColors = async (code, themeId) => {
  const { createHighlighter } = await import('shiki');
  const highlighter = await createHighlighter({ themes: [themeId], langs: ['ts'] });
  const { tokens: lines } = highlighter.codeToTokens(code, { lang: 'ts', theme: themeId });
  const seen = new Map();
  for (const line of lines) {
    for (const token of line) {
      if (token.color) seen.set(token.color.toLowerCase(), token.content.trim().slice(0, 24));
    }
  }
  return seen;
};

/* The TypeScript the site renders through `<Code>`: the five hero variants,
   one per store. Blog posts go through the same themes by way of
   `astro.config.mjs`, and are covered by the config check below rather than
   here: their content is prose files that change, so pinning their tokens
   would be pinning the wrong thing. */
const shippedSnippets = snippetVariants.map((variant) => [`hero/${variant.storage}`, variant.code]);

test('uses the editor themes the reader already has, at their own values', async () => {
  /* Named rather than inlined, so shiki owns the colors and an upgrade
   * carries VS Code's own corrections in. `light-plus` and `dark-plus` are
   * the originals — the thing a decade of screenshots and tutorials has meant
   * by "the default". */
  assert.deepEqual(codeThemes, { light: 'light-plus', dark: 'dark-plus' });

  /* `codeSurfaces` is the one place this repository restates a value the
   * theme owns, because CSS cannot import it. Re-derived here so a shiki
   * upgrade that repaints the editor fails the suite instead of leaving the
   * panel a shade off the code inside it. */
  const { bundledThemes } = await import('shiki');
  for (const [mode, id] of Object.entries(codeThemes)) {
    const theme = (await bundledThemes[id]()).default;
    assert.equal(codeSurfaces[mode].background, theme.colors['editor.background'].toLowerCase());
    assert.equal(codeSurfaces[mode].foreground, theme.colors['editor.foreground'].toLowerCase());
  }

  /* And the stylesheet carries the same two pairs. Four literals now rather
   * than two-plus-two: the dark pair is named `--oe-editor-dark` on its own
   * because two rules want it — `:root.dark`, where a snippet inside an article
   * follows the page, and `.code-block`, where the quoted panel keeps one
   * appearance in both modes. `:root.dark` and `.code-block` both point at the
   * names, so the hexes appear exactly once each and in this order.
   *
   * `shared.css` and not the code stylesheet, because those two consumers now
   * live in two files: `.code-block` is in src/styles/code.css and `.prose pre`
   * is in src/styles/prose.css. A value two stylesheets read is a value neither
   * of them owns. */
  const css = await read('../src/styles/shared.css');
  const declared = [...css.matchAll(/--oe-editor(?:-dark)?(?:-foreground)?:\s*(#[0-9a-f]{6});/g)].map(
    (m) => m[1],
  );
  assert.deepEqual(declared, [
    codeSurfaces.light.background,
    codeSurfaces.light.foreground,
    codeSurfaces.dark.background,
    codeSurfaces.dark.foreground,
  ]);
});

test('pins the quoted panel to one appearance, palette included', async () => {
  const css = await read('../src/styles/code.css');
  const block = css.slice(css.indexOf('.code-block {'), css.indexOf('\n}', css.indexOf('.code-block {')));
  assert.ok(block.startsWith('.code-block {'), '.code-block rule not found — the anchor has drifted');

  /* The panel wears Dark+ in both page modes, so it is not enough to pin the
   * paper: every site-owned color printed on it has to stop tracking the page
   * or go unreadable — light `--oe-muted` is #615d57 and measures 1.6 here.
   * `tests/contrast.test.mjs` measures those pairs against the dark palette;
   * this is the half that proves the stylesheet actually uses the dark palette,
   * because that file reads tokens and this one reads CSS and neither alone
   * connects the two.
   *
   * Written as literals in the stylesheet because the design package exposes no
   * mode-independent alias to point at, and re-derived from `tokens.semantic.dark`
   * here so a palette move upstream fails the suite rather than dimming a
   * control on the page. `focus` is in the list and it is the one that would
   * have been missed: the ring is drawn with an offset, so it lands on the
   * panel, and light `--oe-focus` is #4454cc at 2.69 against this paper. */
  for (const name of ['muted', 'foreground', 'border', 'focus']) {
    assert.match(
      block,
      new RegExp(`--oe-${name}: ${tokens.semantic.dark[name]};`),
      `.code-block does not pin --oe-${name} to the dark palette's ${tokens.semantic.dark[name]}`,
    );
  }

  /* And the paper. Only the paper — the syntax colors are pinned by a selector
   * further down, and the version of this assertion that expected to find them
   * here is what shipped a hero panel with no highlighting in it at all. Shiki
   * writes its palette onto the spans, so `--oe-shiki: var(--shiki-dark)` on
   * this element was reading a property that does not exist at this element,
   * and resolved to the guaranteed-invalid value. Asserting their absence is
   * the point: this is where the mistake looks natural. */
  assert.match(block, /--oe-editor: var\(--oe-editor-dark\);/);
  assert.match(block, /--oe-editor-foreground: var\(--oe-editor-dark-foreground\);/);
  assert.doesNotMatch(
    block,
    /--shiki-/,
    '.code-block reads a shiki property, which is only defined on the spans below it',
  );

  /* The switch itself: three rules of strictly increasing weight, site-wide
   * default, then the dark page, then the pin. The `:root` on the last one
   * selects nothing extra and is load-bearing anyway — it takes the pin to
   * (0,3,2) against the dark rule's (0,3,1), so it wins by weight rather than
   * by the two rules happening to name the same color today. */
  assert.match(css, /\n\.astro-code,\n\.astro-code span \{\n  color: var\(--shiki-light\);\n\}/);
  assert.match(
    css,
    /\n:root\.dark \.astro-code,\n:root\.dark \.astro-code span \{\n  color: var\(--shiki-dark\);\n\}/,
  );
  assert.match(
    css,
    /\n:root \.code-block pre\.astro-code,\n:root \.code-block pre\.astro-code span \{\n  color: var\(--shiki-dark\);\n\}/,
  );

  /* The split this is scoped against. A snippet in a blog post is evidence
   * inside body text, read at the page's own brightness, not a quoted editor
   * window — so `.prose pre` still follows the theme, and the pin must not have
   * been written somewhere that catches it. */
  assert.doesNotMatch(css, /\.prose pre \{[^}]*--oe-editor:/);
});

test('never reads a shiki color anywhere but the element shiki wrote it on', async () => {
  /*
   * The general form of the defect above, guarded once for the whole file.
   *
   * Every other custom property here can be indirected freely — `.code-block`
   * sets `--oe-editor: var(--oe-editor-dark)` and that resolves, because
   * `--oe-editor-dark` is declared on `:root`, an ancestor. Shiki's are the
   * exception in the one direction that matters: they are inline on the `<pre>`
   * and on each `<span>`, which is *below* every rule that wants to choose
   * between them. A `var()` inside a custom property is substituted at
   * computed-value time on the element that declares it, so any `--x:
   * var(--shiki-*)` written on an ancestor resolves against an element where
   * the property is not defined and computes to the guaranteed-invalid value.
   * That value inherits and it is silent — the stylesheet parses, the rule
   * matches, `astro check` is clean, the build audit passes, and the page
   * paints one flat foreground where the syntax colors should be.
   *
   * It cost a full round to find, and nothing in the 119 tests around this one
   * could see it: the theme test checks `@shikijs/themes`, the contrast test
   * checks the token maths, and both were measuring values that were correct
   * and never reached a pixel. So the assertion is on the shape rather than on
   * any particular rule — put a shiki color in a custom property again, in any
   * selector, and this fails.
   */
  const css = (await read('../src/styles/code.css')).replace(/\/\*[\s\S]*?\*\//g, '');

  const offenders = [...css.matchAll(/([\w-]+)\s*:\s*([^;{}]*var\(\s*--shiki-[^;{}]*)/g)]
    .filter((m) => m[1].startsWith('--'))
    .map((m) => `${m[1]}: ${m[2].trim()}`);

  assert.deepEqual(
    offenders,
    [],
    'a shiki color is being read into a custom property, which resolves where it is declared, ' +
      'not where it is used — it will compute to the invalid value and paint nothing',
  );

  /* And the positive half, because "no custom property reads them" is also
   * satisfied by a stylesheet that stopped reading them at all — which is
   * exactly what the broken version degraded to on the page. */
  const direct = [...css.matchAll(/\bcolor:\s*var\(--shiki-(light|dark)\)/g)].map((m) => m[1]);
  assert.deepEqual(
    direct,
    ['light', 'dark', 'dark'],
    'the three color declarations that carry the syntax palette have changed shape',
  );
});

test('keeps every syntax color readable on the surface it is printed on', async () => {
  /* Code is body text at 13.5px and below, so every token owes 4.5:1,
   * comments included: the one comment in the hero snippet is the page's
   * central claim.
   *
   * This is a floor, not the argument for the theme. Measured on their own
   * backgrounds the alternatives clear it too, so this would have passed
   * `github-light-default` as happily; `src/lib/code-theme.mjs` says why the
   * choice went the way it did. What the floor is actually holding is the
   * pairing — Light+ bottoms at 4.08 on the warm surface this panel used to
   * wear and 4.60 on the one it wears now, so a later edit that puts the
   * theme back on `--oe-code` to tidy the palette fails here. */
  for (const [label, code] of shippedSnippets) {
    for (const [mode, id] of Object.entries(codeThemes)) {
      const background = codeSurfaces[mode].background;
      const colors = await emittedColors(code, id);

      /* A snippet that stopped being highlighted would emit nothing and pass
       * an empty loop silently. Six is the count every variant clears today. */
      assert.ok(colors.size >= 6, `${label}/${mode}: only ${colors.size} colors emitted`);

      for (const [color, sample] of colors) {
        const measured = ratio(color, background);
        assert.ok(
          measured >= 4.5,
          `${label}/${mode}: ${color} (${sample}) measures ${measured.toFixed(2)}:1 on ${background}`,
        );
      }
    }
  }
});

test('does not color code with the action color', async () => {
  /* DESIGN.md reserves `ultra` for links, focus, and the accent, one per view,
   * and the hero already spends it on the primary button. Link-colored text
   * inside a panel where nothing is clickable competes with the one control
   * the fold exists for.
   *
   * Both themes do print a saturated blue on keywords — `#0000ff` in Light+,
   * `#569cd6` in Dark+ — and that is the acknowledged cost of looking like
   * the reader's editor. Neither is a step on the ramp, so the palette's
   * actual rule holds: no code token is ever the same color as a link. */
  const ultra = Object.values(tokens.primitives.color.ultra).map((v) => v.toLowerCase());
  for (const [label, code] of shippedSnippets) {
    for (const [mode, id] of Object.entries(codeThemes)) {
      for (const color of (await emittedColors(code, id)).keys()) {
        assert.ok(!ultra.includes(color), `${label}/${mode}: ${color} is an ultra step`);
      }
    }
  }
});

test('dresses the install command as a terminal, in both modes', async () => {
  const [css, tokens] = await Promise.all([
    read('../src/styles/code.css'),
    read('../src/styles/shared.css'),
  ]);

  /* Ghostty's defaults, from `src/config/Config.zig`. The point of the panel
   * is that a reader recognizes the application, so a value invented here
   * would defeat it. `prompt` and `control` are ours and documented as ours in
   * `src/lib/code-theme.mjs`; they are checked for the same reason, which is
   * that the comments quoting their contrast ratios have to stay true.
   *
   * Declared in src/styles/shared.css and drawn in src/styles/code.css. The
   * four values are the terminal's, not the palette's, so they are named where
   * every stylesheet can read a name rather than a hex. */
  for (const [role, value] of Object.entries(shellSurface)) {
    const property = role === 'background' ? '--oe-shell' : `--oe-shell-${role}`;
    assert.match(tokens, new RegExp(`${property}:\\s*${value};`), `${property} is not ${value}`);
  }

  /* One declaration each, in `:root`, and none of them repeated under
   * `:root.dark`. Ghostty ships `theme: ?Theme = null` and has no light
   * variant, so a shell that changed with the page would be a shell nobody
   * runs — and the light-mode reader is exactly who needs the surface change
   * to tell the terminal from the editor.
   *
   * Every stylesheet, and not only the one that declares them: a dark override
   * written anywhere reaches the same element, and the file it is written in is
   * the one thing about it that does not matter. */
  const darkBlocks = [...(await stylesheets()).matchAll(/:root\.dark\s*\{([^}]*)\}/g)].map(
    (m) => m[1],
  );
  assert.ok(darkBlocks.length > 0, 'expected a :root.dark block to search');
  for (const block of darkBlocks) assert.doesNotMatch(block, /--oe-shell/);

  /* A titlebar strip and a block cursor were both drawn here for one round and
   * both removed. Ghostty draws neither, so their absence is the more faithful
   * quotation and not a regression — what carries the panel is the fill, the
   * prompt and the mono face, all of which are asserted above and below. */

  /* DESIGN.md holds default controls to 44px and this one is drawn at 24, so
   * the hit area is expanded to 44 with an overlay rather than the ring being
   * grown to a size no terminal has. -10px on each side of 24 is 44. */
  assert.match(css, /\.copy-button::after \{[^}]*inset: -10px;/);
});

/*
 * The command outranks the code under it, and it has to do so at every width.
 *
 * This is a hierarchy bug that shipped for several rounds while a comment said
 * it had been fixed. The install line was moved out of the metadata style and
 * onto the shell surface, the note in `HeroSnippet.astro` recorded it as "the
 * same size as code", and the sizes were never equal: a flat 13.5px command
 * against a panel that solves for its own width and renders at 17.2px. The
 * page's one takeaway was a third smaller than its supporting evidence.
 *
 * A single measured pair would not hold that. The code's size is a function of
 * the panel's width, so any fixed number for the command is correct at one
 * viewport and wrong at the rest — which is the same failure the code panel's
 * own comment describes and solved for itself. So what is asserted is the
 * relationship: both sizes written in the same container unit, the command's
 * coefficient above the code's, and its ends no lower than the code's ends.
 * That survives either side being re-derived and fails the moment one of them
 * goes flat.
 */
test('sets the install command a step above the code it sits over', async () => {
  const css = (await read('../src/styles/code.css')).replace(/\/\*[\s\S]*?\*\//g, '');

  /* The clamp is the *preference* term now, not the whole declaration: the
     command's size is `min(preference, fit)`, where the second term solves the
     row against the panel it has to fit inside. The sweep below is about the
     first term, which is what carries the hierarchy — so it is read through the
     wrapper rather than around it, and the fit term is asserted separately. */
  const sizeOf = (selector) => {
    const body = css.match(new RegExp(`${selector}\\s*\\{([^}]*)\\}`))?.[1];
    const clamp = body?.match(/font-size:\s*(?:min\(\s*)?clamp\(([\d.]+)rem,\s*([\d.]+)cqi,\s*([\d.]+)rem\)/);
    return clamp && { floor: +clamp[1] * 16, rate: +clamp[2], ceiling: +clamp[3] * 16 };
  };

  const code = sizeOf('\\.hero-snippet\\.code-block pre');
  const command = sizeOf('\\.terminal-line');
  assert.ok(code, 'the hero code no longer solves for its panel width');
  assert.ok(
    command,
    'the install command is not solved in the same unit as the code — a flat size ' +
      'is only ever right at one viewport, which is how it was a third too small before',
  );

  /* Swept rather than compared term by term, because the two clamps have
   * different corners and a term-by-term check misses what that does. The
   * command reaches its ceiling at a 950px container and the code reaches its
   * at 1000px, so through that band one is capped while the other is still
   * growing and the ratio is not what either declaration looks like it says. My
   * first note here claimed a constant 1.111x on exactly that reasoning and the
   * real range is 1.056 to 1.111.
   *
   * So the property asserted is the one that actually matters: wherever these
   * two clamps are what run, the command is larger. Evaluating both across the
   * range costs nothing and cannot be fooled by a plausible-looking pair of
   * declarations.
   *
   * "Wherever they run" is doing work in that sentence. Below 48rem the code
   * takes a chosen size and the command takes whichever is smaller of its
   * preference and the width it has to fit — and there the command is the
   * smaller of the two, because at a phone's width it cannot be both one line
   * and the larger type. The block at the end of this test is where that is
   * measured and argued. */
  const evaluate = ({ floor, rate, ceiling }, width) =>
    Math.min(ceiling, Math.max(floor, (rate * width) / 100));

  const ratios = [];
  for (let width = 320; width <= 1600; width += 1) {
    const codePx = evaluate(code, width);
    const commandPx = evaluate(command, width);
    assert.ok(
      commandPx > codePx,
      `at a ${width}px panel the command is ${commandPx.toFixed(2)}px and the code is ` +
        `${codePx.toFixed(2)}px — the command stops outranking the code somewhere in the range`,
    );
    ratios.push(commandPx / codePx);
  }

  /* And the step stays a step. A pair that satisfied the sweep by a hundredth
   * of a pixel would pass the assertion above and read as identical type. */
  assert.ok(
    Math.min(...ratios) >= 1.05,
    `the smallest step across the range is ${Math.min(...ratios).toFixed(4)}x — too close to read as deliberate`,
  );

  /* And it stays under the lead, which is the sentence that frames the whole
   * offer. The code's ceiling was set at 18px for this reason and the command's
   * 19px inherits it: a command larger than the line explaining what to install
   * is the same inversion this test exists for, pointed the other way. */
  assert.ok(
    command.ceiling < 20,
    `the command reaches ${command.ceiling}px and the lead is 20px — it now outweighs its own explanation`,
  );

  /* Then everywhere the cascade overrides either side, which the sweep above
   * cannot see and which is where this shipped broken.
   *
   * The sweep evaluates two clamp declarations. It is a model of two rules, not
   * of the stylesheet, and below 48rem the stylesheet stops running those
   * rules: the code panel takes a chosen 15px there, because at that width
   * nothing fits and a fit-derived size has nothing left to solve. The command
   * kept clamping, hit its 14px floor, and rendered *smaller* than the code at
   * 360 and 390 — found by measuring the page, while every assertion above this
   * one passed.
   *
   * So the pairing is checked directly rather than by teaching the model to
   * evaluate media conditions, which would only be a larger model with the same
   * failure mode. The rule is short and total: any query that sets a size on one
   * of these two must set one on the other, and the command must be larger there
   * as well. Both values are flat inside these blocks, so the comparison needs
   * no arithmetic and takes nothing on trust. */
  /* The same file the sweep read, and the same stripped copy of it. Both rules
     and every query that overrides either one moved into src/styles/code.css
     together, so a second read here would only be a second name for `css`. */
  const stripped = css;
  const blocks = [...stripped.matchAll(/@media([^{]+)\{/g)].map((match) => {
    /* Brace-counted rather than `[^}]*`, because these blocks contain rules and
     * a non-greedy body match would stop at the first nested `}`. */
    const start = match.index + match[0].length;
    let depth = 1;
    let index = start;
    while (index < stripped.length && depth > 0) {
      if (stripped[index] === '{') depth += 1;
      if (stripped[index] === '}') depth -= 1;
      index += 1;
    }
    return { condition: match[1].trim(), body: stripped.slice(start, index - 1) };
  });

  const ruleIn = (body, selector) => body.match(new RegExp(`${selector}\\s*\\{([^}]*)\\}`))?.[1];
  const sizeIn = (body, selector) => {
    const rule = ruleIn(body, selector);
    const rem = rule?.match(/font-size:\s*(?:min\(\s*)?([\d.]+)rem\s*[;,]/);
    return rem ? +rem[1] * 16 : null;
  };

  /* The fit term, which is the same shape of override bug as the one above and
     was found the same way. `min(preference, fit)` written as a bare preference
     drops the fit silently: the row goes back to 403px of command in 270px of
     panel and wraps, and no declaration in the block looks wrong. So every
     place that sets this size has to carry both halves. */
  const fit = /calc\(\(100cqi - var\(--terminal-chrome\)\) \/ \(var\(--terminal-command-chars\) \* 0\.6 \+ 0\.6\)\)/;
  assert.match(ruleIn(stripped, '\\.terminal-line'), fit);

  let paired = 0;
  for (const { condition, body } of blocks) {
    const codeHere = sizeIn(body, '\\.hero-snippet\\.code-block pre');
    const commandHere = sizeIn(body, '\\.terminal-line');
    if (commandHere !== null) {
      assert.match(
        ruleIn(body, '\\.terminal-line'),
        fit,
        `@media ${condition} sets the command's size without the term that fits it to the panel`,
      );
    }
    if (codeHere === null && commandHere === null) continue;
    assert.ok(
      codeHere !== null && commandHere !== null,
      `@media ${condition} resizes only one of the pair — code ${codeHere ?? 'unset'}px, ` +
        `command ${commandHere ?? 'unset'}px — so the step there is whatever the other side ` +
        'happens to be left at. That is the exact shape of the bug that shipped at 360 and 390.',
    );
    assert.ok(
      commandHere > codeHere,
      `@media ${condition} puts the command at ${commandHere}px under ${codeHere}px of code`,
    );
    paired += 1;
  }

  /* And the rendered size, which below the breakpoint is the fit term rather
   * than the preference the loop above compared.
   *
   * This is where the rule this test is named for stops being satisfiable, and
   * saying so is the point of the block. The command is 42 characters of a
   * 0.6em face: one line at 15px needs 378px of text, and a 390px phone offers
   * a 358px panel. "Fits on one line" and "larger than the code under it" are
   * mutually exclusive below about a 500px viewport, at any padding — so the
   * founder's call is that the command fits, and the step it holds above the
   * code is the one it holds everywhere the two can both be had.
   *
   * What is asserted is the arithmetic, against a browser measurement. Chrome
   * is read from the installed tokens rather than restated, so a spacing step
   * that moves fails here instead of quietly re-wrapping the row. */
  const tokens = await read('../node_modules/@open-e2ee/design/packages/design/dist/css/tokens.css');
  const step = (name) => {
    const rem = tokens.match(new RegExp(`--oe-space-${name}:\\s*([\\d.]+)rem`))?.[1];
    assert.ok(rem, `--oe-space-${name} is gone from the installed tokens`);
    return +rem * 16;
  };
  const chrome = 2 + step(3) * 3 + step(4) + 24;
  const chars = 'npm install @open-e2ee/signal-protocol-sdk'.length;
  const fitAt = (container) => (container - chrome) / (chars * 0.6 + 0.6);

  assert.equal(chrome, 78, `the terminal row spends ${chrome}px on chrome; the fit below was solved at 78`);
  assert.ok(
    Math.abs(fitAt(358) - 10.85) < 0.05,
    `the model says ${fitAt(358).toFixed(2)}px at a 390px phone and Chrome measured 10.85px — ` +
      'one of the two moved, so the row may be wrapping again',
  );
  assert.ok(
    fitAt(358) < 15,
    'the command now fits *and* outranks the code at 390 — if that is real the trade above is ' +
      'obsolete and this whole block should be re-derived rather than adjusted',
  );

  /* The other half of solving the size: a row that is taller than its own text
   * has to say where the slack goes. `align-items: baseline` put all of it
   * under the command, because the copy button is 24px of drawing whose
   * baseline the browser synthesises at its bottom edge — measured at 320, 0px
   * above the command and 10.6px below it in a 24px content box, and the gap
   * closes as the fit term grows: 8px at 360, 6.1px at 390, 3.5px at 430, none
   * at desktop where the text is the tallest item. The smaller the command, the
   * further it rode from the middle of the panel it is the only thing in.
   *
   * Asserted as "not baseline" as well as "center", because this row keeps a
   * flex rule either way and the failure is a value, not a missing property. */
  const terminalRow = ruleIn(stripped, '\\.terminal-line');
  assert.match(
    terminalRow,
    /align-items:\s*center/,
    'the terminal row does not center its items; at a phone’s font size the command sits at the top of the panel',
  );
  assert.doesNotMatch(
    terminalRow,
    /align-items:\s*baseline/,
    'the copy button has no text, so its synthesised baseline hangs the command off the bottom of a 24px box',
  );

  /* And a count, because "no block resized either" and "every block agreed" are
   * otherwise the same passing run, and the first of those means this loop has
   * stopped looking at the thing it is named for. */
  assert.equal(
    paired,
    1,
    'the narrow-viewport override of this pair is gone, or a second one appeared unreviewed',
  );

  /* The second signal, and the one with no layout cost. Color had nowhere left
   * to go — the command is already #ffffff on Ghostty's #282c34 — so emphasis
   * is size plus weight. The face is monospace, so 500 measured 453.59px
   * against 400's 453.61px on the same string: no width, wrap point or fit
   * calculation on this row moves. */
  const command_rule = css.match(/\.terminal-command \{([^}]*)\}/)?.[1];
  const weight = Number(command_rule?.match(/font-weight:\s*(\d+)/)?.[1]);
  assert.ok(
    weight > 400 && weight < 600,
    `the install command is weight ${weight || 'unset'}; 500 is the step that reads as typed ` +
      'rather than as a heading, and 400 is what made it recede in the first place',
  );
});
