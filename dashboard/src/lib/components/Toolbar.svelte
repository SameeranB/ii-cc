<script lang="ts">
	import type { ViewId } from '$lib/stores/view.js';
	import { RUN_SEQ } from '$lib/mock.js';
	import { newPrimitiveModal } from '$lib/stores/modal.js';

	export let view: ViewId;
	export let running = false;
	export let step = -1;
	export let onRun: () => void = () => {};

	const titles: Record<ViewId, string> = {
		composer:   'Feature Scaffold',
		primitives: 'Primitives Library',
		workflows:  'Workflows',
		runs:       'Run History',
	};
</script>

<div class="toolbar">
	<span class="title">{titles[view]}</span>
	{#if view === 'composer'}
		<span class="badge">v7</span>
	{/if}

	<div class="spacer"></div>

	{#if view === 'composer' && !running}
		<div class="btn-row">
			<button class="ghost-btn">+ Node</button>
			<button class="ghost-btn">⎇ Branch</button>
			<button class="ghost-btn">✓ Verify</button>
			<div class="divider"></div>
			<button class="run-btn" on:click={onRun}>▶ Run</button>
		</div>
	{/if}

	{#if view === 'composer' && running}
		<div class="running-indicator">
			<span class="pulse-dot">●</span>
			<span class="running-text">Running step {Math.min(step + 1, RUN_SEQ.length)}/{RUN_SEQ.length}</span>
		</div>
	{/if}

	{#if view === 'primitives'}
		<button class="new-btn" on:click={() => newPrimitiveModal.set(true)}>＋ New</button>
	{/if}
</div>

<style>
	.toolbar {
		height: 40px;
		background: var(--color-base-200, #10141e);
		border-bottom: 1px solid var(--color-neutral, #1e2840);
		display: flex;
		align-items: center;
		padding: 0 14px;
		gap: 8px;
		flex-shrink: 0;
	}

	.title {
		font-size: 12px;
		font-weight: 500;
		color: #c5d5ee;
	}

	.badge {
		font-size: 10px;
		font-family: 'IBM Plex Mono', monospace;
		color: #45607f;
		background: #141925;
		border: 1px solid #1e2840;
		border-radius: 4px;
		padding: 1px 6px;
	}

	.spacer { flex: 1; }

	.btn-row {
		display: flex;
		gap: 4px;
		align-items: center;
	}

	.ghost-btn {
		padding: 3px 10px;
		background: transparent;
		border: 1px solid #1e2840;
		border-radius: 5px;
		color: #45607f;
		font-size: 11px;
		cursor: pointer;
		font-family: 'IBM Plex Sans', sans-serif;
	}

	.ghost-btn:hover {
		border-color: #28364f;
		color: #c5d5ee;
	}

	.divider {
		width: 1px;
		height: 20px;
		background: #1e2840;
		margin: 0 4px;
	}

	.run-btn {
		padding: 3px 12px;
		background: rgba(63, 185, 80, 0.1);
		border: 1px solid rgba(63, 185, 80, 0.3);
		border-radius: 5px;
		color: #3fb950;
		font-size: 11px;
		font-weight: 500;
		cursor: pointer;
		font-family: 'IBM Plex Sans', sans-serif;
	}

	.run-btn:hover {
		background: rgba(63, 185, 80, 0.18);
	}

	.running-indicator {
		display: flex;
		align-items: center;
		gap: 6px;
		font-size: 11px;
		color: #d4a017;
	}

	.pulse-dot {
		animation: pulse 1s ease infinite;
	}

	.running-text {
		font-family: 'IBM Plex Mono', monospace;
	}

	.new-btn {
		padding: 3px 12px;
		background: rgba(68, 147, 248, 0.1);
		border: 1px solid rgba(68, 147, 248, 0.3);
		border-radius: 5px;
		color: #4493f8;
		font-size: 11px;
		font-weight: 500;
		cursor: pointer;
		font-family: 'IBM Plex Sans', sans-serif;
	}

	.new-btn:hover {
		background: rgba(68, 147, 248, 0.18);
	}
</style>
