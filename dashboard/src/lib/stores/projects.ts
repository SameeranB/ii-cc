import { writable } from 'svelte/store';

export interface ProjectRecord {
	root: string;
	name: string;
	registeredAt: string;
}

const STORAGE_KEY = 'ii-active-project-root';

export const projects = writable<ProjectRecord[]>([]);
export const activeProject = writable<ProjectRecord | null>(null);

/** Set the active project and persist the choice to localStorage. */
export function setActiveProject(p: ProjectRecord): void {
	activeProject.set(p);
	try {
		localStorage.setItem(STORAGE_KEY, p.root);
	} catch {
		// ignore (SSR or storage unavailable)
	}
}

export async function fetchProjects(): Promise<void> {
	try {
		const res = await fetch('/api/projects');
		if (res.ok) {
			const list: ProjectRecord[] = await res.json();
			projects.set(list);

			// Restore previously active project if it's still registered;
			// otherwise fall back to the first project.
			activeProject.update((current) => {
				if (current) return current; // already set (e.g. from SSR seed)
				const savedRoot = (() => {
					try { return localStorage.getItem(STORAGE_KEY); } catch { return null; }
				})();
				const restored = savedRoot ? list.find((p) => p.root === savedRoot) : null;
				return restored ?? list[0] ?? null;
			});
		}
	} catch {
		// ignore network errors
	}
}
