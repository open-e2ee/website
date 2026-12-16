/*
 * Static structure, captions, and metric definitions for DemoScene.astro.
 * Kept alongside DemoScene.astro so the scene template stays focused on DOM
 * layout and scoped styles.
 */

/* Which column is which, in travel order. Written once so the markup below
   cannot disagree with itself, and so the relay is structurally in the middle
   rather than placed there by a column count. */
export const COLUMNS = ['a', 'signal-relay', 'b'] as const;

export const LABELS = { a: 'Device A', b: 'Device B' } as const;

/*
 * The readings under each device.
 *
 * Every one is a device-side operation the SDK actually measured, recorded
 * against the device that did the work — `run.ts` puts each measurement on its
 * own actor, and `DemoConsole.astro` routes by that actor rather than by which
 * column it would look tidy under. There is no network in any of them and none
 * is simulated: this relay runs in the reader's tab.
 */
export const DEVICE_METRICS: readonly {
  key: string;
  label: string;
  tip: string;
  sub?: boolean;
}[] = [
  /* First, because it happens first and because it is the largest number on the
     panel by three orders of magnitude — the opening of the run is nearly all
     key generation.

     Two rows and not one: the ML-KEM work is the post-quantum work, and a claim
     about being quantum-safe is worth the line that prices it. It is a part of
     the row above it, not an addition to it — `sub` draws it indented under its
     parent so the panel says so too — and it is captioned by what it protects
     against rather than by the algorithm's name, which most readers would have
     to look up.

     Every row is real cryptographic work this device did on its own processor —
     the cost a developer pays on their users' hardware. The publish and
     round-trip figures the recording also carries are deliberately absent:
     each is a span through a relay that runs in this tab, and a simulated
     network's timings price nothing a developer can use. Encryption and
     decryption qualify only because `run.ts` brackets them at the device's own
     edge — sealing ends where the envelope is handed to transport, opening
     starts where it arrives — so neither span contains the relay. The tips say
     the same brackets in prose, and the decryption tip carries the one-interval
     rule: a device's first opening is also its share of the key agreement, so
     that one span prints on both rows — marked on this one — until a later
     arrival gives decryption a figure of its own. */
  {
    key: 'keygen',
    label: 'key generation',
    tip: 'One-time setup. This device generates its identity and the batches of single-use keys it publishes, before any message exists.',
  },
  {
    key: 'kyber',
    label: 'post-quantum share',
    sub: true,
    tip: 'The ML-KEM part of the row above. It is already counted in key generation, not added to it.',
  },
  {
    key: 'establish',
    label: 'key agreement',
    tip: 'Agreeing the first shared secrets with the other device, classical and post-quantum together.',
  },
  {
    key: 'encrypt',
    label: 'encryption',
    tip: 'Sealing one message on this device, measured up to the hand-off to the relay.',
  },
  {
    key: 'decrypt',
    label: 'decryption',
    tip: 'Opening one arrived envelope, from arrival to plaintext. The first opening also performs this device’s share of the key agreement, so both rows show that one span until a later arrival.',
  },
];

/* The two devices, in column order, for the shelves the relay keeps one of per
   device. Written once so a shelf cannot exist for a device the scene does not
   draw. */
export const SIDES = ['a', 'b'] as const;

/*
 * What the relay keeps for one account, in the order a message meets it.
 *
 * The rack is organized by account rather than by kind of thing: a section per
 * device, holding that device's prekeys and that device's mailbox. That is what
 * a relay's storage actually looks like — `fetchPreKeyBundle` is asked for one
 * account's material and spends that account's one-time keys, and a mailbox
 * belongs to the recipient it queues for. Organized the other way, by kind, the
 * relay read as a pool with a pile of prekeys and a box of messages, and the
 * two facts the drawing exists to show — publishing fills *your own* section,
 * sending to a peer spends the *peer's* — had no shape to land on.
 *
 * The section headings ship as the neutral column names and are replaced at
 * mount with the names the session gave the two devices, by the same code that
 * names the phones. A name typed here would be a second opinion about what a
 * device is called.
 */
export const SLOTS = [
  { slot: 'bundles', label: 'public prekeys', empty: 'nothing published' },
  { slot: 'mailbox', label: 'mailbox', empty: 'empty' },
] as const;

/*
 * The two keyholes on the message, and why there are two rather than three.
 *
 * "Triple ratchet" counts ratchets — the symmetric chain, the DH ratchet and
 * the ML-KEM one. What locks a message is downstream of that: the message key
 * is derived from *two* families of agreement, the classical elliptic-curve
 * one and the post-quantum one, so the honest drawing is a lock with two
 * keyholes. Three would draw the machinery; two draws what holds the door.
 *
 * Captioned by what each protects against rather than by algorithm name, for
 * the readings' reason: most readers would have to look "Kyber" up.
 */
export const LOCKS = [
  { lock: 'ec', label: 'classical' },
  { lock: 'pq', label: 'post-quantum' },
] as const;

/*
 * The ratchet train: three wheels, because "triple ratchet" counts ratchets
 * and the drawing should let a reader count them too. The chain wheel in the
 * middle is the one that makes message keys — it turns once per key derived
 * and carries the count. The two flanking wheels are the agreement families
 * that feed it, captioned with the same two words the envelope's keyholes
 * wear, so a key rising off the classical wheel and landing in the classical
 * keyhole needs no label of its own: its provenance is the legend.
 *
 * The family captions are read from `LOCKS` rather than retyped — one source
 * for the two words that tie a wheel to its keyhole.
 *
 * Each wheel carries a one-sentence tooltip, because the captions name the
 * ratchets without saying what any of them does, and the place a reader
 * wonders that is the wheel itself. One sentence and not a paragraph: the
 * hover is a gloss on the drawing, and the drawing stays the argument.
 */
export const GEARS = [
  {
    kind: 'ec',
    caption: LOCKS[0].label,
    tip: 'Fresh elliptic-curve agreements fold new secrets into the session as the devices trade messages.',
  },
  {
    kind: 'chain',
    caption: 'chain',
    tip: 'Hashes the running secret forward one notch per message. Each notch yields exactly one message key, and the hash does not reverse.',
  },
  {
    kind: 'pq',
    caption: LOCKS[1].label,
    /* "unreadable to" and not "sealed against": sealed sender is a real
     * feature of this SDK and one of the toggles beside this one, so the loose
     * sense of the word would name a different guarantee than the one this tip
     * describes. `tests/site-content.test.mjs` sweeps the visible page for it. */
    tip: 'Layers ML-KEM agreements into the same session, so recorded ciphertext stays unreadable to a future quantum computer.',
  },
] as const;
