import chokidar from 'chokidar';
import { DEV_PLUGINS_DIR, INSTALLED_PLUGINS_DIR, PROJECT_ROOT, USER_CLAUDE_DIR } from './config.js';
import { publish } from './events.js';
import { applyChange, scan } from './primitives.js';

let started = false;
let watcher: ReturnType<typeof chokidar.watch> | null = null;

export async function startWatcher(): Promise<void> {
	if (started) return;
	started = true;

	// Trigger initial index
	await scan();

	const watchPaths = [
		PROJECT_ROOT,
		USER_CLAUDE_DIR,
		DEV_PLUGINS_DIR,
		INSTALLED_PLUGINS_DIR
	].filter(Boolean);

	watcher = chokidar.watch(watchPaths, {
		ignored: [
			/node_modules/,
			/\.git/,
			/dashboard\/node_modules/,
			/\.svelte-kit/,
			/build\//
		],
		persistent: true,
		ignoreInitial: true,
		awaitWriteFinish: {
			stabilityThreshold: 200,
			pollInterval: 100
		},
		depth: 8
	});

	const handleChange = (event: 'add' | 'change' | 'unlink') => (path: string) => {
		const result = applyChange(event, path);
		if (result) {
			publish({ type: result.eventType, primitive: result.primitive });
		}
	};

	watcher
		.on('add', handleChange('add'))
		.on('change', handleChange('change'))
		.on('unlink', handleChange('unlink'))
		.on('error', (err: unknown) => console.error('[ii-dashboard watcher]', err));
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
