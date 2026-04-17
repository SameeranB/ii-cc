import { writable } from 'svelte/store';

export const terminalOpen = writable(false);

export function toggleTerminal() {
	terminalOpen.update((v) => !v);
}
