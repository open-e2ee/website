/*
 * Assurance figures, licensing, glossary naming, journal feed, marks, and
 * relay boundary wording contracts.
 */

import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { readdir, readFile } from 'node:fs/promises';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { checks, dependencies, reporting, specifications } from '../src/lib/assurance.mjs';
import { cssRules, ruleFor } from './css-rules.mjs';
import { flat, read, skipUnbuilt } from './site-content-reader.mjs';

test('states the same assurance figures on every page that states them', async () => {
  /* This walked /security and /evaluate. /evaluate is gone — it rendered the
   * same `specifications` array from the same module, which is what made the
   * two pages a duplicate rather than a pair. The guard is kept rather than
   * folded into the page's other tests because the property it protects is
   * about any page that states a figure, and the next such page has to inherit
   * it: read from assurance.mjs, or do not state the number. */
  const pages = [await flat('../src/pages/security.astro')];

  for (const page of pages) {
    assert.match(page, /from '\.\.\/lib\/assurance\.mjs'/);
    assert.doesNotMatch(page, new RegExp(checks.cases));
    /* Derived, not typed. This was `/\b351 modules\b/` and went on passing
     * after the figures moved to 389 — a guard against a hand-typed number
     * that is itself a hand-typed number is a guard against last year's
     * mistake. */
    assert.doesNotMatch(page, new RegExp(`\\b${checks.modules} modules\\b`));
  }
});

test('publishes a response window that matches the SDK security policy', () => {
  /* SECURITY.md in signal-protocol-js commits to an acknowledgment window and
   * an initial assessment within 7 days. A site that promises anything faster
   * is writing a cheque the policy does not cover — which is why the window
   * widened here on 2026-08-09 rather than narrowed. */
  assert.equal(reporting.acknowledgment, '72 hours');
  assert.equal(reporting.assessment, '7 days');
  assert.equal(reporting.address, 'security@open-e2ee.dev');
});

test('dates every assurance figure it publishes', () => {
  assert.match(checks.measuredOn, /^\d{4}-\d{2}-\d{2}$/);
  assert.equal(checks.failed, 0);
  assert.equal(dependencies.direct, dependencies.names.length);
  assert.ok(dependencies.resolved >= dependencies.direct);
  assert.ok(specifications.length > 0);
  for (const spec of specifications) {
    assert.ok(spec.name && spec.revision, `${spec.name} needs a pinned revision`);
  }
});

test('counts the dependency footprint from the installed tree, not from memory', async () => {
  /* Two pages publish this as a proof point, and it is the one assurance
   * figure a reader can check in a second — `npm install` and look. So it is
   * derived here rather than trusted: `names` must be exactly the SDK's
   * declared production dependencies, and `resolved` must be the size of the
   * closure over them.
   *
   * Both figures move with the dependency tree, so neither may be asserted as
   * a hand-typed constant: an assertion that only relates them to each other —
   * "resolved is larger" — is true of the arithmetic and proves nothing about
   * the package. A figure this cheap to check should not be maintained by
   * hand. */
  const manifestOf = async (name) =>
    JSON.parse(
      await readFile(new URL(`../node_modules/${name}/package.json`, import.meta.url), 'utf8'),
    );

  const sdk = await manifestOf('@open-e2ee/signal-protocol-sdk');
  const declared = Object.keys(sdk.dependencies ?? {}).sort();
  assert.deepEqual(
    declared,
    [...dependencies.names].sort(),
    'the SDK production dependencies are not the ones the site lists',
  );

  /* Optional and peer dependencies are deliberately out of the closure: an
   * adapter's runtime requirement is installed by the reader who picks that
   * adapter, and counting them would inflate a number whose whole claim is
   * what a bare install pulls in. */
  const closure = new Set();
  const walk = async (name) => {
    if (closure.has(name)) return;
    closure.add(name);
    const manifest = await manifestOf(name);
    for (const child of Object.keys(manifest.dependencies ?? {})) await walk(child);
  };
  for (const name of declared) await walk(name);

  assert.equal(
    closure.size,
    dependencies.resolved,
    `a bare install resolves to ${closure.size} packages, and the site says ${dependencies.resolved}`,
  );
});

test('states the validation and audit position rather than omitting it', async () => {
  const pages = [await flat('../src/pages/security.astro')];

  for (const page of pages) {
    assert.match(page, /not FIPS 140-validated/);
  }

  /* docs/messaging.md §7 fixes one sentence for audit status and binds its two
   * halves together: the AI review, and the absence of a firm audit. Either
   * half alone is a defect — the first overclaims, the second understates what
   * actually runs — so both are asserted, on every page that raises the
   * question at all.
   *
   * scripts/audit-build.mjs enforces the same pairing over rendered output and
   * does not subsume this: it can only require the limit once some trigger
   * word appears, so a page that drops the subject entirely satisfies it and
   * says nothing. These pages are the ones that must not go quiet. */
  for (const page of pages) {
    assert.match(page, /Reviewed continuously by adversarial AI agents/);
    assert.match(page, /not audited by any independent firm/);
    assert.match(page, /No independent firm has audited the SDK, and none is engaged/);
  }

});

test('does not revive the retired promise of an independent review, anywhere', async () => {
  /* The promise was retired on 2026-08-09 (docs/messaging.md §2, §7) and it
   * had shipped in five places by then: the landing page, /security,
   * /evaluate, a blog post, and the comparison data. A guard on the two trust
   * pages would have caught three of them.
   *
   * So this walks the tree the same way the relay formula guard above does,
   * and for the same reason: a list written by hand stops covering the page
   * added after it. Comments come out first — the landing page explains what
   * was retired, and explaining it means naming it. */
  const sources = [];
  const walk = async (dir) => {
    for (const entry of await readdir(new URL(dir, import.meta.url), { withFileTypes: true })) {
      if (entry.isDirectory()) await walk(`${dir}${entry.name}/`);
      else if (/\.(astro|mdx|mjs|ts)$/.test(entry.name)) sources.push(`${dir}${entry.name}`);
    }
  };
  await walk('../src/');
  assert.ok(sources.length > 30, `expected to walk the whole tree, found ${sources.length} files`);

  const prose = (text) =>
    text
      .replace(/\{\/\*[\s\S]*?\*\/\}/g, ' ')
      .replace(/\/\*[\s\S]*?\*\//g, ' ')
      .replace(/^[ \t]*\/\/.*$/gm, ' ');

  /* "Planned" is the word that shipped. The rest are the near misses a later
   * edit reaches for, and "not yet audited" is the retired promise compressed
   * into one adverb — it dates the absence of an audit against a future that
   * was never committed to. */
  const retired = [
    /independent (?:security )?review is planned/i,
    /plans? an independent (?:security )?review/i,
    /\bnot yet audited\b/i,
    /\bindependently audited\b/i,
    /\bthird[- ]party audited\b/i,
  ];

  for (const source of sources) {
    const text = prose(await read(source));
    for (const promise of retired) {
      assert.doesNotMatch(text, promise, `${source} revives a promise retired on 2026-08-09`);
    }
  }
});

/*
 * One document, one name. The SDK license agreement is titled "Commercial
 * Terms", and on 2026-09-10 three surfaces called it three different things:
 * the legal index said "Terms of Service", /pricing said "the self-hosted
 * agreement", and the console checkout said "commercial terms" in lower case.
 * A reader who is told to accept a document cannot check they accepted the
 * right one when its name changes with the page they came from.
 *
 * "Self-hosted agreement" is banned outright, in every context: the grant
 * covers any proprietary use of the SDK, including use against Relay, so the
 * phrase misdescribes the document as well as misnaming it.
 *
 * "Terms of Service" is banned only as the name a page gives the link, not as
 * a string. The document's own heading is "Terms of Service and Startup
 * Commercial License Terms" — that is its formal title, it is frozen into
 * /legal/terms/2026-07-23, and a page may quote it. What no page may do is
 * send a reader to /legal/terms under a name the document does not answer to.
 *
 * The tree is walked rather than listed, for the reason the guard above it is:
 * a hand-written list of four surfaces stops covering the fifth page.
 */
test('gives the SDK license agreement one name wherever a page links it', async () => {
  const sources = [];
  const walk = async (dir) => {
    for (const entry of await readdir(new URL(dir, import.meta.url), { withFileTypes: true })) {
      if (entry.isDirectory()) await walk(`${dir}${entry.name}/`);
      else if (/\.(astro|mdx|mjs|ts)$/.test(entry.name)) sources.push(`${dir}${entry.name}`);
    }
  };
  await walk('../src/');
  assert.ok(sources.length > 30, `expected to walk the whole tree, found ${sources.length} files`);

  /* Comments come out first: explaining a retired name means writing it, and
   * this file's own history of it lives in the sources it guards. */
  const prose = (text) =>
    text
      .replace(/\{\/\*[\s\S]*?\*\/\}/g, ' ')
      .replace(/\/\*[\s\S]*?\*\//g, ' ')
      .replace(/^[ \t]*\/\/.*$/gm, ' ');

  const retiredLinkNames = [/^Terms of Service$/i, /self[- ]hosted agreement/i];

  for (const source of sources) {
    const text = prose(await read(source));

    assert.doesNotMatch(
      text,
      /self[- ]hosted agreement/i,
      `${source} calls the Commercial Terms "the self-hosted agreement"`,
    );

    for (const [, name] of text.matchAll(/<a\b[^>]*href="\/legal\/terms"[^>]*>([^<]*)</g)) {
      const trimmed = name.replace(/\s+/g, ' ').trim();
      for (const retired of retiredLinkNames) {
        assert.doesNotMatch(
          trimmed,
          retired,
          `${source} links /legal/terms as "${trimmed}"; the document is the Commercial Terms`,
        );
      }
    }
  }
});

/*
 * The product is the OpenE2EE Signal Protocol Relay: the Signal Protocol Relay,
 * or the Relay, after a surface's first mention. "Managed Relay" and the
 * company name followed directly by "Relay" are the names it was described by
 * before, and "hosted Relay" and "Signal Relay" are the shortenings that lose
 * the protocol. The second name is built from parts below, so that this file
 * does not spell the bare name that the Signal Relay naming guard rejects.
 *
 * Nothing else catches them. The build audit's TERMINOLOGY list is short by
 * design, and each retired name is a plain English phrase that reads correctly
 * to anyone who does not know the product has a name, which is why the first
 * survived on two surfaces after the glossary retired it.
 *
 * Comments are not stripped here, unlike the guard above. That guard has to
 * let a source explain a retired name; this one does not, because the phrase
 * describes a product rather than titling a document, and a source file has no
 * occasion to write it at all.
 *
 * "hosted Relay" is banned with either case of its first letter, because a
 * heading or the start of a sentence writes it "Hosted Relay". "self-hosted
 * Relay" is not a retired name. It names the dormant offer of a license to run
 * the Relay on a customer's own servers, and it can also start a sentence.
 *
 * Frozen dated legal pages are exempt. /legal/privacy/2026-08-26 is the text
 * that was published under that name, it is served as an immutable copy of a
 * document a customer may have accepted, and correcting a word in it would make
 * it a different document than the one it claims to be. No live page has an
 * exemption: the 2026-11-08 Data Processing Agreement names the accepted
 * instrument by its current title, the OpenE2EE Signal Protocol Relay Service
 * Terms.
 */
test('calls the Relay by the name the glossary settles on', async () => {
  const sources = [];
  const walk = async (dir) => {
    for (const entry of await readdir(new URL(dir, import.meta.url), { withFileTypes: true })) {
      if (entry.isDirectory()) await walk(`${dir}${entry.name}/`);
      else if (/\.(astro|mdx|mjs|ts)$/.test(entry.name)) sources.push(`${dir}${entry.name}`);
    }
  };
  await walk('../src/');
  assert.ok(sources.length > 30, `expected to walk the whole tree, found ${sources.length} files`);

  const frozen = /\/legal\/[a-z-]+\/\d{4}-\d{2}-\d{2}\.astro$/;
  const live = sources.filter((source) => !frozen.test(source));
  assert.ok(live.length > 30, `every source read as a frozen page, found ${live.length} live files`);
  assert.ok(sources.length - live.length >= 4, `the frozen set is ${sources.length - live.length} files; the dated legal pages are not in it`);

  const retiredProductName = ['OpenE2EE', 'Relay'].join(' ');
  const retired = new RegExp(`Managed Relay|${retiredProductName}|(?<![Ss]elf-)[Hh]osted Relay|Signal Relay\\b`);
  for (const source of live) {
    const text = await read(source);
    const hit = text.match(retired);
    assert.equal(hit, null, `${source} calls the Relay "${hit?.[0]}"; it is the OpenE2EE Signal Protocol Relay`);
  }
});

test('renders a phone at the phone’s own width, so overflow is visible', async () => {
  const layout = await flat('../src/layouts/BaseLayout.astro');

  /* `width=device-width` alone lets a browser shrink the page to fit its widest
   * element. That turns a horizontal-overflow defect into a silently zoomed-out
   * page: the reader gets small text instead of a scrollbar, and a check that
   * compares scrollWidth against innerWidth sees nothing, because innerWidth
   * grew to match. It happened here — a 512 px diagram made a 390 px phone
   * report a 528 px viewport, and the overflow probe passed. */
  const viewport = layout.match(/name="viewport" content="([^"]+)"/)?.[1];
  assert.equal(viewport, 'width=device-width, initial-scale=1');

  /* Read off the attribute, not the file: the comment above this meta tag has
   * to name the two things that take pinch zoom away in order to say it does
   * not use them, and a scan of the whole file would find them there. WCAG
   * 1.4.4 needs zoom left alone, and pinning the *initial* scale does not
   * touch it. */
  assert.doesNotMatch(viewport, /user-scalable\s*=\s*no|maximum-scale/);
});

test('paints the phone’s status bar the color of the page under it', async () => {
  const [layout, init, tokens] = await Promise.all([
    flat('../src/layouts/BaseLayout.astro'),
    read('../public/theme-init.js'),
    read('../node_modules/@open-e2ee/design/packages/design/dist/css/tokens.css'),
  ]);

  /* The canvas as the installed package defines it, light then dark. Both are
     `--oe-canvas`; the second one is the redefinition inside the dark block. */
  const canvases = [...tokens.matchAll(/--oe-canvas:\s*(#[0-9a-f]{6})/gi)].map((m) =>
    m[1].toLowerCase(),
  );
  assert.equal(canvases.length, 2, 'tokens.css no longer defines --oe-canvas twice');
  const [light, dark] = canvases;

  /* Two files restate those hexes and neither can read the token: the metas
     are markup, and `theme-init.js` runs before the stylesheet resolves. So
     the copies are held to the source here. The dark one was `#090806` — the
     light theme's *foreground*, near enough to black to look deliberate and
     5% off the surface it was meant to match. */
  assert.match(
    layout,
    new RegExp(`content="${light}" media="\\(prefers-color-scheme: light\\)"`),
    'the light theme-color meta is not the light canvas',
  );
  assert.match(
    layout,
    new RegExp(`content="${dark}" media="\\(prefers-color-scheme: dark\\)"`),
    'the dark theme-color meta is not the dark canvas',
  );
  assert.match(init, new RegExp(`light: '${light}'`));
  assert.match(init, new RegExp(`dark: '${dark}'`));

  /* The metas answer the *system* preference and this site has its own switch,
     so a reader who chooses dark under a light system would get a cream strip
     above a dark header — which on an iPhone reads as a gap at the top of the
     page rather than as a color. Both writers exist to close that: the
     resolver rewrites the tags before first paint, and the switch rewrites
     them again on every press. Either one alone leaves a case wrong. */
  assert.match(init, /meta\[name="theme-color"\]/);
  const toggle = await read('../src/components/ThemeToggle.astro');
  assert.match(toggle, /meta\[name="theme-color"\]/);
  /* And the switch reads the live token rather than restating the hexes a
     third time — by the time it runs, the stylesheet has resolved. */
  assert.match(toggle, /getPropertyValue\('--oe-canvas'\)/);
  assert.doesNotMatch(toggle, /#[0-9a-f]{6}/i);

  /* The resolver rewrites tags the parser must already have seen. A blocking
     script in the head runs where it stands, so above the metas its
     `querySelectorAll` would return nothing — and nothing would fail. */
  assert.ok(
    layout.indexOf('src="/theme-init.js"') > layout.lastIndexOf('name="theme-color"'),
    'theme-init.js runs before the theme-color metas it rewrites exist',
  );
});

test('offers the journal by feed as well as by page', async () => {
  const [layout, blogIndex, feed] = await Promise.all([
    flat('../src/layouts/BaseLayout.astro'),
    flat('../src/pages/blog/index.astro'),
    flat('../src/pages/rss.xml.ts'),
  ]);

  assert.match(layout, /rel="alternate" type="application\/rss\+xml"/);
  assert.match(blogIndex, /href="\/rss\.xml"/);
  /* Drafts are withheld from /blog; a feed that shipped them would be a way
   * around that rather than a second view of it. */
  assert.match(feed, /!data\.draft/);
});

test('keeps the store-maturity claims matched to the shipped release', async () => {
  const [product, index] = await Promise.all([
    flat('../src/pages/product.astro'),
    flat('../src/pages/index.astro'),
  ]);

  /* The grade a page prints must be the grade the installed release carries.
   * All four stores implement the interface in full and the installed
   * ADAPTERS.md marks none of them experimental, so both pages must say so
   * and no superseded grade may survive anywhere on either page. The
   * positive and the negatives are asserted together because a page that
   * gains the current sentence while keeping an old one still misgrades the
   * release. */
  /* `{' '}` sits between "implement" and the inline <code> element because
   * Astro collapses the newline there; the regex admits it. */
  assert.match(
    product,
    /The Expo, Node, browser, and bare React Native stores implement(?:\{' '\})? <code>SignalProtocolLocalStore<\/code> in full/,
  );
  assert.match(
    index,
    /The Expo, Node, browser, and bare React Native stores implement the storage interface in full\./,
  );

  for (const [name, source] of [
    ['product.astro', product],
    ['index.astro', index],
  ]) {
    /* The superseded grades must not survive in either page. */
    assert.doesNotMatch(source, /stores? (?:is|are) experimental/, name);
    assert.doesNotMatch(source, /does not yet (?:cover|carry) sender keys/, name);
    assert.doesNotMatch(source, /groups and multi-device need the Expo store/, name);
  }
});

test('gives every article its own share card, falling back to the site card', async () => {
  const [config, layout] = await Promise.all([
    flat('../src/content.config.ts'),
    flat('../src/layouts/BlogPostLayout.astro'),
  ]);

  assert.match(config, /image: z\.string\(\)\.optional\(\)/);
  assert.match(layout, /image=\{image\}/);
});

test('closes the page on what the license hands over, not on forking it', async () => {
  const [graph, index, css] = await Promise.all([
    read('../src/components/CommitLine.astro'),
    read('../src/pages/index.astro'),
    read('../src/styles/demo.css'),
  ]);

  /* Four commits, and every verb a use. The free-software definition says
   * "change it", which is accurate as a right and wrong as copy here: beside a
   * 0.x version number it reads as an invitation to fix something, and a landing
   * page that asks for repairs is selling a different product.
   *
   * The four labels are the only place the page names what the license hands
   * over. The heading listed the same four verbs and now does not, so the
   * drawing carries them alone and this list is what keeps them on the page. */
  const grants = graph.match(/^const GRANTS = \[(.+)\];$/m);
  assert.ok(grants, 'the graph no longer declares its commits as one list');
  assert.deepEqual(
    grants[1].split(',').map((word) => word.trim().replace(/^'|'$/g, '')),
    ['read it', 'run it', 'share it', 'build on it'],
  );
  assert.match(index, /<h2>Open Source<\/h2>/);

  /* The shape carries the claim, and two shapes available to a commit graph say
   * something this band must not. A branch peeling off makes taking your own copy
   * the point of the license; a branch merging back draws a contributor base the
   * project does not have and implies it is waiting on help. Neither the drawing
   * nor its stylesheet may grow one.
   *
   * The comments are stripped first: the component's own comment names both
   * shapes in order to rule them out, and a check that cannot tell a drawing from
   * the reasoning for it fires on the reasoning. */
  const drawing = graph
    .replace(/^---[\s\S]*?^---$/m, '')
    .replace(/\{\/\*[\s\S]*?\*\/\}/g, '')
    .replace(/\/\*[\s\S]*?\*\//g, '');
  assert.doesNotMatch(drawing, /fork|branch|merge|elbow|contribut|patch|change it/i);

  /* The stylesheet block, bounded by its first rule and the next unrelated one.
   * Everything asserted below is about this block and nothing else. Both bounds
   * are asserted: `indexOf` answers -1 for an anchor that moved, and a slice
   * taken to -1 is the rest of the file, which reads as a much larger block
   * rather than as a missing one. */
  const start = css.indexOf('.commitline {');
  const end = css.indexOf('.starfield {');
  assert.ok(
    start >= 0 && end > start,
    'the commit graph no longer has a block in the stylesheet',
  );
  const block = css.slice(start, end).replace(/\/\*[\s\S]*?\*\//g, '');
  assert.doesNotMatch(block, /elbow|branch|fork/i);

  /*
   * DESIGN.md's motion contract, which is the part of this a future edit breaks
   * silently. `--oe-duration-*` are transition durations and collapse to 0.01ms
   * under reduced motion; a dwell derived from one plays the whole teaching
   * sequence inside a single frame, with every step technically present and none
   * of them legible. The dwell is therefore a local constant with a literal
   * value, and this is the assertion that keeps it one.
   */
  assert.match(block, /--commitline-beat:\s*[\d.]+m?s;/);
  assert.doesNotMatch(block, /--oe-duration/);

  /*
   * And every animation is gated. Under reduced motion the sequence keeps its
   * steps and drops the transitions between them, which works only while the
   * `animation` declarations are all inside the `no-preference` query — an
   * ungated one would be added next to the rules it belongs with, which is the
   * text before the query opens.
   */
  const gate = block.indexOf('@media (prefers-reduced-motion: no-preference)');
  assert.notEqual(gate, -1, 'the graph animates without asking whether motion is wanted');
  assert.doesNotMatch(block.slice(0, gate), /animation/);

  /*
   * The empty state belongs to the script, never to the markup. Authoring the
   * graph hidden and revealing it is the arrangement that ships a blank band to
   * every reader whose JavaScript did not run — which is also every reader whose
   * page threw three components earlier.
   */
  assert.doesNotMatch(drawing, /data-armed|data-playing/);
  assert.match(graph, /root\.dataset\.armed = ''/);
  assert.match(graph, /matchMedia\('\(prefers-reduced-motion: reduce\)'\)/);

  /* The graph is not hidden from assistive technology, and that is load-bearing
   * now rather than incidental. Its four labels are the only text on the page
   * that names what the license hands over: hiding them would leave a screen
   * reader with a heading, a license sentence, and nothing about the grant. It
   * was `aria-hidden` while the heading listed the same four verbs, which is the
   * only condition under which hiding it cost nothing. */
  assert.match(drawing, /<div class="commitline" data-commitline>/);
  assert.doesNotMatch(drawing, /aria-hidden/);

  /* The band states neither license's terms and routes to the page that owns
   * them, so the route has to survive. `/licensing` carries what each of the
   * two licenses asks of the reader; a band that hands over four things and
   * links nowhere would leave a developer to learn it from a lawyer.
   *
   * The label is pinned as well as the href, because "Licensing" is the one
   * name this destination answers to in a link row — the footer's, /security's
   * and /product's included. The order check below pins the href alone: the
   * label is copy, but the link's place after the two figures is the claim. */
  assert.match(index, /<a href="\/licensing">Licensing<\/a>/);
  assert.match(index, /<a href="https:\/\/github\.com\/open-e2ee\/signal-protocol-js">/);

  /* `docs/messaging.md` §4: the tier vocabulary is banned as a rendering of
   * "commercial license", and a band that names both licenses is where it would
   * turn up. Comments are stripped for the same reason as above — the one over
   * this band's lead names the banned phrase in order to rule it out. */
  const band = index
    .slice(index.indexOf('<h2>Open Source</h2>'))
    .replace(/\{\/\*[\s\S]*?\*\/\}/g, '');
  assert.doesNotMatch(band, /paid tier|enterprise edition|pro version/i);

  /* The graph makes no claim about encryption, so it carries none of the diagram
   * grammar. A slab or a carrier bracket turning up here would be a license
   * statement drifting into saying something about the protocol. */
  assert.doesNotMatch(drawing, /--oe-diagram-|class="diagram/);

  /* Order: the graph, the field beside it, then the route to the license terms.
   * One ordered match rather than compared offsets — `indexOf` returns -1 for a
   * part that is gone, and -1 is less than every real offset, so a deleted link
   * would satisfy a comparison that reads as an order check.
   *
   * This ran to a fourth part, `class="closing"`, a repeat of the hero's action
   * under a rule. The founder cut it, so the license is the last thing on the
   * page and there is no second ask after it. That is asserted rather than
   * assumed: a restored closing block would land inside this band. */
  assert.match(
    band,
    /<CommitLine \/>[\s\S]+<StarfieldMark \/>[\s\S]+href="\/licensing"/,
    'the graph, the mark and the license link are no longer in that order',
  );
  assert.doesNotMatch(
    index,
    /class="closing"/,
    'the page ends on a second action again rather than on the license',
  );

  /* The two figures share a row, and the graph is the one that leads. Source
   * order is what a phone gets — the columns collapse and the figures stack in
   * the order they are written — so the graph coming second here would put the
   * decoration above the claim on every narrow screen. The ordered match above
   * is the pin; this is the arrangement it relies on. */
  const pairRules = cssRules(css).filter((rule) => rule.selector === '.commitline-pair');
  assert.ok(pairRules.length >= 1, 'the two figures no longer share an arrangement');
  assert.match(pairRules[0].body, /display: grid;/);
  assert.doesNotMatch(
    pairRules[0].body,
    /grid-template-columns/,
    'the columns are the wide case and belong behind a query, not in the base rule',
  );

  /* The wrapper around both is still only spacing. The columns live on the pair,
   * so a width step appearing here would be a second arrangement to keep true. */
  const bandRules = cssRules(css).filter((rule) => rule.selector === '.commitline-band');
  assert.equal(bandRules.length, 1, 'the band grew a second arrangement at some width');
  assert.doesNotMatch(bandRules[0].body, /grid|flex|columns/);
});

test('draws three marks from the real artwork and puts every light back', async () => {
  const [mark, marks, css] = await Promise.all([
    read('../src/components/StarfieldMark.astro'),
    read('../src/lib/starfield-marks.mjs'),
    read('../src/styles/demo.css'),
  ]);
  const source = mark.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\{\/\*[\s\S]*?\*\/\}/g, '');
  const composition = marks.replace(/\/\*[\s\S]*?\*\//g, '');

  /*
   * The geometry is imported, never transcribed — in the module that owns the
   * composition, and therefore nowhere else. A path pasted into either file is a
   * copy that stops tracking its package the moment either moves, and a
   * hand-drawn approximation of another company's trademark is worse than no
   * mark at all, which is the call `Icon.astro` already makes for the same
   * glyph. Our own lockup is read off disk for a further reason: rebuilding it
   * from `carrierBracketPaths` would mean choosing the parameters, and a wrong
   * arm is a wrong logo that still draws.
   *
   * The literal check is the one that bites: an inlined path is a long run of
   * coordinates, and nothing else in either file looks like one.
   */
  assert.match(composition, /from '@open-e2ee\/design\/icons';/);
  assert.match(composition, /const \[githubPath\] = iconPaths\.github;/);
  assert.match(composition, /open-e2ee-lockup-horizontal-mono\.svg/);
  assert.doesNotMatch(composition, /"M[\d.\-\s,a-zA-Z]{60,}"/, 'a path is transcribed rather than imported');
  assert.doesNotMatch(source, /"M[\d.\-\s,a-zA-Z]{60,}"/, 'a path is transcribed rather than imported');

  /*
   * A silently partial lockup is the failure this composition cannot see for
   * itself: two brackets and no payload, or a mark with no name beside it, still
   * draws. The module therefore parses the shipped file into its three symbol
   * paths and two wordmark runs and throws when it stops being that, which turns
   * a package change into a red build rather than into a wrong logo.
   */
  assert.match(composition, /symbolPaths\.length !== 3 \|\| runs\.length !== 2/);
  assert.match(composition, /throw new Error\(/);

  /*
   * The composition is one lockup over two sources, and it is the lockup that
   * has to read as the larger drawing. It spans the field, so it is wider by
   * construction — but the eye compares one glyph with another, and our symbol
   * losing to the two marks below it would make the band's own logo the smallest
   * thing in it. Measured rather than asserted from the numbers in the file: the
   * symbol is scaled twice, once into the lockup and once into the field.
   */
  const { FIELD_HEIGHT, FIELD_WIDTH, marks: placed, placement } = await import('../src/lib/starfield-marks.mjs');
  assert.deepEqual(
    placed.map((entry) => entry.id),
    ['lockup', 'osi', 'github'],
    'the composition is no longer our lockup over the two sources',
  );
  const lockup = placed[0];
  const symbol = lockup.pieces.find((piece) => piece.kind === 'paths');
  const glyph = 512 * symbol.scale * placement(lockup).scale;
  for (const other of placed.slice(1)) {
    assert.ok(
      glyph > other.width,
      `our symbol draws at ${glyph} units, smaller than ${other.id} at ${other.width}`,
    );
  }

  /*
   * The element's box is the composition's own shape. The marks are laid out
   * from that box rather than drawn into it, so a box of another ratio does not
   * crop the composition — it squashes it, and the lights settle into a lockup
   * that is not the lockup.
   */
  const fieldRule = cssRules(css).find((rule) => rule.selector === '.starfield');
  assert.ok(fieldRule, 'the field lost the box its lights are measured against');
  assert.match(
    fieldRule.body,
    new RegExp(`aspect-ratio: ${FIELD_WIDTH} / ${FIELD_HEIGHT};`),
    `the field's box is not the composition's ${FIELD_WIDTH} by ${FIELD_HEIGHT}`,
  );

  /*
   * `design/DESIGN.md` grants this band one exception to a mark that does not
   * move, and clear space is a condition of it. The lockup's own bottom edge is
   * the floor; the module throws when a source rises above it, so the check here
   * is that the check exists and that the composition currently clears it.
   */
  assert.match(composition, /enters the lockup's clear space/);
  const floor = lockup.y + placement(lockup).height;
  for (const other of placed.slice(1)) {
    assert.ok(other.y >= floor, `${other.id} sits at ${other.y}, inside the clear space above ${floor}`);
  }

  /*
   * The order the field replaces the drawing in is the whole fallback. The mark
   * is authored complete, the script rasterises it to find out where its lights
   * go, and only then sets `starlit` to hide it. Any other order ships an empty
   * box to every reader whose JavaScript did not run, and leaves the field with
   * nothing to measure for the readers whose did.
   *
   * Pinned three ways: the markup carries no state, the stylesheet hides the
   * drawing on `starlit` alone, and `starlit` is set after the sampling pass.
   */
  assert.doesNotMatch(source, /data-starlit=/);
  assert.match(css, /\.starfield\[data-starlit\] \.starfield-mark \{\s*visibility: hidden;/);
  const sampled = mark.indexOf('getImageData');
  const starlit = mark.indexOf("root.dataset.starlit = ''");
  assert.notEqual(sampled, -1, 'the field no longer measures the drawing it replaces');
  assert.ok(starlit > sampled, 'the drawing is hidden before the field has sampled it');

  /*
   * DESIGN.md asks motion to be short and reversible, and a star field is the
   * shape of thing that quietly becomes neither: a loop redrawing an idle field
   * forever keeps a phone's compositor awake for a decoration. The loop asks
   * whether anything is still moving and stops on the frame nothing is, so the
   * only `requestAnimationFrame` that continues it sits inside that decision.
   */
  assert.match(mark, /frame = moving \|\| pointerNear \? requestAnimationFrame\(tick\) : 0;/);

  /* And reversible means the lights land back on the path rather than near it.
   * A light inside the settled threshold is snapped home, so the shape the field
   * comes to rest in is the mark, not a blur of it. */
  assert.match(mark, /light\.x = light\.homeX;\s*light\.y = light\.homeY;/);

  /* Reduced motion drops the whole field and leaves the mark. This figure
   * teaches nothing by moving, so a reader who asked for less movement loses
   * only movement. */
  assert.match(mark, /matchMedia\('\(prefers-reduced-motion: reduce\)'\)/);
  assert.match(mark, /if \(!still\.matches\) \{/);

  /*
   * Its dwell is local. `--oe-duration-*` are transition durations and collapse
   * to 0.01ms under reduced motion, so a constant derived from one would run the
   * entrance inside a single frame. The same reason the graph beside it states
   * its beat as a literal.
   *
   * Against the comment-stripped source: the constants above are commented with
   * the reason they are not tokens, and a check that cannot tell a declaration
   * from the reasoning for it fires on the reasoning.
   */
  assert.doesNotMatch(source, /--oe-duration/);

  /*
   * Neither color is baked into a light. Both resolve differently in the two
   * themes and the switch in the header can flip with this band on screen, so a
   * light carries only whether it is an accent one and the colors are re-read
   * when the theme attribute changes. A `color` on the light would paint the
   * field in the old palette until the next resize.
   *
   * All three marks light in the page's own ink, which is also the condition
   * DESIGN.md's exception states: payload, carrier and wordmark alike. OSI's
   * mark keeps its published palette in the page's lead, where it is the
   * license condition `OsiMark.astro` sets out; here it does not, which that
   * file records as a breach rather than as a policy.
   */
  assert.match(mark, /const readColors = \(\) => \{/);
  assert.match(mark, /attributeFilter: \['class'\]/);
  assert.match(mark, /context\.fillStyle = light\.accent \? accent : ink;/);
  assert.doesNotMatch(composition, /OSI_BODY|OSI_EDGE\b/, 'a mark in the field carries a palette of its own');
  assert.doesNotMatch(source, /fill="#|fillStyle = '#/, 'a light is painted from a literal rather than the page');

  /*
   * The wordmark ships as live text — `DESIGN.md` has a standing TODO to outline
   * it — so the field rasterises text, and text drawn before its family arrives
   * settles the lights into a fallback face and leaves them there. The artwork
   * stays on screen until then, which is the same arrangement as above for the
   * same reason.
   */
  assert.match(mark, /document\.fonts\.load\(face\)/);
  assert.match(mark, /facesReady\(\)\.then\(\(\) => \{/);

  /* The mark is decorative: the band links to the repository in words directly
   * below it, and a second route to one place is a reader wondering what the
   * difference is. */
  assert.match(source, /data-starfield\n\s+data-starfield-field=\{JSON\.stringify\(/);
  assert.match(source, /aria-hidden="true"/);

  /* It says nothing about encryption, so it carries none of the diagram grammar.
   * A slab or a carrier bracket here would be a license band drifting into a
   * claim about the protocol. */
  assert.doesNotMatch(source, /--oe-diagram-|class="diagram/);
});

test('keeps the signature diagram off the page that carries the plate', async () => {
  const [index, security, product] = await Promise.all([
    flat('../src/pages/index.astro'),
    flat('../src/pages/security.astro'),
    flat('../src/pages/product.astro'),
  ]);

  /* The brief's test for the figure is whether a fresh reader reaches the
   * central boundary faster *with* it. Measured, they do not: its vocabulary
   * is the caption above it drawn, while the plate 100 px below names the
   * eight fields the relay actually held, with real values. Same boundary,
   * proof instead of assertion — and ~770 px of it on a 664 px phone.
   *
   * Three structural reasons hold it off this page specifically. Its content
   * bars are the sole encoding of "readable" and clear only 1.93:1 light and
   * 2.26:1 dark against WCAG 1.4.11's 3:1, and the token belongs to
   * @open-e2ee/design, so this page can stop depending on it but cannot fix
   * it. The design contract caps a screen at one signature device, naming
   * "the mark, a manifest plate, and the signature diagram in one screen" as
   * the failure — and this is the only page carrying the plate. The relay is
   * drawn as the OpenE2EE mark, so the node the reader must host wore the
   * vendor's logo directly under the header's.
   *
   * It is good work and it keeps two homes, where it is the only signature
   * device on the screen. This asserts the split, not the deletion: a future
   * round that fixes the ratio in the design package and wants it back has to
   * come here and say so. */
  /* The plate reaches this page through `DemoConsole`, which renders it as the
   * live demo's fallback. Every spelling is checked on the other two pages: any
   * one of them puts a plate on a screen that already has a signature device.
   *
   * The demo's own three-column figure is not a second signature device. It
   * draws the relay as an outlined container rather than as the mark, which is
   * the discrimination that keeps this page inside the one-device cap. */
  assert.match(index, /<DemoConsole>/);
  assert.doesNotMatch(index, /<SignatureDiagram \/>/);
  assert.doesNotMatch(index, /import SignatureDiagram/);

  /* One home, not two. /product rendered the same component under a paraphrase
   * of /security's sentence, which put the question "what does the server see"
   * on a page carrying the fixed relay formula zero times while the page that
   * states the formula verbatim drew the same picture underneath it. The band
   * went rather than the formula arriving in a third place. */
  assert.match(security, /<SignatureDiagram \/>/, 'security lost the diagram');
  assert.doesNotMatch(
    product,
    /import SignatureDiagram|<SignatureDiagram \/>/,
    'the diagram is back on /product',
  );

  for (const [name, page] of [
    ['security', security],
    ['product', product],
  ]) {
    assert.doesNotMatch(
      page,
      /<(Live)?CarrierPanel \/>|<DemoConsole \/>/,
      `${name} now shares a screen with the plate`,
    );
  }

  /* The caption used to point at the drawing — "inside a device outline" —
   * and would have been left pointing at nothing. */
  assert.doesNotMatch(index, /device outline/);
  assert.match(index, /Keys stay on the devices/);
  /* And the exclusivity claim is made about plaintext, never about ciphertext.
     An "only sees ciphertext" formulation is false on this page's own
     evidence: the panel below prints senderUserId, senderDeviceId and
     serverTimestamp in the clear, so the page would be contradicted by the
     thing it scrolls to. Checked against the source rather than dist, because
     CI runs the tests before it builds and a dist-only guard would never
     run there. */
  assert.doesNotMatch(index, /relay\s+only\s+(?:ever\s+)?sees/i);
});

test('keeps the relay formula out of the absolute, in the drawings too', async () => {
  const [signature, plaintext, scene] = await Promise.all([
    flat('../src/components/SignatureDiagram.astro'),
    flat('../src/components/diagrams/WhoHoldsPlaintext.astro'),
    flat('../src/components/demo/DemoScene.astro'),
  ]);

  /* A diagram is the part of a page that gets screenshotted and quoted with
   * none of the sentences around it, so its label has to survive alone.
   *
   * This used to require the object — `cannot read plaintext` rather than bare
   * `cannot read` — on the grounds that the relay sees every routing field and
   * "cannot read" alone reads as blindness. The object fixed the scope and left
   * the verb, and the verb is the part DESIGN.md rules on: "the relay formula
   * is fixed: 'the relay never needs message plaintext or device private keys.'
   * Do not paraphrase it into an absolute." `cannot` is that absolute. It is
   * also not true of a hostile relay, which /security states plainly: one can
   * substitute an identity before any trust is pinned, and a safety-number
   * comparison is what closes the gap. `never needs` is the defensible form and
   * the one the prose already uses. */
  for (const diagram of [signature, plaintext, scene]) {
    assert.match(diagram, /never needs plaintext/);
    assert.doesNotMatch(diagram, /cannot read/);
  }

  /* The signature diagram draws two compositions — wide and stacked — and the
   * label above used to be pinned by the literal `…</text>` that followed it.
   * Both now render one constant, so the guard is that they still render the
   * same one: a hardcoded string in either composition is how the phone and
   * the desktop end up making different promises about the relay. */
  assert.match(signature, /signalRelay: 'relay · never needs plaintext'/);
  assert.equal(signature.match(/\{LABELS\.signalRelay\}/g)?.length, 2);

  /* The scene is HTML rather than an SVG with two coordinate tables, so it has
   * one relay header and the guarantee is that there is still only one. The
   * failure this is aimed at is a *copy* of the correct string — a responsive
   * variant of the rack, or a second header for the narrow layout — which is
   * how one composition ends up making a promise the other has stopped making.
   * A count, not a `doesNotMatch` on a wrong literal, for that reason. */
  assert.equal(scene.match(/never needs plaintext/g)?.length, 1);

  /* The carrier brackets are the mark. `design/scripts/test.mjs` asserts that
   * `carrierBracketPaths` reproduces the logo path for path, so a bracket that
   * turns up inside a drawing is the wordmark used as an illustration of a
   * device or an envelope. The scene draws both a device and an envelope, which
   * makes it the likeliest place on the site for that to happen. */
  assert.doesNotMatch(scene, /carrierBracket/);
});

test('keeps the relay formula out of the absolute, in prose as well as in drawings', async () => {
  /* The test above ran on two files. The rule it enforces is not about
   * drawings — design/DESIGN.md fixes the formula for the site — and while it
   * watched the two SVGs, three instances of the absolute shipped in page
   * prose. /security asserted "it cannot read message plaintext or long-term
   * private keys" and then refuted itself sixteen lines below, in the callout
   * explaining that a relay hostile from the first message substitutes an
   * identity before any trust is pinned. /evaluate carried the same sentence
   * with no adjacent paragraph to qualify it at all.
   *
   * So this walks everything, and the file list is derived rather than
   * written down: a guard that names its own inputs stops covering the page
   * added after it. */
  const sources = [];
  const walk = async (dir) => {
    for (const entry of await readdir(new URL(dir, import.meta.url), { withFileTypes: true })) {
      if (entry.isDirectory()) await walk(`${dir}${entry.name}/`);
      else if (/\.(astro|mdx|mjs|ts)$/.test(entry.name)) sources.push(`${dir}${entry.name}`);
    }
  };
  await walk('../src/');
  assert.ok(sources.length > 30, `expected to walk the whole tree, found ${sources.length} files`);

  /* Comments come out first. Explaining why a phrase is banned means writing
   * the phrase, and both files corrected here now quote the old sentence in a
   * comment above the new one. The rendered page is what the reader gets and
   * what the build audit greps; a comment is neither. */
  const prose = (text) =>
    text
      .replace(/\{\/\*[\s\S]*?\*\/\}/g, ' ')
      .replace(/\/\*[\s\S]*?\*\//g, ' ')
      .replace(/^[ \t]*\/\/.*$/gm, ' ');

  /* Both shapes, kept in step with BANNED in scripts/audit-build.mjs. That
   * one greps rendered HTML and so cannot see a string the page builds at
   * runtime or a component nothing routes to yet; this one reads the source
   * and cannot see wording assembled from parts. Neither subsumes the other. */
  const absolutes = [
    /\b(?:cannot|can't|can not|never)\s+(?:read|see|access|obtain|decrypt|recover)\b[^.]{0,40}\b(?:plaintext|private keys)\b/i,
    /\brelay\s+(?:cannot|can't|can not)\s+(?:read|see|access|decrypt)\b/i,
  ];

  for (const source of sources) {
    const text = prose(await read(source));
    for (const absolute of absolutes) {
      assert.doesNotMatch(text, absolute, `${source} paraphrases the relay formula into an absolute`);
    }
  }
});

test('keeps the relay formula intact in the strings that travel alone', async () => {
  /* A meta description is the one sentence that appears with none of the page
   * around it: a search result, a Slack unfurl, a link preview. This one said
   * the relay "carries sealed envelopes it cannot read", which the page's own
   * CarrierPanel disproves six fields later — and it was served four times, as
   * description, og:description, og:image:alt and twitter:description. The
   * diagram guard above covers the drawings; nothing covered this. */
  const pages = ['index', 'product', 'security', 'pricing', 'licensing'];
  const descriptions = await Promise.all(
    pages.map(async (page) => {
      const built = await readFile(
        new URL(`../dist/${page === 'index' ? '' : `${page}/`}index.html`, import.meta.url),
        'utf8',
      ).catch(() => null);
      if (!built) skipUnbuilt(`dist/${page === 'index' ? '' : `${page}/`}index.html`);
      return [page, await flat(`../src/pages/${page}.astro`), built];
    }),
  );

  for (const [page, source, built] of descriptions) {
    /* Read the rendered string in preference to the source. A description that
     * interpolates a value rather than typing it is a prop expression, not a
     * quoted literal, and the
     * source regex saw an empty description where the page ships a correct
     * one. The rendered page is also the more faithful subject: this test is
     * about the sentence that travels alone, and that sentence is the one in
     * the built <meta>, not the expression that produced it. */
    const described =
      built?.match(/<meta name="description" content="([^"]+)"/)?.[1] ??
      source.match(/description=\{?[`"]([^`"]+)[`"]\}?/)?.[1] ??
      '';
    assert.notEqual(described, '', `${page} has no meta description`);
    assert.doesNotMatch(
      described,
      /(?:relay|server|envelopes?)[^"]*\bcannot read\b/i,
      `${page} description paraphrases the relay formula into an absolute`,
    );
    assert.doesNotMatch(
      described,
      /\b(?:sees nothing|zero[- ]knowledge|blind)\b/i,
      `${page} description claims the relay is blind`,
    );
  }
});

test('gives the security page something to do at the end of it', async () => {
  const security = await flat('../src/pages/security.astro');

  /* The reader who finishes this page is usually reading it for someone else,
   * and used to arrive at two links weighted the same as the sentences above
   * them. The close has to carry an action of button weight. */
  const close = security.slice(security.lastIndexOf('Read the primary sources'));
  assert.match(close, /<a class="oe-button" href="\/contact">/);
  assert.match(close, /class="oe-button oe-button-secondary"/);
});
