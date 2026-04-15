import { describe, it, expect } from 'vitest';
import { join } from 'path';
import { loadPipelines, loadPipeline } from './pipelines.js';

// Path to the seeded real pipeline artifact (not test fixtures)
const PIPELINES_DIR = join(process.cwd(), '..', '.ii', 'pipelines');

describe('loadPipelines', () => {
	it('loads feature-scaffold.pipeline.yaml from the pipelines dir', () => {
		const pipelines = loadPipelines(PIPELINES_DIR);
		expect(pipelines.length).toBeGreaterThanOrEqual(1);
	});

	it('returns empty array when directory does not exist', () => {
		const result = loadPipelines('/nonexistent/dir');
		expect(result).toEqual([]);
	});
});

describe('loadPipeline', () => {
	it('loads feature-scaffold pipeline by name', () => {
		const pipeline = loadPipeline('feature-scaffold', PIPELINES_DIR);
		expect(pipeline).not.toBeNull();
		expect(pipeline!.name).toBe('feature-scaffold');
		expect(pipeline!.version).toBe(1);
		expect(pipeline!.steps).toHaveLength(10);
	});

	it('returns null for non-existent pipeline', () => {
		const result = loadPipeline('does-not-exist', PIPELINES_DIR);
		expect(result).toBeNull();
	});

	it('parses step types correctly', () => {
		const pipeline = loadPipeline('feature-scaffold', PIPELINES_DIR)!;
		const byId = Object.fromEntries(pipeline.steps.map((s) => [s.id, s]));

		expect(byId['context_builder'].type).toBe('procedure');
		expect(byId['parse_ticket'].type).toBe('skill');
		expect(byId['implementer'].type).toBe('subagent');
		expect(byId['create_spec'].type).toBe('command');
		expect(byId['confirm_commit'].type).toBe('input');
	});

	it('parses when: leaf shape', () => {
		const pipeline = loadPipeline('feature-scaffold', PIPELINES_DIR)!;
		const byId = Object.fromEntries(pipeline.steps.map((s) => [s.id, s]));

		// create_spec: when: { step: spec_exists, success: false }
		const createSpec = byId['create_spec'];
		expect(createSpec.when).toEqual({ step: 'spec_exists', success: false });
	});

	it('parses when: all compound expression', () => {
		const pipeline = loadPipeline('feature-scaffold', PIPELINES_DIR)!;
		const byId = Object.fromEntries(pipeline.steps.map((s) => [s.id, s]));

		// git_commit: when: { all: [{step: lint_check, success: true}, {step: confirm_commit, answer: "yes"}] }
		const gitCommit = byId['git_commit'];
		expect(gitCommit.when).toEqual({
			all: [
				{ step: 'lint_check', success: true },
				{ step: 'confirm_commit', answer: 'yes' }
			]
		});
	});

	it('parses verify lists', () => {
		const pipeline = loadPipeline('feature-scaffold', PIPELINES_DIR)!;
		const byId = Object.fromEntries(pipeline.steps.map((s) => [s.id, s]));

		expect(byId['context_builder'].verify).toEqual(['context-file-exists']);
		expect(byId['implementer'].verify).toEqual(['files-changed']);
	});
});
