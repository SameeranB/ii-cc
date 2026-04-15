import type { Pipeline, Step, WhenExpr } from './types.js';

// ─── Node types ─────────────────────────────────────────────────────────────

export interface StepNode {
	type: 'step';
	id: string;
	stepType: Step['type'];
	label: string;
}

export interface GateNode {
	type: 'gate';
	id: string;
	procedureName: string;
	ownerStepId: string;
}

export type GraphNode = StepNode | GateNode;

// ─── Edge types ──────────────────────────────────────────────────────────────

export type EdgeKind = 'next' | 'on_fail' | 'verify';

export interface GraphEdge {
	id: string;
	from: string;
	to: string;
	kind: EdgeKind;
	/** Short form of the when: expression (≤40 chars, truncated with …) */
	label?: string;
	/** Full untruncated when: expression for hover tooltip */
	titleLabel?: string;
}

// ─── Graph output ────────────────────────────────────────────────────────────

export interface PipelineGraph {
	nodes: GraphNode[];
	edges: GraphEdge[];
	/**
	 * Topological order of node IDs following `next` edges only (no when:,
	 * no on_fail). Includes gate nodes interleaved in their chain position.
	 */
	runSeq: string[];
}

// ─── formatWhen ──────────────────────────────────────────────────────────────

const TRUNCATE_AT = 40;

function formatWhenFull(expr: WhenExpr): string {
	if ('success' in expr) {
		return expr.success ? `${expr.step} ✓` : `${expr.step} ✗`;
	}
	if ('answer' in expr) {
		return `${expr.step}="${expr.answer}"`;
	}
	if ('all' in expr) {
		return expr.all.map(formatWhenFull).join(' ∧ ');
	}
	if ('any' in expr) {
		return expr.any.map(formatWhenFull).join(' ∨ ');
	}
	if ('not' in expr) {
		return `¬(${formatWhenFull(expr.not)})`;
	}
	return '';
}

export function formatWhen(expr: WhenExpr): { short: string; full: string } {
	const full = formatWhenFull(expr);
	const short = full.length > TRUNCATE_AT ? full.slice(0, TRUNCATE_AT - 1) + '…' : full;
	return { short, full };
}

// ─── pipelineToGraph ─────────────────────────────────────────────────────────

export function pipelineToGraph(pipeline: Pipeline): PipelineGraph {
	const nodes: GraphNode[] = [];
	const edges: GraphEdge[] = [];

	// Build an id→step lookup
	const stepById = new Map<string, Step>(pipeline.steps.map((s) => [s.id, s]));

	// For each step: emit a step node + optional gate nodes
	for (const step of pipeline.steps) {
		nodes.push({
			type: 'step',
			id: step.id,
			stepType: step.type,
			label: step.name ?? step.id
		});

		if (step.verify && step.verify.length > 0) {
			for (const procedureName of step.verify) {
				nodes.push({
					type: 'gate',
					id: `${step.id}__verify__${procedureName}`,
					procedureName,
					ownerStepId: step.id
				});
			}
		}
	}

	// Emit edges
	for (const step of pipeline.steps) {
		// Resolve where the next edge ultimately lands
		// If no explicit `next`, fall through to the following step in the array
		const stepIndex = pipeline.steps.indexOf(step);
		const linearNext = pipeline.steps[stepIndex + 1];
		const nextStepId: string | undefined = step.next ?? linearNext?.id;

		// Determine the `when:` label for the edge entering the *next* step
		// (the `when:` on this step gates the edge from the previous step, so
		//  we attach the when: label of the *target* step to the edge arriving at it)
		// → Actually, per design: the `when:` on a step gates the edge *leading to* it.
		//   We emit the when: label on the edge where `to === step.id`.
		//   So we handle when: labels when we create edges pointing TO a step.

		// Build the gate chain for `next` path
		const gateIds: string[] = (step.verify ?? []).map(
			(p) => `${step.id}__verify__${p}`
		);

		// Build the edge chain: step → gate_0 → gate_1 → … → next_step
		// The final hop (gate_n → next_step) carries the when: label of next_step.
		if (gateIds.length > 0) {
			// step → first gate
			edges.push({
				id: `${step.id}→${gateIds[0]}`,
				from: step.id,
				to: gateIds[0],
				kind: 'verify'
			});
			// gate chain
			for (let i = 0; i < gateIds.length - 1; i++) {
				edges.push({
					id: `${gateIds[i]}→${gateIds[i + 1]}`,
					from: gateIds[i],
					to: gateIds[i + 1],
					kind: 'verify'
				});
			}
			// last gate → next step (if any), with when: label of next step
			if (nextStepId) {
				const nextStep = stepById.get(nextStepId);
				const whenLabels =
					nextStep?.when ? formatWhen(nextStep.when) : undefined;
				edges.push({
					id: `${gateIds.at(-1)!}→${nextStepId}`,
					from: gateIds.at(-1)!,
					to: nextStepId,
					kind: 'next',
					label: whenLabels?.short,
					titleLabel: whenLabels?.full
				});
			}
		} else if (nextStepId) {
			// Direct edge: step → next step
			const nextStep = stepById.get(nextStepId);
			const whenLabels = nextStep?.when ? formatWhen(nextStep.when) : undefined;
			edges.push({
				id: `${step.id}→${nextStepId}`,
				from: step.id,
				to: nextStepId,
				kind: 'next',
				label: whenLabels?.short,
				titleLabel: whenLabels?.full
			});
		}

		// on_fail edge (always plain, no gate chain)
		if (step.on_fail) {
			edges.push({
				id: `${step.id}→${step.on_fail}(fail)`,
				from: step.id,
				to: step.on_fail,
				kind: 'on_fail',
				label: 'on_fail'
			});
		}
	}

	// runSeq: topological order of steps+gates following next edges only.
	// We start from the first step and follow the `next`/gate chain.
	const runSeq = buildRunSeq(pipeline, nodes);

	return { nodes, edges, runSeq };
}

/**
 * Build run sequence: topological walk of the `next` path
 * (ignoring when: and on_fail), including gate nodes.
 * Starts from pipeline.steps[0], follows next/linear-fallthrough.
 */
function buildRunSeq(pipeline: Pipeline, nodes: GraphNode[]): string[] {
	if (pipeline.steps.length === 0) return [];

	const seq: string[] = [];
	const visited = new Set<string>();

	// Build quick lookup: stepId → gate ids in order
	const gatesByStep = new Map<string, string[]>(
		pipeline.steps.map((s) => [
			s.id,
			(s.verify ?? []).map((p) => `${s.id}__verify__${p}`)
		])
	);

	// Build explicit next map
	const nextOf = new Map<string, string | undefined>();
	for (let i = 0; i < pipeline.steps.length; i++) {
		const step = pipeline.steps[i];
		const linearNext = pipeline.steps[i + 1];
		nextOf.set(step.id, step.next ?? linearNext?.id);
	}

	// Walk starting from first step
	let current: string | undefined = pipeline.steps[0].id;
	while (current && !visited.has(current)) {
		visited.add(current);
		seq.push(current);

		// Push gate chain for this step
		for (const gateId of gatesByStep.get(current) ?? []) {
			if (!visited.has(gateId)) {
				visited.add(gateId);
				seq.push(gateId);
			}
		}

		current = nextOf.get(current);
	}

	// Include any nodes not reachable from first step (branches, etc.)
	// by appending unvisited nodes in declaration order
	for (const node of nodes) {
		if (!visited.has(node.id)) {
			seq.push(node.id);
		}
	}

	return seq;
}
