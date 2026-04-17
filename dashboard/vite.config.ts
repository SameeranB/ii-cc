import { sveltekit } from '@sveltejs/kit/vite';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vitest/config';
import type { Plugin } from 'vite';

function ptyWebSocketPlugin(): Plugin {
	return {
		name: 'ii-pty-websocket',
		configureServer(server) {
			server.httpServer?.on('listening', async () => {
				const { attachPtyServer } = await import('./src/lib/server/pty.js');
				attachPtyServer(server.httpServer as any);
			});
		}
	};
}

export default defineConfig({
	plugins: [tailwindcss(), ptyWebSocketPlugin(), sveltekit()],
	server: {
		port: 11011
	},
	ssr: {
		external: ['node-pty', 'ws']
	},
	test: {
		include: ['src/**/*.test.ts'],
		environment: 'node'
	}
});
