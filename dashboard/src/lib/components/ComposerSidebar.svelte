<script lang="ts">
	import { selectedWorkflow } from '$lib/stores/view.js';
	import { WORKFLOWS, RUN_SEQ } from '$lib/mock.js';

	export let running = false;
	export let step = -1;

	$: wf = WORKFLOWS.find((w) => w.id === $selectedWorkflow);
</script>

<div class="composer-sidebar">
	<!-- Workflow list -->
	<div class="wf-list">
		<div class="section-label">WORKFLOWS</div>
		{#each WORKFLOWS as w}
			<button
				class="wf-row"
				class:active={w.id === $selectedWorkflow}
				on:click={() => selectedWorkflow.set(w.id)}
			>
				<span
					class="status-dot"
					class:active-dot={w.status === 'active'}
					class:running-dot={running && w.id === $selectedWorkflow}
				>●</span>
				<span class="wf-name" class:selected-name={w.id === $selectedWorkflow}>{w.name}</span>
				<span class="wf-nodes">{w.nodes}</span>
			</button>
		{/each}
	</div>

	<!-- Stats panel -->
	{#if wf}
		<div class="stats-panel">
			<div class="section-label">STATS</div>
			{#each [['Runs', String(wf.runs)], ['Avg tokens', wf.tok], ['Success', wf.ok + '%'], ['Last run', wf.ago + ' ago'], ['Nodes', String(wf.nodes)]] as [k, v]}
				<div class="stat-row">
					<span class="stat-key">{k}</span>
					<span class="stat-val" class:green={k === 'Success'}>{v}</span>
				</div>
			{/each}

			{#if running}
				<div class="running-panel">
					<div class="running-label">RUNNING</div>
					<div class="running-step">Step {Math.min(step + 1, RUN_SEQ.length)} / {RUN_SEQ.length}</div>
					<div class="progress-track">
						<div
							class="progress-bar"
							style="width: {(Math.min(step + 1, RUN_SEQ.length) / RUN_SEQ.length) * 100}%"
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

	.status-dot.active-dot {
		color: #3fb950;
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

	.stat-val.green { color: #3fb950; }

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
