import chokidar from 'chokidar';
import { join } from 'path';
import { DEV_PLUGINS_DIR, INSTALLED_PLUGINS_DIR, PROJECT_ROOT, USER_CLAUDE_DIR } from './config.js';
import { publish } from './events.js';
import { applyChange, scan } from './primitives.js';
import { applyPipelineChange } from './pipelines.js';

let started = false;
let watcher: ReturnType<typeof chokidar.watch> | null = null;

const watchedProjectRoots = new Set<string>();

export async function startWatcher(): Promise<void> {
	if (started) return;
	started = true;

	await scan();

	// Add initial project root
	if (PROJECT_ROOT) {
		watchedProjectRoots.add(PROJECT_ROOT);
	}

	const staticPaths = [USER_CLAUDE_DIR, DEV_PLUGINS_DIR, INSTALLED_PLUGINS_DIR].filter(Boolean);

	const allPaths = [
		...staticPaths,
		...Array.from(watchedProjectRoots),
		...Array.from(watchedProjectRoots).map((r) => join(r, '.ii', 'pipelines'))
	].filter(Boolean);

	watcher = chokidar.watch(allPaths, {
		ignored: [/node_modules/, /\.git/, /dashboard\/node_modules/, /\.svelte-kit/, /build\//],
		persistent: true,
		ignoreInitial: true,
		awaitWriteFinish: {
			stabilityThreshold: 200,
			pollInterval: 100
		},
		depth: 8
	});

	const handleChange = (event: 'add' | 'change' | 'unlink') => (path: string) => {
		// Determine which project root this path belongs to
		const projectRoot = Array.from(watchedProjectRoots).find((r) => path.startsWith(r));

		// Primitives watcher
		const result = applyChange(event, path);
		if (result) {
			publish({ type: result.eventType, primitive: result.primitive, projectRoot });
		}
		// Pipeline watcher
		const pipelineResult = applyPipelineChange(event, path);
		if (pipelineResult) {
			publish({
				type: pipelineResult.eventType,
				pipelineName: pipelineResult.pipelineName,
				projectRoot
			});
		}
	};

	watcher
		.on('add', handleChange('add'))
		.on('change', handleChange('change'))
		.on('unlink', handleChange('unlink'))
		.on('error', (err: unknown) => console.error('[ii-dashboard watcher]', err));
}

export function addProjectRoot(root: string): void {
	if (watchedProjectRoots.has(root)) return;
	watchedProjectRoots.add(root);
	if (watcher) {
		watcher.add(root);
		watcher.add(join(root, '.ii', 'pipelines'));
	}
}

export async function stopWatcher(): Promise<void> {
	if (watcher) {
		await watcher.close();
		watcher = null;
		started = false;
	}
}

// Expose watched paths for the chokidar getWatched() API (useful for debugging)
export function getWatchedPaths(): Record<string, string[]> {
	return watcher?.getWatched() ?? {};
}
