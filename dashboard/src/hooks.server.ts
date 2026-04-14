import type { ServerInit } from '@sveltejs/kit';
import { startWatcher } from '$lib/server/watcher.js';

export const init: ServerInit = async () => {
	await startWatcher();
};
