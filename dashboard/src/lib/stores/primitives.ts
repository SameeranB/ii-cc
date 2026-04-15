import { writable, get } from 'svelte/store';
import type { Primitive, PrimitiveDelta } from '$lib/types.js';
import { activeProject } from './projects.js';

export type { Primitive, PrimitiveDelta };

export const primitives = writable<Primitive[]>([]);
export const lastUpdatedId = writable<string | null>(null);

let eventSource: EventSource | null = null;

export function initPrimitives(initial: Primitive[]) {
	primitives.set(initial);
}

export async function fetchPrimitivesForProject(root: string) {
	const res = await fetch(`/api/primitives?root=${encodeURIComponent(root)}`);
	if (res.ok) {
		const data: Primitive[] = await res.json();
		primitives.set(data);
	}
}

export function connectSSE() {
	if (eventSource) return;

	eventSource = new EventSource('/api/events');

	eventSource.onmessage = (e) => {
		try {
			const delta: PrimitiveDelta = JSON.parse(e.data);

			// Filter by active project root if event carries projectRoot.
			// Plugin/user scope events have no projectRoot — always show them.
			const ap = get(activeProject);
			if (delta.projectRoot && ap && delta.projectRoot !== ap.root) {
				return; // event is for a different project
			}

			if (delta.type === 'add' || delta.type === 'change') {
				primitives.update((list) => {
					const idx = list.findIndex((p) => p.id === delta.primitive.id);
					if (idx === -1) {
						return [...list, delta.primitive];
					}
					const next = [...list];
					next[idx] = delta.primitive;
					return next;
				});
				lastUpdatedId.set(delta.primitive.id);
				// Clear highlight after 1.5s
				setTimeout(() => lastUpdatedId.set(null), 1500);
			} else if (delta.type === 'remove') {
				primitives.update((list) => list.filter((p) => p.id !== delta.primitive.id));
			}
		} catch {
			// ignore malformed events
		}
	};

	eventSource.onerror = () => {
		// Reconnect after 3 seconds on error
		eventSource?.close();
		eventSource = null;
		setTimeout(connectSSE, 3000);
	};
}

export function disconnectSSE() {
	eventSource?.close();
	eventSource = null;
}
