import { p as publish } from './events-ChArd2ZL.js';
import { s as scan, P as PROJECT_ROOT, U as USER_CLAUDE_DIR, D as DEV_PLUGINS_DIR, I as INSTALLED_PLUGINS_DIR, a as applyChange } from './primitives-BVTyRFI6.js';
import chokidar from 'chokidar';
import 'fs';
import 'path';
import 'gray-matter';
import 'os';

//#region src/lib/server/watcher.ts
var started = false;
var watcher = null;
async function startWatcher() {
	if (started) return;
	started = true;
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
	const handleChange = (event) => (path) => {
		const result = applyChange(event, path);
		if (result) publish({
			type: result.eventType,
			primitive: result.primitive
		});
	};
	watcher.on("add", handleChange("add")).on("change", handleChange("change")).on("unlink", handleChange("unlink")).on("error", (err) => console.error("[ii-dashboard watcher]", err));
}
//#endregion
//#region src/hooks.server.ts
var init = async () => {
	await startWatcher();
};

export { init };
//# sourceMappingURL=hooks.server-DLeQ-quW.js.map
