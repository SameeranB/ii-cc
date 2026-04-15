<script lang="ts">
	import { onMount, onDestroy } from 'svelte';
	import { selectedPipeline, currentRunSeq } from '$lib/stores/view.js';
	import { activeProject } from '$lib/stores/projects.js';

	export let running = false;
	export let step = -1;

	interface PipelineSummary {
		name: string;
		path: string;
		description: string | null;
		stepCount: number;
	}

	let pipelines: PipelineSummary[] = [];
	let eventSource: EventSource | null = null;

	async function fetchPipelines() {
		try {
			const rootParam = $activeProject ? `?root=${encodeURIComponent($activeProject.root)}` : '';
			const res = await fetch(`/api/pipelines${rootParam}`);
			if (res.ok) {
				pipelines = await res.json();
				// Auto-select first pipeline if none selected
				if ($selectedPipeline === null && pipelines.length > 0) {
					selectedPipeline.set(pipelines[0].name);
				}
			}
		} catch {
			// silently ignore network errors
		}
	}

	// Re-fetch pipelines when active project changes
	$: if ($activeProject) fetchPipelines();

	onMount(() => {
		fetchPipelines();

		// Subscribe to SSE for live pipeline changes
		eventSource = new EventSource('/api/events');
		eventSource.onmessage = (e) => {
			try {
				const event = JSON.parse(e.data);
				if (event.type === 'pipeline:changed' || event.type === 'pipeline:deleted') {
					fetchPipelines();
				}
			} catch {
				// ignore malformed events
			}
		};
	});

	onDestroy(() => {
		eventSource?.close();
	});

	$: pl = pipelines.find((p) => p.name === $selectedPipeline);
	$: runSeqLength = $currentRunSeq.length;
</script>

<div class="composer-sidebar">
	<!-- Pipeline list -->
	<div class="wf-list">
		<div class="section-label">PIPELINES</div>
		{#if pipelines.length === 0}
			<div class="empty-state">
				No pipelines yet.<br />
				Run <code>/ii:pipelines:new &lt;name&gt;</code> to create one.
			</div>
		{:else}
			{#each pipelines as p}
				<button
					class="wf-row"
					class:active={p.name === $selectedPipeline}
					on:click={() => selectedPipeline.set(p.name)}
				>
					<span
						class="status-dot"
						class:running-dot={running && p.name === $selectedPipeline}
					>●</span>
					<span class="wf-name" class:selected-name={p.name === $selectedPipeline}>{p.name}</span>
					<span class="wf-nodes">{p.stepCount}</span>
				</button>
			{/each}
		{/if}
	</div>

	<!-- Stats panel -->
	{#if pl}
		<div class="stats-panel">
			<div class="section-label">STATS</div>
			{#each [['Steps', String(pl.stepCount)], ['Description', pl.description ?? '—']] as [k, v]}
				<div class="stat-row">
					<span class="stat-key">{k}</span>
					<span class="stat-val">{v}</span>
				</div>
			{/each}

			{#if running && runSeqLength > 0}
				<div class="running-panel">
					<div class="running-label">RUNNING</div>
					<div class="running-step">Step {Math.min(step + 1, runSeqLength)} / {runSeqLength}</div>
					<div class="progress-track">
						<div
							class="progress-bar"
							style="width: {(Math.min(step + 1, runSeqLength) / runSeqLength) * 100}%"
						></div>
					</div>
				</div>
			{/if}
		</div>
	{/if}
</div>

<style>
	.composer-sidebar {
		display: flex;
		flex-direction: column;
		height: 100%;
		overflow: hidden;
	}

	.wf-list {
		padding: 12px 12px 8px;
		border-bottom: 1px solid #1e2840;
	}

	.section-label {
		font-size: 10px;
		color: #45607f;
		font-family: 'IBM Plex Mono', monospace;
		letter-spacing: 0.08em;
		margin-bottom: 8px;
	}

	.empty-state {
		font-size: 10px;
		color: #45607f;
		line-height: 1.6;
		padding: 4px 0;
	}

	.empty-state code {
		font-family: 'IBM Plex Mono', monospace;
		background: #141925;
		padding: 1px 4px;
		border-radius: 3px;
		font-size: 9px;
	}

	.wf-row {
		display: flex;
		align-items: center;
		gap: 7px;
		padding: 5px 6px;
		border-radius: 5px;
		cursor: pointer;
		background: transparent;
		border: none;
		border-left: 2px solid transparent;
		width: 100%;
		text-align: left;
		margin-bottom: 1px;
		transition: background 0.1s;
	}

	.wf-row:hover {
		background: #141925;
	}

	.wf-row.active {
		background: rgba(68, 147, 248, 0.08);
		border-left: 2px solid #4493f8;
	}

	.status-dot {
		font-size: 7px;
		color: #45607f;
	}

	.status-dot.running-dot {
		animation: pulse 1s ease infinite;
	}

	.wf-name {
		font-size: 11px;
		flex: 1;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		color: #45607f;
	}

	.wf-name.selected-name {
		font-weight: 500;
		color: #c5d5ee;
	}

	.wf-nodes {
		font-size: 9px;
		font-family: 'IBM Plex Mono', monospace;
		color: #45607f;
	}

	.stats-panel {
		padding: 12px;
		flex: 1;
		overflow-y: auto;
	}

	.stat-row {
		display: flex;
		justify-content: space-between;
		align-items: center;
		margin-bottom: 7px;
	}

	.stat-key {
		font-size: 10px;
		color: #45607f;
	}

	.stat-val {
		font-size: 10px;
		font-family: 'IBM Plex Mono', monospace;
		color: #c5d5ee;
	}

	.running-panel {
		margin-top: 12px;
		padding: 8px;
		background: rgba(212, 160, 23, 0.07);
		border: 1px solid rgba(212, 160, 23, 0.2);
		border-radius: 6px;
	}

	.running-label {
		font-size: 9px;
		color: #d4a017;
		font-family: 'IBM Plex Mono', monospace;
		margin-bottom: 4px;
	}

	.running-step {
		font-size: 10px;
		color: #45607f;
	}

	.progress-track {
		margin-top: 6px;
		height: 2px;
		background: #1e2840;
		border-radius: 1px;
	}

	.progress-bar {
		height: 100%;
		background: #d4a017;
		border-radius: 1px;
		transition: width 0.3s;
	}
</style>
