export type ElementType = 'tache' | 'oeil' | 'antenne' | 'pied';

export type Point = {
	x: number;
	y: number;
};

export type Segment = {
	x: number;
	y: number;
	radius: number;
};

export type ChenilleCounts = Record<ElementType, number>;

export type ChenilleState = {
	segmentCount: number;
	activeElement: ElementType;
	counts: ChenilleCounts;
};
