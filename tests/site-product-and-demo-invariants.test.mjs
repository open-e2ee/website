/*
 * Product claims, pricing boundaries, platform marks, demo vocabulary, and
 * demo scene animation invariants.
 */

import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { readdir, readFile } from 'node:fs/promises';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import capture from '../src/data/carrier-capture.json' with { type: 'json' };
import { defaultVariant, heroCode, signalRelayComment, snippetVariants } from '../src/lib/hero-snippet.mjs';
import { cssRules, ruleFor } from './css-rules.mjs';
import { declaration } from './navigation-source.mjs';
import { flat, read, skipUnbuilt, stylesheets } from './site-content-reader.mjs';

test('shows the receive side in the hero, not only the send', () => {
  /* `onMessageDecrypted` is the half a reader cannot infer from `send` — a
   * hook rather than a return value, because the message arrives when the
   * relay delivers it — and the recorded comment beside it is the page's
   * central claim in code that ran rather than in a sentence about code.
   * Trimming the snippet back to the send call gives both of those up. */
  assert.match(heroCode, /bob\.registerHook\("onMessageDecrypted"/);
  assert.match(heroCode, /plaintext, only on Bob's device/);

  /* Registering a hook after `create()` means the subscription has to be
   * started by hand — `client.d.ts` starts it automatically only when a hook
   * was already configured. A snippet that registers and never subscribes
   * shows a receive path that never fires. */
  assert.match(heroCode, /bob\.startRelaySubscription\(\);/);

  /* The receiving client is the one the sender addresses. Two devices in the
   * panel make that checkable where one client and a string could not: a
   * panel that subscribed on `alice` and sent to Bob would print nothing, and
   * would still have passed every assertion above. */
  assert.match(heroCode, /await alice\.send\(bob\.userId, /);
});

test('declares what the example uses', async () => {
  /* Four fresh readers sized up an earlier, shorter excerpt and every one of
   * them found an identifier it used without declaring. The relay was the
   * expensive one, because each of them decoded an undeclared relay as a
   * server they would have to run. So the program names its backend: the
   * client factory says it is the hosted one, and a comment says what
   * `signalRelayUrl` is before the clients use it. */
  assert.match(
    heroCode,
    /import \{ inMemoryStore \} from "@open-e2ee\/signal-protocol-sdk\/local\/store\/memory";/,
  );
  assert.match(
    heroCode,
    /import \{ createHostedSignalProtocolClient \} from "@open-e2ee\/signal-protocol-sdk";/,
  );
  assert.ok(heroCode.split('\n').includes(signalRelayComment));

  /* No elision mark anywhere. This used to guard only the opening, because
   * the snippet was an excerpt and `…` was legitimate further down. Now the
   * panel has a copy button and the marks are gone from every variant, so
   * the guard covers the whole program: a reader who pastes this gets
   * something that compiles, and each name the reader supplies is disclosed
   * in a comment rather than punched out of the code. */
  assert.doesNotMatch(heroCode, /…|\.\.\./);

  /* The "Not in this example, and yours to supply" disclosure list that stood
   * under the panel was cut by founder decision on 2026-08-09, with the
   * caption above it. The self-disclosing import specifiers pinned above are
   * what remains of the estimate the list existed to make honest. */
});

test('backs the durability claim it prints under the recorded row', async () => {
  const [capture, manifest, types, panel] = await Promise.all([
    readFile(new URL('../src/data/carrier-capture.json', import.meta.url), 'utf8').then(JSON.parse),
    readFile(
      new URL('../node_modules/@open-e2ee/signal-protocol-sdk/package.json', import.meta.url),
      'utf8',
    ).then(JSON.parse),
    readFile(
      new URL(
        '../node_modules/@open-e2ee/signal-protocol-sdk/dist/remote/signal-relay/types.d.ts',
        import.meta.url,
      ),
      'utf8',
    ),
    flat('../src/components/CarrierPanel.astro'),
  ]);

  /* The panel is stamped with the version it was recorded at, which is older
   * than the version the install command fetches. Two fresh critics read that
   * gap as the page's one unverifiable exhibit. The caption answers it by
   * claiming the envelope did not move — and a claim like that is worth
   * exactly as much as the check behind it, on this panel more than anywhere
   * else on the site.
   *
   * So the claim is derived, not typed: every field name in the recording is
   * checked against the `Envelope` interface in the installed package's own
   * type declarations. A release that drops a field fails here rather than
   * shipping a caption that has quietly become false. */
  const envelope = types.match(/export interface Envelope \{[\s\S]*?\n\}/);
  assert.ok(envelope, 'no Envelope interface in the installed type declarations');
  const declared = new Set(
    envelope[0]
      .split('\n')
      .map((line) => line.match(/^\s+(\w+)\??\s*:/))
      .filter(Boolean)
      .map((m) => m[1]),
  );

  assert.ok(capture.metadataFields.length >= 10, 'the recording lost fields');
  for (const { field } of capture.metadataFields) {
    assert.ok(
      declared.has(field),
      `the caption claims every recorded field is still in the envelope, but "${field}" is not on Envelope in ${manifest.version}`,
    );
  }

  /* And the caption names the installed version rather than a string someone
   * typed, so it cannot say "unchanged at X" while the site builds against Y. */
  assert.match(panel, /every field shown is still in the envelope at \{installedVersion\}/);
  assert.match(panel, /const installedVersion = sdkManifest\.version;/);
});

test('promises no price it does not show, and links to one that shows them all', async () => {
  const { signalRelayPlans } = await import('../src/data/signal-relay-pricing.mjs');
  const [index, dist, pricingPage] = await Promise.all([
    flat('../src/pages/index.astro'),
    readFile(new URL('../dist/index.html', import.meta.url), 'utf8').catch(() => null),
    readFile(new URL('../dist/pricing/index.html', import.meta.url), 'utf8').catch(() => null),
  ]);

  /* The landing page names no figure. It once said "at a published price" and
   * printed none, while /pricing had carried the number the whole time, and a
   * fresh reader listed that as one of two go/no-go inputs the page would not
   * give them: "the word 'published' promises a number that is not on the page
   * and not linked". Either half closes it — show the number, or make no
   * promise and link to where the numbers are. The page does the second, so
   * what has to hold is that the promise stays gone and the link stays good.
   * The link is the anchor in the Relay band's link row, which is why the
   * source pin reads as markup. */
  assert.match(index, /<a href="\/pricing">/);

  if (!dist) return skipUnbuilt('dist/index.html');
  assert.doesNotMatch(dist, /at a published price/);
  assert.match(dist, /href="\/pricing"/);

  /* And the page it links to renders every figure it sells, so the link does
   * not lead somewhere that lost the numbers the landing page declines to
   * state. Since 2026-09-22 those are the Relay plans: the SDK is MIT OR
   * Apache-2.0 and free, and payments ruling 30 removed its license table on
   * 2026-11-05, so no annual license price may appear on the same page, or the
   * link would lead to a price for something the site does not sell. */
  if (!pricingPage) return skipUnbuilt('dist/pricing/index.html');
  /* Every priced plan; "Custom" is not a price and the Enterprise band does
   * not print it. */
  for (const plan of signalRelayPlans.filter((plan) => /^\$/.test(plan.price))) {
    assert.ok(pricingPage.includes(plan.price), `/pricing does not render ${plan.name} at ${plan.price}`);
  }
  assert.doesNotMatch(pricingPage, /\bper year\b/i, '/pricing renders an annual SDK license price');
  assert.doesNotMatch(pricingPage, /SDK commercial licen[cs]e/i, '/pricing renders the retired SDK commercial license');
});

/*
 * Payments ruling 30 (2026-11-05): the SDK is MIT or Apache-2.0 and free, and
 * the site sells no SDK license. The catalog module that once priced one is
 * gone, so the guard is now that no marketing page states an annual license
 * price or links the console license checkout.
 *
 * Comments are stripped first: a comment does not render, and a guard that
 * fired on the prose explaining the rule would be deleted by the next person
 * who hit it.
 *
 * Recursive, with the exemption named rather than implied. src/pages/legal/
 * holds the executed dated terms, which state the fee as contract language
 * and are never edited. Every other directory is walked, so a page added
 * under a new directory is covered without a list to update.
 */
test('states no SDK license price on any marketing page', async () => {
  const strip = (text) => text.replace(/\{?\/\*[\s\S]*?\*\/\}?/g, ' ');
  const marketingPages = [];
  const walk = async (dir) => {
    for (const entry of await readdir(new URL(dir, import.meta.url), { withFileTypes: true })) {
      if (entry.isDirectory()) {
        if (`${dir}${entry.name}/` === '../src/pages/legal/') continue;
        await walk(`${dir}${entry.name}/`);
      } else if (/\.(astro|mdx)$/.test(entry.name)) {
        marketingPages.push(`${dir}${entry.name}`);
      }
    }
  };
  await walk('../src/pages/');
  await walk('../src/content/');
  assert.ok(marketingPages.length > 5, `expected to walk the pages, found ${marketingPages.length}`);

  for (const page of marketingPages) {
    const body = strip(await read(page));
    assert.doesNotMatch(body, /\$[\d,]+ per year/, `${page} states an annual SDK license price`);
    assert.doesNotMatch(body, /console\.open-e2ee\.dev\/licenses/, `${page} links the SDK license checkout`);
  }
  assert.ok(!existsSync(new URL('../src/data/pricing.mjs', import.meta.url)), 'the SDK license catalog module is back');
});

test('does not read the ciphertext blob aloud, and does not eat spaces', async () => {
  const [panel, dist] = await Promise.all([
    flat('../src/components/CarrierPanel.astro'),
    readFile(new URL('../dist/index.html', import.meta.url), 'utf8').catch(() => null),
  ]);

  /* The excerpt is decoration for the eye and a wall for the ear. Hidden from
   * assistive technology, with the byte-count note left audible because it
   * says everything the blob says and in less than a second. */
  assert.match(panel, /<p class="carrier-cipher" aria-hidden="true">/);
  assert.match(panel, /base64 characters, \$\{/);
  if (!dist) return skipUnbuilt('dist/index.html');

  /* Astro collapses the whitespace between a text node and a following inline
   * element, which silently joined "archived in 2021." to the package name
   * next to it. The guard is general because the failure is invisible in the
   * source — the source looks correctly spaced, and only the build is wrong. */
  const joins = [
    ...dist.matchAll(/([A-Za-z0-9.,;:!?)])<(code|a|strong|em)\b/g),
    ...dist.matchAll(/<\/(code|a|strong|em)>([A-Za-z0-9(])/g),
  ].map((m) => dist.slice(Math.max(0, m.index - 50), m.index + 40).replace(/\s+/g, ' '));
  assert.deepEqual(joins, [], `inline element joined to adjacent word:\n${joins.join('\n')}`);
});

test('quotes no number it did not measure', async () => {
  const dist = await readFile(new URL('../dist/index.html', import.meta.url), 'utf8').catch(
    () => null,
  );
  if (!dist) return skipUnbuilt('dist/index.html');

  /* Every number this page prints is one it can show its working for: the
   * ciphertext lengths are read off the recording, the version comes from the
   * capture, the date is stamped by the build, and "two clients" describes the
   * quickstart it links to. One clause broke the rule — "the
   * work teams usually discover three months in" — and two fresh readers
   * caught it independently in the same wave, one calling it an unsourced
   * vendor line and one "a made-up number in a page that is otherwise
   * scrupulous about sourcing". There are no teams to have measured it on:
   * this is a pre-launch 0.1.x with no users, so the sentence was borrowing
   * the authority of a study that cannot exist.
   *
   * The guard is on the shape rather than the phrase, because the failure is
   * a habit and not a typo. A page with no customers cannot report what other
   * people's projects typically do, in any wording. */
  assert.doesNotMatch(dist, /three months in/);
  assert.doesNotMatch(
    dist,
    /\b(usually|typically|on average|nine out of|most teams|most developers)\b/i,
  );
});

test('does not overstate the one artifact that exists to not be overstated', async () => {
  const [panel, index, dist] = await Promise.all([
    flat('../src/components/CarrierPanel.astro'),
    flat('../src/pages/index.astro'),
    readFile(new URL('../dist/index.html', import.meta.url), 'utf8').catch(() => null),
  ]);

  /* The caption read "recorded from a real round trip" while the disclosure
   * under it said the recording ran against a relay in one process. A fresh
   * reader put the two together and was right: the cryptography is real, the
   * infrastructure is simulated, and only the first of those is what "a real
   * round trip" claims. The panel's whole function is that this page does not
   * inflate its evidence, so an inflated adjective costs more here than
   * anywhere else on the site.
   *
   * The disclosure names the relay rather than calling it a mock, which is
   * both the approved vocabulary (`messaging.md` §4) and the more precise of
   * the two: nothing in that relay is a test double, and a reader who
   * discounts the exhibit as mocked has discounted real ciphertext. What it
   * simulates is the infrastructure, and that is the part the sentence has to
   * keep admitting. The approved name is "the page relay", and the first
   * mention on the page says what it is: "a relay that runs in this page".
   * The SDK ships no relay, so the old name for it is retired. */
  assert.match(panel, /recorded by running the SDK against the page relay/);
  assert.match(index, /against a relay that runs in this page/);
  /* Absence is asserted against the rendered page, not the source: the comment
   * recording *why* the adjective went has to be free to quote it. */
  if (!dist) skipUnbuilt('dist/index.html');
  if (dist) {
    assert.doesNotMatch(dist, /real round trip/);
    assert.doesNotMatch(dist, /in-memory relay/i);
    assert.match(dist, /recorded by running the SDK against the page relay/);
    /* The quickstart runs against the Relay Sandbox, and this recording does
     * not, so the caption must not name it. */
    assert.doesNotMatch(dist, /recorded by running the quickstart/);
  }

  /* And the runtime cell no longer denies a build step in the sentence that
   * requires one. "No native crypto module to link" is scoped to the protocol
   * code, which is the scope docs/messaging.md §5 uses for the same claim;
   * SQLCipher needs a development build however it is generated, and
   * local/store/expo/README.md says so outright.
   *
   * The scoping is what this pins. The cell also stated the SQLCipher limit
   * for several rounds and the founder cut it; the denial is what the guard
   * was built against, and a page that never claims "no prebuild step" is not
   * denying anything. /product states the limit and pins it there. */
  assert.match(index, /protocol code is pure TypeScript with no native crypto module/);
  if (dist) assert.doesNotMatch(dist, /no prebuild step/);
});

test('does not deny a build step in the /product lead the page later explains', async () => {
  const [source, dist] = await Promise.all([
    flat('../src/pages/product.astro'),
    readFile(new URL('../dist/product/index.html', import.meta.url), 'utf8').catch(() => null),
  ]);

  /* The landing page was scoped and /product was not, so the site contradicted
   * itself across two pages and /product contradicted itself within one: the
   * lead promised "No native modules. No prebuild step." and the storage
   * section 100 lines below documented expo-sqlite with SQLCipher, which Expo
   * Go does not carry. The lead now borrows the landing page's approved
   * scoping instead of a third phrasing, because appending the limit to the
   * unqualified claim was tried twice and read as a contradiction both times.
   *
   * The reconciliation stays where it was. This asserts the lead stops
   * denying it, not that the explanation moved up.
   *
   * The lead used to carry the limit as well, which put the same qualifier on
   * the page twice. It is stated once, in the storage callout, so these assert
   * the scoping in the lead and the limit in the section that owns storage
   * rather than a phrase in both. */
  assert.match(source, /protocol code is\s*pure TypeScript with no native crypto module/);
  assert.match(source, /needs a development build/);
  assert.match(source, /not available in Expo Go/);

  if (!dist) return skipUnbuilt('dist/product/index.html');
  assert.doesNotMatch(dist, /No native modules\. No\s*prebuild step\./);
  assert.match(dist, /needs a development build, because SQLCipher is not available in Expo Go/);
});

test('names the cost of E2EE in the deck that lists the benefits', async () => {
  const index = await flat('../src/pages/index.astro');

  /* Nine fresh readers, and the two who reached the same omission reached it
   * from opposite directions: one asked how disputes and fraud review work
   * once the backend cannot read anything, the other that support messages
   * under E2EE cannot be produced under subpoena or supervised — "the page
   * never names the tradeoff, not to solve it, not even to acknowledge it
   * exists." A deck of benefits that omits the one cost every evaluator finds
   * in the first meeting reads as concealment on a page whose whole argument
   * is inspectability.
   *
   * The band was titled "and what it costs you to find out" and its lead sent
   * the reader to the cost before anything else. Both are gone: a deck states
   * what the product does, and a title that bills the reader for reading it
   * frames seven capabilities as a charge. What the guard protects is the
   * cost itself, which is still here, written as the property it follows
   * from rather than as a loss — so the pins move to the new wording and the
   * count of them does not drop.
   *
   * The cell then took a second job on the founder's call: it leads with the
   * relay that ships, and the cost follows from what that relay holds. The
   * title is no longer where the cost lives, so the pin on it is gone rather
   * than repointed — a title pin here would fail on the next founder edit
   * without protecting anything. What is pinned is the sentence, which is the
   * thing docs/messaging.md §1.2 requires to travel with the offer. */
  assert.match(index, /all your backend can leak and all it can produce for a legal request/);
  /* The list opens a sentence in one draft and closes one in the next, so the
   * first letter is the one character of this pin that carries no meaning. */
  assert.match(
    index,
    /[Ss]earch, moderation, and restoring a user who has lost every device stay yours to design/,
  );

  /* The lead has to keep counting the cells, including the one that argues
   * against the product. A cell added under a lead that still says five is the
   * same species of drift the carrier panel already paid for. The heading is
   * pinned alongside it because both were rewritten in one pass, and a count
   * pinned on its own would survive the band losing its name. The mark is in
   * the same pin because it is positional: a box reads as this heading's last
   * word, and one moved to the front of the line is a bullet. */
  const cells = index.match(/title: '/g) ?? [];
  assert.equal(cells.length, 5, `differentiator count changed to ${cells.length}`);
  assert.match(index, /Five things that are true the first time you install it/);
  assert.match(index, /<h2>What ships in the box<BoxMark \/><\/h2>/);

  /* Sending the wrong reader away is the point, not a hedge to be softened
   * later: the objective is qualified starts, and a team that needs
   * server-side moderation costs more to disappoint after the quickstart. What
   * carries that now is the sentence pinned above and nothing else. The cell
   * used to close on what to do instead — encrypt in transit and at rest — and
   * on the device-to-device transfer the recovery case is built from, and both
   * are gone from the page rather than moved to another one. Neither is
   * pinned here as an absence: they are candidates for the architecture post,
   * and a
   * `doesNotMatch` would make putting one back a test failure. */
  /* Every cell carries an icon, and the type is what makes that true at build
   * time — `icon` is required on `Differentiator`, so a cell added without one
   * does not compile. What a type cannot say is that the icon column exists at
   * all: the field could be declared, populated once per cell, and never
   * rendered, which is a whole column of drawings the page never asks for. So
   * the binding is pinned, and the count of icons is checked against the count
   * of cells above rather than against a literal, which would need editing in
   * two places for the same change. */
  const icons = index.match(/icon: '[a-z-]+',/g) ?? [];
  assert.equal(icons.length, cells.length, `${icons.length} icons for ${cells.length} cells`);
  assert.match(index, /<DeckIcon name=\{item\.icon\} \/>/);
  assert.match(index, /<ul class:list=\{\[ROWS, ROWS_ICONED\]\}>/);

  /* The cost cell spans both columns, which is the only reason its body has
   * room to lead with the relay and still carry the limit. Three things have
   * to hold together for that and each can be lost on its own: the flag on
   * the cell, the binding that turns it into a class, and the rule that makes
   * the class mean something. A flag with no rule is a plain row that reads as
   * a narrow strip of text beside half an empty grid line, and nothing else on
   * the page would fail. */
  assert.match(index, /wide: true,/);
  assert.match(index, /class=\{item\.wide \? ROW_WIDE : undefined\}/);
  const recipes = await read('../src/lib/recipes.ts');
  assert.match(recipes, /export const ROW_WIDE = 'col-span-full';/);

  /* An assertion here pinned the lead sentence "Not a hosted chat service,
   * and more than TLS". The lead stopped carrying that sentence when it became
   * the three marks, and the pin kept passing against a comment in the
   * hero-objections block that quoted it — the vacuous-gate failure this suite
   * documents twice. Cutting that block on 2026-08-09 exposed the vacancy, so
   * the pin is gone rather than repointed: the copy it protected had already
   * left the page. */

  /* And both hero paragraphs stay short enough to be read standing up.
   *
   * The hero sets two of them. `data-hero-lead` states the product, and
   * `data-hero-marks` carries the three credentials under the actions. This
   * guard reads the built page through those two hooks, and it fails when
   * either paragraph is absent. It selected `<p class="lead">` until the lead
   * recipe became utility classes; from then on it matched nothing and every
   * assertion below ran against an undefined string. A guard that reads a
   * class name the build no longer emits is not a weaker guard, it is no
   * guard.
   *
   * The cap is a guard against a paragraph growing back, not a style rule, so
   * each cap sits a little above what its paragraph currently is rather than
   * at it: the lead reads 150 characters under a cap of 175, and the marks
   * line reads 55 under a cap of 90. Tightening a cap with each cut is what
   * stops it from becoming decorative.
   *
   * The count is taken on the text and not on the source. Written `&rsquo;`
   * an apostrophe is six characters of source and one character of reading,
   * and each mark is an inline SVG, so the marks line is about 3.6kB of source
   * for its 55 characters of reading. A cap on the source fires on a glyph
   * rather than on a word.
   *
   * The entity check stays on the decoded text for the reason it was added,
   * and the runtime-name check reads the source instead: a runtime named in an
   * `alt` or an `aria-label` is still the lead naming a runtime, and stripping
   * tags is exactly what would hide it. */
  const leadPage = await readFile(new URL('../dist/index.html', import.meta.url), 'utf8').catch(
    () => null,
  );
  if (!leadPage) skipUnbuilt('dist/index.html');
  if (leadPage) {
    /** The inner markup of one hero paragraph, selected by its data hook. */
    const heroParagraph = (hook) => {
      const found = leadPage.match(new RegExp(`<p class="[^"]*" ${hook}>([\\s\\S]*?)</p>`))?.[1];
      assert.ok(found, `the hero sets no ${hook} paragraph, so this guard reads nothing`);
      return found;
    };

    const reading = (source) => {
      let text = '';
      let inTag = false;
      for (const ch of source) {
        if (ch === '<') inTag = true;
        else if (ch === '>') inTag = false;
        else if (!inTag) text += ch;
      }
      return text.replace(/&rsquo;/g, '’').replace(/\s+/g, ' ').trim();
    };

    const leadSource = heroParagraph('data-hero-lead');
    const lead = reading(leadSource);
    assert.doesNotMatch(lead, /&[a-z]+;/, 'an entity the length check would count as its source');
    assert.ok(lead.length <= 175, `the lead is ${lead.length} characters:\n${lead}`);
    assert.doesNotMatch(leadSource, /Expo|React Native|browsers|Node/);

    const markSource = heroParagraph('data-hero-marks');
    const marks = reading(markSource);
    assert.ok(marks.length <= 90, `the marks line is ${marks.length} characters:\n${marks}`);

    /* A word with no space between it and the glyph after it is what a dropped
     * newline looks like on the page. Astro collapses whitespace between two
     * text runs and deletes it between a text run and an inline element, so
     * wrapping this paragraph at a tag boundary silently joins a sentence to
     * the mark that follows. It rendered "Pure TypeScript.🔋" once.
     *
     * There is no emoji left in the marks line — all three are drawings now —
     * so this one guards the next emoji rather than anything currently here.
     * The check below is the one that covers the marks that are. */
    assert.doesNotMatch(
      marks,
      /[.\w][\p{Extended_Pictographic}]/u,
      'a mark is jammed against the word before it — an explicit {\' \'} is missing',
    );

    /* The same bug where the check above cannot see it, and where the check
     * that used to be here could only half see it.
     *
     * All three marks are inline SVG, and stripping tags deletes the mark and
     * the missing space together. That leaves one visible seam in the text —
     * "Source.Pure", a sentence ending against the next one — and the previous
     * assertion matched on exactly that. Mutation testing showed what it buys:
     * dropping the separator *before* a mark is caught, and dropping the one
     * *after* it is not, because "Fully Open Source. Pure TypeScript." is what
     * the text says either way while the page renders the mark welded to the
     * word. Half a guard under a comment claiming a whole one.
     *
     * So this runs on the source with each mark replaced by a sentinel, which
     * keeps the position the stripping threw away and checks both of its edges.
     * The marks are selected by their `data-mark` attribute rather than by a
     * class: a class here is a string of utilities that any spacing change
     * rewrites, and this check named three classes the build had already
     * stopped emitting. The count is asserted first: if a hook changes, the
     * replacements stop firing and every adjacency check below silently
     * passes. */
    const SENTINEL = '\x01';
    const marked = markSource
      .replace(/<a class="[^"]*" data-mark="osi"[\s\S]*?<\/a>/g, SENTINEL)
      .replace(/<span class="[^"]*" data-mark="typescript"[\s\S]*?<\/span>/g, SENTINEL)
      .replace(/<span class="[^"]*" data-mark="battery"[\s\S]*?<\/span>/g, SENTINEL)
      .replace(/\s+/g, ' ');
    assert.equal(
      marked.split(SENTINEL).length - 1,
      3,
      'the line should carry three marks — a hook changed and this check went blind',
    );
    assert.doesNotMatch(
      marked,
      new RegExp(`\\S${SENTINEL}|${SENTINEL}\\S`),
      `a mark is welded to the text beside it — an explicit {' '} is missing:\n${marked}`,
    );

    /* "pure TypeScript" is a scoped claim, and this is the coupling rather
     * than the wording.
     *
     * docs/messaging.md §5 approves "pure TypeScript protocol code". The
     * unqualified form is false one level down — the encrypted Expo store is
     * expo-sqlite with SQLCipher and needs a development build — so the hero
     * may use the short form only while the page names the subject the
     * adjective is approved of. That is a condition on the phrase, not a
     * requirement to use it: a hero that drops the phrase owes nothing, and
     * this used to pin one exact sentence and would have failed the next two
     * times the copy was rewritten while the claim it guards stayed true.
     *
     * What the condition is has moved once. It was the storage exception —
     * "needs a development build rather than Expo Go" — for as long as the
     * runtime cell carried that clause, and the founder cut the clause on
     * 2026-08-16. The scoping is the part §5 actually approves and the part
     * that survived, so the guard follows it rather than following a sentence
     * off the page; the exception itself is on /product and pinned there. */
    if (/pure TypeScript/i.test(marks)) {
      assert.match(
        leadPage,
        /protocol code is pure TypeScript with no native crypto module/,
        'the hero claims pure TypeScript and the page no longer scopes the claim',
      );
    }
  }

  /* The hero's "Why not just TLS?" paragraph was cut by founder decision on
   * 2026-08-09. The lead still names the alternative — "more than TLS",
   * pinned above — and the negative below survives the cut: whatever the page
   * says about a breached relay, docs/positioning.md §5's hedge is "can
   * limit", and a stronger verb is the exact overclaim that section exists to
   * stop. */
  assert.doesNotMatch(index, /(prevents|stops|eliminates) (a )?breach/i);

  /* The lead used to signpost the disqualifier — "Read What you give up
   * first" — because the round before that had teased it without naming it.
   * The lead no longer opens on it at all: a deck of capabilities that starts
   * by sending the reader to the one thing the product cannot do reads as a
   * warning. What has to survive is the anchor, because the cell is the
   * one deep link on this page that a reader is given by someone else. Every
   * cell is addressable through the same `item.id`, so the pin is on the id
   * and on the binding that renders it, not on a sentence pointing at it. */
  assert.match(index, /id: 'infrastructure-you-own'/);
  assert.match(index, /<li id=\{item\.id\}/);

  /* docs/messaging.md §3 bans "the relay can't read your messages" by name.
   * The lead therefore claims what the envelope is, which the recorded row
   * below proves, and not what the relay is unable to do. Only the negative
   * belongs on the source: the positive is asserted against the built page in
   * the block below, because the comment over the lead quotes its own earlier
   * drafts and a source-side match would pass on one of those. */
  assert.doesNotMatch(index, /relay (can'|cannot|can not)t? read/i);

  /* And it says "ciphertext" rather than "sealed", because "sealed sender" is
   * a feature this SDK actually has and the recorded relay row prints
   * `senderUserId` in the clear. For one round the lead read "carries them
   * sealed"; all three fresh readers of that round stopped on the word, one
   * asking "is that sealed sender? just encrypted?" and one naming it the
   * single place the page felt handled. A hero must not appear to promise a
   * named feature that the page's own evidence then shows switched off. The
   * assertion is on the built page rather than the source because the comment
   * above the lead quotes the rejected phrase. */
  const dist = await readFile(new URL('../dist/index.html', import.meta.url), 'utf8').catch(
    () => null,
  );
  if (!dist) skipUnbuilt('dist/index.html');
  if (dist) {
    assert.doesNotMatch(dist, /carries them sealed/);
    /* The boundary claim itself is asserted below against the carrier band's
     * caption, which is where it lives. It used to be pinned in the lead as
     * well; the lead no longer makes it, so the page states the boundary
     * further down rather than above the fold. Keeping the lead-shaped
     * assertion would have meant either failing on a founder edit or being
     * quietly rewritten to match whatever the lead said next, and neither of
     * those is a gate. What is left is the fact and the place it is provable:
     * the caption stands directly over the recorded relay row. */
    /* The subject that scopes "pure TypeScript" in the lead. Asserted here
     * rather than only beside the runtime cell, because the two are one claim
     * split across a screen: the lead is allowed its short form precisely
     * while this is on the same page. It named the storage exception until the
     * founder cut that clause from the cell; the scoping is what §5 approves
     * and what the page still carries, and /product holds the exception. */
    assert.match(dist, /protocol code is pure TypeScript with no native crypto module/);
    /* The demo caption had the same collision and the worse placement — it
     * stands directly over the recorded row. Two assertions here pinned the
     * sentence that fixed it, "Everything in between is ciphertext"; the
     * founder rewrote the caption and it says the same thing in other words,
     * so pinning the wording again would only buy the next rewrite a red. The
     * rule survives as the sweep below, which is what actually holds: on the
     * whole visible page, "sealed" may only appear as "sealed sender". */
    /* The feature band still names the real one, which is the whole reason
     * the loose sense had to go. "sealed" may reach a reader on this page only
     * as part of "sealed sender".
     *
     * Read against the text a reader sees rather than against the whole
     * document. The rule is about a word landing on someone's eye — three
     * readers stopped on it — and the demo's markup carries `data-sealed`,
     * `demo-toggle-sealed-sender` and a `sealedSender` key in its script, none
     * of which any reader will ever read. Scanning the raw HTML would put this
     * guard in the position of forbidding attribute names, which would end
     * either in a pile of exemptions or in someone renaming a data attribute
     * to satisfy a copy rule. Tags, scripts and styles come out; what is left
     * is the claim. */
    const visible = dist
      .replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, ' ')
      .replace(/<[^>]+>/g, ' ');
    assert.match(visible, /sealed sender/);
    for (const m of visible.matchAll(/sealed(?!\s+sender)/g)) {
      assert.fail(
        `"sealed" used loosely at index ${m.index}: ${visible.slice(m.index - 60, m.index + 40)}`,
      );
    }
  }
});

/*
 * The OSI keyhole is drawn under a trademark license with conditions, and this
 * is the half of the license that lives outside the component drawing it.
 *
 * `src/components/OsiMark.astro` keeps the mark, its link, and its artwork
 * decision together. Three obligations it cannot hold on its own: the
 * attribution statement is in the shared footer, the condition that makes the
 * whole use permitted — "the use must promote OSI-approved software licenses"
 * — is satisfied by a sentence a screen away from the mark in a band that has
 * been rewritten four times, and the size that keeps it a glyph rather than a
 * certification badge is in the stylesheet.
 *
 * Nothing in the build would notice any of them leaving. A footer edit that
 * tidies a legal paragraph, or a band edit that drops the license name for
 * length, turns a licensed use into an unlicensed one and every page still
 * renders. So the test runs the other way round: it is conditional on the mark
 * being present, and it fails the build for the page that carries the mark
 * rather than for the file that was edited.
 */
test('carries what the OSI mark is licensed on, wherever the mark is', async () => {
  const built = await readFile(new URL('../dist/index.html', import.meta.url), 'utf8').catch(
    () => null,
  );
  if (!built) return skipUnbuilt('dist/index.html');
  if (!/class="osi-mark"/.test(built)) return;

  /* Not "somewhere on the page": the anchor is the mark's own parent. A link
   * beside it, or a footer link to opensource.org, is not the logo being
   * hyperlinked. */
  assert.match(
    built,
    /<a class="osi-mark"[^>]*href="https:\/\/opensource\.org"/,
    'the OSI logo must be hyperlinked to opensource.org',
  );

  /* An icon-only link whose only child is aria-hidden announces nothing. The
   * build rewrite appends "(opens in a new tab)" to this label, so the match is
   * on the opening rather than the whole string. */
  assert.match(
    built,
    /<a class="osi-mark"[^>]*aria-label="Open Source Initiative/,
    'the OSI mark is a link with no accessible name',
  );

  /* Quoted from the guidelines, which give the sentence verbatim. */
  assert.match(
    built,
    /The OSI logo trademark is the trademark of Open Source Initiative\./,
    'the OSI mark is on the page without its required attribution statement',
  );

  /* The permission itself. The MIT License and the Apache License 2.0 are both
   * on OSI's approved list; the mark is allowed here because the page says the
   * SDK is under them. Matched on the licenses rather than on any one
   * sentence, because more than one sentence on this page has carried them and
   * any of them discharges this. The prose form "MIT or Apache-2.0" and the
   * SPDX expression "MIT OR Apache-2.0" both satisfy the condition, and OSI's
   * condition is about the license, not about its spelling. */
  assert.match(
    built,
    /MIT (?:or|OR) Apache-2\.0/,
    'the OSI mark is permitted only on a page that promotes an OSI-approved license',
  );

  /* The palette is a condition — "never stray from the color palette" — so the
   * mark's own colors are literals rather than tokens, and this is the guard
   * against a well-meant sweep replacing them with `currentColor` or
   * `--oe-muted` the way every other mark on this site is drawn. The closing
   * band's star field draws this same artwork and does exactly that, at the
   * founder's direction, so the lead is now the only instance that honors the
   * condition and the only one this guard can hold. It reads the module the
   * artwork moved to, and then that the component draws from it — either half
   * alone would pass with the mark painted from something else. */
  const [artwork, mark] = await Promise.all([
    readFile(new URL('../src/lib/osi-artwork.mjs', import.meta.url), 'utf8'),
    readFile(new URL('../src/components/OsiMark.astro', import.meta.url), 'utf8'),
  ]);
  assert.match(artwork, /OSI_BODY = '#3DA639'/i, 'the OSI mark must be drawn in an OSI palette color');
  assert.match(artwork, /OSI_EDGE = '#1E531D'/i, 'the OSI mark must keep its palette outline');
  assert.match(mark, /fill=\{OSI_BODY\}/, 'the mark in the lead no longer takes the OSI palette');
  assert.match(mark, /stroke=\{OSI_EDGE\}/, 'the mark in the lead no longer takes the OSI outline');
  assert.match(
    built,
    /fill="#3DA639"/i,
    'the built page draws the OSI mark in something other than its palette',
  );

  /* The outline variant of this mark has a 0.8-unit wall on a 24 viewBox and
   * renders 0.65px wide at the lead's text size; it shipped for one round and
   * read as a smudge. The solid mark is a body with the keyhole knocked out of
   * it, and the two are told apart by whether the path is filled. A `fill` of
   * `none`, or a swap back to the simple-icons path, is the regression. */
  assert.doesNotMatch(mark, /fill="none"/i, 'the outline variant is illegible at text size');

  /* "Do not imply sponsorship or endorsement by OSI." The mark is one glyph at
   * text size; at badge scale it would read as certification, and OSI certifies
   * licenses rather than products. The rule is the sizing in `global.css`, and
   * this is the tripwire on it. */
  const css = await readFile(new URL('../src/styles/global.css', import.meta.url), 'utf8');
  /* `[^}]*` and not `[\s\S]*?`, which is what this was written as first and
   * which does not stop at the closing brace: switch this rule to `32px` and
   * the lazy version walks on into the stylesheet, finds some other rule's
   * `1em`, and reports a pass for a mark it never looked at.
   *
   * The number moved out of `.osi-mark svg` when the three marks were set
   * against each other and started sharing one sizing rule; it is the custom
   * property on the wrapper now. `\.osi-mark \{` cannot match the grouped
   * selector the three share, which reads `.osi-mark,` there. */
  const size = css.match(/\.osi-mark \{[^}]*--oe-mark-size:\s*([\d.]+)em/)?.[1];
  assert.ok(size, 'the OSI mark should be sized in em, against the text it sits in');
  assert.ok(
    Number(size) <= 1.5,
    `the OSI mark is ${size}em — at badge scale it reads as certification`,
  );
});

/*
 * The TypeScript logo, held to the two lines on its branding page that this
 * repository can actually break.
 *
 * <https://www.typescriptlang.org/branding/> publishes guidelines rather than a
 * license, and most of what they ask is about naming and lockups — a build
 * cannot check that a product name does not imply endorsement. Two of them it
 * can. "The 'TS' in the logo is white, not transparent by default" tells the
 * primary mark apart from the single-color alternative that has the letters cut
 * out, and "modify the shape of the logos when used" is on the Please Don't
 * list.
 *
 * Both were broken here, in the way that is hard to see: the first version drew
 * simple-icons' path, which is a faithful copy of the cut-out alternative, and
 * filled it with the primary blue. The letters were holes. On the light canvas
 * they took the cream background and looked white enough to pass; on the dark
 * canvas they came out #0f0e0b. A wrong logo that renders correctly in the theme
 * the author happens to be working in is exactly the defect no reviewer catches
 * by looking once.
 *
 * So the shape is pinned by hash rather than by eye. Sizing is not: `.ts-mark`
 * scales the whole thing and scaling is not modifying.
 */
test('draws the TypeScript logo the way its branding page publishes it', async () => {
  const mark = await read('../src/components/TypeScriptMark.astro');

  /* The letterform, byte for byte out of `ts-logo-128.svg` in the official asset
   * pack. A hash and not a substring: a substring check passes on a path that
   * has had one coordinate nudged, and "modify the shape" is precisely the thing
   * a nudged coordinate does. If this fires for a deliberate change, the change
   * has to come from a newer official file, and the new hash is taken from that
   * file rather than from what the component happens to contain. */
  const d = mark.match(/\sd="([^"]+)"/)?.[1];
  assert.ok(d, 'the TypeScript mark should draw the official letterform path');
  assert.equal(
    createHash('sha256').update(d).digest('hex'),
    '78c8f0a5f1fc1655db2d930ee86a973f5c0a60dd69517e1e30706f34b1786160',
    'the TypeScript letterform has been altered — the branding page forbids modifying the shape',
  );

  /* White letters on the blue tile, which is the whole of the primary-versus-
   * alternative distinction. `fill-rule` is load-bearing: the letterform is one
   * path with the counters of the "S" as subpaths, and under `nonzero` they fill
   * in. */
  assert.match(mark, /viewBox="0 0 128 128"/, 'the 128 rendition is the one drawn at text size');
  assert.match(mark, /<rect[^>]*rx="6"/, 'the tile keeps the corner radius of the 128 file');
  assert.match(mark, /fill="#3178c6"/i, 'the tile must be the official blue');
  assert.match(mark, /fill="#fff"/i, 'the "TS" is white, not transparent');
  assert.match(mark, /fill-rule="evenodd"/, 'the letterform fills solid without evenodd');

  /* The regression this site invites: every other mark it draws is monochrome in
   * `currentColor` or `--oe-muted`, and a sweep that makes this one match would
   * both recolor a logo and put the letters back to transparent. */
  assert.doesNotMatch(
    mark,
    /fill="(currentColor|var\([^)]*\)|none)"/,
    'the TypeScript logo may not be recolored to a token or hollowed out',
  );

  /* And the same, one layer up, where a stylesheet could undo it without
   * touching the component.
   *
   * Every stylesheet, and on the attribute rather than on a class: the mark is
   * dressed in utilities now and `data-mark` is the only name a selector can
   * reach it by. A `fill` written against that attribute anywhere on the site
   * repaints the logo, and which of the five files it is written in is the one
   * thing about it that does not matter. */
  assert.doesNotMatch(
    await stylesheets(),
    /\[data-mark[^{]*\{[^}]*fill:/,
    'a stylesheet is overriding the TypeScript logo’s fills',
  );

  /* Rendered, because the two assertions above are on source and the point of
   * all of this is what reaches a reader in dark mode. */
  const built = await readFile(new URL('../dist/index.html', import.meta.url), 'utf8').catch(
    () => null,
  );
  if (!built) return skipUnbuilt('dist/index.html');
  const rendered = built.match(/<span[^>]*data-mark="typescript"[^>]*>[\s\S]*?<\/span>/)?.[0];
  assert.ok(rendered, 'the TypeScript mark is not on the built page');
  assert.match(rendered, /fill="#fff"/i, 'the built page draws the "TS" as a hole');
  assert.match(rendered, /fill="#3178c6"/i, 'the built page lost the official blue');
});

/*
 * The battery is green, and green here is a claim rather than a decoration: it
 * is the color this site uses where something is settled rather than promised,
 * which is what "batteries included" asserts.
 *
 * Both canvases have to be checked, because the two are supplied differently.
 * Light takes `--oe-verified` directly. Dark steps off the token to `verify-500`
 * — the token's own dark value is `verify-300`, tuned for a run of small text at
 * 10.98:1, and a whole glyph filled with it reads as mint rather than green. An
 * exception like that is exactly the kind a later sweep "corrects" back to the
 * token, so it is pinned here with the reason next to it.
 */
test('keeps the battery green on both canvases', async () => {
  const mark = await read('../src/components/BatteryMark.astro');
  assert.match(mark, /fill="currentColor"/, 'the battery must inherit its color to stay theme-aware');
  assert.doesNotMatch(mark, /fill="#/, 'a literal color in the battery breaks one of the two themes');

  /* Both canvases name a step on the verify ramp, and neither takes
   * `--oe-verified`. The semantic token is tuned for a run of small text and
   * this is a filled glyph: too pale on dark at its `verify-300`, heavier than
   * it needs to be on light at its `verify-700`. Matching the ramp shape rather
   * than one exact step is deliberate — which step is a judgment that has
   * already moved once per canvas, and pinning it here would make this test the
   * thing that has to be edited to record a decision it does not own. What it
   * owns is that the color stays on the ramp, which is what keeps it a green
   * this palette contains rather than one somebody picked.
   *
   * Both colors are utilities on the component now, and the trap the rule pair
   * carried has moved with them rather than gone: `text-[var(…)]` is a prefix of
   * `dark:text-[var(…)]`, so a light pattern written without a left boundary
   * reads the dark utility and passes on a mutation of the light one. The
   * boundary before `text-[` is what `dark:` cannot satisfy. */
  const light = mark.match(/(?:^|[\s'"])text-\[var\(--([\w-]+)\)\]/)?.[1];
  const dark = mark.match(/dark:text-\[var\(--([\w-]+)\)\]/)?.[1];
  assert.match(
    light ?? '',
    /^oe-color-verify-\d+$/,
    'the light-canvas battery should take a step on the verify ramp',
  );
  assert.match(
    dark ?? '',
    /^oe-color-verify-\d+$/,
    'the battery needs its own dark-canvas green — the token’s dark value reads as mint',
  );

  /* The ratio the two greens have to clear is asserted in
   * `tests/contrast.test.mjs`, where the luminance helper lives. It is named
   * here because the exception above is only defensible if it stays legible,
   * and a reader of this test should not have to guess where that is checked. */
});

/*
 * One margin for all three marks, which is a fix for a bug that looked like a
 * typography problem and was a geometry problem.
 *
 * The gap either side of a mark used to depend on which mark it was: measured on
 * the page, 4.9px before the keyhole, 4.9px before the TypeScript tile and
 * 11.2px before the battery, from markup that separates all three the same way.
 * The battery was drawn on a 24-unit square and is 12 units wide, so half its
 * box was empty and rendering as padding, while the other two paint to all four
 * edges of theirs. Nobody would find that by reading the stylesheet.
 *
 * So there are two halves to hold: every mark's viewBox is cropped to its ink,
 * and the spacing comes from one shared declaration rather than three. This
 * checks the second half and the first, because either one alone restores the
 * bug.
 */
test('spaces the three marks in the lead identically', async () => {
  /* One export, and the margin is in it. The grouped selector the three marks
     shared is gone; `INLINE_MARK` is what replaced it, and a module the three
     import is a stronger form of the same guarantee than a selector that
     happened to list all three names. */
  const shared = await read('../src/lib/inline-marks.ts');
  assert.match(
    shared,
    /export const INLINE_MARK = '[^']*\bmx-\[[^\]]+\]/,
    'the marks’ spacing should be set once, for all three',
  );

  /* And not quietly re-split per mark afterwards. A margin utility on one of
     them is how "uniform" decays back into three numbers.

     `class:list` and not the whole file: every one of the three carries prose
     above it that names the margin and quotes the pixels it replaced, and a
     search of the source reads those sentences as declarations. */
  for (const name of ['OsiMark', 'TypeScriptMark', 'BatteryMark']) {
    const source = await read(`../src/components/${name}.astro`);
    assert.match(source, /\bINLINE_MARK\b/, `${name} no longer takes the shared inline margin`);
    const list = source.match(/class:list=\{\[[\s\S]*?\]\}/)?.[0];
    assert.ok(list, `${name} no longer dresses its box with a class list`);
    assert.doesNotMatch(
      list,
      /(?:^|[\s'"])-?m[xylrtbse]?-/,
      `${name} sets its own margin — the three have drifted apart`,
    );
  }

  /* The geometry half. A mark whose viewBox is wider than its drawing carries
   * padding no margin rule can see, which is the state this test exists because
   * of. Checked on the built page, where the viewBox and the drawing are both
   * visible, rather than on three component sources. */
  const built = await readFile(new URL('../dist/index.html', import.meta.url), 'utf8').catch(
    () => null,
  );
  if (!built) return skipUnbuilt('dist/index.html');
  const battery = built.match(/<span[^>]*data-mark="battery"[^>]*>[\s\S]*?<\/span>/)?.[0];
  assert.ok(battery, 'the battery mark is not on the built page');
  const view = battery.match(/viewBox="([^"]+)"/)?.[1].split(/\s+/).map(Number);
  assert.ok(view, 'the battery needs a viewBox');
  assert.equal(view[2] / view[3], 0.6, 'the battery viewBox is no longer cropped to its drawing');
});

/*
 * The strip is the panel's caption, and equidistance is how that gets lost.
 *
 * The hero grid is one `gap`, so every boundary in it is the same distance by
 * default and the four children read as four unrelated blocks. Measured before
 * this: 61.9px above the strip and 61.9px below it, to the tenth. The fix is a
 * negative margin that cancels part of the gap, which is the kind of
 * declaration a later reader deletes as a leftover — so what it buys is
 * asserted here rather than left to the comment beside it.
 *
 * Asserted as arithmetic on the two declarations, not as a pixel: both sides
 * name `--hero-grid-gap`, and the point is that they cannot drift apart.
 */
test('binds the platform strip to the panel it captions', async () => {
  /* Both halves are constants in the page that lays the grid out, and the page
     is where they belong: the gap and the cancellation of it are one decision,
     and the strip is a caption of this hero and of no other. */
  const index = await read('../src/pages/index.astro');

  const grid = index.match(/const HERO_GRID =\s*'([^']*)';/)?.[1];
  assert.ok(grid, 'the hero grid is no longer laid out by a named constant');
  const gap = grid.match(/\[--hero-grid-gap:([^\]]+)\]/)?.[1].trim();
  assert.ok(gap, 'the hero grid gap is no longer named, so nothing can subtract it');
  assert.match(
    grid,
    /\bgap-\[var\(--hero-grid-gap\)\]/,
    'the grid stopped using the variable it declares — the strip now cancels a gap that is not there',
  );

  /* One constant carries the pull, and one element takes it. A second of either
     would mean the distance is being decided in two places. */
  const pulls = [...index.matchAll(/mb-\[calc\(([^\]]+)\)\]/g)];
  assert.equal(
    pulls.length,
    1,
    `${pulls.length} declarations pull the strip toward the panel; it should be decided once`,
  );
  assert.match(
    index,
    /const HERO_STRIP =\s*'[^']*mb-\[calc\(/,
    'the pull is no longer the strip’s own constant, so it can be applied to something else',
  );
  assert.equal(
    (index.match(/<PlatformStrip class=\{HERO_STRIP\} \/>/g) ?? []).length,
    1,
    'the hero no longer hands the strip the constant that binds it to the panel',
  );

  const pull = pulls[0]?.[1];
  assert.ok(
    pull,
    'the strip no longer pulls itself toward the demo — it sits equidistant between the ' +
      'buttons and the panel again, which reads as a section of its own rather than a caption',
  );

  /* The subtraction has to be of the same variable the grid spaces by. A
   * literal copy of the clamp here would pass a looser check and silently stop
   * cancelling the moment the grid's rhythm changed. */
  assert.match(
    pull,
    /-\s*var\(--hero-grid-gap\)/,
    `the strip's pull is \`${pull.trim()}\` — it does not subtract the gap it is cancelling, ` +
      'so the two can drift apart',
  );

  /* And what is left has to be smaller than the gap, or the strip is no longer
   * closer to the panel than to the buttons. `--oe-space-4` is 16px against a
   * grid rhythm that floors at 2rem, so this holds at every width; the check is
   * that the remainder is a fixed token rather than another clamp that could
   * overtake it. */
  const remainder = pull.match(/^\s*var\(--oe-space-(\d+)\)/)?.[1];
  assert.ok(
    remainder,
    `the strip's remaining gap is \`${pull.trim()}\` — it should be one spacing token, so it ` +
      'can be compared against the grid rhythm by reading it',
  );
  assert.ok(
    Number(remainder) <= 8,
    `--oe-space-${remainder} is 2rem or more, which is the grid rhythm's own floor — at the ` +
      'narrow end the strip would be equidistant again',
  );
});

/* A test here — "says whether the adapters ship, wherever it says they are
 * yours" — pinned the hero's disclosure list: "yours to supply", the four
 * shipped adapter names, and the relay definition. The founder cut that list
 * on 2026-08-09, so the pins went with the copy they protected; the dist-side
 * rewrite of the same test that landed in parallel (the build-before-test
 * change) asserted the same cut copy on the rendered page, and was deleted in
 * the merge for the same reason, its skipUnbuilt call with it. The four
 * adapter names are still on the built homepage inside the hero program, and
 * the identifier resolver the test also asserted is still exercised by the
 * build audit itself (`scripts/audit-build.mjs` resolves page identifiers
 * against the installed package on every build). */

test('states store maturity as an implementation fact, not a grade', async () => {
  const [index, product] = await Promise.all([
    flat('../src/pages/index.astro'),
    flat('../src/pages/product.astro'),
  ]);

  /* When the page carried an experimental split, five fresh readers split
   * two ways on the unqualified sentence — some read "experimental" as a
   * grade on the runtime itself, others reconstructed the right answer by
   * elimination — so the caveat learned to name both sides in checkable
   * implementation terms. No store is experimental now, and the caveat keeps
   * the same discipline with one side: it states what the stores implement,
   * which is a checkable fact about the installed package rather than a grade
   * a reader has to interpret. The negatives keep a grade word from drifting
   * in anywhere on the page. */
  assert.match(
    index,
    /The Expo, Node, browser, and bare React Native stores implement the storage interface in full\./,
  );
  assert.doesNotMatch(index, /stores are (complete|production-ready|stable|ready)/i);
  assert.doesNotMatch(index, /stores? (?:is|are) experimental/);
  /* The sibling page carries the same fact in interface terms. */
  assert.match(product, /The Expo, Node, browser, and bare React Native stores implement/);
});

test('says what Pricing sells, on the page that shows the nav item', async () => {
  const [index, pricingRaw] = await Promise.all([
    flat('../src/pages/index.astro'),
    read('../src/pages/pricing.astro'),
  ]);

  /* Four fresh readers read "Pricing" and "Console" in the nav against
   * "nothing phones home" and "no account" in the body, and every one of them
   * concluded a hosted service was being hidden. Since 2026-09-22 there is one:
   * /pricing sells the Signal Protocol Relay's plans and nothing else, because
   * the SDK is MIT OR Apache-2.0 and free. Payments ruling 30 removed its
   * commercial license table on 2026-11-05. The claim has to hold on both pages
   * or the landing page is inventing a commercial model.
   *
   * So the Open Source band states the license and routes to /licensing only,
   * and the Relay band is the one that routes to /pricing, under a label that
   * says what the page sells. The Pricing link that stood in the Open Source
   * band's link row left with the license table. */
  assert.match(index, /The complete SDK is free under the MIT or Apache-2\.0 license, at your option\./);
  assert.match(index, /Closed-source products need no commercial license\./);
  assert.doesNotMatch(index, /<a href="\/pricing">Pricing<\/a>/, 'the Open Source band routes to a page that sells no SDK license');
  assert.match(index, /<a href="\/pricing">Relay plans and limits<\/a>/);

  /* /pricing itself: the source carries no license section, not even in a
   * comment, because the table is removed rather than dormant. */
  assert.doesNotMatch(pricingRaw, /id="licensing"|licenseRows|SDK commercial licen[cs]e/i, 'the SDK license table is back in the /pricing source');
});

test('names AGPL only where the comparison quotes libsignal\'s grant', async () => {
  /* The SDK is MIT OR Apache-2.0 from 3.0.0. AGPL was its license before, and
   * the word survived on eleven surfaces the day the license changed, so the
   * built site is swept for it. One mention is right and stays: the
   * comparison table's "No — AGPL-3.0 only" is libsignal's grant, and the
   * difference from ours is the point of the row.
   *
   * /legal is excluded because a contract defines its own terms. The dated
   * Commercial Terms name the license in full and then use the short form the
   * way a defined term is used. Rewriting a defined term is an edit to an
   * instrument, and this project keeps executed instruments as they were
   * executed.
   *
   * On the built pages rather than the sources, because the sources carry
   * comments — this one included — that quote the word in order to rule it
   * out, and a source-side sweep would fail on its own reasoning. */
  const distDir = new URL('../dist/', import.meta.url);
  let pages;
  try {
    pages = (await readdir(distDir, { recursive: true })).filter((name) => name.endsWith('.html'));
  } catch {
    skipUnbuilt('dist/');
    return;
  }

  const offenders = [];
  let libsignalCells = 0;
  for (const page of pages) {
    if (page.startsWith('legal/')) continue;
    const text = (await readFile(new URL(page, distDir), 'utf8'))
      .replace(/<[^>]*>/g, ' ')
      .replace(/\s+/g, ' ');
    for (const hit of text.matchAll(/.{0,40}\bAGPL.{0,40}/g)) {
      if (/No — AGPL-3\.0 only/.test(hit[0])) {
        libsignalCells += 1;
        continue;
      }
      offenders.push(`${page}: …${hit[0]}…`);
    }
  }

  assert.deepEqual(offenders, [], `the retired license is named outside /legal:\n${offenders.join('\n')}`);
  assert.ok(libsignalCells > 0, 'the comparison table no longer states libsignal\'s grant');
});

/* A test here — "points at the documentation it says it has" — pinned the
 * hero's "we document exactly what" link to /security. The founder cut that
 * paragraph on 2026-08-09, so the pin went with the copy. The trust-links band
 * that reached /security is on /product now, and the guard for it is "reaches
 * the security review pack from the product page and the footer" above. */

/*
 * The platform strip claims a support matrix. These check it against the
 * installed package rather than against the sentence someone remembered.
 *
 * Both tests below exist because two claims about this strip shipped wrong in
 * the round that added it. The caveat under it said "Expo and Node are the
 * complete ones" — the phrasing the since-cut maturity line explicitly
 * rejected — and it got past the guard on that sentence because the guard
 * pinned a literal string rather than the fact. A claim about what ships
 * should be checked against what ships.
 */

/* Which store modules the SDK itself marks. Read from the copy in
   node_modules, so it is the version the site is built against. */
const adapterDoc = () =>
  readFile(
    new URL('../node_modules/@open-e2ee/signal-protocol-sdk/ADAPTERS.md', import.meta.url),
    'utf8',
  );

test('grades exactly the runtimes the SDK marks experimental, and no others', async () => {
  const [doc, index] = await Promise.all([adapterDoc(), flat('../src/pages/index.astro')]);

  /* `local/store/<name>` on a line that also carries `(experimental)`. Anchored
     on the module path because that is the stable identifier — the prose around
     it has been reworded twice, and the export names once. */
  const marked = new Set(
    doc
      .split('\n')
      .filter((line) => line.includes('(experimental'))
      .map((line) => line.match(/local\/store\/([a-z-]+)/)?.[1])
      .filter(Boolean),
  );
  /* An empty `marked` is a legitimate state — the SDK currently marks no
     store experimental — so emptiness cannot double as drift detection. The
     anchor-integrity check is separate: every graded store's module path must
     still appear in ADAPTERS.md, or the document has been restructured out
     from under the path regex and `marked` could be silently empty for the
     wrong reason. */
  for (const path of ['local/store/expo', 'local/store/node', 'local/store/web', 'local/store/react-native']) {
    assert.ok(doc.includes(path), `${path} is missing from ADAPTERS.md — the anchor has drifted`);
  }

  /* This checked the platform strip's inline `(experimental)` qualifiers until
   * the founder removed them, then the hero maturity line until the founder
   * cut that too (2026-08-09). The quickstart caveat under the feature band is
   * the sentence that grades the stores now, and the Store selector labels
   * any experimental store at the moment a reader picks one — so the gate
   * moved to that sentence rather than dying with the markup it happened to be
   * pointing at. What it is really for is unchanged: no test read ADAPTERS.md
   * before this one, so "which stores are experimental" was pinned only to a
   * string someone had copied by hand.
   *
   * `store → the word the page uses`, written out because this is the only
   * place the two vocabularies meet: `web` is the site's "browser" (lower-case,
   * because the word now sits mid-sentence on the cleared side), and
   * `react-native` is the store bare React Native uses, which is why Expo is
   * separate rather than a favor of it. `mock` is a development adapter and
   * is not a platform the page grades at all. */
  const pageWord = { expo: 'Expo', node: 'Node', web: 'browser', 'react-native': 'React Native' };
  const graded = Object.keys(pageWord);
  for (const store of marked) {
    assert.ok(pageWord[store], `ADAPTERS.md marks ${store}, which the page has no word for`);
  }

  /* The sentence that grades them: the side that implements the storage
     interface in full, then — only while a store carries the marker — the
     side that is experimental. The experimental clause is optional in the
     regex because no store carries the marker now and the caveat has one
     side; each subject may be singular or plural, so a graduation or a new
     marker does not break the anchor. Matching is case-insensitive because
     the caveat says "browser" mid-sentence where the strip says "Browser". */
  const line = index.match(
    /The ([^.]*?) stores? implements? the storage interface in full\.(?: The ([^.]*?) stores? (?:is|are) experimental\.)?/,
  );
  assert.ok(line, 'the quickstart caveat no longer states store maturity in the expected shape');
  const [, complete, experimental = ''] = line;
  assert.ok(
    marked.size === 0 || experimental !== '',
    'ADAPTERS.md marks a store experimental but the caveat has no experimental clause',
  );
  const carries = (side, word) => side.toLowerCase().includes(word.toLowerCase());

  for (const store of graded) {
    const word = pageWord[store];
    const side = marked.has(store) ? experimental : complete;
    const wrongSide = marked.has(store) ? complete : experimental;
    assert.ok(carries(side, word), `${word} is not on the ${marked.has(store) ? 'experimental' : 'stable'} side`);
    assert.ok(!carries(wrongSide, word), `${word} is on both sides of the experimental split`);
  }
});

test('shows a generic bucket for S3 only while there is no AWS client to name', async () => {
  const marks = await read('../src/lib/platform-marks.mjs');
  const manifest = JSON.parse(
    await readFile(
      new URL('../node_modules/@open-e2ee/signal-protocol-sdk/package.json', import.meta.url),
      'utf8',
    ),
  );

  /* The strip draws its own bucket for S3 rather than showing a vendor mark,
     and the entry is named for the API rather than for a company. Both rest on
     one fact: the SDK has no AWS client anywhere, in any dependency class.
     `./remote/object-store/s3` is a client for presigned URLs that a broker the
     application implements mints, so AWS credentials live in that backend and
     never in this package. If an `@aws-sdk` dependency ever appears, the
     reasoning in platform-marks.mjs for drawing a generic bucket stops holding
     and the entry should become a real mark. */
  const declared = Object.keys({
    ...manifest.dependencies,
    ...manifest.peerDependencies,
    ...manifest.optionalDependencies,
  });
  assert.deepEqual(
    declared.filter((name) => name.startsWith('@aws-sdk') || name === 'aws-sdk'),
    [],
    'the SDK now depends on an AWS client — the generic-bucket rationale needs revisiting',
  );

  /* Naming a company is the line, not naming the protocol. "Amazon S3" or
     "AWS S3" would assert the integration the dependency check above says does
     not exist. */
  assert.match(marks, /label: 'S3'/);
  assert.doesNotMatch(marks, /label: '(Amazon[^']*|AWS[^']*)'/);

  /* The bare word only stays honest because of the heading over it. "S3" in a
     row headed "Built for" is the API; the same word under "Integrations",
     "Powered by", or "Partners" — or under no heading at all — is a vendor
     claim. So the heading is held to an allowlist of compatibility framings
     rather than to one string: rewording within the list is free, and adding to
     the list is the moment to re-decide whether the bare name still reads as a
     protocol.

     "Built for" is on the list because it is a claim about this SDK and not
     about the other party: it says what the adapters were written against,
     where "Works with" said something about the two of them together. */
  const strip = await read('../src/components/PlatformStrip.astro');
  const heading = strip.match(/data-platform-label>\s*([^<]*?)\s*</)?.[1];
  assert.ok(heading, 'the strip no longer has a heading over the marks');
  assert.match(
    heading,
    /^(Works with|Compatible with|Built for)$/,
    `"${heading}" over an entry named "S3" reads as an integration the SDK does not have`,
  );

  /* And that the export the entry stands for is really there. */
  assert.ok(manifest.exports['./remote/object-store/s3'], 's3 object store export is gone');
});

test('takes the platform row down to two rows on a phone by sizing it, not by hiding it', async () => {
  /* The strip's own file. Every one of these declarations is a utility on the
     element it sizes now, and the four properties are declared on the root of
     the component rather than in a stylesheet — so the file is read whole and
     each declaration is looked for where the markup writes it. */
  const strip = await read('../src/components/PlatformStrip.astro');

  /* Seven entries at the desktop's mark and name sizes need 413px for the four
     runtimes alone, against 358px of page at 390 — a wrap inside the first
     cluster and a third row under it. The four values below are what make the
     same seven fit two rows down to 320, measured at 320, 360, 390 and 430.

     Asserted as a range each rather than as a number, because the numbers are
     a ladder someone will re-walk. What must not come back is a fixed size:
     that is the shape the defect had. */
  for (const property of [
    '--platform-mark-size',
    '--platform-name-size',
    '--platform-gap',
    '--platform-entry-gap',
  ]) {
    assert.match(
      strip,
      new RegExp(`\\[${property}:clamp\\([^\\]]*vw[^\\]]*\\)\\]`),
      `${property} no longer scales with the viewport, so the row is one size at every width again`,
    );
  }

  /* And the four places that spend them. A declaration that goes back to a
     literal is the whole failure: nothing breaks, the row just wraps again on
     the devices the clamps were added for. */
  assert.match(strip, /\bw-\[var\(--platform-mark-size\)\]/);
  assert.match(strip, /\bh-\[var\(--platform-mark-size\)\]/);
  assert.match(strip, /\btext-\[length:var\(--platform-name-size\)\]/);
  assert.match(strip, /\bgap-\[var\(--platform-entry-gap\)\]/);

  /* The row gap is the one of the four that both lists spend, so it is written
     once, in `ROW`, and the constant is used by the outer list of clusters and
     by each cluster's own list. Two uses is the assertion: one would mean a
     list had been re-dressed by hand and could drift. */
  assert.match(strip, /const ROW =\s*'[^']*\bgap-x-\[var\(--platform-gap\)\]/);
  assert.equal(
    (strip.match(/class=\{ROW\}/g) ?? []).length,
    2,
    'the two lists in the strip no longer share one row recipe',
  );

  /* The names stay. Dropping them is the other way to make the row fit and it
     turns a compatibility list into a partner wall — the labels are what carry
     the precision the marks cannot, and the test above this one holds the
     heading over them to the same standard. */
  assert.match(strip, /<span>\{mark\.label\}<\/span>/);
  assert.doesNotMatch(
    strip,
    /<span class[^>]*>\{mark\.label\}/,
    'the entry name now carries a class of its own, which is where it gets hidden',
  );
});

/*
 * Every handwritten file of the demo, for the vocabulary rules below.
 *
 * The two roots are the whole demo. `index.astro` is deliberately not swept: it
 * holds one paragraph of lead, and sweeping it would bring the demo's
 * vocabulary rules to the whole marketing page, which is a different decision
 * than these tests make.
 */
async function demoSources() {
  const roots = ['../src/lib/demo/', '../src/components/demo/'];
  const sources = [];
  for (const root of roots) {
    const dir = new URL(root, import.meta.url);
    for (const name of await readdir(dir, { recursive: true })) {
      if (/\.(?:ts|astro|mjs)$/.test(name)) sources.push([root + name, new URL(name, dir)]);
    }
  }

  /* A glob that quietly matched nothing would pass every caller forever. The
     floor is the tree's measured size — 20 files on 2026-08-16, after the
     failure scenarios and their renderer left — rather than a loose lower
     bound. Adding a file keeps this passing; losing one is what it is for. */
  assert.ok(
    sources.length >= 20,
    `expected the whole demo source tree, found ${sources.length} files`,
  );
  return sources;
}

/** Every line of `sources` a pattern matches, labeled for the failure message. */
async function linesMatching(sources, pattern, keep = () => true) {
  const found = [];
  for (const [label, url] of sources) {
    const text = await readFile(url, 'utf8');
    for (const hit of text.matchAll(pattern)) {
      if (!keep(hit, text)) continue;
      const line = text.slice(0, hit.index).split('\n').length;
      found.push(`${label}:${line}: ${text.split('\n')[line - 1].trim()}`);
    }
  }
  return found;
}

test("the demo's own source calls the relay a relay", async () => {
  /*
   * `docs/messaging.md` §4 fixes the vocabulary: the E2EE role is the **relay**,
   * and "server" is the word avoided for it. The demo is where that slips,
   * because its prose is written inches from SDK calls that legitimately carry
   * "Server" in their names — `syncToServer`, `SignalProtocolRelayServer` —
   * and the eye stops seeing it. Two sentences shipped that way and reached the
   * live site: the run-out-of-prekeys card, and the health-check line that
   * managed to say "the relay held" and "the server is the side that runs out"
   * in one breath.
   *
   * Why this is a source test and not another `audit-build.mjs` pattern. That
   * audit is not blind to compiled demo copy — it scans built `.js` as well as
   * `.html`, and has since the gap was demonstrated. The reason "server" is not
   * one of its patterns is that it cannot be: the audit matches against whole
   * chunks, and the word is *correct* nearly everywhere else on this site. The
   * TLS article, the architecture post, and its diagrams all discuss servers on
   * purpose. A pattern there would have to be right about the whole site; this
   * rule only has to be right about the demo, and scoping it to the demo's own
   * source is what buys that.
   *
   * The scan reads source rather than `dist/`, so it runs without a build and
   * points at the line to fix instead of at a hashed chunk.
   *
   * What this does NOT cover, and the title is narrow on purpose. Strings that
   * originate in the SDK reach the page and this test cannot see them: the
   * reinstall scenario prints `EncryptionError`'s own wrapper, "Failed to sync
   * with server", quoted rather than paraphrased because the point of that
   * card is what came back — `scripts/demo-smoke.mjs` asserts the page renders
   * it. So a reader does still meet the word in a scenario. Fixing that means
   * changing the SDK's message, not this site's copy, and it belongs to the
   * vocabulary pass over the SDK's API surface and its rendered errors.
   */
  const sources = await demoSources();

  /*
   * Bare "server" only. A match touching an identifier character on either side
   * is part of a name the SDK ships and this repository does not get to rename
   * — those are queued as a deliberate API vocabulary pass. "server-rendered"
   * is Astro's meaning, not the E2EE role, and is left alone.
   */
  const BARE_SERVER = /(?<![\w$])servers?(?![\w$])/gi;
  const found = await linesMatching(
    sources,
    BARE_SERVER,
    (hit, text) => !/^-rendered/i.test(text.slice(hit.index + hit[0].length)),
  );

  assert.deepEqual(
    found,
    [],
    `the demo names the relay a "server" here — messaging.md §4 says relay:\n${found.join('\n')}`,
  );
});

test("the demo's own source never makes a tab into a party", async () => {
  /*
   * The other half of the same vocabulary. A device is a device; the browser
   * tab is where all of them happen to be running, and the two are not
   * interchangeable words for the same thing. The demo said they were for a
   * long time, because it was once built out of two real tabs talking over a
   * `BroadcastChannel` and every name followed from that — "the other tab" was
   * literally the second participant. That implementation is gone and the
   * founder's brief was explicit about the wording that outlived it: say
   * devices, device A, device B.
   *
   * The word itself stays legal, and that is the whole difficulty. "This relay
   * runs in the reader's tab" is true, load-bearing, and printed on the page
   * under the latency figures — it is what stops a reader reading sub-millisecond
   * timings as a network measurement. A bare ban would delete the honest
   * sentences along with the metaphor.
   *
   * So the rule is a whitelist of what may sit in front of a singular "tab":
   * the article-and-possessive forms that describe *where the code is running*.
   * Anything else — a plural, an ordinal, a side, a role — is the metaphor
   * coming back, and a phrasing nobody anticipated fails closed rather than
   * slipping through a blacklist of the ones we happened to think of.
   */
  const sources = await demoSources();

  /* No identifier character either side, which is what keeps `tabindex`,
     `data-tab`, `table` and `DwellTable` out of a rule about English. */
  const BARE_TAB = /(?<![\w$-])(tabs?)(?![\w$-])/gi;

  /* Where the code runs, never who is talking. `browser` is optional so that
     "a browser tab" reads as one phrase rather than needing its own entry. */
  const PLACE = /(?:\b(?:this|that|the|a|an|one|each|its|their|reader's|user's)\s+)(?:browser\s+)?$/i;

  const found = await linesMatching(sources, BARE_TAB, (hit, text) => {
    if (hit[1].toLowerCase() === 'tabs') return true;
    /* "tab A" and "tab B" name participants from the other side of the word,
       where nothing in front of it has to change. */
    if (/^\s+[AB]\b/.test(text.slice(hit.index + hit[0].length))) return true;
    /* Read the words in front of it, not the layout. A comment that wraps
       between "the" and "tab" puts a newline and a ` * ` leader between them,
       and the phrase is the same phrase either way. */
    const before = text
      .slice(Math.max(0, hit.index - 60), hit.index)
      .replace(/\n\s*\*?[ \t]*/g, ' ');
    return !PLACE.test(before);
  });

  assert.deepEqual(
    found,
    [],
    `the demo makes a tab into a participant here — devices are devices:\n${found.join('\n')}`,
  );
});

/*
 * Every page is a stack of `band` sections that alternate with `band band-surface`,
 * which is what puts a visible edge between one section and the next. Two in a
 * row on the same surface read as one long section: nothing overlaps, nothing
 * warns, and the page just quietly loses a division it was written to have.
 *
 * There was no guard on this until a section was inserted into the middle of the
 * homepage and the two below it had to be flipped by hand to keep the sequence.
 * That reconstruction happened to be correct, which is the problem — it was
 * checked by eye against a convention nothing enforced, and being right that time
 * is not a property of the process.
 *
 * Read from `src/pages`, not from `dist`, so the guard also runs on an unbuilt
 * tree rather than skipping without a build.
 */
test('alternates the band surface down every page', async () => {
  const dir = new URL('../src/pages/', import.meta.url);
  const names = (await readdir(dir, { recursive: true })).filter((name) =>
    name.endsWith('.astro'),
  );
  assert.ok(names.length > 10, `expected the whole page tree, found ${names.length}`);

  let checked = 0;
  for (const name of names) {
    const source = await readFile(new URL(name, dir), 'utf8');

    /* Any attribute order: the homepage's folded-demo section carries an `id`
       before its class. A band is named by the recipe it takes, and the two
       forms are `class={BAND}` for a plain one and `class:list={[BAND, ...]}`
       for one that adds to it, so both are read and the surface is whichever
       of them names `BAND_SURFACE`. `BAND_HEAD` is an inner heading, not a
       band, and is excluded by matching the constant as a whole word. */
    const bands = [...source.matchAll(/<section\b[^>]*?\bclass(?::list)?=\{([^}]*)\}/g)]
      .map((match) => match[1].split(/[[\],\s]+/).filter(Boolean))
      .filter((names) => names.includes('BAND'))
      .map((names) => names.includes('BAND_SURFACE'));

    for (let i = 1; i < bands.length; i += 1) {
      assert.notEqual(
        bands[i],
        bands[i - 1],
        `src/pages/${name} puts two ${bands[i] ? 'band-surface' : 'plain band'} ` +
          `sections in a row at positions ${i} and ${i + 1}`,
      );
    }
    checked += bands.length;
  }

  /* A regex that stopped matching would make every page trivially alternating.
   * Re-measured after the copy prune: 21 bands on 2026-08-18, after /learn took
   * its seven off the tree and the surviving pages lost bands of their own.
   * The floor sits one below the measurement, so a page that legitimately loses
   * a band reds this and gets a fresh measurement rather than a slack one. */
  assert.ok(checked > 20, `expected to be checking real bands, counted ${checked}`);
});

test('keeps the space on both sides of every inline code span', async () => {
  /*
   * Astro drops a newline that falls between a text node and an inline element,
   * in both directions. A paragraph broken for line length renders as
   * "the Expo store is`expo-sqlite`", or as "`scenario_opened /`followed by the
   * name" — one word, no space, in the middle of body copy. Nothing else
   * catches it: the page builds, the audit passes, and the only symptom is on
   * screen.
   *
   * It has now happened five times in three files. The homepage band that
   * summarizes the alternatives carries a comment about the first, /product
   * shipped two in its storage paragraph, the comparison fold wrote a fourth on
   * its way in, and the privacy notice shipped the fifth. `{' '}` at the end of
   * the line is the fix in both directions.
   *
   * That fifth one is why this checks both. An earlier version of this comment
   * claimed the closing tag was safe and cited privacy.astro as the proof. The
   * file has both forms: one span sits inline with a literal space around it,
   * the other ends its line, and only the second collapses. Reading the first
   * and generalizing from it declared a defect impossible while the site served
   * it.
   *
   * Source-based on purpose. The cause is a line break in the .astro source,
   * and the fix goes on that line, so the check reads the source and names the
   * file that needs `{' '}`.
   *
   * A word character on the far side is what makes it a defect. A line opening
   * with `)` closes a JSX branch and never wanted a space, and one opening with
   * a full stop wants the punctuation tight against the span.
   */
  const dir = new URL('../src/', import.meta.url);
  const names = (await readdir(dir, { recursive: true })).filter((name) => name.endsWith('.astro'));
  assert.ok(names.length > 20, `expected the whole component tree, found ${names.length}`);

  let spans = 0;
  for (const name of names) {
    const source = (await readFile(new URL(name, dir), 'utf8'))
      .replace(/\{\/\*[\s\S]*?\*\/\}/g, ' ')
      .replace(/\/\*[\s\S]*?\*\//g, ' ');
    spans += (source.match(/<code>/g) ?? []).length;

    const before = source.match(/[\w,).]\n\s*<code>/);
    assert.equal(
      before,
      null,
      `src/${name} ends a line with "${before?.[0].split('\n')[0].slice(-24)}" and opens the ` +
        `next with <code>, which renders with no space between them — end the line with {' '}`,
    );

    const after = source.match(/<\/code>\n\s*(\w[^\n]{0,23})/);
    assert.equal(
      after,
      null,
      `src/${name} ends a line with </code> and opens the next with "${after?.[1]}", which ` +
        `renders with no space between them — end the line with {' '}`,
    );
  }

  /* A regex that stopped matching would pass on every file in the tree. The
   * floor is the tree's measured count: 29 spans on 2026-08-18, down from 33
   * when /learn left the tree and 32 when /product lost the quickstart band
   * and three capability bodies, then up one when the maturity notice moved
   * into the layout and took the package name with it.
   *
   * Re-measure and record the reason when this moves. The number is a tripwire
   * for a regex that has stopped matching, so it is only worth what its last
   * measurement was worth. */
  assert.ok(spans >= 29, `expected to be scanning real code spans, counted ${spans}`);
});

test('the scene places the envelope at every step the run records', async () => {
  /*
   * The scene's one hand-written step table, held to the step order.
   *
   * `ENVELOPE_AT` in `scene-view.ts` says where the envelope rests at each
   * step, and what makes it safe is its *type*: a total `Record<Step, …>`. A
   * step added to `trace.ts` and forgotten there does not compile, and an
   * extra key that names no step does not compile either — both were checked
   * against `astro check` rather than assumed. So the table itself is not what
   * needs a runtime guard.
   *
   * What needs one is the declaration. Widen it to `Partial<Record<Step, …>>`
   * and every one of those errors goes away in silence: the missing step falls
   * through to `null`, the envelope is hidden, and a reader gets an empty lane
   * at the new step with the CSS valid, the markup valid, and nothing left in
   * the type system with an opinion. That single word is the whole guarantee,
   * so it is what is asserted, and the key comparison below is the backstop
   * that still holds if it is ever weakened.
   *
   * `null` is a permitted value and is not an omission: before anything has
   * happened, and while a session is being agreed, there is no envelope, and a
   * scene that drew one would be claiming a message the run has not sent.
   */
  const source = await read('../src/lib/demo/scene-view.ts');
  assert.match(
    source,
    /export const ENVELOPE_AT: Record<Step,/,
    'ENVELOPE_AT is no longer declared as a total Record<Step, …> — a partial map silently ' +
      'hides the envelope at any step it omits, which is how the drawing goes blank with ' +
      'every gate green',
  );

  const [{ STEPS }, { ENVELOPE_AT }] = await Promise.all([
    import('../src/lib/demo/trace.ts'),
    import('../src/lib/demo/scene-view.ts'),
  ]);
  assert.ok(STEPS.length >= 8, `expected the STEPS array, found ${JSON.stringify(STEPS)}`);
  assert.equal(STEPS[0], 'idle', 'the step order no longer starts at idle');
  assert.deepEqual(
    Object.keys(ENVELOPE_AT).sort(),
    [...STEPS].sort(),
    'ENVELOPE_AT and STEPS disagree about what the steps are — the scene is placing the ' +
      'envelope at a step the run never records, or has been left a key for one that is gone',
  );

  /* And the places it names are places the scene has. A typo here does not
     throw: `anchorFor` would be handed a string it does not know and the
     envelope would land wherever the fallback put it. */
  const PLACES = new Set(['sender', 'signal-relay', 'receiver', null]);
  for (const [step, place] of Object.entries(ENVELOPE_AT)) {
    assert.ok(PLACES.has(place), `${step} puts the envelope at "${place}", which is not a place`);
  }
});

test('the spent key carries its transition on the flying state, never at rest', async () => {
  /*
   * The key that leaves the shelf when a session is agreed is placed and
   * released inside one cue: the script writes the shelf it starts from, forces
   * that placement out with a reflow, then writes the device it ends at. That
   * only draws a crossing while the resting state has no transition of its own.
   *
   * Give `.demo-spent-key` a `transition: transform …` and the first of those
   * two writes becomes an animation as well — from wherever the element last
   * was, which at mount is the scene's top-left corner — and the second write
   * retargets it from mid-flight. The key then sets off from the corner instead
   * of from the shelf. Every gate stays green: the element is displayed, the
   * counts are right, the arrival is right, and the only wrong thing is the
   * half-second nobody asserts on.
   *
   * That is not hypothetical — it is what shipped in the first commit of this
   * feature and it was found by sampling the live transform in a browser, not
   * by any check here. The envelope never meets it because it is placed on one
   * cue and flown on the next, so the arrangement this asserts is the published
   * keys' rather than the envelope's.
   *
   * `cssRules` rather than `ruleFor`, because the selector legitimately carries
   * two rules — the base one and the `display: none` that collapses it in the
   * stacked layout — and `ruleFor` throws on a second. Every rule under the bare
   * selector is checked, which is the point: a transition added inside the media
   * block would be just as wrong.
   */
  const scene = await read('../src/components/demo/DemoScene.astro');
  const rules = cssRules(scene);

  const resting = rules.filter((rule) => rule.selector === '.demo-spent-key');
  assert.ok(resting.length > 0, 'the scene no longer styles .demo-spent-key at all');
  for (const rule of resting) {
    assert.doesNotMatch(
      rule.body,
      /transition/,
      'the spent key declares a transition on its resting state, so the placement write ' +
        'animates too and the crossing starts from wherever the key last was',
    );
  }

  const flying = rules.filter((rule) => rule.selector === ".demo-spent-key[data-flying='true']");
  assert.equal(flying.length, 1, 'the flying state is no longer one rule');
  /* The property is the one the placement writes. The key rides a motion path
     — the rack, the wire, the wheel — so what animates is `offset-distance`,
     and a rule that transitioned `transform` instead would leave the crossing
     to happen in a single frame. The clock is the fetch's own,
     `--demo-fetch-ms`, which `scene-view.ts` writes from `PREKEY_FETCH_MS`:
     the flight is one request through the relay, so it is held at the
     network's speed and not at a share of the step's reading dwell
     (`--demo-flight-ms`). `demo-playback.test.mjs` holds the constant under
     its ceiling. */
  assert.match(
    flying[0].body,
    /transition:\s*offset-distance\s+var\(--demo-fetch-ms\)/,
    'the flying state no longer flies on --demo-fetch-ms, so the key crosses the gap at a ' +
      'speed other than the fetch it stands for',
  );
  assert.doesNotMatch(
    flying[0].body,
    /--demo-flight-ms/,
    'the flying state reads the step\'s flight clock, which is a share of a reading dwell',
  );
});
