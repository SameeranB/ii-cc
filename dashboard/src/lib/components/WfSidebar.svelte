<script lang="ts">
	import { WORKFLOWS } from '$lib/mock.js';
</script>

<div class="wf-sidebar">
	<div class="section-label">WORKFLOWS</div>

	{#each ['active', 'idle'] as status}
		{@const filtered = WORKFLOWS.filter((w) => w.status === status)}
		{#if filtered.length > 0}
			<div class="group-header">{status.toUpperCase()}</div>
			{#each filtered as w}
				<div class="wf-row">
					<div class="wf-name">{w.name}</div>
					<div class="wf-meta">{w.runs} runs · {w.tok}</div>
				</div>
			{/each}
		{/if}
	{/each}
</div>

<style>
	.wf-sidebar {
		padding: 12px 8px;
		overflow-y: auto;
	}

	.section-label {
		font-size: 10px;
		color: #45607f;
		font-family: 'IBM Plex Mono', monospace;
		letter-spacing: 0.08em;
		margin-bottom: 10px;
		padding-left: 4px;
	}

	.group-header {
		font-size: 9px;
		color: #1c2a42;
		font-family: 'IBM Plex Mono', monospace;
		padding: 0 8px 4px;
		margin-bottom: 2px;
	}

	.wf-row {
		padding: 5px 8px;
		border-radius: 5px;
		cursor: pointer;
		margin-bottom: 1px;
	}

	.wf-row:hover {
		background: #141925;
	}

	.wf-name {
		font-size: 11px;
		color: #c5d5ee;
		margin-bottom: 1px;
	}

	.wf-meta {
		font-size: 9px;
		color: #45607f;
		font-family: 'IBM Plex Mono', monospace;
	}
</style>
