<script lang="ts">
	import { RUNS } from '$lib/mock.js';
</script>

<div class="runs-view">
	<!-- Coming soon banner -->
	<div class="coming-soon">
		Live run history — coming in Phase 2.
	</div>

	<!-- Table -->
	<div class="table-wrap">
		<table class="runs-table">
			<thead>
				<tr>
					<th>Trigger</th>
					<th>Workflow</th>
					<th>Status</th>
					<th>Duration</th>
					<th>Tokens</th>
					<th>Cost</th>
				</tr>
			</thead>
			<tbody>
				{#each RUNS as run}
					<tr class="run-row">
						<td class="trigger-cell">
							<div class="trigger-text">{run.trigger}</div>
							<div class="trigger-ago">{run.ago}</div>
						</td>
						<td class="wf-name">{run.wf}</td>
						<td>
							<div class="status-cell">
								<span
									class="status-dot"
									class:dot-success={run.status === 'success'}
									class:dot-running={run.status === 'running'}
									class:dot-failed={run.status === 'failed'}
									class:pulse-dot={run.status === 'running'}
								>●</span>
								<span
									class="status-text"
									class:text-success={run.status === 'success'}
									class:text-running={run.status === 'running'}
									class:text-failed={run.status === 'failed'}
								>{run.status}</span>
							</div>
						</td>
						<td class="mono">{run.dur}</td>
						<td class="mono">{run.tok}</td>
						<td class="mono">{run.cost}</td>
					</tr>
				{/each}
			</tbody>
		</table>
	</div>
</div>

<style>
	.runs-view {
		flex: 1;
		overflow-y: auto;
		padding: 16px;
		display: flex;
		flex-direction: column;
		gap: 12px;
	}

	.coming-soon {
		font-size: 11px;
		color: #d4a017;
		background: rgba(212, 160, 23, 0.07);
		border: 1px solid rgba(212, 160, 23, 0.2);
		border-radius: 5px;
		padding: 6px 12px;
	}

	.table-wrap {
		overflow-x: auto;
	}

	.runs-table {
		width: 100%;
		border-collapse: collapse;
		font-size: 12px;
	}

	thead tr {
		border-bottom: 1px solid #1e2840;
	}

	th {
		text-align: left;
		padding: 6px 12px;
		font-size: 10px;
		font-weight: 500;
		color: #45607f;
		font-family: 'IBM Plex Mono', monospace;
		letter-spacing: 0.06em;
	}

	.run-row {
		border-bottom: 1px solid #1e2840;
		transition: background 0.1s;
	}

	.run-row:hover {
		background: #141925;
	}

	td {
		padding: 8px 12px;
		color: #c5d5ee;
		vertical-align: middle;
	}

	.trigger-cell {
		min-width: 180px;
	}

	.trigger-text {
		font-size: 12px;
		color: #c5d5ee;
		margin-bottom: 2px;
	}

	.trigger-ago {
		font-size: 9px;
		color: #45607f;
		font-family: 'IBM Plex Mono', monospace;
	}

	.wf-name {
		font-size: 11px;
		color: #45607f;
	}

	.status-cell {
		display: flex;
		align-items: center;
		gap: 5px;
	}

	.status-dot {
		font-size: 7px;
	}

	.dot-success { color: #3fb950; }
	.dot-running { color: #d4a017; }
	.dot-failed  { color: #f85149; }
	.pulse-dot   { animation: pulse 1s ease infinite; }

	.status-text {
		font-size: 11px;
		font-family: 'IBM Plex Mono', monospace;
	}

	.text-success { color: #3fb950; }
	.text-running { color: #d4a017; }
	.text-failed  { color: #f85149; }

	.mono {
		font-family: 'IBM Plex Mono', monospace;
		font-size: 11px;
	}
</style>
