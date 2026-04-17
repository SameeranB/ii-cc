<script lang="ts">
	import '../app.css';
	import ActivityBar from '$lib/components/ActivityBar.svelte';
	import Sidebar from '$lib/components/Sidebar.svelte';
	import Toolbar from '$lib/components/Toolbar.svelte';
	import StatusBar from '$lib/components/StatusBar.svelte';
	import TerminalPanel from '$lib/components/TerminalPanel.svelte';
	import { activeView } from '$lib/stores/view.js';
	import { terminalOpen } from '$lib/stores/terminal.js';

	import { currentRunSeq } from '$lib/stores/view.js';

	// Run simulation state — hoisted here so Toolbar + StatusBar + ComposerView share it
	let running = false;
	let step = -1;
	let simTimer: ReturnType<typeof setTimeout> | null = null;

	function startRun() {
		if (running) return;
		step = 0;
		running = true;
		tick();
	}

	function tick() {
		if (step >= $currentRunSeq.length) {
			setTimeout(() => { running = false; step = -1; }, 800);
			return;
		}
		simTimer = setTimeout(() => {
			step++;
			tick();
		}, step === 0 ? 250 : 950);
	}

	// Pass run state down via context so ComposerView can receive it
	import { setContext } from 'svelte';
	import { writable } from 'svelte/store';

	const runCtx = writable({ running, step });
	$: runCtx.set({ running, step });
	setContext('run', runCtx);
	setContext('startRun', startRun);
</script>

<div class="app-shell">
	<ActivityBar />

	<Sidebar view={$activeView} {running} {step} />

	<div class="main-area">
		<Toolbar view={$activeView} {running} {step} onRun={startRun} />

		<div class="content-area">
			<slot />
		</div>

		{#if $terminalOpen}
			<TerminalPanel />
		{/if}

		<StatusBar {running} {step} />
	</div>
</div>

<style>
	.app-shell {
		display: flex;
		height: 100vh;
		background: #0c0f16;
		color: #c5d5ee;
		overflow: hidden;
	}

	.main-area {
		flex: 1;
		display: flex;
		flex-direction: column;
		overflow: hidden;
		min-width: 0;
	}

	.content-area {
		flex: 1;
		overflow: hidden;
		display: flex;
	}
</style>
