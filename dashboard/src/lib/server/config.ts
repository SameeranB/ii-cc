import { readFileSync } from 'fs';
import { homedir } from 'os';
import { join, resolve } from 'path';

export const USER_CLAUDE_DIR = join(homedir(), '.claude');
export const DEV_PLUGINS_DIR = join(homedir(), '.claude', 'dev-plugins');
export const INSTALLED_PLUGINS_DIR = join(homedir(), '.claude', 'plugins', 'cache');

/**
 * The current project root — set by the /ii:dashboard launcher via II_PROJECT_ROOT env var.
 * Falls back to process.cwd() parent (useful when running `npm run dev` directly from dashboard/).
 */
export const PROJECT_ROOT: string = (() => {
	if (process.env.II_PROJECT_ROOT) {
		return resolve(process.env.II_PROJECT_ROOT);
	}
	// When run with `npm run dev --prefix dashboard`, cwd is the dashboard dir
	const cwd = process.cwd();
	if (cwd.endsWith('/dashboard')) {
		return resolve(cwd, '..');
	}
	return cwd;
})();

type EnabledPlugins = Record<string, { enabled?: boolean } | boolean>;

function readEnabledPlugins(settingsPath: string): EnabledPlugins {
	try {
		const raw = readFileSync(settingsPath, 'utf-8');
		const parsed = JSON.parse(raw);
		return parsed?.enabledPlugins ?? {};
	} catch {
		return {};
	}
}

/**
 * Merged enabledPlugins: local > project > user precedence.
 * A plugin id maps to truthy iff it should be shown.
 */
export function getMergedEnabledPlugins(): EnabledPlugins {
	const user = readEnabledPlugins(join(USER_CLAUDE_DIR, 'settings.json'));
	const project = readEnabledPlugins(join(PROJECT_ROOT, '.claude', 'settings.json'));
	const local = readEnabledPlugins(join(PROJECT_ROOT, '.claude', 'settings.local.json'));
	// merge: later overwrites earlier
	return { ...user, ...project, ...local };
}

export function isPluginEnabled(pluginId: string, merged: EnabledPlugins): boolean {
	const entry = merged[pluginId];
	if (entry === undefined) return false;
	if (typeof entry === 'boolean') return entry;
	return entry.enabled !== false;
}
