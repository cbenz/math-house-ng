<script lang="ts">
	import { Stage, Layer, Circle, Ellipse, Line, Group, Rect, Text } from 'svelte-konva';
	import { onMount } from 'svelte';
	import { SvelteMap } from 'svelte/reactivity';
	import Trash from '@lucide/svelte/icons/trash';
	import {
		MAX_SEGMENTS,
		MIN_SEGMENTS,
		antennaPositions,
		buildLayout,
		clamp,
		computeCanvasHeight,
		feetPositions,
		randomPositionInCircle,
		randomPositionsOnBody
	} from '$lib/games/chenille/layout';
	import { Button, buttonVariants } from '$lib/components/ui/button/index.js';
	import * as Dialog from '$lib/components/ui/dialog/index.js';
	import type { ChenilleCounts, ElementType, Point } from '$lib/games/chenille/types';
	import {
		playAntennaBoing,
		playBlob,
		playBodySlideDown,
		playBodySlideUp,
		playHeadLaugh,
		playMarbleRoll,
		speakElement,
		speakElementThenCount,
		speakNumber,
		speakNumberThenCount,
		speakText,
		speakTextWithInteractionFallback
	} from '$lib/games/chenille/sounds';

	const PALETTE = [
		{ id: 'tache', label: 'Tâche', icon: 'spot' },
		{ id: 'oeil', label: 'Œil', icon: 'eye' },
		{ id: 'antenne', label: 'Antenne', icon: 'antenna' },
		{ id: 'pied', label: 'Pied', icon: 'foot' }
	] as const;
	const NUMBER_VALUES = Array.from({ length: 11 }, (_, i) => i);
	const ACTIVITY_TITLE = 'Dessinons une chenille';

	const SPOT_COLORS = ['#ef4444', '#f59e0b', '#0ea5e9', '#8b5cf6', '#ec4899'];
	const EYE_MAX_PUPIL_OFFSET = 3.2;
	const CHENILLE_STORAGE_KEY = 'chenille:state:v1';
	const DEFAULT_COUNTS: ChenilleCounts = {
		tache: 0,
		oeil: 0,
		antenne: 0,
		pied: 0
	};
	const MOUTHS = [
		{ id: 'smile', label: 'Sourire' },
		{ id: 'frown', label: "Sourire à l'envers" },
		{ id: 'tongue', label: 'Tire la langue' }
	] as const;
	const HEAD_COLORS = [
		{ fill: '#8ecf62', stroke: '#48742e', label: 'vert' },
		{ fill: '#facc15', stroke: '#a16207', label: 'jaune' },
		{ fill: '#fb7185', stroke: '#be123c', label: 'rose' },
		{ fill: '#a78bfa', stroke: '#5b21b6', label: 'violet' },
		{ fill: '#60a5fa', stroke: '#1d4ed8', label: 'bleu' },
		{ fill: '#f97316', stroke: '#c2410c', label: 'orange' },
		{ fill: '#34d399', stroke: '#047857', label: 'vert clair' },
		{ fill: '#d4d4d8', stroke: '#52525b', label: 'gris' }
	] as const;

	let stageRef = $state<any>(null);
	let containerEl = $state<HTMLDivElement | null>(null);
	let stageWidth = $state(980);
	let segmentCount = $state(5);
	let stageHeight = $derived(computeCanvasHeight(segmentCount, stageWidth));
	let activeElement = $state<ElementType | null>(null);
	let pendingElement = $state<ElementType | null>(null);
	let pendingNumber = $state<number | null>(null);
	let selectedMouth = $state<(typeof MOUTHS)[number]['id']>('smile');
	let selectedHeadColor = $state<(typeof HEAD_COLORS)[number]>(HEAD_COLORS[0]);
	let counts = $state<ChenilleCounts>({
		tache: 0,
		oeil: 0,
		antenne: 0,
		pied: 0
	});

	let taches = $state<Point[]>([]);
	let yeux = $state<Point[]>([]);
	let antennes = $state<Point[]>([]);
	let pieds = $state<Point[]>([]);
	let eyePupilOffsets = $state<Point[]>([]);
	let mouthDragOffset = $state<Point>({ x: 0, y: 0 });

	let segments = $derived(buildLayout(segmentCount, stageWidth));
	let head = $derived(segments[0]);
	let body = $derived(segments.slice(1));
	let tail = $derived(body[body.length - 1]);
	let bodyByZOrder = $derived([...body].sort((a, b) => a.x - b.x));
	let selectedNumber = $derived.by(() => {
		if (pendingNumber !== null) return pendingNumber;
		if (activeElement) return counts[activeElement];
		if (pendingElement) return counts[pendingElement];
		return null;
	});

	type DraggableCollection = 'taches' | 'yeux' | 'antennes' | 'pieds';
	type DragBounds = {
		left: number;
		right: number;
		top: number;
		bottom: number;
	};
	type RelativePoint = {
		dx: number;
		dy: number;
	};
	type PersistedChenilleStateV1 = {
		version: 1;
		segmentCount: number;
		counts: ChenilleCounts;
		selectedMouth: (typeof MOUTHS)[number]['id'];
		selectedHeadColorFill: string;
		taches: Point[];
		yeux: Point[];
		antennes: Point[];
		pieds: Point[];
		mouthDragOffset: Point;
	};
	type PersistedChenilleStateV2 = {
		version: 2;
		segmentCount: number;
		counts: ChenilleCounts;
		selectedMouth: (typeof MOUTHS)[number]['id'];
		selectedHeadColorFill: string;
		tachesRelative: RelativePoint[];
		yeuxRelative: RelativePoint[];
		eyePupilOffsets: Point[];
		antennesRelative: RelativePoint[];
		piedsRelative: RelativePoint[];
		mouthDragOffset: Point;
	};
	type PersistedChenilleState = PersistedChenilleStateV2;
	type EyeRollAnimation = {
		startTime: number;
		durationMs: number;
		spins: number;
		fromAngle: number;
		toAngle: number;
		fromRadius: number;
		toRadius: number;
	};

	type AntennaCrinkleAnimation = {
		startTime: number;
		durationMs: number;
		phaseOffset: number;
	};

	const activeEyeRolls = new SvelteMap<number, EyeRollAnimation>();
	const activeAntennaCrinkles = new SvelteMap<number, AntennaCrinkleAnimation>();
	let eyeRollFrameId: number | null = null;
	let antennaCrinkleFrameId: number | null = null;
	let spotPlacementRunId = 0;
	let spotPlacementTimeoutIds: number[] = [];
	let antennaCrinkleTick = $state(0);
	let hasHydratedFromStorage = $state(false);
	let resetDialogOpen = $state(false);
	const SPOT_PLACEMENT_DELAY_MS = 200;

	function randomPupilOffset(): Point {
		const angle = Math.random() * Math.PI * 2;
		const radius = 1.2 + Math.random() * (EYE_MAX_PUPIL_OFFSET - 1.2);
		return {
			x: Math.cos(angle) * radius,
			y: Math.sin(angle) * radius
		};
	}

	function buildRandomEyeOffsets(count: number): Point[] {
		return Array.from({ length: Math.max(0, count) }, () => randomPupilOffset());
	}

	function ensureEyeOffset(index: number): Point {
		const existing = eyePupilOffsets[index];
		if (existing) return existing;
		const generated = randomPupilOffset();
		eyePupilOffsets[index] = generated;
		return generated;
	}

	function easeOutCubic(t: number): number {
		return 1 - Math.pow(1 - t, 3);
	}

	function stepEyeRollAnimations(now: number): void {
		let hasRunningAnimation = false;

		for (const [index, anim] of activeEyeRolls.entries()) {
			const progress = Math.min(1, (now - anim.startTime) / anim.durationMs);
			const eased = easeOutCubic(progress);
			const angle =
				anim.fromAngle + (anim.toAngle - anim.fromAngle) * eased + Math.PI * 2 * anim.spins * eased;
			const radius = anim.fromRadius + (anim.toRadius - anim.fromRadius) * eased;

			eyePupilOffsets[index] = {
				x: Math.cos(angle) * radius,
				y: Math.sin(angle) * radius
			};

			if (progress >= 1) {
				activeEyeRolls.delete(index);
			} else {
				hasRunningAnimation = true;
			}
		}

		if (hasRunningAnimation) {
			eyeRollFrameId = requestAnimationFrame(stepEyeRollAnimations);
			return;
		}

		eyeRollFrameId = null;
	}

	function animateEyeRoll(index: number): void {
		playMarbleRoll();
		const from = ensureEyeOffset(index);
		const to = randomPupilOffset();
		activeEyeRolls.set(index, {
			startTime: performance.now(),
			durationMs: 420,
			spins: 2 + Math.floor(Math.random() * 2),
			fromAngle: Math.atan2(from.y, from.x),
			toAngle: Math.atan2(to.y, to.x),
			fromRadius: Math.hypot(from.x, from.y),
			toRadius: Math.hypot(to.x, to.y)
		});

		if (eyeRollFrameId === null) {
			eyeRollFrameId = requestAnimationFrame(stepEyeRollAnimations);
		}
	}

	function stepAntennaCrinkles(now: number): void {
		antennaCrinkleTick = now;
		let hasRunningAnimation = false;

		for (const [index, anim] of activeAntennaCrinkles.entries()) {
			const progress = (now - anim.startTime) / anim.durationMs;
			if (progress >= 1) {
				activeAntennaCrinkles.delete(index);
			} else {
				hasRunningAnimation = true;
			}
		}

		if (hasRunningAnimation) {
			antennaCrinkleFrameId = requestAnimationFrame(stepAntennaCrinkles);
			return;
		}

		antennaCrinkleFrameId = null;
	}

	function antennaLinePoints(index: number): number[] {
		const anim = activeAntennaCrinkles.get(index);
		if (!anim) return [0, 18, 0, -16];

		const progress = Math.min(1, (antennaCrinkleTick - anim.startTime) / anim.durationMs);
		const strength = (1 - progress) * 3.4;
		const wave = progress * Math.PI * 6 + anim.phaseOffset;
		const x1 = Math.sin(wave) * strength * 0.5;
		const x2 = Math.sin(wave + 1.1) * strength;
		const x3 = Math.sin(wave + 2.2) * strength * 0.7;
		const tipX = Math.sin(wave + 3) * strength * 0.55;
		const tipY = -16 + Math.cos(wave + 3) * strength * 0.25;

		return [0, 18, x1, 8, x2, 0, x3, -8, tipX, tipY];
	}

	function antennaTipPosition(index: number): Point {
		const anim = activeAntennaCrinkles.get(index);
		if (!anim) return { x: 0, y: -16 };

		const progress = Math.min(1, (antennaCrinkleTick - anim.startTime) / anim.durationMs);
		const strength = (1 - progress) * 3.4;
		const wave = progress * Math.PI * 6 + anim.phaseOffset;

		return {
			x: Math.sin(wave + 3) * strength * 0.55,
			y: -16 + Math.cos(wave + 3) * strength * 0.25
		};
	}

	function animateAntennaCrinkle(index: number): void {
		activeAntennaCrinkles.set(index, {
			startTime: performance.now(),
			durationMs: 360,
			phaseOffset: Math.random() * Math.PI * 2
		});

		playAntennaBoing();

		if (antennaCrinkleFrameId === null) {
			antennaCrinkleFrameId = requestAnimationFrame(stepAntennaCrinkles);
		}
	}

	function randomEyePositionsInHead(
		headSegment: Point & { radius: number },
		count: number
	): Point[] {
		if (count <= 0) return [];
		const points: Point[] = [];
		for (let i = 0; i < count; i += 1) {
			points.push(randomPositionInCircle(headSegment, 16));
		}
		return points;
	}

	function cancelSpotPlacementAnimation(): void {
		spotPlacementRunId += 1;
		for (const timeoutId of spotPlacementTimeoutIds) {
			clearTimeout(timeoutId);
		}
		spotPlacementTimeoutIds = [];
	}

	function animateSpotPlacement(count: number): void {
		if (!segments.length) return;
		cancelSpotPlacementAnimation();

		if (count <= 0) {
			taches = [];
			return;
		}

		const targets = randomPositionsOnBody(segments, count, 14);
		taches = [];
		const runId = spotPlacementRunId;

		targets.forEach((point, index) => {
			const timeoutId = window.setTimeout(() => {
				if (runId !== spotPlacementRunId) return;
				taches = [...taches, point];
				playBlob();
			}, index * SPOT_PLACEMENT_DELAY_MS);
			spotPlacementTimeoutIds.push(timeoutId);
		});
	}

	function refreshPlacements(type?: ElementType, options?: { animateTaches?: boolean }): void {
		if (!segments.length) return;
		if (!type) mouthDragOffset = { x: 0, y: 0 };
		if (!type || type === 'tache') {
			if (type === 'tache' && options?.animateTaches) {
				animateSpotPlacement(counts.tache);
			} else {
				cancelSpotPlacementAnimation();
				taches = randomPositionsOnBody(segments, counts.tache, 14);
			}
		}
		if ((!type || type === 'oeil') && head) {
			yeux = randomEyePositionsInHead(head, counts.oeil);
			eyePupilOffsets = buildRandomEyeOffsets(counts.oeil);
			activeEyeRolls.clear();
			if (eyeRollFrameId !== null) {
				cancelAnimationFrame(eyeRollFrameId);
				eyeRollFrameId = null;
			}
		}
		if (!type || type === 'pied') {
			pieds = feetPositions(segments, counts.pied);
		}
		if ((!type || type === 'antenne') && head) {
			antennes = antennaPositions(head, counts.antenne);
			activeAntennaCrinkles.clear();
			if (antennaCrinkleFrameId !== null) {
				cancelAnimationFrame(antennaCrinkleFrameId);
				antennaCrinkleFrameId = null;
			}
		}
	}

	function clampPointToStage(x: number, y: number, bounds: DragBounds): Point {
		return {
			x: clamp(x, bounds.left, stageWidth - bounds.right),
			y: clamp(y, bounds.top, stageHeight - bounds.bottom)
		};
	}

	function collectionBounds(collection: DraggableCollection): DragBounds {
		if (collection === 'taches') {
			return { left: 8, right: 8, top: 8, bottom: 8 };
		}
		if (collection === 'yeux') {
			return { left: 10, right: 10, top: 10, bottom: 10 };
		}
		if (collection === 'antennes') {
			return { left: 7, right: 7, top: 21, bottom: 18 };
		}
		return { left: 11, right: 11, top: 14, bottom: 6 };
	}

	function clampMouthAnchor(x: number, y: number): Point {
		if (!head) return { x, y };
		const left = head.radius * 0.38;
		const right = head.radius * 0.38;
		const top = head.radius * 0.02;
		const bottom = head.radius * 0.5;
		return clampPointToStage(x, y, { left, right, top, bottom });
	}

	function clampPoints(points: Point[], bounds: DragBounds): Point[] {
		return points.map((point) => clampPointToStage(point.x, point.y, bounds));
	}

	function clampAllDraggablesInPlace(): void {
		taches = clampPoints(taches, collectionBounds('taches'));
		yeux = clampPoints(yeux, collectionBounds('yeux'));
		antennes = clampPoints(antennes, collectionBounds('antennes'));
		pieds = clampPoints(pieds, collectionBounds('pieds'));
		if (head) {
			const mouthAnchor = clampMouthAnchor(head.x + mouthDragOffset.x, head.y + mouthDragOffset.y);
			mouthDragOffset = { x: mouthAnchor.x - head.x, y: mouthAnchor.y - head.y };
		}
	}

	function toPoints(value: unknown): Point[] {
		if (!Array.isArray(value)) return [];
		const points: Point[] = [];
		for (const item of value) {
			if (
				typeof item === 'object' &&
				item !== null &&
				typeof (item as { x?: unknown }).x === 'number' &&
				typeof (item as { y?: unknown }).y === 'number'
			) {
				points.push({ x: (item as { x: number }).x, y: (item as { y: number }).y });
			}
		}
		return points;
	}

	function normalizeEyeOffsets(value: unknown, expectedCount: number): Point[] {
		const parsed = toPoints(value).map((point) => {
			const radius = Math.hypot(point.x, point.y);
			if (radius === 0) return point;
			const safeRadius = clamp(radius, 0, EYE_MAX_PUPIL_OFFSET);
			if (safeRadius === radius) return point;
			const ratio = safeRadius / radius;
			return { x: point.x * ratio, y: point.y * ratio };
		});

		if (parsed.length >= expectedCount) {
			return parsed.slice(0, expectedCount);
		}

		return [...parsed, ...buildRandomEyeOffsets(expectedCount - parsed.length)];
	}

	function toRelativePoints(points: Point[], anchor: Point): RelativePoint[] {
		return points.map((point) => ({ dx: point.x - anchor.x, dy: point.y - anchor.y }));
	}

	function fromRelativePoints(value: unknown, anchor: Point): Point[] {
		if (!Array.isArray(value)) return [];
		const points: Point[] = [];
		for (const item of value) {
			if (
				typeof item === 'object' &&
				item !== null &&
				typeof (item as { dx?: unknown }).dx === 'number' &&
				typeof (item as { dy?: unknown }).dy === 'number'
			) {
				points.push({
					x: anchor.x + (item as { dx: number }).dx,
					y: anchor.y + (item as { dy: number }).dy
				});
			}
		}
		return points;
	}

	function shiftPoints(points: Point[], dx: number, dy: number, bounds: DragBounds): Point[] {
		return clampPoints(
			points.map((point) => ({ x: point.x + dx, y: point.y + dy })),
			bounds
		);
	}

	function realignDraggablesToHead(previousHead: Point | null): void {
		if (!previousHead || !head) return;
		const dx = head.x - previousHead.x;
		const dy = head.y - previousHead.y;
		if (dx === 0 && dy === 0) return;

		taches = shiftPoints(taches, dx, dy, collectionBounds('taches'));
		yeux = shiftPoints(yeux, dx, dy, collectionBounds('yeux'));
		antennes = shiftPoints(antennes, dx, dy, collectionBounds('antennes'));
		pieds = shiftPoints(pieds, dx, dy, collectionBounds('pieds'));
	}

	function loadStateFromStorage(): boolean {
		if (typeof window === 'undefined') return false;
		try {
			const raw = window.localStorage.getItem(CHENILLE_STORAGE_KEY);
			if (!raw) return false;
			const parsed = JSON.parse(raw) as
				| Partial<PersistedChenilleStateV1>
				| Partial<PersistedChenilleStateV2>;
			if (parsed.version !== 1 && parsed.version !== 2) return false;

			segmentCount = clamp(
				typeof parsed.segmentCount === 'number' ? parsed.segmentCount : segmentCount,
				MIN_SEGMENTS,
				MAX_SEGMENTS
			);

			counts = {
				tache: clamp(parsed.counts?.tache ?? DEFAULT_COUNTS.tache, 0, 10),
				oeil: clamp(parsed.counts?.oeil ?? DEFAULT_COUNTS.oeil, 0, 10),
				antenne: clamp(parsed.counts?.antenne ?? DEFAULT_COUNTS.antenne, 0, 10),
				pied: clamp(parsed.counts?.pied ?? DEFAULT_COUNTS.pied, 0, 10)
			};

			const mouthIds = MOUTHS.map((mouth) => mouth.id);
			selectedMouth = mouthIds.includes(parsed.selectedMouth ?? 'smile')
				? (parsed.selectedMouth as (typeof MOUTHS)[number]['id'])
				: 'smile';

			selectedHeadColor =
				HEAD_COLORS.find((color) => color.fill === parsed.selectedHeadColorFill) ?? HEAD_COLORS[0];

			if (parsed.version === 2 && head) {
				taches = fromRelativePoints(
					(parsed as Partial<PersistedChenilleStateV2>).tachesRelative,
					head
				);
				yeux = fromRelativePoints((parsed as Partial<PersistedChenilleStateV2>).yeuxRelative, head);
				antennes = fromRelativePoints(
					(parsed as Partial<PersistedChenilleStateV2>).antennesRelative,
					head
				);
				pieds = fromRelativePoints(
					(parsed as Partial<PersistedChenilleStateV2>).piedsRelative,
					head
				);
				eyePupilOffsets = normalizeEyeOffsets(
					(parsed as Partial<PersistedChenilleStateV2>).eyePupilOffsets,
					yeux.length
				);
			} else {
				taches = toPoints((parsed as Partial<PersistedChenilleStateV1>).taches);
				yeux = toPoints((parsed as Partial<PersistedChenilleStateV1>).yeux);
				antennes = toPoints((parsed as Partial<PersistedChenilleStateV1>).antennes);
				pieds = toPoints((parsed as Partial<PersistedChenilleStateV1>).pieds);
				eyePupilOffsets = buildRandomEyeOffsets(yeux.length);
			}

			const savedOffset = parsed.mouthDragOffset;
			mouthDragOffset =
				typeof savedOffset?.x === 'number' && typeof savedOffset?.y === 'number'
					? { x: savedOffset.x, y: savedOffset.y }
					: { x: 0, y: 0 };

			activeElement = null;
			pendingElement = null;
			pendingNumber = null;
			activeEyeRolls.clear();
			activeAntennaCrinkles.clear();
			clampAllDraggablesInPlace();
			return true;
		} catch (error) {
			console.error('[chenille] Failed to load saved state:', error);
			return false;
		}
	}

	function resetChenille(): void {
		cancelSpotPlacementAnimation();
		segmentCount = 5;
		counts = { ...DEFAULT_COUNTS };
		selectedMouth = 'smile';
		selectedHeadColor = HEAD_COLORS[0];
		activeElement = null;
		pendingElement = null;
		pendingNumber = null;
		taches = [];
		yeux = [];
		antennes = [];
		pieds = [];
		eyePupilOffsets = [];
		mouthDragOffset = { x: 0, y: 0 };
		activeEyeRolls.clear();
		activeAntennaCrinkles.clear();
		if (eyeRollFrameId !== null) {
			cancelAnimationFrame(eyeRollFrameId);
			eyeRollFrameId = null;
		}
		if (antennaCrinkleFrameId !== null) {
			cancelAnimationFrame(antennaCrinkleFrameId);
			antennaCrinkleFrameId = null;
		}
		refreshPlacements();
		if (typeof window !== 'undefined') {
			try {
				window.localStorage.removeItem(CHENILLE_STORAGE_KEY);
			} catch (error) {
				console.error('[chenille] Failed to clear saved state:', error);
			}
		}
	}

	function openResetDialog(): void {
		resetDialogOpen = true;
		speakText('Veux-tu tout effacer ?');
	}

	function speakActivityTitle(): void {
		speakText(ACTIVITY_TITLE);
	}

	function confirmResetChenille(): void {
		resetChenille();
		resetDialogOpen = false;
		speakActivityTitle();
	}

	function moveItem(
		collection: DraggableCollection,
		index: number,
		x: number,
		y: number,
		target?: { position: (point: Point) => void }
	): void {
		const clampedPoint = clampPointToStage(x, y, collectionBounds(collection));
		target?.position(clampedPoint);

		if (collection === 'taches') {
			const current = taches[index];
			if (!current) return;
			taches[index] = clampedPoint;
			return;
		}
		if (collection === 'yeux') {
			const current = yeux[index];
			if (!current) return;
			yeux[index] = clampedPoint;
			return;
		}
		if (collection === 'antennes') {
			const current = antennes[index];
			if (!current) return;
			antennes[index] = clampedPoint;
			return;
		}
		const current = pieds[index];
		if (!current) return;
		pieds[index] = clampedPoint;
	}

	function setCanvasCursor(cursor: 'default' | 'grab' | 'grabbing'): void {
		if (!stageRef?.node) return;
		stageRef.node.container().style.cursor = cursor;
	}

	function setActiveElement(type: ElementType): void {
		activeElement = type;
		if (pendingNumber === null) {
			pendingElement = type;
			speakElement(type);
			return;
		}

		counts[type] = pendingNumber;
		refreshPlacements(type, { animateTaches: type === 'tache' });
		speakElementThenCount(type, pendingNumber);
		pendingElement = null;
		pendingNumber = null;
	}

	function setCount(value: number): void {
		const safe = clamp(value, 0, 10);
		if (pendingElement) {
			counts[pendingElement] = safe;
			refreshPlacements(pendingElement, { animateTaches: pendingElement === 'tache' });
			activeElement = pendingElement;
			speakNumberThenCount(pendingElement, safe);
			pendingElement = null;
			pendingNumber = null;
			return;
		}

		pendingNumber = safe;
		activeElement = null;
		speakNumber(safe);
	}

	function setSegmentCount(next: number): void {
		segmentCount = clamp(next, MIN_SEGMENTS, MAX_SEGMENTS);
		refreshPlacements();
	}

	function addBodySegment(): void {
		if (segmentCount >= MAX_SEGMENTS) return;
		playBodySlideUp();
		setSegmentCount(segmentCount + 1);
	}

	function removeBodySegment(): void {
		if (segmentCount <= MIN_SEGMENTS) return;
		playBodySlideDown();
		setSegmentCount(segmentCount - 1);
	}

	function onHeadClick(): void {
		playHeadLaugh();
	}

	function printChenille(): void {
		if (!stageRef?.node || typeof window === 'undefined') return;
		const dataUrl = stageRef.node.toDataURL({ pixelRatio: 2 });
		const printWindow = window.open('', '_blank', 'noopener,noreferrer');
		if (!printWindow) return;
		printWindow.document.write(
			`<!doctype html><html><head><title>Chenille</title></head><body style="margin:0;display:grid;place-items:center;"><img alt="Chenille" src="${dataUrl}" style="width:100%;max-width:1100px;" /></body></html>`
		);
		printWindow.document.close();
		printWindow.focus();
		printWindow.print();
		printWindow.close();
	}

	$effect(() => {
		if (!hasHydratedFromStorage || typeof window === 'undefined' || !head) return;
		const snapshot: PersistedChenilleState = {
			version: 2,
			segmentCount,
			counts,
			selectedMouth,
			selectedHeadColorFill: selectedHeadColor.fill,
			tachesRelative: toRelativePoints(taches, head),
			yeuxRelative: toRelativePoints(yeux, head),
			eyePupilOffsets,
			antennesRelative: toRelativePoints(antennes, head),
			piedsRelative: toRelativePoints(pieds, head),
			mouthDragOffset
		};
		try {
			window.localStorage.setItem(CHENILLE_STORAGE_KEY, JSON.stringify(snapshot));
		} catch (error) {
			console.error('[chenille] Failed to save state:', error);
		}
	});

	onMount(() => {
		speakTextWithInteractionFallback(ACTIVITY_TITLE);
		if (containerEl) {
			stageWidth = Math.max(320, Math.floor(containerEl.clientWidth || stageWidth));
		}
		const restored = loadStateFromStorage();
		if (!restored) {
			refreshPlacements();
		}
		hasHydratedFromStorage = true;
		if (!containerEl) return;
		const observer = new ResizeObserver((entries) => {
			const entry = entries[0];
			if (!entry) return;
			const previousHead = head ? { x: head.x, y: head.y } : null;
			stageWidth = Math.max(320, Math.floor(entry.contentRect.width));
			realignDraggablesToHead(previousHead);
			clampAllDraggablesInPlace();
		});
		observer.observe(containerEl);
		return () => {
			observer.disconnect();
			cancelSpotPlacementAnimation();
			activeEyeRolls.clear();
			activeAntennaCrinkles.clear();
			if (eyeRollFrameId !== null) {
				cancelAnimationFrame(eyeRollFrameId);
				eyeRollFrameId = null;
			}
			if (antennaCrinkleFrameId !== null) {
				cancelAnimationFrame(antennaCrinkleFrameId);
				antennaCrinkleFrameId = null;
			}
		};
	});
</script>

<section class="flex flex-col">
	<!-- Title bar with print button positioned at top-right -->
	<div class="flex shrink-0 items-center justify-between px-3 py-2 sm:px-4">
		<h2 class="text-base font-bold text-slate-900 sm:text-lg">
			<button
				type="button"
				class="cursor-pointer text-left text-base font-bold text-slate-900 sm:text-lg"
				onclick={speakActivityTitle}
			>
				{ACTIVITY_TITLE}
			</button>
		</h2>
		<button
			type="button"
			class="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 active:scale-[0.98]"
			onclick={printChenille}
		>
			<svg
				xmlns="http://www.w3.org/2000/svg"
				viewBox="0 0 20 20"
				fill="currentColor"
				class="h-4 w-4"
				aria-hidden="true"
			>
				<path
					fill-rule="evenodd"
					d="M5 2.5a.5.5 0 0 0-.5.5v3.25H4a2.75 2.75 0 0 0-2.75 2.75v3.5c0 .69.56 1.25 1.25 1.25H4v1.75a.5.5 0 0 0 .5.5h11a.5.5 0 0 0 .5-.5V13.75h1.5c.69 0 1.25-.56 1.25-1.25v-3.5A2.75 2.75 0 0 0 16 6.25h-.5V3a.5.5 0 0 0-.5-.5H5ZM5.5 3h9v3.25H5.5V3ZM4 14.25v-1.5h12v1.5H4ZM14.5 11.5v-.75a.5.5 0 0 0-1 0v.75h-7v-.75a.5.5 0 0 0-1 0v.75H4v-1.5A1.75 1.75 0 0 1 5.75 8.5H14a1.75 1.75 0 0 1 1.75 1.5v1.5h-1.25Z"
					clip-rule="evenodd"
				/>
			</svg>
			Imprimer
		</button>
	</div>

	<!-- Canvas: fills width, natural height -->
	<div bind:this={containerEl} class="overflow-hidden">
		<Stage width={stageWidth} height={stageHeight} bind:this={stageRef}>
			<Layer>
				{#each bodyByZOrder as seg, index (`seg-${index}-${seg.x}`)}
					<Circle
						x={seg.x}
						y={seg.y}
						radius={seg.radius}
						fill={selectedHeadColor.fill}
						stroke={selectedHeadColor.stroke}
						strokeWidth={3}
					/>
				{/each}

				{#if tail}
					<Group x={tail.x - tail.radius - 40} y={tail.y - 16} onpointerclick={addBodySegment}>
						<Circle x={0} y={0} radius={13} fill="#ffffff" stroke="#0ea5e9" strokeWidth={2} />
						<Line points={[-6, 0, 6, 0]} stroke="#0284c7" strokeWidth={2.5} lineCap="round" />
						<Line points={[0, -6, 0, 6]} stroke="#0284c7" strokeWidth={2.5} lineCap="round" />
					</Group>
					<Group
						x={tail.x - tail.radius - 40}
						y={tail.y + 16}
						onpointerclick={() => segmentCount > MIN_SEGMENTS && removeBodySegment()}
					>
						<Circle
							x={0}
							y={0}
							radius={13}
							fill="#ffffff"
							stroke="#e11d48"
							strokeWidth={2}
							opacity={segmentCount > MIN_SEGMENTS ? 1 : 0.35}
						/>
						<Line
							points={[-6, 0, 6, 0]}
							stroke="#be123c"
							strokeWidth={2.5}
							lineCap="round"
							opacity={segmentCount > MIN_SEGMENTS ? 1 : 0.35}
						/>
					</Group>
				{/if}

				{#each antennes as point, index (`ant-${index}`)}
					<Group
						x={point.x}
						y={point.y}
						draggable
						onpointerclick={() => animateAntennaCrinkle(index)}
						onpointerenter={() => setCanvasCursor('grab')}
						onpointerleave={() => setCanvasCursor('default')}
						ondragstart={() => setCanvasCursor('grabbing')}
						ondragend={() => setCanvasCursor('grab')}
						ondragmove={(e) => moveItem('antennes', index, e.target.x(), e.target.y(), e.target)}
					>
						<Line
							points={antennaLinePoints(index)}
							stroke="#4b5563"
							strokeWidth={3}
							lineCap="round"
							lineJoin="round"
							tension={0.2}
						/>
						<Circle
							x={antennaTipPosition(index).x}
							y={antennaTipPosition(index).y}
							radius={5}
							fill="#f59e0b"
							stroke="#b45309"
							strokeWidth={1}
						/>
					</Group>
				{/each}

				{#each taches as point, index (`spot-${index}`)}
					<Group
						x={point.x}
						y={point.y}
						draggable
						onpointerclick={playBlob}
						onpointerenter={() => setCanvasCursor('grab')}
						onpointerleave={() => setCanvasCursor('default')}
						ondragstart={() => setCanvasCursor('grabbing')}
						ondragend={() => {
							setCanvasCursor('grab');
							playBlob();
						}}
						ondragmove={(e) => moveItem('taches', index, e.target.x(), e.target.y(), e.target)}
					>
						<Circle
							x={0}
							y={0}
							radius={8}
							fill={SPOT_COLORS[index % SPOT_COLORS.length]}
							opacity={0.95}
						/>
					</Group>
				{/each}

				{#each pieds as point, index (`foot-${index}`)}
					<Group
						x={point.x}
						y={point.y}
						draggable
						onpointerenter={() => setCanvasCursor('grab')}
						onpointerleave={() => setCanvasCursor('default')}
						ondragstart={() => setCanvasCursor('grabbing')}
						ondragend={() => setCanvasCursor('grab')}
						ondragmove={(e) => moveItem('pieds', index, e.target.x(), e.target.y(), e.target)}
					>
						<Line points={[0, -14, 0, -5]} stroke="#9a3412" strokeWidth={2.4} lineCap="round" />
						<Ellipse
							x={0}
							y={0}
							radiusX={11}
							radiusY={6}
							fill="#fca5a5"
							stroke="#be123c"
							strokeWidth={1.5}
						/>
					</Group>
				{/each}
			</Layer>

			<Layer>
				{#if head}
					<Circle
						x={head.x}
						y={head.y}
						radius={head.radius}
						fill={selectedHeadColor.fill}
						stroke={selectedHeadColor.stroke}
						strokeWidth={4}
						onpointerclick={onHeadClick}
					/>

					<Group
						x={head.x + mouthDragOffset.x}
						y={head.y + mouthDragOffset.y}
						draggable
						onpointerenter={() => setCanvasCursor('grab')}
						onpointerleave={() => setCanvasCursor('default')}
						ondragstart={() => setCanvasCursor('grabbing')}
						ondragend={() => setCanvasCursor('grab')}
						ondragmove={(e) => {
							const clamped = clampMouthAnchor(e.target.x(), e.target.y());
							e.target.position(clamped);
							mouthDragOffset = { x: clamped.x - head.x, y: clamped.y - head.y };
						}}
					>
						<Rect
							x={-head.radius * 0.45}
							y={0}
							width={head.radius * 0.9}
							height={head.radius * 0.4}
							fill="transparent"
						/>
						{#if selectedMouth === 'smile'}
							<Line
								points={[
									-head.radius * 0.35,
									head.radius * 0.12,
									0,
									head.radius * 0.3,
									head.radius * 0.35,
									head.radius * 0.12
								]}
								stroke="#0f172a"
								strokeWidth={3.5}
								lineCap="round"
								lineJoin="round"
								tension={0.45}
							/>
						{:else if selectedMouth === 'frown'}
							<Line
								points={[
									-head.radius * 0.35,
									head.radius * 0.3,
									0,
									head.radius * 0.12,
									head.radius * 0.35,
									head.radius * 0.3
								]}
								stroke="#0f172a"
								strokeWidth={3.5}
								lineCap="round"
								lineJoin="round"
								tension={0.45}
							/>
						{:else}
							<Line
								points={[
									-head.radius * 0.3,
									head.radius * 0.1,
									head.radius * 0.3,
									head.radius * 0.1
								]}
								stroke="#0f172a"
								strokeWidth={3.2}
								lineCap="round"
							/>
							<Line
								points={[
									-head.radius * 0.12,
									head.radius * 0.1,
									-head.radius * 0.12,
									head.radius * 0.34
								]}
								stroke="#be123c"
								strokeWidth={2.6}
								lineCap="round"
							/>
							<Line
								points={[
									head.radius * 0.12,
									head.radius * 0.1,
									head.radius * 0.12,
									head.radius * 0.34
								]}
								stroke="#be123c"
								strokeWidth={2.6}
								lineCap="round"
							/>
							<Line
								points={[
									-head.radius * 0.12,
									head.radius * 0.34,
									0,
									head.radius * 0.47,
									head.radius * 0.12,
									head.radius * 0.34
								]}
								stroke="#be123c"
								strokeWidth={2.6}
								lineCap="round"
								lineJoin="round"
								tension={0.55}
							/>
							<Line
								points={[
									-head.radius * 0.097,
									head.radius * 0.1,
									-head.radius * 0.097,
									head.radius * 0.33,
									0,
									head.radius * 0.44,
									head.radius * 0.097,
									head.radius * 0.33,
									head.radius * 0.097,
									head.radius * 0.1
								]}
								fill="#fb7185"
								closed
								tension={0.45}
							/>
						{/if}
					</Group>
				{/if}

				{#each yeux as point, index (`eye-${index}`)}
					<Group
						x={point.x}
						y={point.y}
						draggable
						onpointerclick={() => animateEyeRoll(index)}
						onpointerenter={() => setCanvasCursor('grab')}
						onpointerleave={() => setCanvasCursor('default')}
						ondragstart={() => setCanvasCursor('grabbing')}
						ondragend={() => setCanvasCursor('grab')}
						ondragmove={(e) => moveItem('yeux', index, e.target.x(), e.target.y(), e.target)}
					>
						<Circle x={0} y={0} radius={10} fill="#ffffff" stroke="#111827" strokeWidth={1.5} />
						<Circle
							x={eyePupilOffsets[index]?.x ?? 2}
							y={eyePupilOffsets[index]?.y ?? 1}
							radius={4.5}
							fill="#111827"
						/>
					</Group>
				{/each}
			</Layer>
		</Stage>
	</div>

	<!-- Three control panels -->
	<div class="flex flex-wrap items-start gap-3 p-3">
		<!-- Panel 1: Bouche -->
		<div class="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
			<p class="mb-2 text-[10px] font-semibold tracking-wide text-slate-500 uppercase">Bouche</p>
			<div class="flex gap-2">
				{#each MOUTHS as mouth (mouth.id)}
					<button
						type="button"
						onclick={() => {
							selectedMouth = mouth.id;
							speakText(mouth.label);
						}}
						class={[
							'flex h-12 w-12 items-center justify-center rounded-xl border-2 transition active:scale-[0.98]',
							selectedMouth === mouth.id
								? 'border-sky-600 bg-sky-100 text-sky-900'
								: 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'
						]}
						aria-label={mouth.label}
						title={mouth.label}
					>
						{#if mouth.id === 'smile'}
							<svg viewBox="0 0 32 32" class="h-6 w-6" aria-hidden="true"
								><path
									d="M6 14 Q16 24 26 14"
									fill="none"
									stroke="currentColor"
									stroke-width="3"
									stroke-linecap="round"
								/></svg
							>
						{:else if mouth.id === 'frown'}
							<svg viewBox="0 0 32 32" class="h-6 w-6" aria-hidden="true"
								><path
									d="M6 22 Q16 12 26 22"
									fill="none"
									stroke="currentColor"
									stroke-width="3"
									stroke-linecap="round"
								/></svg
							>
						{:else}
							<svg viewBox="0 0 32 32" class="h-6 w-6" aria-hidden="true"
								><line
									x1="8"
									y1="14"
									x2="24"
									y2="14"
									stroke="currentColor"
									stroke-width="3"
									stroke-linecap="round"
								/><line
									x1="12"
									y1="14"
									x2="12"
									y2="21"
									stroke="#be123c"
									stroke-width="2"
									stroke-linecap="round"
								/><line
									x1="20"
									y1="14"
									x2="20"
									y2="21"
									stroke="#be123c"
									stroke-width="2"
									stroke-linecap="round"
								/><path
									d="M12 21 Q16 26 20 21"
									fill="#fb7185"
									stroke="#be123c"
									stroke-width="1.5"
								/></svg
							>
						{/if}
					</button>
				{/each}
			</div>
		</div>

		<!-- Panel 2: Couleur du corps -->
		<div class="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
			<p class="mb-2 text-[10px] font-semibold tracking-wide text-slate-500 uppercase">
				Couleur du corps
			</p>
			<div class="flex flex-wrap gap-1.5">
				{#each HEAD_COLORS as color, index (`color-${index}-${color.fill}`)}
					<button
						type="button"
						onclick={() => {
							selectedHeadColor = color;
							speakText(color.label);
						}}
						class={[
							'flex h-7 w-7 items-center justify-center rounded-full border-2 transition active:scale-[0.98]',
							selectedHeadColor.fill === color.fill ? 'border-slate-900' : 'border-white'
						]}
						aria-label={`Couleur ${color.label}`}
						title={color.label}
					>
						<span class="h-4 w-4 rounded-full" style={`background-color: ${color.fill};`}></span>
					</button>
				{/each}
			</div>
		</div>

		<!-- Panel 3: Chiffres + Corps -->
		<div class="w-fit max-w-full rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
			<div class="space-y-3">
				<div>
					<p class="mb-2 text-[10px] font-semibold tracking-wide text-slate-500 uppercase">
						Chiffres
					</p>
					<div class="flex flex-wrap gap-1.5">
						{#each NUMBER_VALUES as value (value)}
							<button
								type="button"
								onclick={() => setCount(value)}
								class={[
									'flex h-9 w-9 items-center justify-center rounded-full border-2 text-center text-sm leading-none font-bold transition active:scale-[0.98]',
									selectedNumber === value
										? 'border-indigo-600 bg-indigo-100 text-indigo-900'
										: 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'
								]}
							>
								{value}
							</button>
						{/each}
					</div>
				</div>

				<div>
					<p class="mb-2 text-[10px] font-semibold tracking-wide text-slate-500 uppercase">Corps</p>
					<div class="flex gap-2">
						{#each PALETTE as item (item.id)}
							<Button
								type="button"
								onclick={() => setActiveElement(item.id)}
								variant={activeElement === item.id ? 'body-panel-active' : 'body-panel'}
								size="icon-lg"
								aria-label={item.label}
								title={item.label}
							>
								{#if item.icon === 'spot'}
									<svg viewBox="0 0 32 32" class="h-6 w-6" aria-hidden="true"
										><circle cx="16" cy="16" r="8" fill="#ef4444" opacity="0.95" /></svg
									>
								{:else if item.icon === 'eye'}
									<svg viewBox="0 0 32 32" class="h-6 w-6" aria-hidden="true"
										><circle
											cx="16"
											cy="16"
											r="10"
											fill="#ffffff"
											stroke="#111827"
											stroke-width="1.5"
										/><circle cx="18" cy="17" r="4.5" fill="#111827" /></svg
									>
								{:else if item.icon === 'antenna'}
									<svg viewBox="0 0 32 32" class="h-6 w-6" aria-hidden="true"
										><line
											x1="16"
											y1="24"
											x2="16"
											y2="8"
											stroke="#4b5563"
											stroke-width="3"
											stroke-linecap="round"
										/><circle
											cx="16"
											cy="8"
											r="5"
											fill="#f59e0b"
											stroke="#b45309"
											stroke-width="1"
										/></svg
									>
								{:else}
									<svg viewBox="0 0 32 32" class="h-6 w-6" aria-hidden="true"
										><line
											x1="16"
											y1="7"
											x2="16"
											y2="13"
											stroke="#9a3412"
											stroke-width="2"
											stroke-linecap="round"
										/><ellipse
											cx="16"
											cy="16"
											rx="11"
											ry="6"
											fill="#fca5a5"
											stroke="#be123c"
											stroke-width="1.5"
										/></svg
									>
								{/if}
							</Button>
						{/each}
					</div>
				</div>
			</div>
		</div>

		<div class="ml-auto self-start">
			<Dialog.Root bind:open={resetDialogOpen}>
				<Dialog.Trigger
					type="button"
					onclick={openResetDialog}
					class={buttonVariants({
						variant: 'destructive-soft',
						size: 'default',
						className: 'rounded-xl shadow-sm'
					})}
				>
					<Trash class="h-4 w-4" aria-hidden="true" />
					Tout effacer
				</Dialog.Trigger>

				<Dialog.Content class="sm:max-w-[420px]">
					<Dialog.Header>
						<Dialog.Title>Veux-tu tout effacer ?</Dialog.Title>
						<Dialog.Description>
							Cette action remet la chenille a zero et supprime la sauvegarde locale.
						</Dialog.Description>
					</Dialog.Header>
					<Dialog.Footer>
						<Dialog.Close type="button" class={buttonVariants({ variant: 'secondary' })}>
							Non
						</Dialog.Close>
						<Dialog.Close
							type="button"
							onclick={confirmResetChenille}
							class={buttonVariants({ variant: 'default' })}
						>
							Oui
						</Dialog.Close>
					</Dialog.Footer>
				</Dialog.Content>
			</Dialog.Root>
		</div>
	</div>
</section>
