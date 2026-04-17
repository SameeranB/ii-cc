<script lang="ts">
	export let running = false;
	export let step = -1;
	import { currentRunSeq } from '$lib/stores/view.js';
	import { toggleTerminal, terminalOpen } from '$lib/stores/terminal.js';
</script>

<div class="status-bar">
	<div class="status-left">
		<button class="terminal-toggle" class:active={$terminalOpen} on:click={toggleTerminal} title="Toggle Terminal">
			⌘
		</button>
		<span class="dot green"></span>
		<span class="status-text">AlphaEngage</span>
		<span class="status-muted">3 sessions</span>
	</div>

	<div class="status-center">
		{#if running}
			<span class="dot amber pulse"></span>
			<span class="status-mono amber">step {Math.min(step + 1, $currentRunSeq.length)}/{$currentRunSeq.length}</span>
		{:else}
			<span class="status-mono muted">idle</span>
		{/if}
	</div>

	<div class="status-right">
		<span class="status-mono muted">148k tok today</span>
		<span class="status-sep">·</span>
		<span class="status-mono muted">$0.86</span>
		<span class="status-sep">·</span>
		<span class="status-mono muted">5 workflows</span>
	</div>
</div>

<style>
	.status-bar {
		height: 22px;
		background: var(--color-base-200, #10141e);
		border-top: 1px solid var(--color-neutral, #1e2840);
		display: flex;
		align-items: center;
		padding: 0 10px;
		flex-shrink: 0;
		gap: 0;
	}

	.status-left, .status-right {
		display: flex;
		align-items: center;
		gap: 5px;
		flex: 1;
	}

	.status-right {
		justify-content: flex-end;
	}

	.status-center {
		display: flex;
		align-items: center;
		gap: 4px;
		flex: 1;
		justify-content: center;
	}

	.dot {
		width: 6px;
		height: 6px;
		border-radius: 50%;
		display: inline-block;
		flex-shrink: 0;
	}

	.dot.green { background: #3fb950; }
	.dot.amber { background: #d4a017; }
	.dot.pulse { animation: pulse 1s ease infinite; }

	.status-text {
		font-size: 10px;
		color: #c5d5ee;
	}

	.status-muted {
		font-size: 10px;
		color: #45607f;
	}

	.status-mono {
		font-family: 'IBM Plex Mono', monospace;
		font-size: 10px;
	}

	.status-mono.amber { color: #d4a017; }
	.status-mono.muted { color: #45607f; }

	.status-sep {
		color: #1e2840;
		font-size: 10px;
	}

	.terminal-toggle {
		background: none;
		border: none;
		color: #45607f;
		font-size: 11px;
		cursor: pointer;
		padding: 0 4px;
		line-height: 1;
	}

	.terminal-toggle:hover, .terminal-toggle.active {
		color: #c5d5ee;
	}
</style>
