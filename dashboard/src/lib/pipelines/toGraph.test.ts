import { describe, it, expect } from 'vitest';
import { join } from 'path';
import { pipelineToGraph, formatWhen } from './toGraph.js';
import { layoutGraph } from './layout.js';
import { loadPipeline } from '$lib/server/pipelines.js';
import type { Pipeline } from './types.js';

const PIPELINES_DIR = join(process.cwd(), '..', '.ii', 'pipelines');

// ─── formatWhen ──────────────────────────────────────────────────────────────

describe('formatWhen', () => {
	it('formats success: true leaf', () => {
		const { short, full } = formatWhen({ step: 'my_step', success: true });
		expect(full).toBe('my_step ✓');
		expect(short).toBe('my_step ✓');
	});

	it('formats success: false leaf', () => {
		expect(formatWhen({ step: 'my_step', success: false }).full).toBe('my_step ✗');
	});

	it('formats answer leaf', () => {
		expect(formatWhen({ step: 'my_step', answer: 'yes' }).full).toBe('my_step="yes"');
	});

	it('formats all: expression', () => {
		const { full } = formatWhen({
			all: [
				{ step: 'lint_check', success: true },
				{ step: 'confirm_commit', answer: 'yes' }
			]
		});
		expect(full).toBe('lint_check ✓ ∧ confirm_commit="yes"');
	});

	it('formats any: expression', () => {
		const { full } = formatWhen({
			any: [
				{ step: 'a', success: true },
				{ step: 'b', success: false }
			]
		});
		expect(full).toBe('a ✓ ∨ b ✗');
	});

	it('formats not: expression', () => {
		const { full } = formatWhen({ not: { step: 'gate', success: true } });
		expect(full).toBe('¬(gate ✓)');
	});

	it('formats nested all/any', () => {
		const { full } = formatWhen({
			all: [
				{ step: 'a', success: true },
				{ any: [{ step: 'b', success: true }, { step: 'c', success: false }] }
			]
		});
		expect(full).toBe('a ✓ ∧ b ✓ ∨ c ✗');
	});

	it('truncates short to 40 chars with ellipsis', () => {
		// Build an expression that will be > 40 chars
		const { short, full } = formatWhen({
			all: [
				{ step: 'a_very_long_step_name', success: true },
				{ step: 'another_very_long_step_name', success: false }
			]
		});
		expect(full.length).toBeGreaterThan(40);
		expect(short.length).toBeLessThanOrEqual(40);
		expect(short.endsWith('…')).toBe(true);
	});
});

// ─── minimal single-step pipeline ────────────────────────────────────────────

const minimalPipeline: Pipeline = {
	name: 'minimal',
	version: 1,
	steps: [{ id: 'only_step', type: 'procedure', procedure: 'some-proc' }]
};

describe('pipelineToGraph — minimal pipeline', () => {
	it('produces 1 step node, 0 edges, runSeq=[stepId]', () => {
		const { nodes, edges, runSeq } = pipelineToGraph(minimalPipeline);
		expect(nodes).toHaveLength(1);
		expect(nodes[0]).toMatchObject({ type: 'step', id: 'only_step' });
		expect(edges).toHaveLength(0);
		expect(runSeq).toEqual(['only_step']);
	});
});

// ─── verify chain ────────────────────────────────────────────────────────────

const verifyPipeline: Pipeline = {
	name: 'with-verify',
	version: 1,
	steps: [
		{ id: 'step_a', type: 'procedure', procedure: 'proc-a', verify: ['check-x', 'check-y'] },
		{ id: 'step_b', type: 'procedure', procedure: 'proc-b' }
	]
};

describe('pipelineToGraph — verify chain', () => {
	it('creates gate nodes for each verify entry', () => {
		const { nodes } = pipelineToGraph(verifyPipeline);
		const gateIds = nodes.filter((n) => n.type === 'gate').map((n) => n.id);
		expect(gateIds).toContain('step_a__verify__check-x');
		expect(gateIds).toContain('step_a__verify__check-y');
	});

	it('chains step → gate_x → gate_y → step_b', () => {
		const { edges } = pipelineToGraph(verifyPipeline);
		const edgeFromTo = edges.map((e) => `${e.from}→${e.to}`);
		expect(edgeFromTo).toContain('step_a→step_a__verify__check-x');
		expect(edgeFromTo).toContain('step_a__verify__check-x→step_a__verify__check-y');
		expect(edgeFromTo).toContain('step_a__verify__check-y→step_b');
	});

	it('runSeq includes gate nodes in chain order', () => {
		const { runSeq } = pipelineToGraph(verifyPipeline);
		expect(runSeq).toEqual([
			'step_a',
			'step_a__verify__check-x',
			'step_a__verify__check-y',
			'step_b'
		]);
	});
});

// ─── on_fail edge ────────────────────────────────────────────────────────────

const onFailPipeline: Pipeline = {
	name: 'with-on-fail',
	version: 1,
	steps: [
		{ id: 'step_a', type: 'procedure', procedure: 'proc-a', on_fail: 'fallback' },
		{ id: 'step_b', type: 'procedure', procedure: 'proc-b' },
		{ id: 'fallback', type: 'procedure', procedure: 'proc-c' }
	]
};

describe('pipelineToGraph — on_fail edge', () => {
	it('emits on_fail edge labeled "on_fail"', () => {
		const { edges } = pipelineToGraph(onFailPipeline);
		const failEdge = edges.find((e) => e.kind === 'on_fail');
		expect(failEdge).toBeDefined();
		expect(failEdge!.from).toBe('step_a');
		expect(failEdge!.to).toBe('fallback');
		expect(failEdge!.label).toBe('on_fail');
	});

	it('does not add gate chain on the on_fail edge', () => {
		const { edges } = pipelineToGraph(onFailPipeline);
		const failEdges = edges.filter((e) => e.kind === 'on_fail');
		expect(failEdges).toHaveLength(1);
	});
});

// ─── feature-scaffold.pipeline.yaml ──────────────────────────────────────────

describe('pipelineToGraph — feature-scaffold', () => {
	it('produces expected node count (10 steps + 4 gate nodes)', () => {
		const pipeline = loadPipeline('feature-scaffold', PIPELINES_DIR)!;
		const { nodes } = pipelineToGraph(pipeline);
		const stepNodes = nodes.filter((n) => n.type === 'step');
		const gateNodes = nodes.filter((n) => n.type === 'gate');
		// Steps: context_builder(1), parse_ticket(1), spec_exists, create_spec,
		//   spec_writer(1), implementer(1), lint_check, confirm_commit, error_fixer, git_commit = 10
		expect(stepNodes).toHaveLength(10);
		// verify gates: context_builder(1) + parse_ticket(1) + spec_writer(1) + implementer(1) = 4
		expect(gateNodes).toHaveLength(4);
	});

	it('verify chain exists for context_builder → context-file-exists gate', () => {
		const pipeline = loadPipeline('feature-scaffold', PIPELINES_DIR)!;
		const { edges, nodes } = pipelineToGraph(pipeline);
		const gateId = 'context_builder__verify__context-file-exists';
		expect(nodes.some((n) => n.id === gateId)).toBe(true);
		expect(edges.some((e) => e.from === 'context_builder' && e.to === gateId)).toBe(true);
	});

	it('error_fixer has explicit next: implementer (back-edge, not on_fail)', () => {
		const pipeline = loadPipeline('feature-scaffold', PIPELINES_DIR)!;
		const { edges } = pipelineToGraph(pipeline);
		// error_fixer has next: implementer — this is a back-edge, not on_fail
		const backEdge = edges.find((e) => e.from === 'error_fixer' && e.to === 'implementer');
		expect(backEdge).toBeDefined();
		expect(backEdge!.kind).toBe('next');
		// No on_fail edges in feature-scaffold (none of the steps define on_fail)
		const onFailEdges = edges.filter((e) => e.kind === 'on_fail');
		expect(onFailEdges).toHaveLength(0);
	});

	it('when: label on edge into confirm_commit encodes lint_check ✓', () => {
		const pipeline = loadPipeline('feature-scaffold', PIPELINES_DIR)!;
		const { edges } = pipelineToGraph(pipeline);
		// confirm_commit has when: { step: lint_check, success: true }
		// The edge arriving at confirm_commit should carry this label
		const edgeToConfirm = edges.find((e) => e.to === 'confirm_commit');
		expect(edgeToConfirm).toBeDefined();
		expect(edgeToConfirm!.label).toBe('lint_check ✓');
		expect(edgeToConfirm!.titleLabel).toBe('lint_check ✓');
	});

	it('runSeq is deterministic and includes all nodes', () => {
		const pipeline = loadPipeline('feature-scaffold', PIPELINES_DIR)!;
		const graph = pipelineToGraph(pipeline);
		const allNodeIds = new Set(graph.nodes.map((n) => n.id));
		const seqSet = new Set(graph.runSeq);
		expect(seqSet).toEqual(allNodeIds);
		// Running it twice gives the same result
		const graph2 = pipelineToGraph(pipeline);
		expect(graph2.runSeq).toEqual(graph.runSeq);
	});
});

// ─── layoutGraph ─────────────────────────────────────────────────────────────

describe('layoutGraph', () => {
	it('assigns x/y to all nodes', () => {
		const graph = pipelineToGraph(minimalPipeline);
		const laid = layoutGraph(graph);
		expect(laid.nodes[0].x).toBeGreaterThanOrEqual(0);
		expect(laid.nodes[0].y).toBeGreaterThanOrEqual(0);
	});

	it('gate nodes are smaller than step nodes', () => {
		const graph = pipelineToGraph(verifyPipeline);
		const laid = layoutGraph(graph);
		const gateNode = laid.nodes.find((n) => n.type === 'gate')!;
		const stepNode = laid.nodes.find((n) => n.type === 'step')!;
		expect(gateNode.w).toBeLessThan(stepNode.w);
	});

	it('canvasHeight is positive', () => {
		const pipeline = loadPipeline('feature-scaffold', PIPELINES_DIR)!;
		const laid = layoutGraph(pipelineToGraph(pipeline));
		expect(laid.canvasHeight).toBeGreaterThan(0);
	});
});
