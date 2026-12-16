/*
 * Claims on this site that are correct today and have no other guard.
 * Hero, quickstart, snippet, copy/install, and demo chrome contracts.
 */

import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { readdir, readFile } from 'node:fs/promises';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import capture from '../src/data/carrier-capture.json' with { type: 'json' };
import { maturityLine, sdkLine, sdkVersion } from '../src/lib/sdk.mjs';
import { cssRules, ruleFor } from './css-rules.mjs';
import { declaration } from './navigation-source.mjs';
import {
  buildSnippet,
  defaultVariant,
  heroCode,
  installCommand,
  signalRelayComment,
  signalRelayOptions,
  snippetComments,
  snippetVariants,
  storageOptions,
} from '../src/lib/hero-snippet.mjs';
import { flat, read, skipUnbuilt, stylesheets } from './site-content-reader.mjs';

test('keeps the tagline contract: proposed lines annotated, approved lines free', async () => {
  /*
   * This used to pin three exact strings in Footer.astro. That guard was
   * right about the risk and wrong about the mechanism: it proved the footer
   * had not changed, not that the site kept its promise. When the founder
   * dropped the footer tagline on 2026-08-04 it failed for the correct edit,
   * and it would have passed happily if a tagline had appeared unannotated on
   * any of the site's other pages.
   *
   * So it now runs the design package's own checker over every built page.
   * `findTaglines` looks for the registered tagline strings in the rendered
   * text; `checkTaglineAnnotation` passes a page that contains none or only
   * approved ones, and requires ANNOTATION_PATTERN wherever a *proposed*
   * tagline appears. Since the founder review of 2026-08-09 the /product h1
   * is approved and needs no annotation; the contract still bites if a
   * proposed line (today: the primary) ever ships here unannotated.
   *
   * It is also the whole enforcement chain on this site. `npm run build` runs
   * brand:check and audit-build.mjs, and neither greps for taglines, so the
   * design repo's `oe-design taglines dist` gate never runs here. This test is
   * that gate.
   */
  const { checkTaglineAnnotation, findTaglines } = await import('@open-e2ee/design/taglines');

  const distDir = new URL('../dist/', import.meta.url);
  let pages;
  try {
    pages = (await readdir(distDir, { recursive: true })).filter((name) => name.endsWith('.html'));
  } catch {
    // dist/ absent — the build-output tests in this file all skip together.
    skipUnbuilt('dist/');
    return;
  }
  /* 14 since /learn folded into the architecture blog post, which followed
   * /compare folding into /product and /demo folding into the homepage. This
   * is a floor on the walk finding the site, not a count anyone maintains for
   * its own sake — but it is exactly met, so it reds the moment a route is
   * dropped without being accounted for here. That is the intended behavior
   * and the reason it is not slack. */
  assert.ok(pages.length >= 14, `expected the full site in dist/, found ${pages.length} pages`);

  const failures = [];
  const usingTagline = [];
  for (const page of pages) {
    const html = await readFile(new URL(page, distDir), 'utf8');
    const found = findTaglines(html);
    if (found.length > 0) usingTagline.push(page);
    if (!checkTaglineAnnotation(html, { source: page }).ok) failures.push(page);
  }

  assert.deepEqual(failures, [], `pages using a proposed tagline with no annotation: ${failures}`);

  /* The footer is global, so a tagline there put one on every page. Now
   * exactly one surface uses one — the /product h1, approved 2026-08-09.
   * If this list grows, a tagline shipped somewhere new without anyone
   * deciding it should. */
  assert.deepEqual(usingTagline, ['product/index.html']);
});

test('makes the quickstart promise on /product only, and states no time', async () => {
  const [product, groups] = await Promise.all([
    flat('../src/pages/product.astro'),
    declaration('footerGroups'),
  ]);

  /* The quickstart runs the hosted client against the Relay Sandbox, so a
   * reader needs a project and an identity provider before the first message.
   * "No account" is false of the Sandbox.
   * What stays true is the approved Sandbox claim: it needs no card.
   *
   * No time either. The identity-provider step is the reader's own code, so a
   * figure for the whole setup is not checkable (docs/messaging.md §1.3). The
   * footer link names the page and makes no promise. */
  assert.match(product, /<span class="oe-button-note">two clients · no credit card<\/span>/);
  assert.doesNotMatch(product, /<span class="oe-button-note">[^<]*no account/);
  /* UIR5.2 moved the footer's link data into src/lib/site-navigation.ts. The
     component renders the array; the promise is in the array. */
  assert.match(groups, /label: 'Quickstart'/);
  assert.doesNotMatch(groups, /[Tt]en-minute/);

  /* The homepage makes it nowhere. The promise argues for starting the
   * quickstart, so it belongs under a button a reader reaches after the
   * evidence; the landing page's own closing ask was cut by the founder, and
   * it now ends on the license with no second offer, so the reader who has
   * decided meets the promise on /product. Under the hero button it would be
   * a third line of small gray type between the offer and the proof.
   *
   * Read off the built page and not the source: `flat()` keeps comments, and
   * the comment over the hero actions quotes this exact sublabel in order to
   * rule it out there. A source-side negative would fail on its own tombstone.
   * The count is asserted because the failure is additive — a sublabel is the
   * obvious thing to paste onto a new call to action. */
  const dist = await readFile(new URL('../dist/index.html', import.meta.url), 'utf8').catch(
    () => null,
  );
  if (!dist) return skipUnbuilt('dist/index.html');
  assert.equal((dist.match(/two clients · no credit card/g) ?? []).length, 0);
  assert.doesNotMatch(dist, /ten minutes|[Tt]en-minute/);
  assert.doesNotMatch(dist, /cta-sublabel/);
});

test('states maturity as the release line, with no stage adjective', async () => {
  /* messaging.md §4: the maturity claim is the release line itself. No stage
   * adjective may stand in for it. The pages that grade the release — /product
   * and /security — carry the canonical line; the homepage carries no maturity
   * line at all, but the negative binds it too, so one cannot reappear there
   * unstated. */
  const [index, product, security] = await Promise.all([
    flat('../src/pages/index.astro'),
    flat('../src/pages/product.astro'),
    flat('../src/pages/security.astro'),
  ]);

  /* The source is checked for the composition and the built page for its
   * value, because those are two different defects. A page that types the
   * sentence is stale at the next minor and nothing notices; a page that
   * composes it from a module the build does not reach renders nothing at all.
   * Asserting a literal here could only ever catch the second. */
  for (const page of [product, security]) {
    assert.match(page, /<p class=\{MATURITY\}>\{maturityLine\}<\/p>/);
    assert.match(page, /import \{ maturityLine \} from '\.\.\/lib\/sdk\.mjs';/);
  }
  /* The lookahead exempts version identifiers: a prerelease suffix inside a
   * version — `0.1.0-alpha.14` — names a release, not a maturity stage. */
  for (const page of [index, product, security]) {
    assert.doesNotMatch(page, /\b(?:alpha|beta|early access|preview)\b(?![.-]?\d)/i);
  }

  /* Asserted on the built pages too, because `flat()` keeps comments and a
   * source pin can pass on a paragraph's own tombstone. The built homepage
   * must NOT carry the maturity line the founder cut, and the built pages
   * that grade the release must. */
  const [builtIndex, builtProduct, builtSecurity] = await Promise.all(
    ['index.html', 'product/index.html', 'security/index.html'].map((page) =>
      readFile(new URL(`../dist/${page}`, import.meta.url), 'utf8').catch(() => null),
    ),
  );
  if (!builtIndex || !builtProduct || !builtSecurity) return skipUnbuilt('dist/');
  assert.doesNotMatch(builtIndex, /\d+\.\d+\.x — public APIs/);
  assert.equal(maturityLine, sdkLine);
  for (const page of [builtProduct, builtSecurity]) {
    assert.ok(page.includes(maturityLine), `built page does not state "${maturityLine}"`);
  }
});

test('no page states a release line or an SDK version as a literal', async () => {
  /* The defect this replaced: /product, /security, the comparison matrix, and
   * two journal posts each typed `0.1.x` while the installed SDK was 0.2.3.
   * They went stale together at 0.2.0 and nothing could fail, because a typed
   * number is indistinguishable from a correct one. `src/lib/sdk.mjs` is the
   * one place allowed to know a version, and `src/data/carrier-capture.json`
   * records the version it was measured against — restamping that by hand
   * would be fabricating provenance, so it is read, never written. */
  const allowed = new Set(['src/lib/sdk.mjs', 'src/data/carrier-capture.json']);
  const root = new URL('../', import.meta.url);
  const offenders = [];

  const walk = async (dir) => {
    for (const entry of await readdir(new URL(dir, root), { withFileTypes: true })) {
      const path = `${dir}${entry.name}`;
      if (entry.isDirectory()) {
        await walk(`${path}/`);
        continue;
      }
      if (allowed.has(path)) continue;
      if (!/\.(astro|mdx|mjs|ts|json)$/.test(entry.name)) continue;

      const text = await readFile(new URL(path, root), 'utf8');
      for (const match of text.matchAll(/\d+\.\d+\.x/g)) {
        offenders.push(`${path}: states ${match[0]}, compose it from src/lib/sdk.mjs`);
      }
      for (const match of text.matchAll(new RegExp(`(?<![-\\d.])${sdkVersion.replaceAll('.', '\\.')}(?![\\d.])`, 'g'))) {
        offenders.push(`${path}: states the installed version ${match[0]} as a literal`);
      }
    }
  };

  await walk('src/');
  assert.deepEqual(offenders, []);
});

test('the design profile names the release package.json installs', async () => {
  /* The prose pin said v0.2.2 against a v0.8.0 dependency — six minors of
   * drift in the one place a reader looks to find out which contract the
   * surfaces follow. Same class as the version literals above, so it gets the
   * same treatment rather than another convention. */
  const manifest = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'));
  const installed = /refs\/tags\/(v\d+\.\d+\.\d+)\.tar\.gz$/.exec(
    manifest.dependencies['@open-e2ee/design'],
  );
  assert.ok(installed, 'cannot read a tag out of the design dependency');

  const profile = await readFile(new URL('../DESIGN.md', import.meta.url), 'utf8');
  const stated = /`@open-e2ee\/design` (v\d+\.\d+\.\d+)/.exec(profile);
  assert.ok(stated, 'DESIGN.md names no shared release to check');
  assert.equal(
    stated[1],
    installed[1],
    `DESIGN.md says ${stated[1]} but package.json installs ${installed[1]}`,
  );
});

test('answers the runtime question on the homepage', async () => {
  const index = await flat('../src/pages/index.astro');

  for (const runtime of ['expo', 'browser', 'node']) {
    assert.match(index, new RegExp(`docs\\.open-e2ee\\.dev/start/${runtime}`));
  }
});

/**
 * Cut one rendered snippet line into the code the recording proves and the
 * comment the module declares.
 *
 * The scan is quote-aware rather than an `indexOf('//')`, because a `//` is
 * only a comment outside a string and the panel is a file full of module
 * specifiers. None of them contains one today — `"@open-e2ee/…"` is a bare
 * path — but the day a variant needs a URL, an index-of split would quietly
 * feed half a string literal to the capture lookup and blame the editor for a
 * line they wrote correctly.
 *
 * Returns the code trimmed of the space that separated the two, so the lookup
 * sees the line as the recording has it, and the comment trimmed of nothing
 * else, so the declared-comment check compares what the reader sees.
 */
function splitComment(line) {
  let quote = null;
  for (let index = 0; index < line.length; index += 1) {
    const char = line[index];
    if (quote) {
      if (char === '\\') index += 1;
      else if (char === quote) quote = null;
    } else if (char === '"' || char === "'" || char === '`') {
      quote = char;
    } else if (char === '/' && line[index + 1] === '/') {
      return { code: line.slice(0, index).trimEnd(), comment: line.slice(index).trim() };
    }
  }
  return { code: line.trimEnd(), comment: null };
}

/*
 * The hero lines that the recording cannot hold, by name.
 *
 * The capture runs offline against this site's own relay, through
 * `createSignalProtocolClient`. The hero shows the OpenE2EE Signal Protocol
 * Relay through `createHostedSignalProtocolClient`, which needs a Relay
 * project and an identity provider, so no offline recording can run it. These
 * are the lines of that construction. Each is held instead by the type check
 * below, which compiles every variant against the installed package.
 */
const HOSTED_LINES = [
  `import { createHostedSignalProtocolClient } from "${capture.packageName}";`,
  'const alice = await createHostedSignalProtocolClient({',
  '  hosted: { relayUrl: signalRelayUrl, getIdentityAssertion: aliceSignIn },',
  '  adapters: { storage: inMemoryStore() },',
  'const bob = await createHostedSignalProtocolClient({',
  '  hosted: { relayUrl: signalRelayUrl, getIdentityAssertion: bobSignIn },',
  `await alice.send(bob.userId, "${capture.plaintext}");`,
];

test('keeps the hero snippet traceable to the recording', () => {
  /* The carrier panel's rule applies to the snippet beside it: nothing on
   * this page is drawn, mocked up, or hand-typed. A hero example written to
   * read well is a claim about the API surface, and it is the one claim this
   * brand cannot afford to get wrong.
   *
   * The rule is "every code line appears in the capture, or is one of the
   * named hosted lines". An editor who pastes a "small fix" into the rendered
   * string fails here, because the new line is in neither place. */
  /* Comments are the page's own voice and are cut off each line before it is
   * looked up, then held to their own rule in a test below. The recording
   * proves the API, and a comment makes no API claim.
   *
   * The split is by position rather than by line, because most comments sit
   * on the end of a line of code. The code half of every line is still matched
   * whole, so a "small fix" fails here whether or not a comment follows it. */
  const all = heroCode.split('\n').filter((line) => line.trim());
  const split = all.map(splitComment);
  assert.ok(split.some((line) => line.code));
  assert.ok(
    split.filter((line) => line.comment).length >= 5,
    'the panel lost the comments that explain it',
  );

  const licensed = new Set(HOSTED_LINES);
  for (const { code } of split) {
    if (!code) continue;
    assert.ok(
      capture.quickstartCode.includes(code) || licensed.has(code),
      `hero line is neither in the recorded capture nor a named hosted line: ${code}`,
    );
  }

  /* The license is spent only where the recording cannot reach. A named line
   * that the capture also holds is a second, weaker proof of a line the
   * strong one already covers, and every named line must still be in the
   * hero, or the list keeps a license for a line that no longer ships. */
  for (const line of HOSTED_LINES) {
    assert.ok(!capture.quickstartCode.includes(line), `the capture holds a named hosted line: ${line}`);
    assert.ok(all.some((shown) => splitComment(shown).code === line), `a named hosted line left the hero: ${line}`);
  }

  /* Both devices are constructed, and they are the recording's own two. A
   * reader sees a conversation rather than a client sending to a string. */
  assert.match(heroCode, /const alice = await createHostedSignalProtocolClient\(\{/);
  assert.match(heroCode, /const bob = await createHostedSignalProtocolClient\(\{/);
  assert.match(capture.quickstartCode, /const alice = await createSignalProtocolClient\(\{/);
  assert.match(capture.quickstartCode, /const bob = await createSignalProtocolClient\(\{/);

  assert.equal(installCommand, `npm install ${capture.packageName}`);
});

test('compiles every hero variant against the installed SDK', async () => {
  /* The named hosted lines above have no recording behind them, so this is
   * their proof: every variant, as a reader copies it, type-checks against
   * the installed package's own declarations. A wrong factory, a renamed
   * option under `hosted`, a store that is not awaited, or a send to a
   * property the client does not have fails here.
   *
   * The reader's own names are declared first, each with the type the SDK
   * asks for, so the check holds the program to the SDK and not to a guess.
   * The files live beside this repository's `node_modules` in memory only, so
   * that the SDK resolves as it does for the reader. */
  const ts = (await import('typescript')).default;
  const root = fileURLToPath(new URL('../.hero-variants/', import.meta.url));
  const reader = [
    'declare const signalRelayUrl: string;',
    `declare const aliceSignIn: import("${capture.packageName}").GetIdentityAssertion;`,
    `declare const bobSignIn: import("${capture.packageName}").GetIdentityAssertion;`,
    `declare const directory: Parameters<typeof import("${capture.packageName}/local/store/node").nodeStore>[0]["directory"];`,
    `declare const vault: Parameters<typeof import("${capture.packageName}/local/store/node").nodeStore>[0]["vault"];`,
  ].join('\n');
  const files = new Map(
    snippetVariants.map((variant) => [
      `${root}${variant.storage}-${variant.signalRelay}.ts`,
      `${variant.code}\n${reader}\nexport {};\n`,
    ]),
  );
  const options = {
    strict: true,
    noEmit: true,
    skipLibCheck: true,
    target: ts.ScriptTarget.ES2022,
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
    lib: ['lib.es2022.d.ts', 'lib.dom.d.ts'],
    types: [],
  };
  const host = ts.createCompilerHost(options);
  const getSourceFile = host.getSourceFile.bind(host);
  host.getSourceFile = (name, version) =>
    files.has(name) ? ts.createSourceFile(name, files.get(name), version) : getSourceFile(name, version);
  const fileExists = host.fileExists.bind(host);
  host.fileExists = (name) => files.has(name) || fileExists(name);
  const readFileFromHost = host.readFile.bind(host);
  host.readFile = (name) => files.get(name) ?? readFileFromHost(name);

  const program = ts.createProgram([...files.keys()], options, host);
  const diagnostics = ts
    .getPreEmitDiagnostics(program)
    .map((d) => `${d.file ? d.file.fileName.slice(root.length) : ''}: ${ts.flattenDiagnosticMessageText(d.messageText, '\n')}`);
  assert.deepEqual(diagnostics, [], 'a hero variant does not compile against the installed SDK');
  assert.equal(program.getRootFileNames().length, snippetVariants.length);
});

test('offers every adapter as a real, complete, copyable program', () => {
  /* Five variants, five stores by one relay, and the reason they are all
   * pre-rendered is in HeroSnippet.astro: `script-src 'self'` leaves no room
   * for a runtime highlighter, so a combination that did not exist at build
   * time could never be colored. This test is what stops that fan-out
   * becoming five chances to ship a wrong import. */
  assert.equal(snippetVariants.length, storageOptions.length * signalRelayOptions.length);
  assert.equal(snippetVariants.length, 5);

  for (const variant of snippetVariants) {
    const store = storageOptions.find((option) => option.id === variant.storage);
    const signalRelay = signalRelayOptions.find((option) => option.id === variant.signalRelay);

    /* Each variant imports its client factory from the package root, its
     * store, and whatever else the store needs to be constructible. A variant
     * that dropped any of them would still look like a program. */
    assert.ok(
      variant.code.startsWith(`import { ${signalRelay.factory} } from "${capture.packageName}";`),
      `${variant.storage}/${variant.signalRelay} does not open with its client factory`,
    );
    assert.doesNotMatch(
      variant.code,
      /\/remote\//,
      `${variant.storage}/${variant.signalRelay} imports a remote subpath the hosted client does not take`,
    );
    for (const line of store.imports ?? []) {
      assert.ok(
        variant.code.includes(line),
        `${variant.storage}/${variant.signalRelay} is missing an import its adapter needs: ${line}`,
      );
    }
    assert.match(
      variant.code,
      new RegExp(
        `import \\{ ${store.symbol} \\} from "${capture.packageName}/${store.subpath}";`.replace(
          /[/]/g,
          '\\/',
        ),
      ),
      `${variant.storage}/${variant.signalRelay} does not import its store`,
    );
    /* The relay has no construction line. The hosted client builds its
       adapter from `signalRelayUrl`, and the comment that says what the URL is and
       what the relay does ships on a line of its own. */
    assert.equal(signalRelay.setup, undefined, `${variant.storage}/${variant.signalRelay} binds the relay URL from one runtime`);
    assert.doesNotMatch(variant.code, /process\.env|import\.meta\.env/, `${variant.storage}/${variant.signalRelay} reads one runtime's environment`);
    assert.ok(
      variant.code.split('\n').includes(signalRelayComment),
      `${variant.storage}/${variant.signalRelay} lost the comment that says what a relay does`,
    );

    /* No elision may reappear. The panel has a copy button on it, and a
     * program with a hole in it is not a program. */
    assert.doesNotMatch(variant.code, /…|\.\.\./);

    /* An async factory that lost its `await` hands the client a pending
     * promise where a store belongs — a defect that type-checks in the
     * reader's head and fails at runtime. */
    if (store.expr.startsWith('await ')) {
      assert.ok(
        variant.code.includes(`storage: await ${store.symbol}(`),
        `${variant.storage} store is async and must be awaited`,
      );
    }
  }

  /* The default uses the store the capture was recorded with, so the
   * provenance test above is testing the snippet a reader sees first. */
  assert.equal(heroCode, buildSnippet(defaultVariant.storage, defaultVariant.signalRelay));
  assert.equal(defaultVariant.storage, 'memory');
  assert.equal(defaultVariant.signalRelay, 'hosted');

  assert.throws(() => buildSnippet('nope', 'hosted'), /Unknown storage adapter/);
  assert.throws(() => buildSnippet('memory', 'nope'), /Unknown relay adapter/);
});

test('keeps the unselected variants out of the page and out of the tab order', async () => {
  const [component, css] = await Promise.all([
    flat('../src/components/HeroSnippet.astro'),
    readFile(new URL('../src/styles/code.css', import.meta.url), 'utf8'),
  ]);

  /* Every variant is in the document and all but one are `hidden`. The
   * attribute is the mechanism, because it takes them out of the
   * accessibility tree as well as off the page — and shiki puts
   * `tabindex="0"` on every `<pre>` for scrollability, so the hidden scroll
   * containers would otherwise sit in the tab order. This is the rule that makes that true,
   * and a later `display` declaration on `.code-variant` could quietly undo
   * it. */
  assert.match(component, /hidden=\{!variant\.isDefault\}/);
  assert.match(css, /\.code-variant\[hidden\]\s*\{\s*display:\s*none;/);
});

test('gives the panel a focus ring the design system does not supply', async () => {
  const css = await readFile(new URL('../src/styles/code.css', import.meta.url), 'utf8');

  /* `components.css` scopes its ring to `:where(a, button, summary, input,
   * [tabindex])`. `select` is not in that list, so the adapter controls fell
   * back to the browser's own ring — a different color, width and offset
   * from every other focusable thing on the page. Measured before the fix:
   * `auto 1px rgb(153, 200, 255)`. */
  const rule = css.match(/\.code-select select:focus-visible \{[^}]*\}/)?.[0];
  assert.ok(rule, 'the adapter select must restate the focus ring');
  assert.match(rule, /outline:\s*var\(--oe-control-focus-width\) solid var\(--oe-focus\)/);
});

test('lets the panel copy control outrank the shell one it shares a class with', async () => {
  const css = await readFile(new URL('../src/styles/code.css', import.meta.url), 'utf8');

  /* Both buttons carry `.copy-button`; only one is in a terminal. `.code-copy`
   * re-colors the other for the editor surface, and both selectors are
   * (0,1,0) — so the cascade decides on source order alone, and written in
   * the wrong order every declaration is dropped without warning.
   *
   * That is exactly what shipped for one build: `--oe-shell-prompt` at 2.48
   * on white, on the panel's only control, while `tests/contrast.test.mjs`
   * passed the whole time. It was measuring whether the intended pair clears
   * AA, which it does, and nothing was measuring whether the stylesheet
   * reaches the element. This assertion is the missing half. */
  assert.ok(
    css.indexOf('.code-copy {') > css.lastIndexOf('.copy-button:hover'),
    '.code-copy must come after .copy-button, or its colors are silently dropped',
  );
});

test('says the program changed, to a reader who cannot see it change', async () => {
  const component = await flat('../src/components/HeroSnippet.astro');

  /* Focus stays on the combobox across a change, so the only thing announced
   * is the option name. Without this the swap of blocks is silent. */
  assert.match(component, /role="status" data-variant-status/);
  assert.match(component, /variantStatus\.textContent = label/);

  /* Read from the shown block's own accessible name rather than rebuilt, so
   * the announcement and the label cannot drift. */
  assert.match(component, /shown\?\.getAttribute\('aria-label'\)/);
});

test('does not expand measurement to the control this round added', async () => {
  const component = await flat('../src/components/HeroSnippet.astro');

  /* The install command's copy fires `install_copy`, and the collector, the
   * tests and the privacy contract all know about it. The example's copy
   * button fires nothing, and that is deliberate: a fourth event would need
   * all three updated in the same change, and the brief forbids expanding
   * measurement without it. */
  const codeCopyHandler = component.slice(component.indexOf('codeButton?.addEventListener'));
  assert.doesNotMatch(codeCopyHandler, /measure|beacon|sendBeacon|\/e\b/i);
});

test('marks the experimental stores in the selector, and only those', async () => {
  /* The installed ADAPTERS.md marks no store experimental, so every selector
   * flag must be false. The marker machinery stays wired in HeroSnippet.astro
   * so the next store that ships experimental gets the label from its flag
   * alone, and the maturity test further down holds these flags to the
   * installed ADAPTERS.md. */
  const experimental = storageOptions.filter((option) => option.experimental).map((o) => o.id);
  assert.deepEqual(experimental.sort(), []);
  assert.deepEqual(
    signalRelayOptions.filter((option) => option.experimental),
    [],
  );

  const component = await flat('../src/components/HeroSnippet.astro');
  assert.match(component, /\(experimental\)/);
});

test('binds the names the reader brings, or says whose they are', async () => {
  /* Some options need a value the SDK does not export. Left unaccounted for,
   * those identifiers read as SDK exports — and this is the one class of false
   * claim the build audit cannot catch, because the symbol would not be ours
   * to check.
   *
   * There are two honest ways to account for one, and which applies is a fact
   * about the value rather than a matter of taste. If something importable
   * produces it, the program imports it and needs no caption. If nothing does,
   * a comment has to say whose it is. This test holds each option to whichever
   * one its value admits, and it exists because the page did the weaker thing
   * in both cases for a while: two importable names were described in a
   * comment when they could simply have been bound. */
  const binds = (line, name) => {
    const imported = line.match(/^import \{([^}]+)\} from /);
    if (imported) {
      const specifiers = imported[1].split(',').map((part) => part.trim().split(/\s+as\s+/).pop());
      if (specifiers.includes(name)) return true;
    }
    return new RegExp(`^\\s*const ${name}\\b`).test(line);
  };

  /* The Node store's `directory` and `vault` cannot be bound: the SDK ships
   * no vault for a plain Node process, and naming a secret manager that
   * satisfies `SignalProtocolLocalSecretVault` would be invented usage of
   * somebody else's API. So the option says whose they are. The React Native
   * store takes the SDK's keychain vault by default and needs neither. */
  const node = storageOptions.find((option) => option.id === 'node');
  assert.match(node.comment, /your own SignalProtocolLocalSecretVault/);
  assert.ok(node.expr.includes('{ directory, vault }'));
  assert.equal(node.setup, undefined, 'the Node option binds a name it says is the reader\'s');
  const rn = storageOptions.find((option) => option.id === 'react-native');
  assert.equal(rn.expr, 'await reactNativeStore()');
  assert.equal(rn.comment, undefined, 'the React Native option captions a name it does not use');

  /* The Signal Protocol Relay discloses `signalRelayUrl` and the two sign-in
   * callbacks. The URL is the reader's configuration, and each runtime reads
   * configuration in a different way: a browser bundle has no `process`, and
   * Expo inlines only `EXPO_PUBLIC_` variables. The callbacks are the
   * reader's identity-provider calls. Nothing importable stands behind any of
   * the three. It imports nothing beyond its
   * factory: the hosted client is a root export and takes no relay subpath.
   * It is the only relay the panel offers, because the SDK exports no
   * relay an application can construct. */
  assert.deepEqual(signalRelayOptions.map((option) => option.id), ['hosted']);
  const [hosted] = signalRelayOptions;
  assert.equal(hosted.factory, 'createHostedSignalProtocolClient');
  assert.equal(hosted.subpath, undefined, 'the hosted client is reached through a relay subpath');
  assert.equal(hosted.imports, undefined, 'the hosted option imports something the SDK does not export');
  assert.equal(hosted.setup, undefined, 'the hosted option binds signalRelayUrl from one runtime\'s environment');
  assert.match(signalRelayComment, /^\/\/ signalRelayUrl is your Relay environment's connection URL\./);
  assert.match(hosted.comment, /aliceSignIn and bobSignIn return each device's signed identity assertion/);

  for (const variant of snippetVariants) {
    const lines = variant.code.split('\n');

    /* Every name the program uses and did not get from the SDK is bound before
     * the line that uses it. Two exclusions from the search for a use, and both
     * are about not letting a line count as its own reader: the import block
     * mentions a name inside a string, and the line that binds a name mentions
     * it by definition. The block is every line above the first blank one,
     * because an import too wide for the panel spans three lines and only the
     * first of them starts with `import`. */
    const importsEnd = lines.indexOf('');
    const store = storageOptions.find((option) => option.id === variant.storage);
    for (const name of ['signalRelayUrl', 'vault']) {
      /* A name that the store's comment or the relay comment gives to the
       * reader is disclosed, not bound; the disclosure checks below hold its
       * position. */
      if (store.comment?.includes(name) || signalRelayComment.includes(name)) continue;
      const mentions = new RegExp(`\\b${name}\\b`);
      const bound = lines.findIndex((line) => binds(line, name));
      const used = lines.findIndex(
        (line, index) => index > importsEnd && !binds(line, name) && mentions.test(line),
      );
      if (bound === -1 && used === -1) continue;
      /* Both directions. A binding with no use is an import a reader deletes,
       * which is the same class of waste as a use with no binding is of error. */
      assert.ok(used !== -1, `${variant.storage}/${variant.signalRelay} binds ${name} and never uses it`);
      assert.ok(bound !== -1, `${variant.storage}/${variant.signalRelay} uses ${name} unbound`);
      assert.ok(bound < used, `${name} is used before it is bound`);
    }

    /* And the one that is disclosed instead is disclosed exactly where it is
     * needed. Matched on the interface name rather than on a phrase like "is
     * your", which a narrative comment could also satisfy: a marker a passing
     * comment can meet would let the real disclosure go missing without
     * failing. */
    const bringsOwn = variant.storage === 'node';
    assert.equal(
      /SignalProtocolLocalSecretVault/.test(variant.code),
      bringsOwn,
      `${variant.storage}/${variant.signalRelay} disclosure does not match its store`,
    );
    if (bringsOwn) {
      const said = lines.findIndex((line) => line.includes('SignalProtocolLocalSecretVault'));
      const used = lines.findIndex((line) => line.includes('nodeStore({ directory, vault })'));
      assert.ok(said !== -1 && said < used, 'the store is used before its object is explained');
    }

    /* The same rule for the Signal Protocol Relay's sign-in callbacks: said
     * above the first line that passes one. The variants name no `identity`
     * and pass no `adapters.relay`, because the hosted client derives the one
     * and builds the other. */
    assert.match(variant.code, /aliceSignIn and bobSignIn/, `${variant.storage}/${variant.signalRelay} lost the sign-in disclosure`);
    assert.match(variant.code, /hosted: \{ relayUrl: signalRelayUrl, getIdentityAssertion: aliceSignIn \}/);
    assert.match(variant.code, /hosted: \{ relayUrl: signalRelayUrl, getIdentityAssertion: bobSignIn \}/);
    assert.doesNotMatch(variant.code, /identity: \{ userId:/);
    assert.doesNotMatch(variant.code, /, relay \}/, `${variant.storage}/${variant.signalRelay} passes a relay adapter the hosted client builds`);
    assert.match(variant.code, /alice\.send\(bob\.userId, /);
    const said = lines.findIndex((line) => line.includes('aliceSignIn and bobSignIn'));
    const used = lines.findIndex((line) => line.includes('getIdentityAssertion: aliceSignIn'));
    assert.ok(said !== -1 && said < used, 'the sign-in callback is used before it is explained');
    const urlSaid = lines.indexOf(signalRelayComment);
    const urlUsed = lines.findIndex((line) => /\bsignalRelayUrl\b/.test(line) && !line.startsWith('//'));
    assert.ok(urlSaid !== -1 && urlSaid < urlUsed, 'signalRelayUrl is used before it is explained');
    assert.ok(!lines.some((line) => /^\s*const signalRelayUrl\b/.test(line)), 'signalRelayUrl is both disclosed and bound');
  }

  /* Every comment in every variant is one the module declares, wherever on the
   * line it sits. The panel is a place the page can say things in its own
   * voice, and this is the boundary on that: a claim smuggled into the program
   * has to be added to `snippetComments` first, where the absolutes guard and
   * the build audit both already read it.
   *
   * This used to read comment-only lines and would now miss five of the six —
   * the ones that moved onto the end of a line of code — which is the shape of
   * a guard that goes dark without failing. The adapters' own disclosures are
   * declared through `snippetComments` too, so a store that explains itself in
   * a new sentence is still caught. */
  const declared = new Set(snippetComments);
  for (const variant of snippetVariants) {
    for (const line of variant.code.split('\n')) {
      const { comment } = splitComment(line);
      if (!comment) continue;
      assert.ok(
        declared.has(comment),
        `${variant.storage}/${variant.signalRelay} carries an undeclared comment: ${comment}`,
      );
    }
  }

  /* The old mechanism is gone rather than orphaned — an unused class and a
   * dead `.code-note` rule would both read as something still in use. */
  const [raw, css] = await Promise.all([
    flat('../src/components/HeroSnippet.astro'),
    read('../src/styles/global.css'),
  ]);
  /* Comments out first, for the reason the absolutes guard strips them: the
   * comment that records this removal has to name what it removed. */
  const component = raw.replace(/\{\/\*.*?\*\/\}/g, ' ');
  assert.doesNotMatch(component, /class="code-note"/);
  assert.doesNotMatch(component, /variant\.notes/);
  assert.equal(cssRules(css).filter((rule) => rule.selector === '.code-note').length, 0);
});

test('keeps the recorded carrier row on the page, wherever it sits', async () => {
  const [index, live] = await Promise.all([
    flat('../src/pages/index.astro'),
    flat('../src/components/demo/DemoConsole.astro'),
  ]);

  /* The panel left the hero for the band whose copy raises the question it
   * answers. Moving it is a layout decision; dropping it is not, because it
   * is the only thing on the site that shows rather than states what the
   * relay holds. A homepage that only asserts it has given up the argument.
   *
   * It moved once more when the live demo landed, and again when the demo
   * became three columns: the page renders `DemoConsole`, which renders the
   * recording under the live console. That is why this checks two files. The
   * recording is not decoration underneath the live one — it is what a reader
   * with no JavaScript, an unsupported browser or a chunk that never arrived
   * sees, so a refactor that "simplified" it away would take the fallback with
   * it.
   *
   * The lead's own provenance line went at the same time, and correctly: the
   * sentence above the panel now describes a round trip in the reader's tab,
   * which is not a thing that was captured. The recording's caption states
   * where it came from, one line under the recording, which is the assertion
   * in "does not overstate the one artifact that exists to not be
   * overstated". */
  assert.match(index, /<DemoConsole>/);
  assert.match(live, /<CarrierPanel \/>/);

  /* And the band still states what it is, positively. It used to reach the
     same claim as a denial — "Not a mock-up" — which hands a reader the doubt
     it then asks them to drop. Both halves are checked, because either one
     alone is weaker than the pair: the heading claims the demo is live, and
     the paragraph names the package that makes it so. */
  assert.match(index, /<h2>Live demo, in your browser<\/h2>/);
  assert.match(index, /the installed SDK encrypts it/);
});

test('stands the demo’s settings in the band’s corner, on the heading’s line', async () => {
  const console_ = await read('../src/components/demo/DemoConsole.astro');
  const index = await read('../src/pages/index.astro');
  const raw = await read('../src/styles/demo.css');
  const css = raw.replace(/\/\*[\s\S]*?\*\//g, '');

  /* "Demo Settings" and not "Settings". The control used to stand over the
     scene, where the scene said what it settled; in the band's own corner the
     bare word could be read as the site's settings. */
  assert.match(console_, /<\/svg>\s*Demo Settings\s*<\/summary>/);

  /* The head is inside the console's root, which is what lets one absolute
     corner serve both. Placed beside it, the distance from the heading to the
     control is however tall the paragraph happened to wrap, and no offset can
     be written for that. */
  assert.match(index, /<DemoConsole>\s*<Fragment slot="head">\s*<h2>/);
  assert.ok(
    console_.indexOf('<slot name="head" />') <
      console_.indexOf('<details class="demo-console-settings"'),
    'the settings control is no longer in the head it is meant to sit in',
  );
  assert.ok(
    console_.indexOf('<details class="demo-console-settings"') <
      console_.indexOf('<div class="demo-console-stage">'),
    'the settings control is back inside the stage, which is a different corner',
  );

  /* Two rows, three boxes: the heading and the control share the first, the
     paragraph takes the second across both columns. The control is pinned to
     row one, because auto-placement would put it wherever the source order
     landed it. */
  const head = ruleFor(css, '.demo-console-head');
  assert.match(head, /display:\s*grid/);
  assert.match(head, /grid-template-columns:\s*minmax\(0, 1fr\) auto/);
  /* Two rules carry this selector — the cell, and the narrow-width removal
     below — so it is filtered rather than `ruleFor`ed, which throws on the
     pair. */
  const cells = cssRules(css).filter(
    (rule) =>
      rule.selector === '.demo-console-head > .demo-console-settings' &&
      /grid-column:/.test(rule.body),
  );
  assert.equal(cells.length, 1, `${cells.length} rules place the control in the head`);
  assert.match(cells[0].body, /grid-column:\s*2/);
  assert.match(cells[0].body, /grid-row:\s*1/);
  assert.match(cells[0].body, /justify-self:\s*end/);

  /* And it goes where the stage goes. Below 60rem the mobile reel plays on its
     own and there is no run whose terms this could change — it used to inherit
     that from the stage it lived in, and in the head it has to be stated. */
  const hidden = cssRules(css).some(
    (rule) =>
      rule.selector === '.demo-console-head > .demo-console-settings' &&
      /display:\s*none/.test(rule.body),
  );
  assert.ok(hidden, 'the phone is offered settings for an exhibit it cannot see');
  assert.match(raw, /@media \(max-width: 60rem\) \{\s*\.demo-console-head > \.demo-console-settings \{/);
});

test('lands the demo fragment on the exhibit, not on the paragraph above it', async () => {
  const console_ = await read('../src/components/demo/DemoConsole.astro');
  const index = await read('../src/pages/index.astro');
  const raw = await read('../src/styles/global.css');
  const css = raw.replace(/\/\*[\s\S]*?\*\//g, '');

  /* The fragment names the running thing. On the band it landed the reader on
     the heading with the animation below the fold at every width measured —
     328px down a 664px screen at 390 wide, and still 38px short at 1440x900 —
     and the offset that would fix it is the height of a paragraph that wraps
     differently at every width. */
  assert.match(console_, /<div id="demo" class="demo-console-exhibit">/);
  assert.doesNotMatch(
    index,
    /<section id="demo"/,
    'the band has taken the fragment back, so Demo lands on the heading again',
  );

  /* Both exhibits inside it, because which one is drawn depends on the width
     and the fragment has to land on whichever it is. A wrapper around only the
     wide stage would be `display: none` on a phone, and a fragment pointing at
     a hidden element scrolls nowhere. */
  const open = console_.indexOf('<div id="demo" class="demo-console-exhibit">');
  const close = console_.indexOf('<p class="demo-console-status"');
  assert.ok(open > 0 && close > open, 'the exhibit box is not where the console renders');
  const exhibit = console_.slice(open, close);
  assert.match(exhibit, /<div class="demo-console-stage">/);
  assert.match(exhibit, /<DemoMobile /);

  /* The hero and header both link the visual demo. */
  const heroActions = index.slice(index.indexOf('data-actions="hero"'));
  assert.match(
    heroActions.slice(0, heroActions.indexOf('</div>')),
    /<a class="oe-button oe-button-secondary" href="#demo">/,
    'the hero no longer offers the visual demo',
  );
  assert.match(await declaration('headerNavigation'), /href: '\/#demo'/);

  /* And the one rule that stands it clear of the sticky header. This is not a
     legal-page detail: scoping it away would park the scene under the header
     on every press of Demo, with nothing else in the stylesheet to catch it.

     The offset reads `--oe-site-header-height`, the header's own measure at
     each width rather than a second copy of it. The chrome tokens that
     variable reads are asserted in tests/cohesion.test.mjs; here what matters
     is that the rule tracks the header instead of restating it. */
  assert.match(
    ruleFor(css, ':target'),
    /scroll-margin-top:\s*calc\(var\(--oe-site-header-height\) \+ var\(--oe-space-6\)\)/,
  );
});
test('draws the demo status line in the kind of thing it is saying', async () => {
  const console_ = await read('../src/components/demo/DemoConsole.astro');
  const mobile = await read('../src/components/demo/DemoMobile.astro');
  const mobileController = await read('../src/components/demo/demo-mobile-controller.ts');
  const demo = await read('../src/styles/demo.css');

  /* This is the page's one live region, and it reported a failure in the same
     gray as an ordinary narration. A reader who presses a button and gets a
     failure had to read the sentence to learn that anything went wrong. */
  assert.match(
    ruleFor(demo, ".demo-console-status[data-state='failed']"),
    /color:\s*var\(--oe-danger\)/,
  );
  assert.match(
    ruleFor(demo, '.demo-console-status[data-state]'),
    /border-inline-start:\s*3px solid var\(--oe-info\)/,
  );

  /* The two writers. `say` narrates and `fail` reports, and the state travels
     on the element rather than in the sentence. */
  assert.match(console_, /const say = \(text: string\) => \{[\s\S]*?dataset\.state = 'note'/);
  assert.match(console_, /const fail = \(text: string\) => \{[\s\S]*?dataset\.state = 'failed'/);

  /* An empty sentence carries no state. The line arrives empty and Reset
     empties it again; a state left behind draws a marked edge beside nothing. */
  assert.match(console_, /else delete status\.dataset\.state;/);

  /* The two things that can go wrong, each reported in the failing voice. A
     call site moved back to `say` is the defect this whole rule exists for,
     and it is invisible in a screenshot of a run that worked. */
  assert.match(console_, /fail\(`\$\{what\} did not finish:/);
  assert.match(
    console_.slice(console_.indexOf('if (!window.isSecureContext)')),
    /^[\s\S]{0,200}fail\(/,
    'the console tells the reader it cannot encrypt in its narrating voice',
  );

  /* The phone says the same thing the same way. Its caption is centered, so it
     has no leading edge to name the kind on and takes the color instead. */
  assert.match(mobileController, /const fail = \(text: string\) => \{[\s\S]*?dataset\.state = 'failed'/);
  assert.match(mobileController, /const narrate = \(text: string\) => \{[\s\S]*?delete caption\.dataset\.state/);
  assert.match(
    ruleFor(mobile, ".demo-mobile-caption[data-state='failed']"),
    /color:\s*var\(--oe-danger\)/,
  );
  assert.match(
    mobileController.slice(mobileController.indexOf('if (!window.isSecureContext)')),
    /^[\s\S]{0,200}fail\(/,
    'the phone tells the reader it cannot encrypt in its narrating voice',
  );
});

test('says what the phone’s first reading measured, and breaks its row cleanly', async () => {
  const mobile = await read('../src/components/demo/DemoMobile.astro');

  /* Each label has to answer "what was measured" on its own. The other two do:
     a figure in milliseconds beside "encryption" is the cost of encrypting.
     "generation" beside one does not, whatever the key store above it says,
     because the row is read as a row. */
  assert.match(mobile, /\{ key: 'keygen', label: 'key generation' \}/);
  assert.match(mobile, /\{ key: 'encrypt', label: 'encryption' \}/);
  assert.match(mobile, /\{ key: 'decrypt', label: 'decryption' \}/);

  /* The name costs a line on a phone: 83.3px of the 133 this row has at 390 and
     the 98 it has at 320, so a filled figure cannot share the line. Three rules
     decide where it breaks, and without all three it broke through the name —
     "key" beside the figure and "generation" under it, which reads as two
     readings rather than one. `nowrap` on the name moves the break to the gap;
     `flex-wrap` lets the figure take the second line at all rather than
     overflow; and the auto margin holds it at the right edge, because
     `space-between` puts a lone item on a wrapped line at the start. */
  const styles = mobile.slice(mobile.indexOf('<style>'), mobile.indexOf('</style>'));
  assert.ok(styles.length > 0, 'the component has no style block to read');
  assert.match(ruleFor(styles, '.demo-mobile-reading'), /flex-wrap:\s*wrap/);
  assert.match(ruleFor(styles, '.demo-mobile-reading-name'), /white-space:\s*nowrap/);

  const value = ruleFor(styles, '.demo-mobile-reading-value');
  assert.match(value, /margin-inline-start:\s*auto/);
  assert.match(value, /white-space:\s*nowrap/);
});

test('shows every metadata field the relay was recorded holding', async () => {
  /* The panel is captioned "the stored envelope" and used to render a
   * hand-written six of the recorded ten. The two it dropped —
   * `senderDeviceId` and `serverTimestamp` — are both genuinely held by the relay;
   * the capture annotates the second "Real relays assign this too." Nobody
   * chose that. A copy of recorded data drifted from the recording, and it
   * drifted towards a relay that looks like it knows less than it does.
   *
   * So this asserts against the capture rather than against a list of names:
   * a re-recording that surfaces a new field fails here until the page shows
   * it. Held-back fields are enumerated, and each one has to be accounted for
   * in visible text — the reader is not asked to trust an omission. */
  const [panel, dist] = await Promise.all([
    flat('../src/components/CarrierPanel.astro'),
    readFile(new URL('../dist/index.html', import.meta.url), 'utf8').catch(() => null),
  ]);

  const held = new Set(['ciphertext', 'id']);
  assert.match(panel, /const HELD_BACK = new Set\(\['ciphertext', 'id'\]\)/);
  assert.match(panel, /capture\.metadataFields\.filter/);

  const recorded = capture.metadataFields.map((entry) => entry.field);
  assert.ok(recorded.length >= 10, `capture recorded only ${recorded.length} metadata fields`);

  /* Every recorded key reaches metadataFields — otherwise the panel could be
   * faithful to an annotation list that is itself short of the real row. */
  for (const key of Object.keys(capture.signalRelayRecord)) {
    assert.ok(recorded.includes(key), `signalRelayRecord.${key} is absent from metadataFields`);
  }

  /* `npm test` before a build checks the source contract only. */
  if (!dist) return skipUnbuilt('dist/index.html');

  for (const field of recorded) {
    if (held.has(field)) {
      assert.doesNotMatch(dist, new RegExp(`<dt>${field}</dt>`), `${field} is held back`);
      continue;
    }
    assert.match(dist, new RegExp(`<dt>${field}</dt>`), `${field} was recorded but is not shown`);
  }

  /* The held-back id is disclosed in prose, not merely absent. */
  assert.match(dist, /an envelope id that your relay assigns, in its own format/);
  assert.match(dist, /base64 characters, [\d,]+ bytes decoded, excerpt shown/);
});

test('gives the install command a control, and measures the one it declared', async () => {
  const [snippet, script] = await Promise.all([
    flat('../src/components/HeroSnippet.astro'),
    read('../public/measure.js'),
  ]);

  /* `install_copy` was in the declared nine before anything could send it
   * deliberately — the copy listener could only infer it from a selection.
   * The button is the deliberate path, and the hook the collector watches for
   * is the attribute, so renaming it silently stops the event. */
  assert.match(snippet, /data-install-copy/);
  assert.match(snippet, /navigator\.clipboard\.writeText/);
  assert.match(script, /\[data-install-copy\]'\)\) return send\('install_copy'\)/);
});

test('keeps the prompt glyph out of what the reader pastes', async () => {
  const [snippet, css] = await Promise.all([
    flat('../src/components/HeroSnippet.astro'),
    read('../src/styles/code.css'),
  ]);

  /* The `$` earns the terminal its look and carries nothing a reader needs, so
   * the one way it can cost anyone anything is by ending up in a pasted
   * command. The component claims three independent paths to that guarantee
   * and, until this test, proved none of them — each is one attribute away
   * from silently going missing, and the failure is invisible on the page.
   *
   * The button copies `data-copy`. This is the path that matters, because it
   * is the one the affordance exists for: a handler that read the element's
   * text would ship `$ npm install …` to the clipboard, and `npm` would try
   * to install a package called `$`. */
  assert.match(snippet, /data-copy=\{installCommand\}/);
  assert.match(snippet, /const command = button\.dataset\.copy;/);
  assert.doesNotMatch(snippet, /writeText\((?:button|el)?\.?(?:textContent|innerText)/);

  /* A drag-select skips it, which is the path for the reader who never finds
   * the button. Both properties, because Safari still wants the prefix.
   *
   * Anchored to the start of a declaration rather than matched loosely:
   * `user-select` is a substring of `-webkit-user-select`, so the obvious
   * pattern is satisfied by the prefixed line alone and passes happily after
   * the standard property is deleted. Caught by mutating the rule. */
  assert.match(css, /\.terminal-prompt \{[^}]*\n\s+user-select: none;/);
  assert.match(css, /\.terminal-prompt \{[^}]*\n\s+-webkit-user-select: none;/);

  /* And a screen reader never reads it, which is the path for someone who
   * cannot see that it is decoration. */
  assert.match(snippet, /<span class="terminal-prompt" aria-hidden="true">\$<\/span>/);

  /* The command itself is the real string, not a retyped copy of it. */
  assert.match(snippet, /<span class="terminal-command">\{installCommand\}<\/span>/);

  /* And its length comes from that same string. The row solves for a font size
     that fits the panel, and the solution needs the character count — so a
     count typed as a number here, or a constant in the stylesheet, would keep
     the old length through a package rename and either wrap the line again or
     leave it smaller than it has to be, with nothing failing. */
  assert.match(snippet, /--terminal-command-chars: \$\{installCommand\.length\}/);
});

test('announces the copy result somewhere a screen reader will hear it', async () => {
  const snippet = await flat('../src/components/HeroSnippet.astro');

  /* The success text used to be written into the visually hidden span that
   * gives the button its accessible name, and nothing else on the page
   * carried it. Two failures in one: NVDA and JAWS do not reliably re-announce
   * a focused control whose name mutates in place, so the only channel was
   * one that does not deliver; and the button's name is meant to say what it
   * does, not report what it did. The region has to exist at load and be
   * empty, because a live region inserted together with its text is not
   * announced either. */
  assert.match(snippet, /<span class="oe-visually-hidden" role="status" data-copy-status><\/span>/);
  assert.match(snippet, /status\.textContent = 'Install command copied'/);
  assert.doesNotMatch(snippet, /data-copy-label/);

  /* The failure branch returns before writing, so a refused clipboard stays
   * silent rather than claiming success. */
  const handler = snippet.slice(snippet.indexOf('addEventListener'));
  assert.ok(
    handler.indexOf('return;') < handler.indexOf("status.textContent = 'Install"),
    'the catch branch must return before anything announces success',
  );
});

test('never makes a control its own announcer', async () => {
  /* The copy button's comment argued this rule and the theme toggle two
   * elements away broke it, which is how a fresh reader found it: the page
   * stated the standard and then contradicted it in the same header. A live
   * region wrapped around the control that owns it fails in exactly the case
   * it was added for, because NVDA and JAWS do not reliably re-announce a
   * focused control whose name mutates. The announcement belongs to a sibling.
   *
   * Written against every component rather than the two known ones — the rule
   * is about controls, not about these controls. */
  const dir = new URL('../src/components/', import.meta.url);
  const names = (await readdir(dir)).filter((name) => name.endsWith('.astro'));
  assert.ok(names.length > 2, 'expected to be scanning a real component directory');

  for (const name of names) {
    const source = await flat(`../src/components/${name}`);
    for (const tag of source.match(/<(?:button|a|input|select|textarea)\b[^>]*>/g) ?? []) {
      assert.doesNotMatch(tag, /aria-live=/, `${name} announces from inside a control: ${tag}`);
    }
  }

  /* And the toggle in particular still announces somewhere, silently on load. */
  const toggle = await flat('../src/components/ThemeToggle.astro');
  assert.match(toggle, /<span class="oe-visually-hidden" role="status" data-theme-status><\/span>/);
  assert.match(toggle, /status\.textContent = `Color theme set to \$\{next\}\.`/);
  /* Comments stripped before the check. The rule is about what `render` does,
     and the word appears in prose for an unrelated reason — the phone's status
     bar, which this function also keeps in step. A guard that reads comments
     fails on a note about a different subject and says nothing true. */
  const render = toggle
    .slice(toggle.indexOf('function render'), toggle.indexOf('render(getStoredTheme'))
    .replace(/\/\*[\s\S]*?\*\//g, ' ');
  assert.doesNotMatch(render, /status/, 'restoring a stored preference must not announce a change');
});

test('shows the example on a phone rather than offering it', async () => {
  const [snippet, raw] = await Promise.all([
    flat('../src/components/HeroSnippet.astro'),
    read('../src/styles/code.css'),
  ]);
  /* Comments stripped, because the prose below still names the retired element
   * on purpose — a source-side match would otherwise pass on the paragraph
   * saying it is gone. */
  const css = raw.replace(/\/\*[\s\S]*?\*\//g, '');

  /* The panel is in the document unconditionally. It was behind a `<details>`
   * that a script closed below 48rem, and the whole of that — the element, the
   * summary, its styling and the media query that hid the control above the
   * breakpoint — is retired. This asserts the retirement rather than the CSS
   * that used to implement it, because the failure this guards is the panel
   * quietly going back behind an affordance. */
  assert.doesNotMatch(snippet, /<details/, 'the example is behind a disclosure again');
  assert.doesNotMatch(snippet, /<summary/, 'the example is behind a disclosure again');
  assert.doesNotMatch(snippet, /demo-disclosure/);
  /* Every stylesheet: a rule for a demo class comes back into
     src/styles/demo.css, which is where the audit would put it. */
  assert.doesNotMatch(await stylesheets(), /demo-disclosure/);
  assert.match(snippet, /<div class="code-block hero-snippet[^"]*">/);

  /* Nothing script-driven decides whether the panel shows, so nothing in the
   * component asks the breakpoint. The size rules do, in CSS, where a page
   * whose script never ran gets the same answer. */
  assert.doesNotMatch(snippet, /matchMedia/, 'the panel is script-gated again');

  /* The install command still comes first. That ordering outlived the
   * disclosure and is its own decision: a reader on a phone meets the one line
   * they can act on before the ten they cannot. */
  assert.ok(
    snippet.indexOf('class="terminal"') < snippet.indexOf('class="code-block hero-snippet'),
    'the install command no longer comes before the example',
  );

  /* One breakpoint, written exactly.
   *
   * `not all and (min-width: 48rem)`, not `max-width: 48rem` and not
   * `max-width: 47.99rem`. The clamp on the panel derives its 13px floor at
   * exactly 48rem, so 48rem has to be a width where the clamp is what runs:
   * `max-width: 48rem` takes it away, and `47.99rem` leaves 0.16px between the
   * two — unreachable at integer widths and perfectly reachable under zoom,
   * which computes fractional viewport widths. */
  assert.match(css, /@media not all and \(min-width: 48rem\) \{\s*\.hero-snippet\.code-block pre \{/);
  assert.doesNotMatch(css, /47\.99rem/);

  /* The adapter selects are operable on a phone too, and that is the second
   * half of the same decision: a panel a reader can see but not drive is the
   * page's central claim shown as a picture. They were `display: none` below
   * this breakpoint for measured reasons — the toolbar grew to 152px at 320
   * with them back, while the row still stacked — and the founder's call is
   * that the demonstration is worth the chrome. It costs none now: the row
   * shortens its writing instead of taking a second line, which the test below
   * this one owns.
   *
   * Every rule carrying the selector, because the failure to catch is a second
   * one turning them off again — inside a query or not. Writing this exposed a
   * blind spot in the helper: its regex could not see the first rule inside a
   * media block, so an override written at the top of one counted as zero.
   * `./css-rules.mjs` is a brace walker now, and the mutation that proves this
   * assertion — the rule put back where it was — fails here either way, because
   * the ordering assertion above sees it too. */
  const adapterRules = cssRules(css).filter((rule) => rule.selector === '.code-adapters');
  assert.ok(adapterRules.length >= 1, 'the select group has no rule at all');
  for (const rule of adapterRules) {
    assert.doesNotMatch(rule.body, /display:\s*none/, 'the adapter selects are hidden on a phone again');
  }
  assert.match(adapterRules[0].body, /display:\s*flex/);

  /* The copy button is not on this row at any width, so nothing may push it
   * along one. `margin-inline-start: auto` on `.code-copy` was how it reached
   * the far edge while it lived in the toolbar; the corner it stands in now is
   * absolute, and an auto margin left behind would fight the offsets. */
  const copyMargins = cssRules(css).filter(
    (rule) => rule.selector === '.code-copy' && /margin-inline-start:\s*auto/.test(rule.body),
  );
  assert.equal(
    copyMargins.length,
    0,
    `${copyMargins.length} rules still push the copy button along a flex row it has left`,
  );

  /* And the two comboboxes divide the row rather than keeping their natural
     width, which is what lets them share one line with their names instead of
     wrapping. `flex: 1 1 0` with `min-width: 0` is both halves — the basis is
     what makes the split even, and without the minimum a flex item will not
     shrink below its content at all. Each half is 121px at 320 and 156px at
     390. These are the base rules: the panel drops back to them below the rung
     that gives the selects their natural width, which is the narrow case this
     test is about. */
  const selectRule = cssRules(css).filter((rule) => rule.selector === '.code-select')[0];
  assert.match(selectRule.body, /flex:\s*1 1 0/);
  assert.match(selectRule.body, /min-width:\s*0/);
  assert.match(cssRules(css).filter((rule) => rule.selector === '.code-select select')[0].body, /width:\s*100%/);

  /* The label stays beside its combobox at every width; what gives way is the
     name. Each one is a qualifier plus the word that carries the choice, and a
     panel under 34.5rem drops the qualifier, so "Device Store" reads "Store"
     and "Relay Server" reads "Relay" — 37.2px each, whole, at every width down
     to 320. `nowrap` is the guard on the other way a name can give way: without
     it a squeezed label takes a second line instead of shortening. Which rung
     drops it, and at what measured width, is owned by the test below. */
  const labelRules = cssRules(css).filter((rule) => rule.selector === '.code-select-label');
  assert.equal(labelRules.length, 1, `${labelRules.length} rules style the label`);
  assert.match(labelRules[0].body, /white-space:\s*nowrap/);
  const dropsQualifier = cssRules(css).some(
    (rule) => rule.selector === '.code-select-qualifier' && /display:\s*none/.test(rule.body),
  );
  assert.ok(dropsQualifier, 'nothing drops the qualifier, so the full name has to fit at 320 or wrap');

  /* To the end of the line: each label is written on one, and the nesting means
     a non-greedy match for `</span>` would stop inside it. */
  const labels = (await read('../src/components/HeroSnippet.astro')).match(
    /<span class="code-select-label">.*/g,
  );
  assert.deepEqual(labels, [
    '<span class="code-select-label"><span class="code-select-qualifier">Device </span>Store</span>',
    '<span class="code-select-label">Relay<span class="code-select-qualifier"> Server</span></span>',
  ]);
});

test('puts the example’s copy control in the code’s corner, not among the settings', async () => {
  const component = await read('../src/components/HeroSnippet.astro');
  const raw = await read('../src/styles/code.css');
  const css = raw.replace(/\/\*[\s\S]*?\*\//g, '');

  /* The toolbar configures the example; the copy button does not configure
     anything. Standing at the end of that row it was the third control a reader
     had to read past to find the two that change the program. */
  const toolbar = component.slice(
    component.indexOf('<div class="code-toolbar">'),
    component.indexOf('<div class="code-body">'),
  );
  assert.ok(toolbar.includes('code-select'), 'the toolbar slice missed the comboboxes');
  assert.doesNotMatch(toolbar, /data-code-copy\b/, 'the copy button is back on the toolbar row');

  /* And it is inside the box that holds still. The `<pre>` is the scroll
     container, so a control positioned against that one rides off the panel
     with the first long line a reader drags sideways. */
  const body = component.slice(component.indexOf('<div class="code-body">'));
  assert.match(body, /<button type="button" class="copy-button code-copy" data-code-copy>/);
  assert.match(cssRules(css).find((rule) => rule.selector === '.code-body').body, /position:\s*relative/);

  const corner = cssRules(css).find((rule) => rule.selector === '.code-body > .code-copy');
  assert.ok(corner, 'nothing puts the copy button in the corner, so it sits in the flow of the code');
  assert.match(corner.body, /position:\s*absolute/);
  assert.match(corner.body, /top:\s*var\(--oe-space-3\)/);
  assert.match(corner.body, /right:\s*var\(--oe-space-3\)/);

  /* Opaque, because it is over the program rather than over a toolbar.
     `.copy-button` is transparent and below 48rem the code scrolls under this
     one, where a transparent chip is a glyph with a border round it. */
  assert.match(corner.body, /background:\s*var\(--oe-editor\)/);

  /* And nothing gives it room. The narrow panel used to push line one down by
     the button's height, which bought a 28px band of empty editor above the
     program on the screens with the least room. Measured with the line flush at
     320, 390 and 430: the control covers four of line one's glyphs at rest, and
     the panel scrolls sideways, so a reader moves them out from under it on the
     drag a 76-character import in a 356px column already costs. A padding-top
     here is that band coming back. */
  const clearances = cssRules(css).filter(
    (rule) => rule.selector === '.hero-snippet .code-body pre' && /padding-top:/.test(rule.body),
  );
  assert.equal(
    clearances.length,
    0,
    `${clearances.length} rules push the program down to clear the button; it floats over the code at every width`,
  );
});

test('keeps the example’s settings on one row, and shortens the writing to hold it', async () => {
  const raw = await read('../src/styles/code.css');
  const css = raw.replace(/\/\*[\s\S]*?\*\//g, '');

  /* The row never becomes two. It used to stack the comboboxes under the
     filename below 48rem — 720px of panel, and nothing had stopped fitting:
     measured against the previous rules replayed over this markup, the second
     line gave the comboboxes not one pixel more (75.8 at 320, 95.8 at 360,
     100.8 from 375, in both layouts) and cost 31.2px of height. */
  assert.match(ruleFor(css, '.code-toolbar'), /flex-wrap:\s*nowrap/);
  const stacked = cssRules(css).filter(
    (rule) => rule.selector === '.code-adapters' && /flex-basis:\s*100%/.test(rule.body),
  );
  assert.equal(stacked.length, 0, 'a rule puts the comboboxes on a line of their own again');

  /* Both rungs ask the panel, not the viewport. The toolbar has to fit the box
     it is drawn in, so a `@media` rule here would be measuring the wrong thing —
     it is right only while the hero's own padding and track never move.
     `HERO_DEMO` in the homepage is the box, and the container it declares is
     what makes every `@container` in this file resolve against the panel. Read
     there rather than assumed: a container query with no container above it
     does not throw, it silently resolves against the viewport. */
  assert.match(
    await read('../src/pages/index.astro'),
    /const HERO_DEMO = '[^']*\[container-type:inline-size\]/,
    'the hero panel is no longer a query container, so both rungs measure the viewport',
  );

  /* Rung one: the qualifiers. "Device Store" and "Relay Server" cost the row
     104.2px over "Store" and "Relay", which the panel has from 34.5rem up. */
  const qualifier = cssRules(css).filter((rule) => rule.selector === '.code-select-qualifier');
  assert.equal(qualifier.length, 2, 'the qualifier is not a hidden default plus one rung');
  assert.match(qualifier[0].body, /display:\s*none/);
  assert.match(raw, /@container \(min-width: [\d.]+rem\) \{\s*\.code-select-qualifier \{\s*display: inline/);

  /* Rung two: the filename, and only inside the toolbar. /product writes
     `.code-filename` on its own, outside any container, where a container query
     never matches — a hidden default on the bare class would leave it hidden
     there for good. */
  assert.doesNotMatch(ruleFor(css, '.code-filename'), /display:/);
  const filename = cssRules(css).filter((rule) => rule.selector === '.code-toolbar .code-filename');
  assert.equal(filename.length, 2, 'the filename is not a hidden default plus one rung');
  assert.match(filename[0].body, /display:\s*none/);
  assert.match(raw, /@container \(min-width: [\d.]+rem\) \{\s*\.code-toolbar \.code-filename \{\s*display: block/);

  /* Both rungs, at the widths they were measured at, and in that order. The
     numbers are read out of the source rather than written into two regexes
     above, so this is the one assertion that fails when either moves. A row
     holding the filename and both short labels needs 444.7px of panel and one
     holding the qualifiers as well needs 548.9px, so a lower rung overflows and
     a higher one gives up writing the panel had room for. The writing goes
     first: a panel narrow enough to drop "quickstart.ts" has already spent the
     cheaper rung. */
  const rung = (selector) => Number(raw.match(new RegExp(`@container \\(min-width: ([\\d.]+)rem\\) \\{\\s*\\${selector}`))[1]);
  assert.equal(rung('.code-toolbar .code-filename'), 28, 'the filename rung moved off its measured width');
  assert.equal(rung('.code-select-qualifier'), 34.5, 'the qualifier rung moved off its measured width');
  assert.ok(
    rung('.code-select-qualifier') > rung('.code-toolbar .code-filename'),
    'the filename goes before the qualifiers do, so the name is dropped while there is still writing to shorten',
  );
});

test('centers the hero at the phone’s width as well as the desktop’s', async () => {
  const [index, recipes, strip, navigation, pricing, signalRelay, product, nextStep] = await Promise.all([
    read('../src/pages/index.astro'),
    read('../src/lib/recipes.ts'),
    read('../src/components/PlatformStrip.astro'),
    read('../src/lib/site-navigation.ts'),
    read('../src/pages/pricing.astro'),
    read('../src/pages/signal-relay/index.astro'),
    read('../src/pages/product.astro'),
    read('../src/components/NextStep.astro'),
  ]);

  /* The hero column, which is centered at every width. There was a breakpoint
   * that left-aligned it below the two-column split, and the split is gone. */
  const copy = index.match(/const HERO_COPY =\s*('[^']*'|`[^`]*`);/)?.[1];
  assert.ok(copy, 'the hero copy no longer has a recipe of its own');
  assert.match(copy, /\btext-center\b/, 'the hero copy is left-aligned again');
  assert.match(copy, /\bitems-center\b/);

  /* The children do not inherit `text-align` — the action row is a flex
   * container, and the strip is a grid sibling — so each is centered where it
   * is written. Centered copy above flush-left buttons is the failure this
   * catches, and it looks like a bug rather than a choice. The row leaves the
   * cross axis at the flex default, stretch, so the plain secondary grows to
   * the height of the stacked primary beside it; a recipe that starts or
   * centers the items would leave the secondary short. */
  assert.match(index, /class:list=\{\[ACTIONS, 'justify-center'\]\}/);
  assert.match(recipes, /export const ACTIONS = 'flex flex-wrap gap-4';/, 'the action row sets its cross axis, so the secondary no longer matches the stacked primary');

  /* The promise that goes with the primary is the note inside it: the design
   * package's stacked button carries the label over a smaller line, so the
   * offer and its condition are one control. It was once a line of metadata
   * under the row, which belonged to nothing, and before that a second span
   * inside the anchor styled by this site, which set the anchor's width so the
   * secondary landed a sublabel's width away. The four heroes that make the
   * console's promise read the words from one place, and /product carries its
   * own line the same way. */
  assert.doesNotMatch(recipes, /CTA_PRIMARY|CTA_SUBLABEL/, 'a recipe for a promise outside the button is back');
  assert.match(navigation, /export const startPromise = 'Sandbox · no credit card needed';/, 'the console\u2019s promise is not one string');
  assert.match(pricing, /const PLANS_PRIMARY = 'oe-button oe-button-large oe-button-stacked';/, 'the pricing primary is not the large stacked button');
  const heroes = { index, pricing, signalRelay, product, nextStep };
  for (const [name, source] of Object.entries(heroes)) {
    assert.doesNotMatch(source, /CTA_SUBLABEL|<span class="oe-button">/, `${name} sets the promise outside the button, or draws a button inside a link`);
    assert.doesNotMatch(source, /Development environment · no card|Free to start · no card/, `${name} carries the old words`);
    const stacked = source.match(/<a class=(?:"oe-button oe-button-stacked"|\{PLANS_PRIMARY\}) href=[^>]*>([^<]+)<span class="oe-button-note">(\{startPromise\}|two clients · no credit card)<\/span><\/a>/);
    assert.ok(stacked, `${name} does not carry the promise as the note inside its stacked primary`);
    assert.match(stacked[1], /\{' '\}$/, `${name} runs the label into the note in the link\u2019s name; a flex column drops the space between them, so it is written`);
    assert.equal((source.match(/oe-button-note/g) ?? []).length, 1, `${name} carries the note more than once`);
    assert.equal(stacked[2], name === 'product' ? 'two clients · no credit card' : '{startPromise}', `${name} carries the wrong note`);
  }

  /* The strip centers itself rather than being centered by its caller. It has
   * one caller, so a prop for it would be a setting with one possible value,
   * and the hero passes it the one thing the hero owns — the distance down to
   * the panel it captions. */
  assert.match(strip, /'flex w-full flex-col items-center gap-2'/);
  assert.match(index, /<PlatformStrip class=\{HERO_STRIP\} \/>/);

  /* Both levels of the strip's nested list take one row recipe. The inner one
   * is only visible on a phone, where each cluster wraps and the leftover name
   * would otherwise start a flush-left row under a centered one. One constant
   * for both is what makes that impossible rather than merely true today. */
  const row = strip.match(/const ROW =\s*('[^']*'|`[^`]*`);/)?.[1];
  assert.ok(row, 'the strip rows no longer share one recipe');
  assert.match(row, /\bjustify-center\b/);
  assert.equal(
    (strip.match(/class=\{ROW\}/g) ?? []).length,
    2,
    'the two levels of the strip no longer take the same row',
  );

  /* And nothing re-decides any of it further down. A second utility for the
   * same property is how "centered" decays back into a breakpoint: it does not
   * fail loudly, it wins or loses on generated-sheet order. */
  assert.doesNotMatch(copy, /\b(?:items-start|items-end|text-left|text-right)\b/);
  assert.doesNotMatch(row, /\b(?:justify-start|justify-end|justify-between)\b/);
});

test('does not name a code block after an affordance it does not have', async () => {
  /* Measured at 1440, 390 and 320 on both pages that carry one: scrollWidth
   * equals clientWidth every time. Narrow widths switch to `pre-wrap`, where
   * scrolling is impossible by construction, and the comment justifying the
   * old name had it backwards — it claimed the narrow screen was the scrolling
   * one. A name is for identifying the region; behavior that depends on the
   * viewport and the recorded snippet's longest line does not belong in it. */
  for (const source of ['../src/components/HeroSnippet.astro', '../src/pages/product.astro']) {
    const text = await flat(source);
    assert.doesNotMatch(text, /aria-label="[^"]*scrollable/i, `${source} still promises scrolling`);
  }
});

test('names every icon-only control it puts in the header', async () => {
  const [header, toggle, icon] = await Promise.all([
    flat('../src/components/Header.astro'),
    flat('../src/components/ThemeToggle.astro'),
    flat('../src/components/Icon.astro'),
  ]);

  /* DESIGN.md's accessibility baseline: a non-text control still needs a
   * name. Three of these became icons in one change, and an icon with no
   * name is a button that only sighted mouse users can identify. */
  assert.match(header, /aria-label="SDK on GitHub"/);
  assert.match(toggle, /Color theme: <span data-theme-label>/);
  /* The menu's trigger became a drawing too. Its name is a real element and
   * not an `aria-label`, the way the toggle carries its own: the word is the
   * summary's own content, so a reader who turns styles off gets the control
   * back rather than an empty box. */
  assert.match(header, /<span class="oe-visually-hidden">Menu<\/span>/);
  /* Decorative inside a named control: the name must not be read twice. */
  assert.match(icon, /aria-hidden="true"/);
  assert.match(icon, /focusable="false"/);
});

test('names the offer and the doorway, and never the room', async () => {
  const [header, navigation] = await Promise.all([
    flat('../src/components/Header.astro'),
    flat('../src/lib/site-navigation.ts'),
  ]);

  /* `Console` was the whole of account creation on this site: one quiet word
   * beside a theme toggle, naming the room a reader arrives in rather than the
   * thing they can do. The header now carries an offer and, beside it, the
   * route a reader with an account already has. */
  assert.doesNotMatch(header, />\s*Console\s*</, 'the header names the room again');

  /* The offer's words live with the destination, so the two renderings of the
   * header cannot disagree about either. Link text only — the comment above
   * each constant has to stay free to say what the label used to be. */
  assert.equal(
    (header.match(/\{startAction\.label\}/g) ?? []).length,
    2,
    'one of the two renderings spells the offer for itself',
  );
  assert.match(navigation, /label: 'Start free'/);

  /* The doorway keeps the step for its name, which is what it is: the start
   * beside it names the room twice over, so this one is useful as the verb a
   * returning reader is looking for. */
  assert.match(header, />\s*Sign in\s*</);
});

test('ships the license for the icon set it copied', async () => {
  const [notices, license, icon, deckIcon, boxMark] = await Promise.all([
    read('../THIRD_PARTY_NOTICES.md'),
    read('../third-party/Octicons-MIT.txt'),
    read('../src/components/Icon.astro'),
    read('../src/components/DeckIcon.astro'),
    read('../src/components/BoxMark.astro'),
  ]);

  /* The MIT license asks for the notice to travel with the copy, and the
   * design system's own rule is that naming a license without shipping it
   * does not satisfy it. The paths are vendored, so this repository owes the
   * text — not a link to it. */
  assert.match(license, /Copyright \(c\) \d{4} GitHub Inc\./);
  assert.match(license, /THE SOFTWARE IS PROVIDED "AS IS"/);
  assert.match(notices, /third-party\/Octicons-MIT\.txt/);
  assert.match(icon, /THIRD_PARTY_NOTICES\.md/);
  assert.match(deckIcon, /THIRD_PARTY_NOTICES\.md/);

  /* The third copy is one path in one heading, which is exactly the kind of
   * copy that gets deleted, renamed, or swapped for another Octicon without
   * anyone opening the notice file. It is named here rather than derived,
   * because a single-icon component has no list to derive from. */
  assert.match(boxMark, /THIRD_PARTY_NOTICES\.md/);
  assert.match(notices, /`src\/components\/BoxMark\.astro` renders one more, `package`,/);

  /* The second copy is the one that will drift. `Icon.astro` draws a fixed set
   * of chrome and has not changed in months; the deck icons are on a page
   * under revision, and a new cell arrives with a new icon and no reason for
   * anyone to remember a license file. So the list is derived from the
   * component rather than written out here: a name the union declares and the
   * notice does not name fails this test at the name that is missing. */
  const declared = [...deckIcon.matchAll(/^ {2}\| '([a-z-]+)';?$/gm)].map((m) => m[1]);
  assert.equal(declared.length, 5, `DeckIconName declares ${declared.length} names`);
  const noticed = notices.slice(notices.indexOf('DeckIcon.astro'));
  for (const name of declared) {
    assert.ok(
      noticed.includes(`\`${name}\``),
      `THIRD_PARTY_NOTICES.md does not name the copied Octicon "${name}"`,
    );
  }
});

test('answers “what does the relay see” in the fixed wording', async () => {
  const [index, security] = await Promise.all([
    flat('../src/pages/index.astro'),
    flat('../src/pages/security.astro'),
  ]);

  /* messaging.md §3 fixes one sentence for this question and forbids
   * paraphrasing it into something stronger. The formula and the metadata
   * caveat travel together, or the claim is only half stated. The homepage
   * carried both in its hero until the founder cut that paragraph on
   * 2026-08-09; /security is the page that answers the question now, in its
   * own lead, and this pins it there. The homepage keeps the negative: its
   * hero once answered with "your relay can't read it", which is the exact
   * paraphrase the rule names. */
  assert.match(security, /The relay never needs message plaintext or device private keys\./);
  assert.match(security, /It does need routing\s+metadata/);
  assert.doesNotMatch(index, /relay can(?:’|')t read/i);
});

test('reaches the security review pack from the product page and the footer', async () => {
  const [product, groups] = await Promise.all([
    flat('../src/pages/product.astro'),
    declaration('footerGroups'),
  ]);

  /* Both build their links from a data array now, so the path is quoted
   * rather than written as an attribute. The "Check the work" band holding
   * them spent time at the foot of the homepage and moved to /product when the
   * landing page was cut back to the demo, the feature deck, and the license;
   * it answers "prove it" for a reader who has just read a page of capability
   * claims, which is the page it is on.
   *
   * The destination is /security. It was /evaluate, which asked the questions
   * /security answers and rendered the same pinned specifications from the
   * same module; both surfaces linked to both, so a reader met one body of
   * content under two names. What has to stay true is that the pack is
   * reachable from each surface exactly once — a second entry pointing at the
   * same page under the other name is the defect this replaced. */
  assert.match(product, /href: '\/security'/);
  assert.match(groups, /href: '\/security'/);
  assert.match(groups, /label: 'Security model'/);

  /* Absence is asserted against the link data, not the raw source. Both files
   * carry a comment naming /evaluate to record why the second entry went, and
   * a guard that forbade the word outright would forbid explaining itself —
   * the same reason the relay formula guards on this page read the rendered
   * output rather than the file. */
  for (const source of [product, groups]) {
    const hrefs = [...source.matchAll(/href: '([^']+)'/g)].map((match) => match[1]);
    assert.ok(!hrefs.includes('/evaluate'), 'a link still points at the folded page');
    assert.equal(
      hrefs.filter((href) => href === '/security').length,
      1,
      'the review pack is reachable more than once under more than one name',
    );
  }
});

test('permanently redirects the folded route to the page that absorbed it', async () => {
  const redirects = await read('../public/_redirects');

  /* The sitemap published https://open-e2ee.dev/evaluate/ to crawlers for as
   * long as the page existed, so deleting the route without a redirect strands
   * a URL search engines already hold. "Pre-launch, no customers" was the first
   * answer here and it was wrong on the facts: a published sitemap entry is an
   * inbound link whether or not a human ever followed it.
   *
   * Both slash forms, because the sitemap used the trailing one and a hand-
   * written link uses whichever it was typed with. The legal folds above set
   * that convention and this follows it rather than inventing a second shape. */
  assert.match(redirects, /^\/evaluate \/security\/ 308$/m);
  assert.match(redirects, /^\/evaluate\/ \/security\/ 308$/m);

  /* And the destination is a route this repo actually has. A 308 to a 404 is
   * worse than the dead route it replaced, because it also tells the crawler
   * the move is permanent.
   *
   * Checked against the page source rather than dist: the source file is the
   * thing that decides whether the route exists, and a source-side guard also
   * holds on an unbuilt tree, where a redirect guard that quietly skips is
   * worth nothing. */
  const destination = await read('../src/pages/security.astro').catch(() => null);
  assert.ok(destination, 'the redirect points at a page this repo does not have');
});

test('sends the folded demo route at a section the homepage still has', async () => {
  const redirects = await read('../public/_redirects');

  /* Same reasoning as /evaluate above, with one difference that needs its own
   * check: this destination carries a fragment. `/security/` is a route, and a
   * route either exists or 404s loudly. `/#demo` is a route plus an anchor, and
   * an anchor that has gone missing fails silently — the homepage serves 200,
   * the browser finds nothing to scroll to, and every reader who followed a
   * /demo link lands at the top of the page instead of the thing they asked
   * for. Nothing else on the site would notice.
   *
   * The route first pointed at the scenarios, which were what the folded /demo
   * page had been. They were cut from the homepage, and this rule is exactly
   * the kind of reference that survives such a cut pointing at nothing. */
  assert.match(redirects, /^\/demo \/#demo 308$/m);
  assert.match(redirects, /^\/demo\/ \/#demo 308$/m);

  /* So the anchor is read out of the rule rather than typed here a second time,
   * and then looked for on the page. A rename that updates one and not the
   * other is the failure this exists for, and hard-coding the id in the
   * assertion would make this guard agree with whichever half was edited last.
   *
   * The id is not on the homepage itself: it is on the exhibit inside the
   * component the homepage renders, argued where it is written. So the search
   * covers the page plus every local component it imports, which is also what
   * keeps this from naming `DemoConsole.astro` and becoming a second place to
   * edit on a move.
   *
   * Comments come out first. The component's own comment opens by quoting
   * `id="demo"` to explain why the id is on the exhibit, and with comments left
   * in, renaming the real attribute passed this guard on that sentence alone —
   * a tombstone standing in for the thing it is a tombstone for.
   *
   * Source rather than dist, so the guard also holds on an unbuilt tree —
   * a redirect guard that skips without a build is worth nothing. */
  const fragment = /^\/demo \/#([a-z-]+) 308$/m.exec(redirects)?.[1];
  assert.ok(fragment, 'the /demo rule no longer targets a fragment');

  const home = await read('../src/pages/index.astro');
  const imports = [...home.matchAll(/from '(\.\.\/components\/[^']+\.astro)'/g)].map(
    (match) => match[1],
  );
  assert.ok(imports.length > 0, 'expected to be scanning the homepage components, found none');
  const rendered = [
    home,
    ...(await Promise.all(imports.map((path) => read(`../src/pages/${path}`)))),
  ]
    .join('\n')
    .replace(/\{\/\*[\s\S]*?\*\/\}/g, ' ')
    .replace(/\/\*[\s\S]*?\*\//g, ' ');
  assert.match(
    rendered,
    new RegExp(`id="${fragment}"`),
    `_redirects sends /demo to #${fragment}, and nothing the homepage renders has that id`,
  );
});

test('leaves the reviewer a path to the license the review is for', async () => {
  /* /evaluate linked /licensing inline. Folding it left this
   * page closing on an enterprise meeting and a quickstart, both of which
   * assume the license question is already settled — and the reader who gets
   * to the end of the threat model is usually the person it is not settled for.
   *
   * /licensing rather than /pricing: the question at that point is which
   * license governs, not what a plan costs.
   *
   * Matched as a whole anchor, label included, rather than on the href alone.
   * The first version of this guard asserted `href="/licensing"` and passed
   * while the close band pointed at /pricing, because the footer links
   * Licensing from every page on the site — it was measuring the layout, not
   * the change.
   *
   * That full-anchor form is also what makes reading the source safe here. The
   * link carries a comment naming both /licensing and /pricing to record the
   * choice between them, and a guard on the bare href would be satisfied by
   * its own explanation; no comment on this page contains the rendered anchor.
   * Source rather than dist, so the guard also runs on an unbuilt tree.
   *
   * The label was "Which license your product needs" and is now the footer's
   * name for the same destination. /licensing was reached under four names
   * across the site, which left a reader unable to tell four links from four
   * places. */
  const source = await read('../src/pages/security.astro');
  assert.match(source, /<a href="\/licensing">Licensing<\/a>/);
});
