import type { GraphNode, GraphEdge, PipelineGraph, StepNode, GateNode } from './toGraph.js';

// ─── Layout constants (match existing mock.ts values) ───────────────────────

export const NW = 168; // node width
export const NH = 38;  // node height
export const GATE_W = 28; // gate diamond width
export const GATE_H = 28; // gate diamond height
export const CW = 820; // canvas width
export const PADDING_TOP = 40;
export const PADDING_LEFT = 40;
export const H_GAP = 60;  // vertical gap between rows
export const COL_GAP = 200; // horizontal gap between columns

// ─── Types ───────────────────────────────────────────────────────────────────

type WithPosition = { x: number; y: number; w: number; h: number };

export type PositionedNode =
	| (StepNode & WithPosition)
	| (GateNode & WithPosition);

export interface GraphWithPositions {
	nodes: PositionedNode[];
	edges: GraphEdge[];
	runSeq: string[];
	canvasHeight: number;
}

// ─── layoutGraph ─────────────────────────────────────────────────────────────

/**
 * Top-down BFS layout.
 *
 * Layers are assigned via BFS over the `next`/`verify` edges (forward flow).
 * Nodes at the same layer share the same Y. Multiple nodes in one layer get
 * equal-width columns centred within CW.
 *
 * `on_fail` edges are ignored for layout; they are rendered as back- or
 * cross-edges after positions are assigned.
 */
export function layoutGraph(graph: PipelineGraph): GraphWithPositions {
	const { nodes, edges, runSeq } = graph;
	const nodeById = new Map<string, GraphNode>(nodes.map((n) => [n.id, n]));

	// Build adjacency: forward edges (next + verify, excluding on_fail)
	const children = new Map<string, string[]>();
	for (const node of nodes) children.set(node.id, []);
	for (const edge of edges) {
		if (edge.kind !== 'on_fail') {
			children.get(edge.from)?.push(edge.to);
		}
	}

	// Assign layers using runSeq order (cycle-safe: each node gets its
	// position in runSeq as its canonical layer).
	const layer = new Map<string, number>();
	for (let i = 0; i < runSeq.length; i++) {
		layer.set(runSeq[i], i);
	}
	// Any nodes not in runSeq (isolated branches) are appended after
	let nextLayer = runSeq.length;
	for (const node of nodes) {
		if (!layer.has(node.id)) {
			layer.set(node.id, nextLayer++);
		}
	}

	// Group nodes by layer
	const byLayer = new Map<number, string[]>();
	for (const [id, l] of layer) {
		if (!byLayer.has(l)) byLayer.set(l, []);
		byLayer.get(l)!.push(id);
	}

	// Assign positions
	const posMap = new Map<string, { x: number; y: number; w: number; h: number }>();
	let maxLayer = 0;
	for (const l of layer.values()) if (l > maxLayer) maxLayer = l;

	let currentY = PADDING_TOP;
	for (let l = 0; l <= maxLayer; l++) {
		const ids = byLayer.get(l) ?? [];
		const rowHeight = ids.some((id) => nodeById.get(id)?.type === 'gate') ? GATE_H : NH;
		const totalWidth = ids.reduce((sum, id) => {
			return sum + (nodeById.get(id)?.type === 'gate' ? GATE_W : NW);
		}, 0) + Math.max(0, ids.length - 1) * COL_GAP;

		let currentX = Math.max(PADDING_LEFT, (CW - totalWidth) / 2);

		for (const id of ids) {
			const isGate = nodeById.get(id)?.type === 'gate';
			const w = isGate ? GATE_W : NW;
			const h = isGate ? GATE_H : NH;
			posMap.set(id, { x: currentX, y: currentY, w, h });
			currentX += w + COL_GAP;
		}

		currentY += rowHeight + H_GAP;
	}

	const canvasHeight = currentY + PADDING_TOP;

	const positionedNodes: PositionedNode[] = nodes.map((n) => {
		const pos = posMap.get(n.id) ?? { x: PADDING_LEFT, y: PADDING_TOP, w: NW, h: NH };
		return { ...n, ...pos };
	});

	return { nodes: positionedNodes, edges, runSeq, canvasHeight };
}
