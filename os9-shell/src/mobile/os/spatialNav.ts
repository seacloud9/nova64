// Arrow-key / D-pad focus movement for TVs and gamepads: jumps to the nearest
// [data-nav] element in the pressed direction.

const DIRECTIONS: Record<string, [number, number]> = {
  ArrowRight: [1, 0],
  ArrowLeft: [-1, 0],
  ArrowDown: [0, 1],
  ArrowUp: [0, -1],
};

export interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** Index of the best box to move to, or -1. Off-axis distance counts double. */
export function nearestInDirection(from: Box, boxes: Box[], [dx, dy]: [number, number]): number {
  const cx = from.left + from.width / 2;
  const cy = from.top + from.height / 2;
  let best = -1;
  let bestScore = Infinity;
  boxes.forEach((box, i) => {
    const x = box.left + box.width / 2 - cx;
    const y = box.top + box.height / 2 - cy;
    const along = x * dx + y * dy;
    if (along < 4) return;
    const score = along + 2 * Math.abs(x * dy + y * dx);
    if (score < bestScore) {
      bestScore = score;
      best = i;
    }
  });
  return best;
}

export function handleSpatialNav(e: KeyboardEvent, root: ParentNode): void {
  const direction = DIRECTIONS[e.key];
  if (!direction || e.target instanceof HTMLInputElement) return;
  const items = Array.from(root.querySelectorAll<HTMLElement>('[data-nav]'));
  const current = items.find((el) => el === document.activeElement);
  const others = items.filter((el) => el !== current);
  const next = current
    ? others[nearestInDirection(current.getBoundingClientRect(), others.map((el) => el.getBoundingClientRect()), direction)]
    : items[0];
  if (!next) return;
  e.preventDefault();
  next.focus();
  next.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}
