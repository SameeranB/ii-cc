import { writable } from 'svelte/store';

export type ViewId = 'composer' | 'primitives' | 'workflows' | 'runs';

export const activeView = writable<ViewId>('primitives');
export const selectedWorkflow = writable<string>('wf1');
