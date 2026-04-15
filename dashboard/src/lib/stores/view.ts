import { writable } from 'svelte/store';

export type ViewId = 'composer' | 'primitives' | 'workflows' | 'runs';

export const activeView = writable<ViewId>('primitives');

/** Name (stem) of the currently selected pipeline, or null if none. */
export const selectedPipeline = writable<string | null>(null);

/**
 * runSeq for the currently loaded pipeline graph.
 * Updated by ComposerView when it loads pipeline data.
 * Used by +layout.svelte, Toolbar, and ComposerSidebar for the run simulation.
 */
export const currentRunSeq = writable<string[]>([]);
