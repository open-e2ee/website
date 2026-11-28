/*
 * The narrow reel is a second reading of the same run, on a screen that the
 * wide scene does not fit on. It keeps its own dwell table, `MOBILE_DWELL_MS`,
 * so it needs its own guard on the frames that stand for the network.
 *
 * The frames come from `buildMobileReel` and not from the table alone, so a
 * frame added inside the delivery is counted where the reel plays it.
 */

import assert from 'node:assert/strict';
import test from 'node:test';
import { MOBILE_DWELL_MS, buildMobileReel } from '../src/lib/demo/mobile-reel.ts';

const NAMES = { a: 'Alice', b: 'Bob' };

/** One message, in the shape that `trace.ts` records it. */
const message = (from, to, text, atMs) => [
  {
    step: 'encrypted',
    actor: from,
    from,
    to,
    atMs,
    measures: { ciphertextBytes: 3174, encryptMs: 1.2 },
    detail: { text },
  },
  { step: 'in-transit', actor: 'signal-relay', from, to, atMs: atMs + 1 },
  {
    step: 'stored-at-signal-relay',
    actor: 'signal-relay',
    from,
    to,
    atMs: atMs + 2,
    measures: { ciphertextBytes: 3174 },
  },
  { step: 'delivered', actor: 'signal-relay', from, to, atMs: atMs + 3 },
  {
    step: 'opened',
    actor: to,
    from,
    to,
    atMs: atMs + 4,
    measures: { decryptMs: 1.4 },
    detail: { decrypted: { content: text } },
  },
];

const RECORDING = [
  {
    step: 'session-established',
    actor: 'a',
    from: 'a',
    to: 'b',
    atMs: 0,
    detail: { selection: { usedTripleRatchet: true } },
  },
  ...message('a', 'b', 'Did the results come back?', 10),
  ...message('b', 'a', 'Just now. All clear.', 20),
];

/*
 * Each delivery, as the reel plays it: every frame from the one that takes the
 * envelope off the sender's phone (`cross`) to the one that puts it on the
 * recipient's phone (`deliver`), both included.
 */
function deliveries(frames) {
  const spans = [];
  let start = null;
  frames.forEach((frame, index) => {
    if (frame.kind === 'cross') start = index;
    if (frame.kind === 'deliver' && start !== null) {
      spans.push(frames.slice(start, index + 1));
      start = null;
    }
  });
  return spans;
}

test('the reel’s delivery shows no wait that the product does not have', () => {
  /* The envelope's trip from one phone to the other stands for the network: up
     the sender's wire, into the recipient's mailbox, and down the recipient's
     wire. A reader takes the time it is drawn for as the speed of delivery,
     so the trip stays below the measured end-to-end time of a hosted
     one-to-one message to a connected peer. The ceiling is the same typed
     figure as the wide demo's in `demo-playback.test.mjs`, and it is not read
     from the table, so a slower table cannot pass by moving the ceiling with
     it. The frames where the reader reads (the sealing before the trip, and
     the relay's line after it) are not part of the trip. */
  const CEILING_MS = 110;

  const spans = deliveries(buildMobileReel(RECORDING, NAMES));
  assert.equal(spans.length, 2, 'the recording sends two messages, so the reel has two deliveries');
  for (const span of spans) {
    const total = span.reduce((sum, frame) => sum + MOBILE_DWELL_MS[frame.kind], 0);
    assert.ok(
      total <= CEILING_MS,
      `the reel draws one delivery for ${total} ms, above the ${CEILING_MS} ms ceiling: ` +
        span.map((frame) => `${frame.kind} ${MOBILE_DWELL_MS[frame.kind]} ms`).join(', '),
    );
  }
});

test('the reel holds each caption long enough to read, and says what the relay does', () => {
  /* A fast trip must not become a fast caption. Consecutive frames with the
     same caption are one line on the screen, so the line's time is the sum of
     their dwells. The floor is `measure-reduced-motion.mjs`'s: well below every
     reading dwell, and far above a frame held at the speed of delivery. */
  const READING_FLOOR_MS = 1000;

  const frames = buildMobileReel(RECORDING, NAMES);
  const lines = [];
  for (const frame of frames) {
    const last = lines.at(-1);
    if (last && last.caption === frame.caption) last.ms += MOBILE_DWELL_MS[frame.kind];
    else lines.push({ caption: frame.caption, ms: MOBILE_DWELL_MS[frame.kind] });
  }
  for (const line of lines) {
    assert.ok(
      line.ms >= READING_FLOOR_MS,
      `"${line.caption}" is on screen for ${line.ms} ms, below the ${READING_FLOOR_MS} ms floor`,
    );
  }

  /* The trip is too fast to explain itself, so the line on screen while the
     envelope passes through the relay says what the relay does with it. */
  for (const span of deliveries(frames)) {
    for (const frame of span) {
      assert.match(
        frame.caption,
        /\brelay\b/,
        `the ${frame.kind} frame of a delivery says "${frame.caption}", which does not name the relay`,
      );
    }
  }
});
