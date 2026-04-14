<script lang="ts">
	import { RUNS } from '$lib/mock.js';

	const total = RUNS.length;
	const ok = RUNS.filter((r) => r.status === 'success').length;
	const failed = RUNS.filter((r) => r.status === 'failed').length;
	const rate = Math.round((ok / total) * 100) + '%';
</script>

<div class="runs-sidebar">
	<div class="section-label">SUMMARY</div>

	{#each [['Total runs', String(total)], ['Successful', String(ok)], ['Failed', String(failed)], ['Success rate', rate]] as [k, v]}
		<div class="stat-row">
			<span class="stat-key">{k}</span>
			<span class="stat-val">{v}</span>
		</div>
	{/each}
</div>

<style>
	.runs-sidebar {
		padding: 12px;
	}

	.section-label {
		font-size: 10px;
		color: #45607f;
		font-family: 'IBM Plex Mono', monospace;
		letter-spacing: 0.08em;
		margin-bottom: 12px;
	}

	.stat-row {
		display: flex;
		justify-content: space-between;
		margin-bottom: 8px;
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
</style>
