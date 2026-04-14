import { writable } from 'svelte/store';
import type { PrimitiveType, ScopeKind } from '$lib/types.js';

export type { PrimitiveType, ScopeKind };

export interface FilterState {
	scopes: Set<string>; // 'project' | 'user' | 'plugin-dev' | 'plugin-installed'
	types: Set<PrimitiveType>;
	activeType: PrimitiveType | 'all';
}

// All scopes active by default
const ALL_SCOPES = new Set(['project', 'user', 'plugin-dev', 'plugin-installed']);
const ALL_TYPES = new Set<PrimitiveType>(['agentmd', 'agent', 'skill', 'procedure', 'mcp', 'hook', 'command']);

export const filters = writable<FilterState>({
	scopes: new Set(ALL_SCOPES),
	types: new Set(ALL_TYPES),
	activeType: 'all',
});

export function toggleScope(scope: string) {
	filters.update((f) => {
		const next = new Set(f.scopes);
		if (next.has(scope)) {
			// Keep at least one scope active
			if (next.size > 1) next.delete(scope);
		} else {
			next.add(scope);
		}
		return { ...f, scopes: next };
	});
}

export function toggleType(type: PrimitiveType) {
	filters.update((f) => {
		const next = new Set(f.types);
		if (next.has(type)) {
			if (next.size > 1) next.delete(type);
		} else {
			next.add(type);
		}
		return { ...f, types: next };
	});
}

/** Map a primitive to a filter scope key */
export function primitiveFilterScope(p: { scope: ScopeKind; isDev?: boolean }): string {
	if (p.scope === 'project') return 'project';
	if (p.scope === 'user') return 'user';
	return 'plugin-installed'; // default; overridden in derived stores
}
