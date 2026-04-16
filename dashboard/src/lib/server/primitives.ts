import { existsSync, readFileSync, readdirSync } from 'fs';
import { basename, join, relative } from 'path';
import matter from 'gray-matter';
import type { Primitive, PrimitiveType, ScopeKind } from '$lib/types.js';
import type { ScopeRoot } from './scopes.js';
import { getAllScopeRoots } from './scopes.js';

export type { Primitive, PrimitiveType };

// Module-level cache: id → Primitive
let cache = new Map<string, Primitive>();
let initialized = false;

function makeId(scope: ScopeKind, pluginName: string | undefined, type: PrimitiveType, relPath: string, subIndex?: number): string {
	const parts = [scope, pluginName ?? '', type, relPath];
	if (subIndex !== undefined) parts.push(String(subIndex));
	return parts.join(':');
}

function countLines(content: string): number {
	return content.split('\n').length;
}

/** Extract frontmatter fields, falling back to regex when YAML is malformed. */
function parseFrontmatter(raw: string): Record<string, unknown> {
	try {
		return matter(raw).data;
	} catch {
		// YAML parse error (e.g. unquoted "key: value" in a string field).
		// Fall back to simple line-by-line extraction so the primitive still surfaces.
		const block = raw.match(/^---[\r\n]([\s\S]*?)[\r\n]---/)?.[1] ?? '';
		const data: Record<string, unknown> = {};
		for (const line of block.split(/\r?\n/)) {
			const m = line.match(/^([\w-]+):\s+(.+)$/);
			if (m) data[m[1]] = m[2].replace(/^["']|["']$/g, '');
		}
		return data;
	}
}

function parseMd(filePath: string, scope: ScopeKind, pluginName: string | undefined, type: PrimitiveType, scopeRoot: string, isDev?: boolean): Primitive | null {
	try {
		const raw = readFileSync(filePath, 'utf-8');
		const data = parseFrontmatter(raw);
		const relPath = relative(scopeRoot, filePath);
		const name: string = (data.name as string) || basename(filePath, '.md');
		const description: string = (data.description as string) || '';
		const { name: _n, description: _d, ...meta } = data;
		return {
			id: makeId(scope, pluginName, type, relPath),
			type,
			scope,
			pluginName,
			isDev,
			name,
			description,
			path: filePath,
			relPath,
			lineCount: countLines(raw),
			meta: meta as Record<string, unknown>
		};
	} catch {
		return null;
	}
}

function glob(dir: string, pattern: RegExp): string[] {
	if (!existsSync(dir)) return [];
	const results: string[] = [];
	try {
		const entries = readdirSync(dir, { withFileTypes: true });
		for (const entry of entries) {
			const full = join(dir, entry.name);
			if (entry.isFile() && pattern.test(entry.name)) {
				results.push(full);
			}
		}
	} catch {
		// directory not accessible
	}
	return results;
}

function globRecursive(dir: string, filename: string, ignore: RegExp): string[] {
	if (!existsSync(dir)) return [];
	const results: string[] = [];
	try {
		const entries = readdirSync(dir, { withFileTypes: true });
		for (const entry of entries) {
			const full = join(dir, entry.name);
			if (ignore.test(full)) continue;
			if (entry.isFile() && entry.name === filename) {
				results.push(full);
			} else if (entry.isDirectory()) {
				results.push(...globRecursive(full, filename, ignore));
			}
		}
	} catch {
		// skip
	}
	return results;
}

/** Walk one scope root and return all primitives found. */
function scanScope(sr: ScopeRoot): Primitive[] {
	const { scope, root, pluginName, isDev } = sr;
	const results: Primitive[] = [];

	// Convenience wrapper that threads isDev through parseMd
	const parse = (f: string, t: PrimitiveType) => parseMd(f, scope, pluginName, t, root, isDev);

	// Determine the .claude subdirectory (for project/user scopes)
	// For project scope: commands/agents/skills are under .claude/, hooks in .claude/settings.json
	// For user scope: same layout under ~/.claude/
	// For plugin scope: directly under plugin root
	let primitiveBase: string;
	if (scope === 'project') {
		primitiveBase = join(root, '.claude');
	} else if (scope === 'user') {
		primitiveBase = root; // ~/.claude/ is already the primitive base
	} else {
		primitiveBase = root; // plugin root
	}

	// --- commands/**/*.md (recursive — supports subdirectory grouping like commands/pipelines/) ---
	const commandsDir = join(primitiveBase, 'commands');
	if (existsSync(commandsDir)) {
		const walkCommands = (dir: string) => {
			try {
				for (const entry of readdirSync(dir, { withFileTypes: true })) {
					const full = join(dir, entry.name);
					if (entry.isDirectory()) {
						walkCommands(full);
					} else if (entry.isFile() && entry.name.endsWith('.md')) {
						const p = parse(full, 'command');
						if (p) results.push(p);
					}
				}
			} catch { /* skip */ }
		};
		walkCommands(commandsDir);
	}

	// --- agents/*.md ---
	const agentsDir = join(primitiveBase, 'agents');
	for (const f of glob(agentsDir, /\.md$/)) {
		const p = parse(f, 'agent');
		if (p) results.push(p);
	}

	// --- skills/*/SKILL.md ---
	const skillsDir = join(primitiveBase, 'skills');
	if (existsSync(skillsDir)) {
		try {
			const subdirs = (readdirSync(skillsDir, { withFileTypes: true }) as { isDirectory(): boolean; name: string }[])
				.filter((e) => e.isDirectory())
				.map((e) => join(skillsDir, e.name));
			for (const sub of subdirs) {
				const skillFile = join(sub, 'SKILL.md');
				if (existsSync(skillFile)) {
					const p = parse(skillFile, 'skill');
					if (p) results.push(p);
				}
			}
		} catch {
			// skip
		}
	}

	// --- procedures (plugin: <plugin-root>/primitives/procedures/*.py; project/user: .claude/primitives/procedures/*.py) ---
	const proceduresDir = scope === 'plugin'
		? join(root, 'primitives', 'procedures')
		: join(primitiveBase, 'primitives', 'procedures');
	if (existsSync(proceduresDir)) {
		for (const f of glob(proceduresDir, /\.py$/)) {
			try {
				const raw = readFileSync(f, 'utf-8');
				const relPath = relative(root, f);
				const name = basename(f, '.py');
				results.push({
					id: makeId(scope, pluginName, 'procedure', relPath),
					type: 'procedure',
					scope,
					pluginName,
					name,
					description: '',
					path: f,
					relPath,
					lineCount: countLines(raw),
					meta: {}
				});
			} catch {
				// skip
			}
		}
	}

	// --- hooks: from settings.json (project/user) or hooks/hooks.json (plugin) ---
	const hookFiles: Array<{ file: string; isPlugin: boolean }> = [];
	if (scope === 'plugin') {
		const hooksJson = join(root, 'hooks', 'hooks.json');
		const pluginJson = join(root, '.claude-plugin', 'plugin.json');
		if (existsSync(hooksJson)) hookFiles.push({ file: hooksJson, isPlugin: true });
		else if (existsSync(pluginJson)) hookFiles.push({ file: pluginJson, isPlugin: false });
	} else {
		const settingsPath = scope === 'user'
			? join(root, 'settings.json')
			: join(root, '.claude', 'settings.json');
		if (existsSync(settingsPath)) hookFiles.push({ file: settingsPath, isPlugin: false });
	}

	for (const { file, isPlugin } of hookFiles) {
		try {
			const raw = readFileSync(file, 'utf-8');
			const parsed = JSON.parse(raw);
			// hooks.json shape: { hooks: { EventName: [ { matcher, hooks: [{type, command}] } ] } }
			// settings.json shape: { hooks: { EventName: [ { matcher, hooks: [...] } ] } }
			// plugin.json might have top-level "hooks" key too
			const hooksRoot = isPlugin ? parsed.hooks : (parsed.hooks ?? {});
			if (hooksRoot && typeof hooksRoot === 'object') {
				for (const [event, entries] of Object.entries(hooksRoot)) {
					if (!Array.isArray(entries)) continue;
					entries.forEach((entry, i) => {
						if (!entry || typeof entry !== 'object') return;
						const matcher: string = (entry as Record<string, unknown>).matcher as string ?? '*';
						const cmd = JSON.stringify((entry as Record<string, unknown>).hooks ?? entry);
						const relPath = relative(root, file);
						results.push({
							id: makeId(scope, pluginName, 'hook', `${event}:${matcher}`, i),
							type: 'hook',
							scope,
							pluginName,
							name: `${event}/${matcher}`,
							description: cmd,
							path: file,
							relPath,
							lineCount: 1,
							meta: { event, matcher }
						});
					});
				}
			}
		} catch {
			// skip unparseable files
		}
	}

	// --- MCP servers: .mcp.json (project root for project scope; plugin root for plugins) ---
	let mcpPath: string | null = null;
	if (scope === 'project') {
		mcpPath = join(root, '.mcp.json');
	} else if (scope === 'plugin') {
		const direct = join(root, '.mcp.json');
		const inPlugin = join(root, '.claude-plugin', 'plugin.json');
		mcpPath = existsSync(direct) ? direct : (existsSync(inPlugin) ? inPlugin : null);
	}
	// user scope: MCP in ~/.claude.json, not .mcp.json — skip for now (different shape)

	if (mcpPath && existsSync(mcpPath)) {
		try {
			const raw = readFileSync(mcpPath, 'utf-8');
			const parsed = JSON.parse(raw);
			// .mcp.json: { mcpServers: { name: { command, args, env } } }
			// plugin.json: may have top-level mcpServers too
			const servers: Record<string, unknown> = parsed.mcpServers ?? {};
			const relPath = relative(root, mcpPath);
			for (const [serverName, serverConfig] of Object.entries(servers)) {
				const desc = typeof serverConfig === 'object' && serverConfig !== null
					? ((serverConfig as Record<string, unknown>).command as string ?? '')
					: '';
				results.push({
					id: makeId(scope, pluginName, 'mcp', serverName),
					type: 'mcp',
					scope,
					pluginName,
					name: serverName,
					description: desc,
					path: mcpPath,
					relPath,
					lineCount: 1,
					meta: typeof serverConfig === 'object' ? serverConfig as Record<string, unknown> : {}
				});
			}
		} catch {
			// skip
		}
	}

	// --- Agent.md / CLAUDE.md / AGENTS.md → agentmd ---
	const ignorePattern = /node_modules|\.git|dashboard\/node_modules|\.ii\/research/;

	// CLAUDE.md at scope root or .claude/ dir
	const claudeMdPaths = [
		join(root, 'CLAUDE.md'),
		join(root, 'AGENTS.md'),
	];
	if (scope !== 'user') {
		claudeMdPaths.push(join(root, '.claude', 'CLAUDE.md'));
	}
	for (const f of claudeMdPaths) {
		if (existsSync(f)) {
			const p = parse(f, 'agentmd');
			if (p) results.push(p);
		}
	}

	// Recursive Agent.md scan (less common — plugins, project subdirs)
	const agentMds = globRecursive(root, 'Agent.md', ignorePattern);
	for (const f of agentMds) {
		// Skip if we already have it as CLAUDE.md path (unlikely but possible)
		const relPath = relative(root, f);
		const id = makeId(scope, pluginName, 'agentmd', relPath);
		if (!results.some((r) => r.id === id)) {
			const p = parse(f, 'agentmd');
			if (p) results.push(p);
		}
	}

	return results;
}

export async function scan(projectRoot?: string): Promise<Primitive[]> {
	// When a specific projectRoot override is given, skip the shared cache
	if (projectRoot) {
		const roots = getAllScopeRoots(projectRoot);
		const all: Primitive[] = [];
		for (const sr of roots) {
			all.push(...scanScope(sr));
		}
		return all;
	}

	if (initialized) {
		return Array.from(cache.values());
	}
	const roots = getAllScopeRoots();
	const all: Primitive[] = [];
	for (const sr of roots) {
		all.push(...scanScope(sr));
	}
	cache = new Map(all.map((p) => [p.id, p]));
	initialized = true;
	return all;
}

/**
 * Called by the watcher on file change/add/unlink.
 * Returns the affected primitive (for SSE emission) or null if unrecognizable.
 */
export function applyChange(
	event: 'add' | 'change' | 'unlink',
	filePath: string
): { eventType: 'add' | 'change' | 'remove'; primitive: Primitive } | null {
	const roots = getAllScopeRoots();

	if (event === 'unlink') {
		// Find the primitive that owned this path
		for (const [id, prim] of cache) {
			if (prim.path === filePath) {
				cache.delete(id);
				return { eventType: 'remove', primitive: prim };
			}
		}
		return null;
	}

	// For add/change: find the scope root this file belongs to, re-scan that scope
	for (const sr of roots) {
		if (!filePath.startsWith(sr.root)) continue;

		// Re-scan the entire scope to pick up adds/changes
		const updated = scanScope(sr);
		// Update cache entries for this scope
		for (const [id, existing] of cache) {
			if (existing.scope === sr.scope && existing.pluginName === sr.pluginName) {
				cache.delete(id);
			}
		}
		for (const p of updated) {
			cache.set(p.id, p);
		}

		// Return the specific primitive for the changed file
		for (const p of updated) {
			if (p.path === filePath) {
				return { eventType: event === 'add' ? 'add' : 'change', primitive: p };
			}
		}
		// File didn't map to a primitive directly (e.g. hooks.json change)
		// Return the first affected primitive as a proxy
		if (updated.length > 0) {
			return { eventType: 'change', primitive: updated[0] };
		}
		return null;
	}

	return null;
}

export function getCached(): Primitive[] {
	return Array.from(cache.values());
}

export function getPrimitiveByPath(absolutePath: string): Primitive | undefined {
	for (const p of cache.values()) {
		if (p.path === absolutePath) return p;
	}
	return undefined;
}

/** Resolve an opaque primitive id to its absolute filesystem path, checking it stays within known scope roots. */
export function resolveRawPath(id: string): string | null {
	const prim = cache.get(id);
	if (!prim) return null;

	// Sanity-check: path must be under a known scope root
	const roots = getAllScopeRoots();
	if (!roots.some((sr) => prim.path.startsWith(sr.root))) return null;

	// Guard against path traversal (belt-and-suspenders)
	if (prim.path.includes('..')) return null;

	return prim.path;
}

/** Force a re-scan on next call to scan() */
export function invalidate(): void {
	initialized = false;
	cache.clear();
}

/** Returns absolute path where a new primitive of the given type should be created. */
export function resolveNewPrimitivePath(type: string, name: string): string {
	const root = process.env.II_PROJECT_ROOT ?? process.cwd();
	switch (type) {
		case 'command':
			return join(root, 'commands', `${name}.md`);
		case 'agent':
			return join(root, 'agents', `${name}.md`);
		case 'skill':
			return join(root, 'skills', name, 'SKILL.md');
		case 'procedure':
			return join(root, '.claude', 'primitives', 'procedures', `${name}.py`);
		case 'hook':
			throw new Error('Use hooks.json directly');
		case 'mcp':
			throw new Error('Use .mcp.json directly');
		case 'agentmd': {
			const claudeMd = join(root, 'CLAUDE.md');
			return existsSync(claudeMd) ? join(root, name, 'CLAUDE.md') : claudeMd;
		}
		default:
			throw new Error(`Unknown primitive type: ${type}`);
	}
}

/** Returns minimal valid scaffold content for a new primitive. */
export function scaffoldContent(type: string, name: string): string {
	switch (type) {
		case 'command':
			return `---\ndescription: ${name}\n---\n\n# ${name}\n\nDescribe what this command does.\n`;
		case 'agent':
			return `---\nname: ${name}\ndescription: \n---\n\n# ${name}\n\nAgent instructions here.\n`;
		case 'skill':
			return `---\nname: ${name}\ndescription: \nwhen_to_use: \n---\n\n## When to use\n\n## Instructions\n`;
		case 'procedure':
			return `# /// script\n# requires-python = ">=3.11"\n# dependencies = []\n# ///\n\n"""${name} — describe what this procedure does."""\n\nimport sys\n\n\ndef main() -> int:\n    return 0\n\n\nif __name__ == "__main__":\n    sys.exit(main())\n`;
		case 'agentmd':
			return `# Agent Instructions\n\nProject context and conventions for Claude.\n`;
		default:
			return '';
	}
}
