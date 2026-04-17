<script lang="ts">
	import { onMount, onDestroy } from 'svelte';

	interface Props {
		sessionId?: string;
		cmd?: string;
		args?: string;
		cwd?: string;
	}

	let { sessionId, cmd, cwd, args }: Props = $props();

	let containerEl: HTMLDivElement;
	let terminal: any = null;
	let fitAddon: any = null;
	let ws: WebSocket | null = null;

	onMount(async () => {
		const { Terminal } = await import('@xterm/xterm');
		const { FitAddon } = await import('@xterm/addon-fit');

		// Load xterm CSS
		await import('@xterm/xterm/css/xterm.css');

		terminal = new Terminal({
			cursorBlink: true,
			fontSize: 13,
			fontFamily: 'Menlo, Monaco, "Courier New", monospace',
			theme: {
				background: '#1e1e2e',
				foreground: '#cdd6f4',
				cursor: '#f5e0dc',
				selectionBackground: '#585b7066'
			}
		});

		fitAddon = new FitAddon();
		terminal.loadAddon(fitAddon);
		terminal.open(containerEl);
		fitAddon.fit();

		// Build WebSocket URL
		const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
		const params = new URLSearchParams();
		if (sessionId) params.set('id', sessionId);
		if (cmd) params.set('cmd', cmd);
		if (cwd) params.set('cwd', cwd);
		if (args) params.set('args', args);

		ws = new WebSocket(`${proto}//${location.host}/api/pty?${params}`);
		ws.binaryType = 'arraybuffer';

		ws.onopen = () => {
			if (fitAddon && terminal) {
				ws!.send(JSON.stringify({ type: 'resize', cols: terminal.cols, rows: terminal.rows }));
			}
		};

		ws.onmessage = (ev: MessageEvent) => {
			const data = typeof ev.data === 'string' ? ev.data : new TextDecoder().decode(ev.data);
			terminal?.write(data);
		};

		ws.onclose = () => {
			terminal?.write('\r\n\x1b[90m[Disconnected]\x1b[0m');
		};

		// Terminal input -> WebSocket
		terminal.onData((data: string) => {
			if (ws?.readyState === WebSocket.OPEN) {
				ws.send(data);
			}
		});

		// Handle resize
		const resizeObserver = new ResizeObserver(() => {
			fitAddon?.fit();
			if (ws?.readyState === WebSocket.OPEN && terminal) {
				ws.send(JSON.stringify({ type: 'resize', cols: terminal.cols, rows: terminal.rows }));
			}
		});
		resizeObserver.observe(containerEl);

		return () => {
			resizeObserver.disconnect();
		};
	});

	onDestroy(() => {
		ws?.close();
		terminal?.dispose();
	});
</script>

<div bind:this={containerEl} class="w-full h-full min-h-[200px]"></div>
