import type { MobileFrame, MobileSide } from '../../lib/demo/mobile-reel';
/* The freeze-and-release the tile's swaps and morphs ride comes from the
   same module the wide scene's morphs do, so the idiom cannot fork. */
import { endsMorph, freezeAndRelease, releaseBox } from '../../lib/demo/box-morph';
import { DEGREES_PER_KEY } from '../../lib/demo/drawing';
import { humanBytes } from '../../lib/demo/units';

/* The two agreement families, in the train's order — the keyholes, feeder
   wheels and message keys are all indexed by this pair. */
const KINDS = ['ec', 'pq'] as const;
type LockKind = (typeof KINDS)[number];

/* How much of a crossing frame's dwell the envelope spends moving — the
   console's own flight clock, share and cap alike (`FLIGHT_SHARE`,
   `FLIGHT_CAP_MS` in `DemoConsole.astro`), so a crossing here takes the
   same share of its frame's dwell as a crossing in the wide scene. */
const FLIGHT_SHARE = 0.75;
const FLIGHT_CAP_MS = 1600;

/* The message keys' own cap — the wide scene's glide at this scene's
   scale. The wide keys cross ~310px in their 1600ms cap; the wheel-to-
   keyhole throw here is ~182px, so 950ms is the same apparent speed.
   The cap also has to leave the opened frame its fixed beats — the
   packet's expansion, the barrel turn, the face swap, the reveal hold
   and the fold — which is what rules out carrying `FLIGHT_CAP_MS`
   whole. */
const MESSAGE_KEY_CAP_MS = 950;

/* How long the opened sentence stands on the tile before it folds into the
   chat — the reader's beat to see the decryption finish before the envelope
   becomes the message, the wide scene's reveal beat on this figure. */
const REVEAL_HOLD_MS = 600;

function upgrade(root: HTMLElement) {
  const need = <E extends HTMLElement | SVGElement = HTMLElement>(selector: string): E => {
    const found = root.querySelector<E>(selector);
    if (!found) throw new Error(`demo mobile is missing ${selector}`);
    return found;
  };
  const caption = need('[data-mobile-caption]');

  /*
   * The caption's two voices. `narrate` writes what the figure is playing;
   * `fail` writes what it could not start, and the style block draws the two
   * apart. The wide console's status line makes the same distinction with
   * the same role, so a failure reads the same on either screen.
   */
  /* Frames in a row that share a line are one line on the screen: a write of
     the same text would announce it again and start a new caption for
     anything that watches the line. */
  const narrate = (text: string) => {
    /* A failure's text is never a frame's caption, so the text alone
       tells a new line from the same one. */
    if (caption.textContent !== text) caption.textContent = text;
    delete caption.dataset.state;
  };

  const fail = (text: string) => {
    caption.textContent = text;
    caption.dataset.state = 'failed';
  };
  const curtain = need<HTMLElement>('[data-mobile-curtain]');
  const startButton = need<HTMLButtonElement>('[data-mobile-start]');
  const envelope = need<HTMLDivElement>('[data-mobile-envelope]');
  const perSide = <E extends HTMLElement | SVGElement = HTMLElement>(
    attribute: string,
  ): Record<MobileSide, E> => ({
    a: need<E>(`[${attribute}="a"]`),
    b: need<E>(`[${attribute}="b"]`),
  });
  const envelopeRests = perSide('data-mobile-envelope-rest');
  const bubbles = perSide('data-mobile-bubbles');
  const accounts = perSide('data-mobile-account');
  const slabs = perSide('data-mobile-slabs');
  const bundles = perSide('data-mobile-bundle');
  const bundleCounts = perSide('data-mobile-bundle-count');
  const states = perSide('data-mobile-state');
  const ratchetCounts = perSide('data-mobile-ratchet-count');
  /* The readings under each train, keyed the way the scene keys the wide
     ones: `<side>-<metric>`. */
  const readings: Record<MobileSide, Record<'keygen' | 'encrypt' | 'decrypt', HTMLElement>> = {
    a: {
      keygen: need('[data-mobile-metric="a-keygen"]'),
      encrypt: need('[data-mobile-metric="a-encrypt"]'),
      decrypt: need('[data-mobile-metric="a-decrypt"]'),
    },
    b: {
      keygen: need('[data-mobile-metric="b-keygen"]'),
      encrypt: need('[data-mobile-metric="b-encrypt"]'),
      decrypt: need('[data-mobile-metric="b-decrypt"]'),
    },
  };
  const ms = (value: number) => `${value.toFixed(1)} ms`;
  const keysRows = perSide('data-mobile-keys');
  const keyAnchors = perSide('data-mobile-keys-anchor');
  const keyBars = perSide('data-mobile-keys-bar');
  const keyCounts = perSide('data-mobile-keys-count');
  const trains = perSide('data-mobile-train');
  const wheels = perSide<SVGElement>('data-mobile-wheel');
  const wheelTurns = perSide<SVGElement>('data-mobile-turn');
  const perKind = <E extends HTMLElement | SVGElement = HTMLElement>(
    selector: (kind: LockKind) => string,
  ): Record<LockKind, E> => ({
    ec: need<E>(selector('ec')),
    pq: need<E>(selector('pq')),
  });
  const feeders: Record<MobileSide, Record<LockKind, SVGElement>> = {
    a: perKind<SVGElement>((kind) => `[data-mobile-feeder="a"][data-kind="${kind}"]`),
    b: perKind<SVGElement>((kind) => `[data-mobile-feeder="b"][data-kind="${kind}"]`),
  };
  const feederTurns: Record<MobileSide, Record<LockKind, SVGElement>> = {
    a: perKind<SVGElement>((kind) => `[data-mobile-feeder-turn="a"][data-kind="${kind}"]`),
    b: perKind<SVGElement>((kind) => `[data-mobile-feeder-turn="b"][data-kind="${kind}"]`),
  };
  const keyholes = perKind<SVGElement>((kind) => `[data-mobile-keyhole="${kind}"]`);
  const messageKeys = perKind((kind) => `[data-mobile-message-key="${kind}"]`);
  const spentKey = need('[data-mobile-spent-key]');
  const envelopeText = need('[data-mobile-envelope-text]');
  const envelopeSize = need('[data-mobile-envelope-size]');
  const envelopeTo = need('[data-mobile-envelope-to]');
  const links = perSide('data-mobile-link');
  /* The chip's own key glyph, because it is the journeys' endpoint: the
     chip's center sits between the glyph and its count, and a burst aimed
     there lands beside the key it is stocking rather than on it. */
  const bundleGlyphs: Record<MobileSide, SVGElement> = {
    a: need<SVGElement>('[data-mobile-bundle="a"] .demo-key-glyph'),
    b: need<SVGElement>('[data-mobile-bundle="b"] .demo-key-glyph'),
  };
  const flyers = [...root.querySelectorAll<HTMLElement>('[data-mobile-flying-key]')];
  const names = {
    a: root.dataset.mobileNameA ?? 'Alice',
    b: root.dataset.mobileNameB ?? 'Bob',
  };
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  let frames: readonly MobileFrame[] | null = null;
  let dwells: Readonly<Record<MobileFrame['kind'], number>> | null = null;
  /* The prekey fetch's flight, from the module that owns the reel's times. */
  let prekeyFetchMs = 0;
  let index = 0;
  let timer: number | null = null;
  let booting = false;
  /* The chain wheels' running totals — the number the rotation is derived
     from, and it never decreases while the loop's session lives. */
  const turnCount: Record<MobileSide, number> = { a: 0, b: 0 };
  /* Who last sealed and whose messages were last opened — `scene-view.ts`'s
     `stepped`: the family wheels advance only when the direction of the
     conversation changed, because that is when their ratchets really step. */
  let lastSealedBy: MobileSide | null = null;
  let lastOpenedFrom: MobileSide | null = null;
  /* The wide bar's scale: the most each store has held this run. There is
     no fixed capacity to draw against — a store holds what the protocol put
     there — so the scale is the run's own high-water mark, reset with it. */
  const mostKeys: Record<MobileSide, number> = { a: 0, b: 0 };
  /* The sentences the choreography owes the screens: the sender's bubble
     rests dim until its seal commits, and the receiver's is born when the
     unseal settles — so each is held here between its frame and the
     transition that pays it out, and `show` flushes any the transitions
     lost (a tab in the background clamps them). */
  let sealingBubble: HTMLElement | null = null;
  let openedSentence: { side: MobileSide; text: string } | null = null;
  /* The choreography's one-shot continuations. `refaceDone` is what the
     settling face swap owes next — the collapse owes the flight, the
     expansion owes the unlock keys; `pendingSeal` is the launch the
     bubble-to-envelope morph owes; `revealTimer` is the reader's beat
     between the unseal settling and the tile folding into the bubble;
     `morphingBubble` is the born-invisible bubble that fold is aimed at.
     All flushed by `show` — a tab the browser has clamped can lose any
     transition. */
  let refaceDone: (() => void) | null = null;
  let pendingSeal: { side: MobileSide; dwell: number } | null = null;
  let revealTimer: number | null = null;
  let morphingBubble: HTMLElement | null = null;
  /* An armed FLIP not yet settled. Width and height finish together and
     queue two `transitionend` events; the settle must spend on the first
     and ignore the second, or the second's zeroed duration cancels the
     flight the first one just released. */
  let refacing = false;

  /*
   * Starting is the reader's press, the wide stage's own opening; visibility
   * only pauses and resumes a reel that exists. The observer fires for the
   * viewport and for `display: none` alike, so widening the window past
   * 60rem — where the CSS removes this figure — pauses the loop through the
   * same path as scrolling away from it. Before the press both calls are
   * no-ops, and the SDK chunk is not fetched for a reader who never asks.
   */
  const watcher = new IntersectionObserver(
    (entries) => {
      if (entries.some((entry) => entry.isIntersecting)) resume();
      else pause();
    },
    { threshold: 0.25 },
  );
  watcher.observe(root);

  /*
   * What the curtain says while it is still down — the wide stage's rule:
   * the reader pressed a button in the middle of a blurred figure, so the
   * button is where the answer has to appear. The caption is written too,
   * for the `aria-live` reader the blur does not reach.
   */
  const opening = (label: string, sentence: string) => {
    startButton.textContent = label;
    narrate(sentence);
  };

  startButton.addEventListener('click', () => void start());

  async function start() {
    if (frames || booting) return;
    booting = true;
    startButton.disabled = true;

    opening('Fetching the SDK…', 'Fetching the SDK…');
    try {
      const [reel, runModule] = await Promise.all([
        import('../../lib/demo/mobile-reel'),
        import('../../lib/demo/run'),
      ]);
      opening('Running the conversation…', 'Running the conversation at full speed…');
      const run = await runModule.startDemoRun({
        a: names.a,
        b: names.b,
        /* The console's defaults. There are no switches here to disagree
           with, and a loop that ran a different protocol than the wide
           page would be two demos wearing one name. */
        protocol: { postQuantum: 'required', braid: 'disabled' },
      });
      await run.activate('a');
      await run.activate('b');
      for (const line of reel.MOBILE_SCRIPT) await run.send(line.from, line.text);
      /* The recording is all this loop keeps. The run — relay, devices,
         stores — is torn down before the first frame plays; copied first,
         because `stop()` owns the trace's future and this list is ours. */
      const events = [...run.trace.events];
      await run.stop();
      frames = reel.buildMobileReel(events, names);
      dwells = reel.MOBILE_DWELL_MS;
      prekeyFetchMs = reel.PREKEY_FETCH_MS;
      /* The reel is only now something the figure has, which is what lifts
         the curtain — held back until the opening has finished, so an
         opening that threw leaves the reader the button that starts one
         instead of a lifted curtain over a figure with nothing playing. */
      curtain.hidden = true;
      step();
    } catch (error) {
      fail(
        `The demo could not start: ${error instanceof Error ? error.message : String(error)}`,
      );
      /* The press failed, so the button owes the reader both halves of the
         answer: that it failed — the caption's sentence is behind the blur —
         and that pressing again asks again. */
      startButton.textContent = 'Could not start — try again';
      startButton.disabled = false;
      booting = false;
    }
  }

  /* `index` always names the next frame to show, so pausing between frames
     and resuming shows the one that was due rather than replaying the one
     already on screen — a replayed `sent` frame would grow a second bubble. */
  function step() {
    if (!frames || !dwells || frames.length === 0) return;
    const frame = frames[index]!;
    index = (index + 1) % frames.length;
    show(frame);
    timer = window.setTimeout(step, dwells[frame.kind]);
  }

  function pause() {
    if (timer !== null) {
      window.clearTimeout(timer);
      timer = null;
    }
  }

  function resume() {
    if (timer === null) step();
  }

  function sizeLabel(bytes: number | undefined): string {
    return bytes === undefined ? 'sealed' : humanBytes(bytes);
  }

  /* A sentence lands on a screen. `pending` is the sender's dim copy — the
     message as typed, not yet committed to the wire; the seal's landing
     solidifies it. The scroll keeps the newest bubble in view: the screen
     has the wide phone's fixed height, so the conversation scrolls where a
     phone's does. */
  function speak(side: MobileSide, voice: 'self' | 'peer', text: string, pending = false) {
    const bubble = document.createElement('p');
    bubble.className = 'demo-mobile-bubble';
    bubble.dataset.voice = voice;
    if (pending) bubble.dataset.pending = 'true';
    bubble.textContent = text;
    bubbles[side].append(bubble);
    bubbles[side].scrollTop = bubbles[side].scrollHeight;
    return bubble;
  }

  /* The store's bar and count together — the wide `fillKeys`: the width is
     the count against the run's most, and the only arithmetic is the one
     that turns two counts into a length. */
  function fillKeys(side: MobileSide, count: number) {
    mostKeys[side] = Math.max(mostKeys[side], count);
    const scale = mostKeys[side];
    keyBars[side].style.width = scale > 0 ? `${(count / scale) * 100}%` : '0%';
    keyCounts[side].textContent = String(count);
  }

  /* Where a box's center sits in the figure's own coordinates — every
     traveler here is placed against `root`, so a rect measured mid-scroll
     still lands where the eye sees the box. */
  const centerAt = (box: DOMRect, home: DOMRect) =>
    `translate(${box.left + box.width / 2 - home.left}px, ${
      box.top + box.height / 2 - home.top
    }px) translate(-50%, -50%)`;

  /* A box's center point in the same coordinates, for the routes: the
     travelers are absolute at the figure's origin and `offset-anchor`
     defaults to the element's center, so a path point puts the middle of
     the traveler on the wire. */
  const centerOf = (box: Element, home: DOMRect) => {
    const rect = box.getBoundingClientRect();
    return {
      x: Math.round(rect.left + rect.width / 2 - home.left),
      y: Math.round(rect.top + rect.height / 2 - home.top),
    };
  };

  /*
   * The route between a device and the rack, the wide scene's `wirePath`
   * turned upright: across to the drawn conduit, along it, and across to
   * the destination — three right-angled legs rather than a diagonal,
   * because the wire is the one edge in the figure that is not a trust
   * boundary and material moves on it, not across the gap. Every endpoint
   * is a live rect measured in the figure's frame, so the route survives
   * any width.
   */
  function wireRoute(from: Element, to: Element, side: MobileSide): string {
    const home = root.getBoundingClientRect();
    const a = centerOf(from, home);
    const b = centerOf(to, home);
    /* Only the wire's x is taken, and a collapsed unregistered wire keeps
       its column's x — `scaleY(0)` folds height, not the center line. */
    const w = centerOf(links[side], home).x;
    return `path("M ${a.x} ${a.y} L ${w} ${a.y} L ${w} ${b.y} L ${b.x} ${b.y}")`;
  }

  /* Light the one wire a frame moves material over, and put the other out —
     `scene-view.ts`'s `setLinkTraffic`: the wire carries traffic for exactly
     the frame it serves, and the next frame's write ends it. `flow` drives
     the direction the stylesheet's sweep runs in. */
  function setLinkTraffic(side: MobileSide | null, flow?: 'to-signal-relay' | 'to-device') {
    for (const s of ['a', 'b'] as const) {
      links[s].dataset.active = String(s === side);
      if (s === side && flow !== undefined) links[s].dataset.flow = flow;
      else delete links[s].dataset.flow;
    }
  }

  /*
   * The crossing, on the network's own drawn edge: the route is written
   * while the envelope rests at its start, the forced read commits that
   * placement, and the release is a single write of the distance — the
   * wide `rideWire`. Under reduced motion the traveler is simply not
   * drawn: it exists only to be watched moving, and the route trace and
   * the bubble carry the whole fact. (The slab is in the bay for one short
   * frame only, so it does not carry the fact alone.)
   */
  function fly(fromBox: HTMLElement, toBox: HTMLElement, side: MobileSide, dwell: number) {
    if (reducedMotion.matches) return;
    settleReface();
    envelope.hidden = false;
    envelope.dataset.crossing = 'true';
    envelope.style.transitionDuration = '0s';
    envelope.style.removeProperty('offset-distance');
    /* Zeroed for the ride — `offset` composes on top of `transform`, so a
       resting translate left in place would carry the whole path with it. */
    envelope.style.transform = 'none';
    envelope.style.setProperty('offset-path', wireRoute(fromBox, toBox, side));
    void envelope.offsetWidth;
    envelope.style.transitionDuration = `${Math.min(FLIGHT_CAP_MS, dwell * FLIGHT_SHARE)}ms`;
    envelope.style.setProperty('offset-distance', '100%');
  }

  function land() {
    envelope.hidden = true;
    envelope.dataset.crossing = 'false';
    envelope.style.removeProperty('offset-path');
    envelope.style.removeProperty('offset-distance');
  }

  /* The envelope at rest on a device — where the sealing and the opening
     happen — placed by the same measured transform the message keys aim
     at, quiet because no boundary is being served. The offset properties
     come off first: a route left over from the delivery would compose with
     the placement and carry it down the wire again. */
  function placeEnvelope(at: HTMLElement) {
    const home = root.getBoundingClientRect();
    settleReface();
    envelope.hidden = false;
    envelope.dataset.crossing = 'false';
    envelope.style.transitionDuration = '0s';
    envelope.style.removeProperty('offset-path');
    envelope.style.removeProperty('offset-distance');
    envelope.style.transform = centerAt(at.getBoundingClientRect(), home);
  }

  /*
   * The tile's two faces differ in size as well as dress, so the swap is
   * measured — the shared freeze-and-release (`box-morph.ts`) on size
   * alone: freeze the outgoing box, swap the faces, and let the box
   * travel to the incoming one. The open tile visibly contracts into the
   * chip the relay sees, and the chip grows back into the tile at the
   * unseal; the center-anchored placement holds it in place while it
   * resizes, and `overflow: hidden` clips the face that is leaving.
   * Inline, because width and height are auto in every resting state —
   * `settleReface` hands the box back to the stylesheet, and the flight
   * and placement writers call it first so a swap cut short can never
   * leave a frozen size on a traveler.
   */
  function reface(swap: () => void) {
    const before = envelope.getBoundingClientRect();
    swap();
    if (reducedMotion.matches || envelope.hidden) return;
    const after = envelope.getBoundingClientRect();
    if (Math.abs(before.width - after.width) < 1 && Math.abs(before.height - after.height) < 1) {
      refaceSettled();
      return;
    }
    envelope.style.transitionProperty = 'width, height';
    envelope.style.transitionDuration = '0s';
    freezeAndRelease(
      envelope,
      { width: before.width, height: before.height },
      { width: after.width, height: after.height },
      () => envelope.style.setProperty('transition-duration', 'var(--oe-duration-slow, 400ms)'),
    );
    refacing = true;
  }

  function settleReface() {
    releaseBox(envelope);
    envelope.style.removeProperty('transition-property');
    envelope.style.transitionDuration = '0s';
  }

  /* The swap settles: the box goes back to the stylesheet's sizing, and
     whatever the swap owed comes due. A collapse or expansion pays its
     continuation; the open face of an unseal starts the reveal's beat —
     the sentence stands readable on the tile, and only then does the tile
     fold into the bubble it becomes. Shared between the transition's end
     and `reface`'s no-delta path, because the unified tile's payload holds
     one min-height: a sentence short enough to fit it swaps faces without
     changing the box, and neither debt may wait on a transition that never
     ran. */
  function refaceSettled() {
    refacing = false;
    settleReface();
    const done = refaceDone;
    refaceDone = null;
    if (done) {
      done();
      return;
    }
    if (envelope.dataset.sealed === 'false' && envelope.dataset.crossing !== 'true' && openedSentence) {
      revealTimer = window.setTimeout(morphToBubble, REVEAL_HOLD_MS);
    }
  }

  /*
   * The morph between the tile and a chat bubble, both directions — the
   * shared freeze-and-release `reface` rides, with the position along for
   * the ride: all three box properties cross to `to` on the slow token.
   * `data-morph` marks the envelope mid-shape so the transition's end
   * knows a morph from a face swap.
   */
  function morphBox(from: DOMRect, to: DOMRect) {
    const home = root.getBoundingClientRect();
    envelope.style.transitionProperty = 'transform, width, height';
    envelope.style.transitionDuration = '0s';
    freezeAndRelease(
      envelope,
      { transform: centerAt(from, home), width: from.width, height: from.height },
      { transform: centerAt(to, home), width: to.width, height: to.height },
      () => envelope.style.setProperty('transition-duration', 'var(--oe-duration-slow, 400ms)'),
    );
  }

  /* The decrypted envelope becomes the message: the bubble is born
     invisible to hold its place in the flow, the tile shrinks onto its
     box, and the finish trades one for the other. */
  function morphToBubble() {
    revealTimer = null;
    if (!openedSentence) return;
    const bubble = speak(openedSentence.side, 'peer', openedSentence.text);
    openedSentence = null;
    bubble.dataset.morphing = 'true';
    morphingBubble = bubble;
    const from = envelope.getBoundingClientRect();
    envelope.dataset.morph = 'to-bubble';
    morphBox(from, bubble.getBoundingClientRect());
  }

  function finishMorph() {
    const was = envelope.dataset.morph;
    delete envelope.dataset.morph;
    settleReface();
    if (morphingBubble) {
      delete morphingBubble.dataset.morphing;
      morphingBubble = null;
    }
    if (was === 'to-bubble') {
      envelope.hidden = true;
      return;
    }
    /* The tile is whole, so the sealing it stood in for can start. */
    const seal = pendingSeal;
    pendingSeal = null;
    if (seal) flyMessageKeys(seal.side, true, seal.dwell);
  }

  envelope.addEventListener('transitionend', (event) => {
    /* The tile's own landings only. `transitionend` bubbles, and the
       keyholes on the face run transitions of their own — the defect the
       wide scene paid for once already. */
    if (event.target !== envelope) return;
    if (envelope.dataset.morph) {
      if (endsMorph(event)) finishMorph();
      return;
    }
    if (!refacing) return;
    if (event.propertyName !== 'width' && event.propertyName !== 'height') return;
    refaceSettled();
  });

  /* Both locks and the seal at once — the reduced-motion arm and the
     belt-and-braces a resumed loop needs: a crossing frame can assert the
     sealed state without replaying the flight that produced it. The rail
     stands through both faces, the wide tile's rule, so there is nothing
     to fold — the barrels' angle is the whole difference. */
  /* The packet's face on each frame of the trip: its size, its addressee
     and the locks. Asserted rather than animated, so a loop resumed
     mid-message still travels sealed. */
  function addressPacket(frame: { to: MobileSide; bytes?: number }) {
    envelopeSize.textContent = sizeLabel(frame.bytes);
    envelopeTo.textContent = names[frame.to];
    setKeyholes(true);
  }

  function setKeyholes(locked: boolean) {
    for (const kind of KINDS) {
      keyholes[kind].dataset.locked = String(locked);
      /* Asserting the state interrupts any running turn, and a cancelled
         transition fires no `transitionend` to put the worked light out. */
      delete keyholes[kind].dataset.turning;
    }
    envelope.dataset.sealed = String(locked);
  }

  /* The sealing and the opening: one message key per family flies its
     feeder wheel → its keyhole, and the landing — not the launch — turns
     the lock, so the state changes when the eye sees the key arrive. The
     post-quantum key trails by a fraction of the flight, the wide scene's
     stagger. */
  function flyMessageKeys(side: MobileSide, locked: boolean, dwell: number) {
    const home = root.getBoundingClientRect();
    const flight = Math.min(MESSAGE_KEY_CAP_MS, dwell * FLIGHT_SHARE);
    for (const kind of KINDS) {
      const key = messageKeys[kind];
      const departure = feeders[side][kind].getBoundingClientRect();
      const arrival = keyholes[kind].getBoundingClientRect();
      key.hidden = false;
      delete key.dataset.flying;
      key.dataset.landLocked = String(locked);
      key.style.transitionDuration = '0s';
      key.style.transitionDelay = '0s';
      key.style.transform = centerAt(departure, home);
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          key.dataset.flying = 'true';
          key.style.transitionDuration = `${flight}ms`;
          key.style.transitionDelay = kind === 'pq' ? `${Math.round(flight * 0.35)}ms` : '0s';
          key.style.transform = centerAt(arrival, home);
        }),
      );
    }
  }

  function parkMessageKeys() {
    for (const kind of KINDS) {
      messageKeys[kind].hidden = true;
      delete messageKeys[kind].dataset.flying;
    }
  }

  /* A key lands: its keyhole takes the turn it carried, and the key dies —
     a message key never exists off a device. The faces do not swap here:
     the landing starts the barrel turning, and the swap belongs to the
     turn's completion, so the locking is watched whole. */
  for (const kind of KINDS) {
    const key = messageKeys[kind];
    key.addEventListener('transitionend', (event) => {
      if (event.propertyName !== 'transform' || key.dataset.flying !== 'true') return;
      keyholes[kind].dataset.locked = key.dataset.landLocked ?? 'false';
      keyholes[kind].dataset.turning = 'true';
      key.hidden = true;
      delete key.dataset.flying;
    });
  }

  /* The last barrel settles, and the tile changes state — both directions.
     Sealed: the payload contracts into the size chip that travels, and the
     sender's dim bubble commits. Opened: the chip grows back into the open
     tile, whose settle above births the bubble. The `getAnimations` guard
     is what makes "last": the keys land staggered, so the first barrel
     finishes while the second still turns. A seal asserted without motion
     (`setKeyholes` on a resumed loop) never comes this way — the belt and
     braces stay the frame's own. */
  for (const kind of KINDS) {
    const turn = keyholes[kind].querySelector<SVGGElement>('.demo-keyhole-turn');
    turn?.addEventListener('transitionend', (event) => {
      if (event.propertyName !== 'transform') return;
      /* This barrel stopped: its worked light goes out with the motion,
         whatever the pair's siblings are still doing below. */
      delete keyholes[kind].dataset.turning;
      if (KINDS.some((k) => !messageKeys[k].hidden)) return;
      if (
        KINDS.some((k) =>
          (keyholes[k].querySelector('.demo-keyhole-turn')?.getAnimations().length ?? 0) > 0,
        )
      )
        return;
      const locked = KINDS.every((k) => keyholes[k].dataset.locked === 'true');
      const open = KINDS.every((k) => keyholes[k].dataset.locked === 'false');
      if (locked && envelope.dataset.sealed === 'false') {
        reface(() => {
          envelope.dataset.sealed = 'true';
        });
        if (sealingBubble) {
          delete sealingBubble.dataset.pending;
          sealingBubble = null;
        }
      } else if (open && envelope.dataset.sealed === 'true') {
        reface(() => {
          envelope.dataset.sealed = 'false';
        });
      }
    });
  }

  /* The spent prekey: the agreement consumes one of the responder's
     published keys, so an outlined key leaves the shelf's own glyph for the
     initiator's chain wheel — publish's stock, being drawn down — routed
     along the initiator's wire, because the fetch came over it. The fetch
     is one request and its answer, so the key flies at the network's speed
     (`PREKEY_FETCH_MS`, the wide scene's figure) and not at reading pace.
     The shelf and the wire keep its route for the frame, so the reader can
     still see where it came from. The shelf does not glow busy and the wire
     does not light: either one, held for the frame, draws a fetch that
     takes the whole frame. Under reduced motion no key flies, so the train
     is deriving from the start of the frame, as in the wide scene. */
  function spendPrekey(spend: { from: MobileSide; to: MobileSide }) {
    traceRoute(links[spend.to]);
    traceRoute(bundles[spend.from]);
    if (reducedMotion.matches) {
      trains[spend.to].dataset.deriving = 'true';
      return;
    }
    spentKey.hidden = false;
    spentKey.style.transitionDuration = '0s';
    spentKey.style.removeProperty('offset-distance');
    spentKey.style.transform = 'none';
    spentKey.style.setProperty(
      'offset-path',
      wireRoute(bundleGlyphs[spend.from], wheels[spend.to], spend.to),
    );
    void spentKey.offsetWidth;
    spentKey.dataset.landSide = spend.to;
    spentKey.dataset.flying = 'true';
    spentKey.style.transitionDuration = `${prekeyFetchMs}ms`;
    spentKey.style.setProperty('offset-distance', '100%');
  }

  /* Landing is where the prekey does its work — the wide scene's absorb:
     the key vanishes into the wheel it was flown to and the train lights
     as deriving. A key that stood on the wheel for the rest of the dwell
     read as delivered and then lost, not used. The side comes off the key
     itself, the message keys' `landLocked` idiom, because the landing
     outlives the call that launched it. */
  spentKey.addEventListener('transitionend', (event) => {
    if (event.propertyName !== 'offset-distance' || spentKey.dataset.flying !== 'true') return;
    const side = spentKey.dataset.landSide;
    parkSpentKey();
    if (side === 'a' || side === 'b') trains[side].dataset.deriving = 'true';
  });

  function parkSpentKey() {
    spentKey.hidden = true;
    delete spentKey.dataset.flying;
    delete spentKey.dataset.landSide;
    spentKey.style.removeProperty('offset-path');
    spentKey.style.removeProperty('offset-distance');
  }

  /* A bay is lit exactly while it holds a row — the wide mailbox's rule —
     and the `empty` placeholder shows only in a bare bay. */
  function updateHolding(side: MobileSide) {
    slabs[side].dataset.holding = String(
      slabs[side].querySelector('.demo-mobile-slab') !== null,
    );
  }

  /*
   * The route a fast trip took, kept on the parts it went through — the
   * wide `traceRoute`. The trip frames are held at the speed of delivery,
   * so the envelope is at each stop for a moment only. The trace stays on
   * the sender's wire, the recipient's bay, and the recipient's wire from
   * the frame that reached each one to the end of `relayed`, so the reader
   * can see that the envelope went through the relay. The prekey fetch is
   * traced the same way, for its frame. `show` clears the trace.
   */
  const routed = [links.a, links.b, slabs.a, slabs.b, bundles.a, bundles.b];

  function traceRoute(part: HTMLElement) {
    part.dataset.route = 'true';
  }

  /* The publish burst: the outlined public halves leave the device's key
     row for the shelf's own glyph, up the device's wire, staggered so
     three keys read as a stream. One route serves the whole burst — the
     endpoints do not move between launches. Under reduced motion they are
     not drawn — the chip and its count carry the whole fact. */
  function flyKeys(side: MobileSide, dwell: number) {
    if (reducedMotion.matches) return;
    const route = wireRoute(keyAnchors[side], bundleGlyphs[side], side);
    const flight = Math.min(FLIGHT_CAP_MS, dwell * FLIGHT_SHARE);
    for (const key of flyers) {
      key.hidden = false;
      delete key.dataset.flying;
      key.style.transitionDuration = '0s';
      key.style.transitionDelay = '0s';
      key.style.removeProperty('offset-distance');
      key.style.transform = 'none';
      key.style.setProperty('offset-path', route);
    }
    void root.offsetWidth;
    flyers.forEach((key, position) => {
      key.dataset.flying = 'true';
      key.style.transitionDuration = `${flight}ms`;
      /* Fractions of the flight rather than fixed milliseconds, the
         wide burst's rule: the stagger keeps its shape at any dwell. */
      key.style.transitionDelay = `${Math.round(position * 0.12 * flight)}ms`;
      key.style.setProperty('offset-distance', '100%');
    });
  }

  function parkKeys() {
    for (const key of flyers) {
      key.hidden = true;
      delete key.dataset.flying;
      key.style.removeProperty('offset-path');
      key.style.removeProperty('offset-distance');
    }
  }

  /* One tooth per real protocol moment, and only ever forward —
     `scene-view.ts`'s `turnRatchet`: the angle is a running total, never a
     position on a dial, and the parity-keyed pulse is the click. The
     deriving glow rides the frame and is cleared with the next one. */
  function turnChain(side: MobileSide) {
    const taken = (turnCount[side] += 1);
    wheels[side].dataset.pulse = String(taken % 2);
    wheels[side].dataset.turns = String(taken);
    wheelTurns[side].style.transform = `rotate(${taken * DEGREES_PER_KEY}deg)`;
    trains[side].dataset.deriving = 'true';
    /* The head's figure is the same total the rotation is derived from —
       the wide head's sentence, singular case included. */
    ratchetCounts[side].textContent =
      taken === 1 ? '1 message key derived' : `${taken} message keys derived`;
  }

  /* A family wheel's click — `clickFeeder`'s rule: it advances only when
     its ratchet really stepped, and a disengaged wheel never turns. The
     running total lives on the wheel itself, where the chain keeps its. */
  function clickFeeder(side: MobileSide, kind: LockKind) {
    const wheel = feeders[side][kind];
    if (wheel.dataset.engaged === 'false') return;
    const taken = Number(wheel.dataset.turns ?? '0') + 1;
    wheel.dataset.turns = String(taken);
    wheel.dataset.pulse = String(taken % 2);
    feederTurns[side][kind].style.transform = `rotate(${taken * DEGREES_PER_KEY}deg)`;
  }

  /* The one moment the angle may decrease, and it must not be animated —
     `rewindRatchet`'s recipe: suppress the transition for the frame that
     carries the change, with a forced layout read between the writes so
     the browser treats them as separate frames. */
  function rewindTrain(side: MobileSide) {
    turnCount[side] = 0;
    ratchetCounts[side].textContent = '0 message keys derived';
    const stations: [SVGElement, SVGElement][] = [
      [wheels[side], wheelTurns[side]],
      [feeders[side].ec, feederTurns[side].ec],
      [feeders[side].pq, feederTurns[side].pq],
    ];
    for (const [wheel, turn] of stations) {
      turn.dataset.rewind = 'true';
      turn.style.removeProperty('transform');
      delete wheel.dataset.pulse;
      delete wheel.dataset.turns;
      void wheel.getBoundingClientRect();
      delete turn.dataset.rewind;
    }
  }

  function show(frame: MobileFrame) {
    narrate(frame.caption);
    /* No sentence outlives its frame unspoken or dim: the payouts above
       ride transitions, and a tab the browser has clamped can lose one.
       Idempotent when
       the transitions did their work. */
    if (revealTimer !== null) {
      window.clearTimeout(revealTimer);
      revealTimer = null;
    }
    refaceDone = null;
    pendingSeal = null;
    /* A FLIP cut short settles under its next owner — the flight and
       placement writers clear the frozen box — so only the flag drops
       here; zeroing the duration now would cancel a flight in the air. */
    refacing = false;
    if (openedSentence) {
      speak(openedSentence.side, 'peer', openedSentence.text);
      openedSentence = null;
    }
    if (morphingBubble) {
      /* A fold cut short: its bubble takes over whole, and the tile it was
         replacing leaves — the message was already spoken into it. */
      delete morphingBubble.dataset.morphing;
      morphingBubble = null;
      envelope.hidden = true;
    }
    delete envelope.dataset.morph;
    if (sealingBubble) {
      delete sealingBubble.dataset.pending;
      sealingBubble = null;
    }
    /* Transient lights last exactly one frame: the busy store, the busy
       shelf, the deriving train, the publish burst and the spent key are
       cleared before the next frame draws, the way `scene-view.ts` clears
       them with their cues. */
    for (const side of ['a', 'b'] as const) {
      delete keysRows[side].dataset.busy;
      delete trains[side].dataset.deriving;
      delete bundles[side].dataset.busy;
    }
    parkKeys();
    parkSpentKey();
    /* The wires rest with the other transient lights: a frame that moves
       material over one relights it below, for exactly its dwell. */
    setLinkTraffic(null);
    /* The trip's frames add to one route, and the frame after the trip
       keeps it. Every other frame starts with none. */
    if (frame.kind !== 'stored' && frame.kind !== 'deliver' && frame.kind !== 'relayed') {
      for (const part of routed) delete part.dataset.route;
    }
    switch (frame.kind) {
      case 'reset':
        for (const side of ['a', 'b'] as const) {
          bubbles[side].replaceChildren();
          for (const slab of slabs[side].querySelectorAll('.demo-mobile-slab')) slab.remove();
          updateHolding(side);
          bundles[side].hidden = true;
          states[side].textContent = 'offline';
          states[side].dataset.online = 'false';
          for (const metric of ['keygen', 'encrypt', 'decrypt'] as const)
            readings[side][metric].textContent = '—';
          accounts[side].dataset.registered = 'false';
          links[side].dataset.connected = 'false';
          mostKeys[side] = 0;
          fillKeys(side, 0);
          delete feeders[side].pq.dataset.engaged;
          rewindTrain(side);
        }
        lastSealedBy = null;
        lastOpenedFrom = null;
        parkMessageKeys();
        setKeyholes(false);
        envelopeText.textContent = '';
        envelopeSize.textContent = '';
        envelopeTo.textContent = '—';
        delete envelope.dataset.packet;
        land();
        break;
      case 'register':
        /* The word and the dot are one fact written twice — the text for
           the reader, the attribute for the stylesheet's color — so they
           change in the same statement or the dot lies. */
        states[frame.side].textContent = 'online';
        states[frame.side].dataset.online = 'true';
        accounts[frame.side].dataset.registered = 'true';
        /* The connection is what registration opens: the conduit grows up
           the gap from the device's edge as the relay accepts it. */
        links[frame.side].dataset.connected = 'true';
        break;
      case 'keygen':
        keysRows[frame.side].dataset.busy = 'true';
        if (frame.keys !== undefined) fillKeys(frame.side, frame.keys);
        /* The cost alone — the wide reading's sentence names the batch
           too, but here the key-store row above already counts it, and
           the long form overruns a half-width pane. */
        if (frame.ms !== undefined)
          readings[frame.side].keygen.textContent = ms(frame.ms);
        break;
      case 'publish':
        bundles[frame.side].hidden = false;
        /* Lit while its shelf is being stocked — the wide shelf's busy
           light, on for exactly the publish frame. */
        bundles[frame.side].dataset.busy = 'true';
        if (frame.keys !== undefined)
          bundleCounts[frame.side].textContent = String(frame.keys);
        setLinkTraffic(frame.side, 'to-signal-relay');
        flyKeys(frame.side, dwells?.publish ?? 0);
        break;
      case 'session':
        for (const side of ['a', 'b'] as const) {
          /* The wide scene's gearing, verbatim: a double-ratchet session
             takes the post-quantum wheel out of gear rather than off the
             drawing — the difference between the two ratchets is exactly
             one wheel, and the drawing shows which. */
          if (frame.ratchet === 'double') feeders[side].pq.dataset.engaged = 'false';
          else delete feeders[side].pq.dataset.engaged;
        }
        if (frame.spend) {
          const { from, publicKeys } = frame.spend;
          if (publicKeys !== undefined) bundleCounts[from].textContent = String(publicKeys);
          spendPrekey(frame.spend);
        }
        break;
      case 'sent': {
        /* The bubble first, dim: the message as typed, on its own screen —
           then the envelope tells what sending it takes. The seal's landing
           solidifies it; under reduced motion there is no seal to wait on,
           so it lands committed. */
        const bubble = speak(frame.side, 'self', frame.text, !reducedMotion.matches);
        sealingBubble = reducedMotion.matches ? null : bubble;
        turnChain(frame.side);
        /* Latest, not a running sum — the console's rule: each message
           prices one seal, and the reading answers "what does this cost". */
        if (frame.encryptMs !== undefined)
          readings[frame.side].encrypt.textContent = ms(frame.encryptMs);
        /* The family wheels advance only when the conversation changed
           direction — the wide `stepped`. This script alternates, so every
           send steps both families; the guard is the honesty, not an
           optimization. */
        if (lastSealedBy !== frame.side) {
          clickFeeder(frame.side, 'ec');
          clickFeeder(frame.side, 'pq');
        }
        lastSealedBy = frame.side;
        /* The sealing, on the sender's own screen: the typed message
           becomes the envelope — the tile sets off from the bubble's own
           box and grows into its resting form — then the message keys fly
           and the landings lock it, and it wears the sealed size until it
           is opened. The keys wait for the morph's finish: a key aimed
           mid-morph lands on a keyhole that has not stopped moving. Under
           reduced motion the envelope is simply not drawn, this figure's
           standing rule. */
        if (!reducedMotion.matches) {
          /* The open face shows the sentence itself — the wide envelope's
             plaintext, on this tile — until the landings seal it. The
             addressing rides from this moment: `to` is the peer the relay
             will file it under, and `from` is the standing lock. */
          envelopeText.textContent = frame.text;
          envelopeSize.textContent = sizeLabel(frame.bytes);
          envelopeTo.textContent = names[frame.side === 'a' ? 'b' : 'a'];
          setKeyholes(false);
          delete envelope.dataset.packet;
          placeEnvelope(envelopeRests[frame.side]);
          const rest = envelope.getBoundingClientRect();
          envelope.dataset.morph = 'from-bubble';
          pendingSeal = { side: frame.side, dwell: dwells?.sent ?? 0 };
          morphBox(bubble.getBoundingClientRect(), rest);
        }
        break;
      }
      case 'depart':
        addressPacket(frame);
        /* The sealed tile contracts into the packet the wire carries —
           the addressing and the rail fold away, the byte count is the
           whole face — while the reader reads what leaves. The contraction
           is here and not in the trip, because the trip is too short to
           hold it. `reface` makes the swap with no motion for a reader who
           asked for less, for a hidden tile, and for a tile that is already
           the packet. Nothing waits on it: the trip starts on the next
           frame. */
        reface(() => {
          envelope.dataset.packet = 'true';
        });
        break;
      case 'cross':
        addressPacket(frame);
        envelope.dataset.packet = 'true';
        setLinkTraffic(frame.from, 'to-signal-relay');
        traceRoute(links[frame.from]);
        /* Into the addressee's bay — the wide rack's rule: a message
           waiting over the sender's own mailbox would draw the relay
           handing it back. */
        fly(envelopeRests[frame.from], slabs[frame.to], frame.from, dwells?.cross ?? 0);
        break;
      case 'stored': {
        land();
        const slab = document.createElement('span');
        slab.className = 'demo-mobile-slab';
        slab.textContent = sizeLabel(frame.bytes);
        slabs[frame.to].append(slab);
        updateHolding(frame.to);
        traceRoute(slabs[frame.to]);
        break;
      }
      case 'deliver': {
        addressPacket(frame);
        /* Asserted like the seal: what leaves the mailbox is the packet
           the wire brought it. */
        envelope.dataset.packet = 'true';
        setLinkTraffic(frame.to, 'to-device');
        traceRoute(links[frame.to]);
        fly(slabs[frame.to], envelopeRests[frame.to], frame.to, dwells?.deliver ?? 0);
        /* The relay hands rows over in the order it took them — and hands
           them *over*: the oldest slab leaves with its owner, because the
           envelope in flight IS the row, moving. A bare bay says so. */
        slabs[frame.to].querySelector('.demo-mobile-slab')?.remove();
        updateHolding(frame.to);
        break;
      }
      /* `relayed` has no case: nothing moves. The packet is on the
         recipient's device, the wire is dark, and the route and the relay's
         line stay for the reader. This frame is what the trip's frames are
         read in. */
      case 'opened': {
        turnChain(frame.side);
        if (frame.decryptMs !== undefined)
          readings[frame.side].decrypt.textContent = ms(frame.decryptMs);
        const sender: MobileSide = frame.side === 'a' ? 'b' : 'a';
        if (lastOpenedFrom !== sender) {
          clickFeeder(frame.side, 'ec');
          clickFeeder(frame.side, 'pq');
        }
        lastOpenedFrom = sender;
        /* The opening: the envelope is still on the device from the fetch;
           the packet grows back into the whole tile, the receiver's own
           keys fly to it and take the locks back off. The bubble is what
           the opening produces, so the sentence waits for the unseal — the
           barrels turn back, the payload opens on the words, the sentence
           stands for the reveal's beat, and the tile folds into the bubble
           it becomes. The keys wait for the expansion's settle: a keyhole
           measured mid-growth aims a key at a place the rail has already
           left. Under reduced motion none of that is drawn, and the bubble
           is the whole frame. */
        if (reducedMotion.matches) {
          speak(frame.side, 'peer', frame.text);
        } else {
          openedSentence = { side: frame.side, text: frame.text };
          envelopeText.textContent = frame.text;
          envelope.dataset.crossing = 'false';
          /* The delivery's route hands the position back to a measured
             rest before anything is aimed or morphs — a box riding an
             offset path cannot fold into a bubble. */
          placeEnvelope(envelopeRests[frame.side]);
          if (envelope.dataset.packet === 'true') {
            refaceDone = () => flyMessageKeys(frame.side, false, dwells?.opened ?? 0);
            reface(() => {
              delete envelope.dataset.packet;
            });
          } else {
            flyMessageKeys(frame.side, false, dwells?.opened ?? 0);
          }
        }
        break;
      }
    }
  }

  /* The wide console's gate, in the wide console's place — before the
     button comes live, not inside the press: an insecure origin has no
     `crypto.subtle`, the run would fail at its first encrypt, and the
     button — where the reader is looking — carries the answer. The curtain
     stays down over the figure, exactly as it does with no scripts. */
  if (!window.isSecureContext) {
    startButton.textContent = 'Demo needs HTTPS';
    fail(
      'This page is not a secure context, so the browser withholds WebCrypto. Open it over HTTPS to watch the conversation run.',
    );
    return;
  }

  /* The figure is startable from here: the reader who can press the button
     is the reader the shipped `disabled` was withholding it from. */
  startButton.disabled = false;
}

export function mountDemoMobile(doc: Document = document): void {
  for (const root of doc.querySelectorAll<HTMLElement>('[data-demo-mobile]')) {
    upgrade(root);
  }
}
