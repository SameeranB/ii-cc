<script lang="ts">
	import { WORKFLOWS } from '$lib/mock.js';
	import { activeView } from '$lib/stores/view.js';
</script>

<div class="workflows-view">
	<!-- Coming soon banner -->
	<div class="coming-soon">
		Workflow definitions — coming in Phase 1. Shown with mock data.
	</div>

	<!-- Table -->
	<div class="table-wrap">
		<table class="wf-table">
			<thead>
				<tr>
					<th>Workflow</th>
					<th>Status</th>
					<th>Nodes</th>
					<th>Runs</th>
					<th>Avg Tokens</th>
					<th>Success %</th>
					<th>Last Run</th>
					<th></th>
				</tr>
			</thead>
			<tbody>
				{#each WORKFLOWS as wf}
					<tr class="wf-row">
						<td class="wf-name-cell">
							<span class="status-dot" class:active-dot={wf.status === 'active'}>●</span>
							{wf.name}
						</td>
						<td>
							<span class="status-badge" class:active-badge={wf.status === 'active'}>
								{wf.status}
							</span>
						</td>
						<td class="mono">{wf.nodes}</td>
						<td class="mono">{wf.runs}</td>
						<td class="mono">{wf.tok}</td>
						<td class="mono success-pct">{wf.ok}%</td>
						<td class="mono muted">{wf.ago} ago</td>
						<td>
							<button class="open-btn" on:click={() => activeView.set('composer')}>Open</button>
						</td>
					</tr>
				{/each}
			</tbody>
		</table>
	</div>
</div>

<style>
	.workflows-view {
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

	.wf-table {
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
		white-space: nowrap;
	}

	.wf-row {
		border-bottom: 1px solid #1e2840;
		transition: background 0.1s;
	}

	.wf-row:hover {
		background: #141925;
	}

	td {
		padding: 8px 12px;
		color: #c5d5ee;
	}

	.wf-name-cell {
		display: flex;
		align-items: center;
		gap: 7px;
		font-weight: 500;
	}

	.status-dot {
		font-size: 7px;
		color: #45607f;
	}

	.status-dot.active-dot { color: #3fb950; }

	.status-badge {
		font-size: 9px;
		font-family: 'IBM Plex Mono', monospace;
		padding: 2px 6px;
		border-radius: 3px;
		background: rgba(69, 96, 127, 0.15);
		color: #45607f;
	}

	.status-badge.active-badge {
		background: rgba(63, 185, 80, 0.1);
		color: #3fb950;
	}

	.mono {
		font-family: 'IBM Plex Mono', monospace;
		font-size: 11px;
	}

	.success-pct { color: #3fb950; }
	.muted { color: #45607f; }

	.open-btn {
		padding: 3px 10px;
		background: transparent;
		border: 1px solid #1e2840;
		border-radius: 5px;
		color: #45607f;
		font-size: 11px;
		cursor: pointer;
		font-family: 'IBM Plex Sans', sans-serif;
	}

	.open-btn:hover {
		border-color: #28364f;
		color: #c5d5ee;
	}
</style>
