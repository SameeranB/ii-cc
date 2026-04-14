import { t as publish } from "../chunks/events.js";
import { a as scan, c as PROJECT_ROOT, l as USER_CLAUDE_DIR, o as DEV_PLUGINS_DIR, s as INSTALLED_PLUGINS_DIR, t as applyChange } from "../chunks/primitives.js";
import chokidar from "chokidar";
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
//#endregion
export { init };
