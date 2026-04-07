import type { Point, Segment } from './types';

export const MIN_SEGMENTS = 1;
export const MAX_SEGMENTS = 10;

export function clamp(value: number, min: number, max: number): number {
	return Math.max(min, Math.min(max, value));
}

export function buildLayout(segmentCount: number, canvasWidth: number): Segment[] {
	const bodyCount = clamp(segmentCount, MIN_SEGMENTS, MAX_SEGMENTS);
	const baseRadius = clamp(Math.floor(canvasWidth / (bodyCount * 3.1)), 24, 54);
	const spacing = Math.floor(baseRadius * 1.68);
	const totalWidth = spacing * (bodyCount + 1);
	const rightX = Math.floor((canvasWidth + totalWidth) / 2) - baseRadius;
	// y is set so there's room above for antennas (radius + 37px) plus 16px top padding
	const y = baseRadius + 53;

	const segments: Segment[] = [];
	for (let i = 0; i < bodyCount + 1; i += 1) {
		segments.push({
			x: rightX - i * spacing,
			y,
			radius: baseRadius
		});
	}

	return segments;
}

/**
 * Returns the minimum canvas height needed to display the caterpillar with
 * the given segment count and canvas width, including all decorations.
 */
export function computeCanvasHeight(segmentCount: number, canvasWidth: number): number {
	const bodyCount = clamp(segmentCount, MIN_SEGMENTS, MAX_SEGMENTS);
	const baseRadius = clamp(Math.floor(canvasWidth / (bodyCount * 3.1)), 24, 54);
	const y = baseRadius + 53;
	// feet extend up to (radius + 16) below center; add 20px bottom padding
	return y + baseRadius + 36;
}

export function randomPositionInCircle(seg: Segment, padding = 10): Point {
	const safeRadius = Math.max(seg.radius - padding, 6);
	const angle = Math.random() * Math.PI * 2;
	const r = Math.sqrt(Math.random()) * safeRadius;
	return {
		x: seg.x + Math.cos(angle) * r,
		y: seg.y + Math.sin(angle) * r
	};
}

export function feetPositions(segments: Segment[], count: number): Point[] {
	const body = segments.slice(1);
	if (!body.length || count <= 0) return [];

	const points: Point[] = [];
	for (let i = 0; i < count; i += 1) {
		const seg = body[i % body.length];
		const jitter = (Math.random() - 0.5) * seg.radius * 0.7;
		points.push({
			x: seg.x + jitter,
			y: seg.y + seg.radius + 12 + (i % 2 === 0 ? 0 : 4)
		});
	}
	return points;
}

export function antennaPositions(head: Segment, count: number): Point[] {
	if (count <= 0) return [];
	const points: Point[] = [];
	for (let i = 0; i < count; i += 1) {
		const offset = (i % 2 === 0 ? -1 : 1) * (12 + Math.floor(i / 2) * 8);
		points.push({
			x: head.x + offset,
			y: head.y - head.radius - 4 - Math.floor(i / 2) * 3
		});
	}
	return points;
}

export function randomPositionsOnBody(segments: Segment[], count: number, padding = 10): Point[] {
	const body = segments.slice(1);
	if (!body.length || count <= 0) return [];

	const points: Point[] = [];
	for (let i = 0; i < count; i += 1) {
		const seg = body[i % body.length];
		points.push(randomPositionInCircle(seg, padding));
	}
	return points;
}
