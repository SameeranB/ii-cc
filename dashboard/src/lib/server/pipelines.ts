import { existsSync, readdirSync, readFileSync } from 'fs';
import { basename, join } from 'path';
import { parse as parseYaml } from 'yaml';
import type { Pipeline } from '$lib/pipelines/types.js';
import { PLUGIN_ROOT, PROJECT_ROOT } from './config.js';

export type { Pipeline };

export interface ScopedPipeline extends Pipeline {
	scope: 'project' | 'plugin';
	pluginName?: string;
}

export class PipelineParseError extends Error {
	constructor(
		public readonly filePath: string,
		cause: unknown
	) {
		super(`Failed to parse pipeline at ${filePath}: ${cause}`);
		this.name = 'PipelineParseError';
	}
}

/** Project-local pipelines authored in the consuming project. */
export const PIPELINES_DIR = join(PROJECT_ROOT, '.ii', 'pipelines');

/** Pre-packaged pipelines shipped with the ii plugin. */
export const PLUGIN_PIPELINES_DIR = join(PLUGIN_ROOT, 'pipelines');

/**
 * Load all *.pipeline.yaml files from the given directory.
 * Files that fail to parse are skipped (a warning is logged).
 */
function loadPipelinesFromDir(dir: string): Pipeline[] {
	if (!existsSync(dir)) return [];

	const files = readdirSync(dir)
		.filter((f) => f.endsWith('.pipeline.yaml'))
		.sort();

	const results: Pipeline[] = [];
	for (const file of files) {
		const filePath = join(dir, file);
		try {
			const raw = readFileSync(filePath, 'utf-8');
			const parsed = parseYaml(raw) as Pipeline;
			results.push(parsed);
		} catch (err) {
			console.warn(new PipelineParseError(filePath, err).message);
		}
	}
	return results;
}

/**
 * Load all pipelines for a given project root (or default PROJECT_ROOT).
 * Returns pipelines tagged with their scope ('project' | 'plugin').
 * When `dir` is provided, loads only from that directory (for tests).
 */
export function loadPipelines(dir?: string, root?: string): ScopedPipeline[] {
	if (dir) return loadPipelinesFromDir(dir).map((p) => ({ ...p, scope: 'project' as const }));

	const projectRoot = root ?? PROJECT_ROOT;
	const projectPipelinesDir = join(projectRoot, '.ii', 'pipelines');

	const packaged = loadPipelinesFromDir(PLUGIN_PIPELINES_DIR).map((p) => ({
		...p,
		scope: 'plugin' as const,
		pluginName: 'ii'
	}));
	const local = loadPipelinesFromDir(projectPipelinesDir).map((p) => ({
		...p,
		scope: 'project' as const
	}));

	// project-local wins: build a map from packaged, then overwrite with local
	const byName = new Map<string, ScopedPipeline>(packaged.map((p) => [p.name, p]));
	for (const p of local) byName.set(p.name, p);

	return [...byName.values()].sort((a, b) => a.name.localeCompare(b.name));
}

/**
 * Load a single pipeline by its stem name (e.g. "feature-scaffold").
 * Accepts optional root override. Returns null if not found.
 */
export function loadPipeline(name: string, dir?: string, root?: string): Pipeline | null {
	const projectRoot = root ?? PROJECT_ROOT;
	const dirs = dir ? [dir] : [join(projectRoot, '.ii', 'pipelines'), PLUGIN_PIPELINES_DIR];
	for (const d of dirs) {
		const filePath = join(d, `${name}.pipeline.yaml`);
		if (!existsSync(filePath)) continue;
		try {
			const raw = readFileSync(filePath, 'utf-8');
			return parseYaml(raw) as Pipeline;
		} catch (err) {
			console.warn(new PipelineParseError(filePath, err).message);
			return null;
		}
	}
	return null;
}

/**
 * Derive the pipeline stem name (file base without .pipeline.yaml) for a file path.
 */
export function pipelineNameFromPath(filePath: string): string {
	return basename(filePath).replace(/\.pipeline\.yaml$/, '');
}

/**
 * Called by the watcher on file changes under .ii/pipelines/.
 * Returns the event type and pipeline name, or null if the path is not a pipeline file.
 */
export function applyPipelineChange(
	event: 'add' | 'change' | 'unlink',
	filePath: string
): { eventType: 'pipeline:changed' | 'pipeline:deleted'; pipelineName: string } | null {
	if (!filePath.endsWith('.pipeline.yaml')) return null;
	if (!filePath.includes('.ii/pipelines')) return null;

	const pipelineName = pipelineNameFromPath(filePath);
	if (!pipelineName) return null;

	return {
		eventType: event === 'unlink' ? 'pipeline:deleted' : 'pipeline:changed',
		pipelineName
	};
}
