export interface AlignableRect {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

export type GuideOrientation = "vertical" | "horizontal";

export interface AlignmentGuide {
  orientation: GuideOrientation;

  position: number;

  spanStart: number;
  spanEnd: number;
}

export interface AlignmentResult {

  x: number;

  y: number;
  guides: AlignmentGuide[];
}

export const ALIGNMENT_THRESHOLD_PX = 6;

function edgesOf(rect: AlignableRect) {
  const centerX = rect.x + rect.width / 2;
  const centerY = rect.y + rect.height / 2;
  return {
    left: rect.x,
    right: rect.x + rect.width,
    centerX,
    top: rect.y,
    bottom: rect.y + rect.height,
    centerY,
  };
}

export function computeAlignment(
  draggedWidth: number,
  draggedHeight: number,
  candidateX: number,
  candidateY: number,
  others: AlignableRect[],
  threshold: number
): AlignmentResult {
  "worklet";

  const draggedLeft = candidateX;
  const draggedRight = candidateX + draggedWidth;
  const draggedCenterX = candidateX + draggedWidth / 2;
  const draggedTop = candidateY;
  const draggedBottom = candidateY + draggedHeight;
  const draggedCenterY = candidateY + draggedHeight / 2;

  let bestVerticalDelta = Infinity;
  let bestVertical: { snappedX: number; guide: AlignmentGuide } | null = null;
  let bestHorizontalDelta = Infinity;
  let bestHorizontal: { snappedY: number; guide: AlignmentGuide } | null = null;

  for (const other of others) {
    const o = edgesOf(other);

    const verticalPairs: [number, number, number][] = [
      [draggedLeft, o.left, draggedLeft - o.left],
      [draggedLeft, o.centerX, draggedLeft - o.centerX],
      [draggedLeft, o.right, draggedLeft - o.right],
      [draggedCenterX, o.left, draggedCenterX - o.left],
      [draggedCenterX, o.centerX, draggedCenterX - o.centerX],
      [draggedCenterX, o.right, draggedCenterX - o.right],
      [draggedRight, o.left, draggedRight - o.left],
      [draggedRight, o.centerX, draggedRight - o.centerX],
      [draggedRight, o.right, draggedRight - o.right],
    ];

    for (const [draggedEdge, otherEdge, delta] of verticalPairs) {
      const absDelta = Math.abs(delta);
      if (absDelta <= threshold && absDelta < bestVerticalDelta) {
        bestVerticalDelta = absDelta;
        const snappedX = candidateX - delta;
        const spanTop = Math.min(draggedTop, o.top);
        const spanBottom = Math.max(draggedBottom, o.bottom);
        bestVertical = {
          snappedX,
          guide: {
            orientation: "vertical",
            position: otherEdge,
            spanStart: spanTop,
            spanEnd: spanBottom,
          },
        };
      }
    }

    const horizontalPairs: [number, number, number][] = [
      [draggedTop, o.top, draggedTop - o.top],
      [draggedTop, o.centerY, draggedTop - o.centerY],
      [draggedTop, o.bottom, draggedTop - o.bottom],
      [draggedCenterY, o.top, draggedCenterY - o.top],
      [draggedCenterY, o.centerY, draggedCenterY - o.centerY],
      [draggedCenterY, o.bottom, draggedCenterY - o.bottom],
      [draggedBottom, o.top, draggedBottom - o.top],
      [draggedBottom, o.centerY, draggedBottom - o.centerY],
      [draggedBottom, o.bottom, draggedBottom - o.bottom],
    ];

    for (const [draggedEdge, otherEdge, delta] of horizontalPairs) {
      const absDelta = Math.abs(delta);
      if (absDelta <= threshold && absDelta < bestHorizontalDelta) {
        bestHorizontalDelta = absDelta;
        const snappedY = candidateY - delta;
        const spanLeft = Math.min(draggedLeft, o.left);
        const spanRight = Math.max(draggedRight, o.right);
        bestHorizontal = {
          snappedY,
          guide: {
            orientation: "horizontal",
            position: otherEdge,
            spanStart: spanLeft,
            spanEnd: spanRight,
          },
        };
      }
    }
  }

  const guides: AlignmentGuide[] = [];
  let resultX = candidateX;
  let resultY = candidateY;

  if (bestVertical) {
    resultX = bestVertical.snappedX;
    guides.push(bestVertical.guide);
  }
  if (bestHorizontal) {
    resultY = bestHorizontal.snappedY;
    guides.push(bestHorizontal.guide);
  }

  return { x: resultX, y: resultY, guides };
}

export function guidesEqual(a: AlignmentGuide[], b: AlignmentGuide[]): boolean {
  "worklet";
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (
      a[i].orientation !== b[i].orientation ||
      a[i].position !== b[i].position ||
      a[i].spanStart !== b[i].spanStart ||
      a[i].spanEnd !== b[i].spanEnd
    ) {
      return false;
    }
  }
  return true;
}
