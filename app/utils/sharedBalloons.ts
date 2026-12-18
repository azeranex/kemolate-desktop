/**
 * Several lines in one balloon — desktop.
 *
 * A balloon that holds two or three separate utterances (a shout, then a
 * mutter; three sentences of one accusation set as staggered groups of columns)
 * is read as that many blocks, each with its own narrow room round its own
 * Japanese columns. Those rooms touch or overlap — `rooms.ts` declines to give
 * two blocks one balloon, so what they get is clear paper, measured block by
 * block — and English, wider than the columns it replaces, ran across into its
 * neighbour: "MOMENTARE PLOTTING", "TAKE QUIET." (2026-10-23, a real page). Each
 * also filled its own room, so one voice came out at 14, 17 and 14 px.
 *
 * A letterer shares the balloon out instead, and this does it two ways:
 *
 * - **A balloon measured whole** (`room.shared`, from `sharedRooms` in
 *   `ocr/rooms.ts`): one room inside the fill for all its lines, shared out in
 *   the order they read, each getting its share of the words (with a floor, so
 *   "Quiet." is not a sliver) and a gap between. **Which way it is shared out
 *   follows the lines themselves** — bands down the balloon where they are
 *   stacked, columns across it where they sit side by side, the first rightmost
 *   on a page read right to left. Bands were the only answer until 2026-11-26,
 *   and on two Japanese columns they laid each English line across both of
 *   them; see `bandsFor`.
 * - **Otherwise**, rooms that overlap: each line kept in its own room — measured
 *   round its own original, inside the balloon where the original sat — and cut
 *   back from the others where they overlapped (`trimmed`). Bands of the
 *   rectangle round separate rooms were tried first and covered a jagged
 *   balloon's points and notches: words ran onto the speed lines and off a
 *   slanted edge, and "Why...!?" was jammed into the balloon's tip (2026-10-23).
 *
 * **Derived, never stored.** A band is not a frame anybody dragged (`letter`),
 * so it is worked out from the rooms each time they change and read through
 * `letterBoxOf` — the board, the fit, the panel and export all see the same one,
 * and a frame somebody does drag on a block wins over its band. Nothing in the
 * cleaning path reads it, as nothing there reads `letterBoxOf`.
 *
 * **One size for the balloon.** Each band is fitted to itself first, and then
 * every line in the group is set at the smallest of those (`useLetteringFit`,
 * `groupOf`): one voice in one balloon is one size, where filling each band gave
 * "Why...!?" 32 px over "What on earth have I done!?" at 23 (2026-10-23).
 *
 * Only translated dialogue and captions with a room and no frame of their own:
 * a block still showing its reading is set where it was read, and a sound effect
 * is drawn where it is drawn.
 */
import type { Block, PageBox } from '~/composables/useComic'

/** Rooms overlapping by under this share of the smaller one are neighbours, not one balloon. */
const OVERLAP = 0.04

/** The gap between two bands, as a share of the shared area's height. */
const GAP = 0.04

/**
 * The inset for a balloon measured whole (`room.shared`, `sharedRooms` in
 * `ocr/rooms.ts`): its room is already the largest rectangle inside the fill,
 * held off the outline, so it needs only a hair.
 */
const SHARED_INSET = 0.02

/** The least share of the shared area a band gets, however short its line. */
const FLOOR = 0.2

const area = (box: PageBox) => box.w * box.h

function overlap (a: PageBox, b: PageBox): number {
  const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)
  const h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y)

  return w > 0 && h > 0 ? w * h : 0
}

/**
 * Whether a block shares its balloon out: translated dialogue or caption, shown,
 * with a room. A line with a frame of its own (`letter`) still counts — it keeps
 * its share, and only its band is not handed out (see `bandsFor`).
 */
const sharing = (block: Block) =>
  !block.hidden && Boolean(block.room) && Boolean(block.translation.trim())
  && (block.type === 'bubble' || block.type === 'caption')

/**
 * A band, and which group of lines shares its balloon — the first member's id.
 * `framed`: the line has a frame of its own, so the band is not handed out — it
 * is kept for the group, whose lines are set at one size (see `bandsFor`).
 */
export type Band = PageBox & { group: string, framed?: true }

/**
 * Rooms overlapping, each kept where it is and cut back from the other along the
 * narrower overlap — the middle of it, less a hair either side. Each line stays
 * in the room measured round its own original, which sits inside the balloon
 * where the original did; only the strip they both claimed is shared out.
 */
function trimmed (rooms: PageBox[]): PageBox[] {
  const out = rooms.map((room) => ({ ...room }))

  for (let a = 0; a < out.length; a++) {
    for (let b = a + 1; b < out.length; b++) {
      const one = out[a]!
      const other = out[b]!
      const across = Math.min(one.x + one.w, other.x + other.w) - Math.max(one.x, other.x)
      const down = Math.min(one.y + one.h, other.y + other.h) - Math.max(one.y, other.y)

      if (across <= 0 || down <= 0) continue

      if (across <= down) {
        const cut = Math.max(one.x, other.x) + across / 2
        const [left, right] = one.x + one.w / 2 <= other.x + other.w / 2 ? [one, other] : [other, one]
        const hair = across * GAP

        left.w = cut - hair - left.x
        right.w = right.x + right.w - (cut + hair)
        right.x = cut + hair
      } else {
        const cut = Math.max(one.y, other.y) + down / 2
        const [upper, lower] = one.y + one.h / 2 <= other.y + other.h / 2 ? [one, other] : [other, one]
        const hair = down * GAP

        upper.h = cut - hair - upper.y
        lower.h = lower.y + lower.h - (cut + hair)
        lower.y = cut + hair
      }
    }
  }

  return out
}

/**
 * The frames of a page's lines that share a balloon, by block id — pure.
 * Blocks whose rooms overlap are grouped (transitively). A group whose balloon
 * was measured whole (`room.shared`) is shared out as bands or as columns of
 * that room — see below for which — in the order the blocks are listed, which
 * is the reading order; any other group keeps each line in its own room, cut
 * back from the others where they overlapped (`trimmed`) — a rectangle round
 * separate rooms covers a jagged balloon's points and notches, and words set
 * there ran onto the art (2026-10-23).
 *
 * `direction` is the chapter's, and is read only to decide which end of a
 * balloon the first column goes at.
 */
export function bandsFor (blocks: readonly Block[], direction: 'ltr' | 'rtl' = 'rtl'): Map<string, Band> {
  const taking = blocks.filter(sharing)
  const group = taking.map((_, index) => index)
  const root = (index: number): number => (group[index] === index ? index : (group[index] = root(group[index]!)))

  for (let a = 0; a < taking.length; a++) {
    for (let b = a + 1; b < taking.length; b++) {
      const one = taking[a]!.room!
      const other = taking[b]!.room!

      if (overlap(one, other) > Math.min(area(one), area(other)) * OVERLAP) group[root(b)] = root(a)
    }
  }

  const groups = new Map<number, Block[]>()

  taking.forEach((block, index) => {
    const at = root(index)

    groups.set(at, [...(groups.get(at) ?? []), block])
  })

  const bands = new Map<string, Band>()

  for (const members of groups.values()) {
    if (members.length < 2) continue

    if (!members.every((block) => block.room!.shared)) {
      trimmed(members.map((block) => block.room!)).forEach((room, index) => {
        bands.set(members[index]!.id, { ...room, group: members[0]!.id })
      })

      continue
    }

    const outerLeft = Math.min(...members.map((block) => block.room!.x))
    const outerTop = Math.min(...members.map((block) => block.room!.y))
    const outerRight = Math.max(...members.map((block) => block.room!.x + block.room!.w))
    const outerBottom = Math.max(...members.map((block) => block.room!.y + block.room!.h))
    const inset = SHARED_INSET
    const inX = (outerRight - outerLeft) * inset
    const inY = (outerBottom - outerTop) * inset
    const [left, top, right, bottom] = [outerLeft + inX, outerTop + inY, outerRight - inX, outerBottom - inY]

    /*
     * Which way the balloon is shared out: the way its lines are already laid
     * out in it.
     *
     * Stacked bands were the only answer, and on a vertical balloon they are
     * the wrong one. Two Japanese columns side by side — one utterance each,
     * read right to left — came back as two horizontal strips across both of
     * them, so each English line sat over the other's column and neither was
     * where its original was (2026-11-26, page 37 of the test chapter). The
     * shared room is one rectangle whichever way its lines run; nothing in it
     * says which, so the blocks do.
     *
     * Measured from the boxes they were *read* from, not their rooms: a group
     * measured whole shares one room, so every member's room is the same
     * rectangle and tells us nothing. Each spread is taken against the room's
     * own extent on that axis, which is what makes the two comparable — x is a
     * share of the page's width and y of its height. Level on both (one block
     * drawn over another, or boxes that carry no layout) falls to bands, as
     * before.
     */
    const centres = members.map((block) => ({ x: block.x + block.w / 2, y: block.y + block.h / 2 }))
    const spread = (of: (centre: { x: number, y: number }) => number, over: number) =>
      over > 0 ? (Math.max(...centres.map(of)) - Math.min(...centres.map(of))) / over : 0
    const sideBySide = spread((centre) => centre.x, right - left) > spread((centre) => centre.y, bottom - top)

    const along = sideBySide ? right - left : bottom - top
    const gaps = along * GAP * (members.length - 1)
    const words = members.map((block) => Math.max(1, [...block.translation.trim()].length))
    const total = words.reduce((sum, one) => sum + one, 0)
    // Each share: its words', raised to the floor, the rest scaled to fit.
    const raw = words.map((one) => Math.max(FLOOR, one / total))
    const scale = 1 / raw.reduce((sum, one) => sum + one, 0)

    /*
     * Laid out in the order they read: down the balloon for bands, and across
     * it for columns — the first line rightmost where the page reads right to
     * left, as the original's columns were. `useAlign.columns`, the same thing
     * by hand, mirrors the same way; a share still follows its own member,
     * only the place it is put is reversed.
     */
    const order = [...members.keys()]

    if (sideBySide && direction === 'rtl') order.reverse()

    let at = sideBySide ? left : top

    for (const index of order) {
      const block = members[index]!
      const size = (along - gaps) * raw[index]! * scale

      bands.set(block.id, sideBySide
        ? { x: at, y: top, w: size, h: bottom - top, group: members[0]!.id }
        : { x: left, y: at, w: right - left, h: size, group: members[0]!.id })

      at += size + along * GAP
    }
  }

  /*
   * A line somebody framed by hand stays in its balloon's group: it keeps its
   * share, so the lines beside it keep theirs, and it is set at the group's one
   * size — only its band is not handed out (`bandOf`), since it is set in its
   * frame. It used to leave the group (2026-12-18): the line left beside it
   * became a group of one and fell back to the whole shared room, and the moved
   * line was fitted alone, 33 px among lines of 23 — moving a line changed sizes.
   */
  for (const block of taking) {
    const band = bands.get(block.id)

    if (block.letter && band) bands.set(block.id, { ...band, framed: true })
  }

  return bands
}

/*
 * The bands of every page, read by `letterBoxOf` with no page to hand. Kept by
 * block id, and a version that moves whenever they change, read with them so a
 * render or a fit that asked is asked again.
 */
const current = new Map<string, Band>()
const version = ref(0)

/** A block's band, if it shares a balloon — see the header. */
export function bandOf (block: Pick<Block, 'id'>): PageBox | undefined {
  // Read, so whatever asks depends on the bands.
  const _seen = version.value
  const band = current.get(block.id)

  if (band?.framed) return undefined

  // The box alone: a band is handed on as a frame, and a frame carries nothing else.
  return band && { x: band.x, y: band.y, w: band.w, h: band.h }
}

/** Which group of lines a block shares its balloon with, if any — see "One size for the balloon". */
export function groupOf (block: Pick<Block, 'id'>): string | undefined {
  const _seen = version.value

  return current.get(block.id)?.group
}

/** Lay out one page's bands, taking down the ones it no longer has. */
export function layBands (blocks: readonly Block[], direction: 'ltr' | 'rtl' = 'rtl'): void {
  const next = bandsFor(blocks, direction)
  let moved = false

  for (const block of blocks) {
    const was = current.get(block.id)
    const now = next.get(block.id)

    if (now && (!was || was.x !== now.x || was.y !== now.y || was.w !== now.w || was.h !== now.h || was.group !== now.group || was.framed !== now.framed)) {
      current.set(block.id, now)
      moved = true
    } else if (!now && was) {
      current.delete(block.id)
      moved = true
    }
  }

  if (moved) version.value++
}
