import { basename } from 'path';
import { PROJECT_ROOT } from './config.js';

export interface ProjectRecord {
	root: string;
	name: string;
	registeredAt: Date;
}

// In-memory store — keyed by root path
const registry = new Map<string, ProjectRecord>();

export function registerProject(root: string): ProjectRecord {
	const record: ProjectRecord = {
		root,
		name: basename(root),
		registeredAt: new Date()
	};
	registry.set(root, record);
	return record;
}

export function getProjects(): ProjectRecord[] {
	return [...registry.values()];
}

export function getProject(root: string): ProjectRecord | undefined {
	return registry.get(root);
}

export function getFirstProject(): ProjectRecord | undefined {
	return registry.values().next().value as ProjectRecord | undefined;
}

// Auto-register from II_PROJECT_ROOT at module load
if (PROJECT_ROOT) {
	registerProject(PROJECT_ROOT);
}
