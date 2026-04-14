import { existsSync, readdirSync, readFileSync } from 'fs';
import { join, relative, basename, resolve } from 'path';
import matter from 'gray-matter';
import { homedir } from 'os';

//#region src/lib/server/config.ts
var USER_CLAUDE_DIR = join(homedir(), ".claude");
var DEV_PLUGINS_DIR = join(homedir(), ".claude", "dev-plugins");
var INSTALLED_PLUGINS_DIR = join(homedir(), ".claude", "plugins", "cache");
/**
* The current project root — set by the /ii:dashboard launcher via II_PROJECT_ROOT env var.
* Falls back to process.cwd() parent (useful when running `npm run dev` directly from dashboard/).
*/
var PROJECT_ROOT = (() => {
	if (process.env.II_PROJECT_ROOT) return resolve(process.env.II_PROJECT_ROOT);
	const cwd = process.cwd();
	if (cwd.endsWith("/dashboard")) return resolve(cwd, "..");
	return cwd;
})();
function readEnabledPlugins(settingsPath) {
	try {
		const raw = readFileSync(settingsPath, "utf-8");
		return JSON.parse(raw)?.enabledPlugins ?? {};
	} catch {
		return {};
	}
}
/**
* Merged enabledPlugins: local > project > user precedence.
* A plugin id maps to truthy iff it should be shown.
*/
function getMergedEnabledPlugins() {
	const user = readEnabledPlugins(join(USER_CLAUDE_DIR, "settings.json"));
	const project = readEnabledPlugins(join(PROJECT_ROOT, ".claude", "settings.json"));
	const local = readEnabledPlugins(join(PROJECT_ROOT, ".claude", "settings.local.json"));
	return {
		...user,
		...project,
		...local
	};
}
function isPluginEnabled(pluginId, merged) {
	const entry = merged[pluginId];
	if (entry === void 0) return false;
	if (typeof entry === "boolean") return entry;
	return entry.enabled !== false;
}
//#endregion
//#region src/lib/server/scopes.ts
function getPluginName(pluginDir) {
	try {
		const raw = readFileSync(join(pluginDir, ".claude-plugin", "plugin.json"), "utf-8");
		const parsed = JSON.parse(raw);
		if (parsed?.name) return String(parsed.name);
	} catch {}
	return pluginDir.split("/").pop() ?? pluginDir;
}
function listDirs(dir) {
	if (!existsSync(dir)) return [];
	try {
		return readdirSync(dir, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => join(dir, d.name));
	} catch {
		return [];
	}
}
function getAllScopeRoots() {
	const roots = [];
	roots.push({
		scope: "project",
		root: PROJECT_ROOT
	});
	roots.push({
		scope: "user",
		root: USER_CLAUDE_DIR
	});
	for (const dir of listDirs(DEV_PLUGINS_DIR)) roots.push({
		scope: "plugin",
		root: dir,
		pluginName: getPluginName(dir),
		isDev: true
	});
	const merged = getMergedEnabledPlugins();
	for (const dir of listDirs(INSTALLED_PLUGINS_DIR)) {
		const basename = dir.split("/").pop() ?? "";
		if (Object.keys(merged).some((key) => (key === basename || basename.startsWith(key.replace("@", "_"))) && isPluginEnabled(key, merged))) roots.push({
			scope: "plugin",
			root: dir,
			pluginName: getPluginName(dir),
			isDev: false
		});
	}
	return roots;
}
//#endregion
//#region src/lib/server/primitives.ts
var cache = /* @__PURE__ */ new Map();
var initialized = false;
function makeId(scope, pluginName, type, relPath, subIndex) {
	const parts = [
		scope,
		pluginName ?? "",
		type,
		relPath
	];
	if (subIndex !== void 0) parts.push(String(subIndex));
	return parts.join(":");
}
function countLines(content) {
	return content.split("\n").length;
}
function parseMd(filePath, scope, pluginName, type, scopeRoot, isDev) {
	try {
		const raw = readFileSync(filePath, "utf-8");
		const { data } = matter(raw);
		const relPath = relative(scopeRoot, filePath);
		const name = data.name || basename(filePath, ".md");
		const description = data.description || "";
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
			meta
		};
	} catch {
		return null;
	}
}
function glob(dir, pattern) {
	if (!existsSync(dir)) return [];
	const results = [];
	try {
		const entries = readdirSync(dir, { withFileTypes: true });
		for (const entry of entries) {
			const full = join(dir, entry.name);
			if (entry.isFile() && pattern.test(entry.name)) results.push(full);
		}
	} catch {}
	return results;
}
function globRecursive(dir, filename, ignore) {
	if (!existsSync(dir)) return [];
	const results = [];
	try {
		const entries = readdirSync(dir, { withFileTypes: true });
		for (const entry of entries) {
			const full = join(dir, entry.name);
			if (ignore.test(full)) continue;
			if (entry.isFile() && entry.name === filename) results.push(full);
			else if (entry.isDirectory()) results.push(...globRecursive(full, filename, ignore));
		}
	} catch {}
	return results;
}
/** Walk one scope root and return all primitives found. */
function scanScope(sr) {
	const { scope, root, pluginName, isDev } = sr;
	const results = [];
	const parse = (f, t) => parseMd(f, scope, pluginName, t, root, isDev);
	let primitiveBase;
	if (scope === "project") primitiveBase = join(root, ".claude");
	else if (scope === "user") primitiveBase = root;
	else primitiveBase = root;
	const commandsDir = join(primitiveBase, "commands");
	for (const f of glob(commandsDir, /\.md$/)) {
		const p = parse(f, "command");
		if (p) results.push(p);
	}
	const agentsDir = join(primitiveBase, "agents");
	for (const f of glob(agentsDir, /\.md$/)) {
		const p = parse(f, "agent");
		if (p) results.push(p);
	}
	const skillsDir = join(primitiveBase, "skills");
	if (existsSync(skillsDir)) try {
		const subdirs = readdirSync(skillsDir, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => join(skillsDir, e.name));
		for (const sub of subdirs) {
			const skillFile = join(sub, "SKILL.md");
			if (existsSync(skillFile)) {
				const p = parse(skillFile, "skill");
				if (p) results.push(p);
			}
		}
	} catch {}
	const proceduresDir = scope === "plugin" ? join(root, ".claude", "primitives", "procedures") : join(primitiveBase, "primitives", "procedures");
	if (existsSync(proceduresDir)) for (const f of glob(proceduresDir, /\.py$/)) try {
		const raw = readFileSync(f, "utf-8");
		const relPath = relative(root, f);
		const name = basename(f, ".py");
		results.push({
			id: makeId(scope, pluginName, "procedure", relPath),
			type: "procedure",
			scope,
			pluginName,
			name,
			description: "",
			path: f,
			relPath,
			lineCount: countLines(raw),
			meta: {}
		});
	} catch {}
	const hookFiles = [];
	if (scope === "plugin") {
		const hooksJson = join(root, "hooks", "hooks.json");
		const pluginJson = join(root, ".claude-plugin", "plugin.json");
		if (existsSync(hooksJson)) hookFiles.push({
			file: hooksJson,
			isPlugin: true
		});
		else if (existsSync(pluginJson)) hookFiles.push({
			file: pluginJson,
			isPlugin: false
		});
	} else {
		const settingsPath = scope === "user" ? join(root, "settings.json") : join(root, ".claude", "settings.json");
		if (existsSync(settingsPath)) hookFiles.push({
			file: settingsPath,
			isPlugin: false
		});
	}
	for (const { file, isPlugin } of hookFiles) try {
		const raw = readFileSync(file, "utf-8");
		const parsed = JSON.parse(raw);
		const hooksRoot = isPlugin ? parsed.hooks : parsed.hooks ?? {};
		if (hooksRoot && typeof hooksRoot === "object") for (const [event, entries] of Object.entries(hooksRoot)) {
			if (!Array.isArray(entries)) continue;
			entries.forEach((entry, i) => {
				if (!entry || typeof entry !== "object") return;
				const matcher = entry.matcher ?? "*";
				const cmd = JSON.stringify(entry.hooks ?? entry);
				const relPath = relative(root, file);
				results.push({
					id: makeId(scope, pluginName, "hook", `${event}:${matcher}`, i),
					type: "hook",
					scope,
					pluginName,
					name: `${event}/${matcher}`,
					description: cmd,
					path: file,
					relPath,
					lineCount: 1,
					meta: {
						event,
						matcher
					}
				});
			});
		}
	} catch {}
	let mcpPath = null;
	if (scope === "project") mcpPath = join(root, ".mcp.json");
	else if (scope === "plugin") {
		const direct = join(root, ".mcp.json");
		const inPlugin = join(root, ".claude-plugin", "plugin.json");
		mcpPath = existsSync(direct) ? direct : existsSync(inPlugin) ? inPlugin : null;
	}
	if (mcpPath && existsSync(mcpPath)) try {
		const raw = readFileSync(mcpPath, "utf-8");
		const servers = JSON.parse(raw).mcpServers ?? {};
		const relPath = relative(root, mcpPath);
		for (const [serverName, serverConfig] of Object.entries(servers)) {
			const desc = typeof serverConfig === "object" && serverConfig !== null ? serverConfig.command ?? "" : "";
			results.push({
				id: makeId(scope, pluginName, "mcp", serverName),
				type: "mcp",
				scope,
				pluginName,
				name: serverName,
				description: desc,
				path: mcpPath,
				relPath,
				lineCount: 1,
				meta: typeof serverConfig === "object" ? serverConfig : {}
			});
		}
	} catch {}
	const ignorePattern = /node_modules|\.git|dashboard\/node_modules|\.ii\/research/;
	const claudeMdPaths = [join(root, "CLAUDE.md"), join(root, "AGENTS.md")];
	if (scope !== "user") claudeMdPaths.push(join(root, ".claude", "CLAUDE.md"));
	for (const f of claudeMdPaths) if (existsSync(f)) {
		const p = parse(f, "agentmd");
		if (p) results.push(p);
	}
	const agentMds = globRecursive(root, "Agent.md", ignorePattern);
	for (const f of agentMds) {
		const id = makeId(scope, pluginName, "agentmd", relative(root, f));
		if (!results.some((r) => r.id === id)) {
			const p = parse(f, "agentmd");
			if (p) results.push(p);
		}
	}
	return results;
}
async function scan() {
	if (initialized) return Array.from(cache.values());
	const roots = getAllScopeRoots();
	const all = [];
	for (const sr of roots) all.push(...scanScope(sr));
	cache = new Map(all.map((p) => [p.id, p]));
	initialized = true;
	return all;
}
/**
* Called by the watcher on file change/add/unlink.
* Returns the affected primitive (for SSE emission) or null if unrecognizable.
*/
function applyChange(event, filePath) {
	const roots = getAllScopeRoots();
	if (event === "unlink") {
		for (const [id, prim] of cache) if (prim.path === filePath) {
			cache.delete(id);
			return {
				eventType: "remove",
				primitive: prim
			};
		}
		return null;
	}
	for (const sr of roots) {
		if (!filePath.startsWith(sr.root)) continue;
		const updated = scanScope(sr);
		for (const [id, existing] of cache) if (existing.scope === sr.scope && existing.pluginName === sr.pluginName) cache.delete(id);
		for (const p of updated) cache.set(p.id, p);
		for (const p of updated) if (p.path === filePath) return {
			eventType: event === "add" ? "add" : "change",
			primitive: p
		};
		if (updated.length > 0) return {
			eventType: "change",
			primitive: updated[0]
		};
		return null;
	}
	return null;
}
/** Resolve an opaque primitive id to its absolute filesystem path, checking it stays within known scope roots. */
function resolveRawPath(id) {
	const prim = cache.get(id);
	if (!prim) return null;
	if (!getAllScopeRoots().some((sr) => prim.path.startsWith(sr.root))) return null;
	if (prim.path.includes("..")) return null;
	return prim.path;
}
/** Returns absolute path where a new primitive of the given type should be created. */
function resolveNewPrimitivePath(type, name) {
	const root = process.env.II_PROJECT_ROOT ?? process.cwd();
	switch (type) {
		case "command": return join(root, "commands", `${name}.md`);
		case "agent": return join(root, "agents", `${name}.md`);
		case "skill": return join(root, "skills", name, "SKILL.md");
		case "procedure": return join(root, ".claude", "primitives", "procedures", `${name}.py`);
		case "hook": throw new Error("Use hooks.json directly");
		case "mcp": throw new Error("Use .mcp.json directly");
		case "agentmd": {
			const claudeMd = join(root, "CLAUDE.md");
			return existsSync(claudeMd) ? join(root, name, "CLAUDE.md") : claudeMd;
		}
		default: throw new Error(`Unknown primitive type: ${type}`);
	}
}
/** Returns minimal valid scaffold content for a new primitive. */
function scaffoldContent(type, name) {
	switch (type) {
		case "command": return `---\ndescription: ${name}\n---\n\n# ${name}\n\nDescribe what this command does.\n`;
		case "agent": return `---\nname: ${name}\ndescription: \n---\n\n# ${name}\n\nAgent instructions here.\n`;
		case "skill": return `---\nname: ${name}\ndescription: \nwhen_to_use: \n---\n\n## When to use\n\n## Instructions\n`;
		case "procedure": return `# /// script\n# requires-python = ">=3.11"\n# dependencies = []\n# ///\n\n"""${name} — describe what this procedure does."""\n\nimport sys\n\n\ndef main() -> int:\n    return 0\n\n\nif __name__ == "__main__":\n    sys.exit(main())\n`;
		case "agentmd": return `# Agent Instructions\n\nProject context and conventions for Claude.\n`;
		default: return "";
	}
}

export { DEV_PLUGINS_DIR as D, INSTALLED_PLUGINS_DIR as I, PROJECT_ROOT as P, USER_CLAUDE_DIR as U, applyChange as a, scaffoldContent as b, resolveRawPath as c, resolveNewPrimitivePath as r, scan as s };
//# sourceMappingURL=primitives-BVTyRFI6.js.map
