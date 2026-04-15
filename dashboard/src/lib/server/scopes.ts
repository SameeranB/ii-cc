import { existsSync, readdirSync, readFileSync } from 'fs';
import { join } from 'path';
import type { ScopeKind } from '$lib/types.js';
import {
	DEV_PLUGINS_DIR,
	INSTALLED_PLUGINS_DIR,
	PROJECT_ROOT,
	USER_CLAUDE_DIR,
	getMergedEnabledPlugins,
	isPluginEnabled
} from './config.js';

export type { ScopeKind };

export interface ScopeRoot {
	scope: ScopeKind;
	/** Absolute path to the scope's root directory */
	root: string;
	/** For plugin scopes: display name (from plugin.json or dir basename) */
	pluginName?: string;
	/** For plugin scopes: whether this is a dev plugin */
	isDev?: boolean;
}

function getPluginName(pluginDir: string): string {
	try {
		const manifestPath = join(pluginDir, '.claude-plugin', 'plugin.json');
		const raw = readFileSync(manifestPath, 'utf-8');
		const parsed = JSON.parse(raw);
		if (parsed?.name) return String(parsed.name);
	} catch {
		// fall through
	}
	// fallback to directory basename
	return pluginDir.split('/').pop() ?? pluginDir;
}

function listDirs(dir: string): string[] {
	if (!existsSync(dir)) return [];
	try {
		return (readdirSync(dir, { withFileTypes: true }) as { isDirectory(): boolean; name: string }[])
			.filter((d) => d.isDirectory())
			.map((d) => join(dir, d.name));
	} catch {
		return [];
	}
}

export function getAllScopeRoots(projectRoot?: string): ScopeRoot[] {
	const roots: ScopeRoot[] = [];

	// 1. Project scope
	roots.push({ scope: 'project', root: projectRoot ?? PROJECT_ROOT });

	// 2. User scope
	roots.push({ scope: 'user', root: USER_CLAUDE_DIR });

	// 3. Dev plugins — always included
	for (const dir of listDirs(DEV_PLUGINS_DIR)) {
		roots.push({
			scope: 'plugin',
			root: dir,
			pluginName: getPluginName(dir),
			isDev: true
		});
	}

	// 4. Installed plugins — filtered by enabledPlugins
	const merged = getMergedEnabledPlugins();
	for (const dir of listDirs(INSTALLED_PLUGINS_DIR)) {
		const basename = dir.split('/').pop() ?? '';
		// Cache dirs may be structured as <plugin-id>/<version>/ — check direct match
		// and also check if any enabledPlugins key prefix-matches
		const enabled = Object.keys(merged).some(
			(key) => (key === basename || basename.startsWith(key.replace('@', '_'))) && isPluginEnabled(key, merged)
		);
		if (enabled) {
			roots.push({
				scope: 'plugin',
				root: dir,
				pluginName: getPluginName(dir),
				isDev: false
			});
		}
	}

	return roots;
}
