/** Shared types between server and client. No server-only imports here. */

export type PrimitiveType =
	| 'agentmd'
	| 'agent'
	| 'skill'
	| 'procedure'
	| 'mcp'
	| 'hook'
	| 'command';

export type ScopeKind = 'project' | 'user' | 'plugin';

export interface Primitive {
	/** Stable opaque id for lookups */
	id: string;
	type: PrimitiveType;
	scope: ScopeKind;
	/** For plugin scope only */
	pluginName?: string;
	/** Whether this is a dev plugin */
	isDev?: boolean;
	name: string;
	description: string;
	/** Absolute filesystem path */
	path: string;
	/** Path relative to the scope root, for display */
	relPath: string;
	lineCount: number;
	/** Extra frontmatter fields (tools, model, etc.) */
	meta: Record<string, unknown>;
}

export interface PrimitiveDelta {
	type: 'add' | 'change' | 'remove';
	primitive: Primitive;
	projectRoot?: string;
}

export const PRIMITIVE_TYPES: PrimitiveType[] = [
	'agentmd', 'agent', 'skill', 'procedure', 'mcp', 'hook', 'command'
];

export const PRIMITIVE_LABELS: Record<PrimitiveType, string> = {
	agentmd: 'Agent.md',
	agent: 'Agent',
	skill: 'Skill',
	procedure: 'Procedure',
	mcp: 'MCP Server',
	hook: 'Hook',
	command: 'Command'
};

export const PRIMITIVE_ICONS: Record<PrimitiveType, string> = {
	agentmd: '≡',
	agent: '◉',
	skill: '◆',
	procedure: '⚙',
	mcp: '⬡',
	hook: '⇅',
	command: '/'
};
