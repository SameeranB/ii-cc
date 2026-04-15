<script lang="ts">
	import { activeView, type ViewId } from '$lib/stores/view.js';
	import { activeProject } from '$lib/stores/projects.js';
	import { projectInitials } from '$lib/utils/initials.js';
	import ProjectsPanel from './ProjectsPanel.svelte';

	const items: { id: ViewId; icon: string; tip: string }[] = [
		{ id: 'composer',   icon: '⬡', tip: 'Composer' },
		{ id: 'primitives', icon: '◧', tip: 'Primitives' },
		{ id: 'workflows',  icon: '≋', tip: 'Workflows' },
		{ id: 'runs',       icon: '⊙', tip: 'Runs' },
	];

	let panelOpen = false;
</script>

<div class="activity-bar">
	<!-- CC Logo -->
	<div class="logo">
		<span class="logo-text">CC</span>
	</div>

	<!-- Project selector tile (below CC logo, above nav icons) -->
	{#if $activeProject}
		<button
			class="mb-1.5 flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border border-success/25 bg-success/15 p-0 font-mono text-[9px] font-medium tracking-tight text-success transition-all hover:border-success/50 hover:bg-success/25"
			title={$activeProject.name}
			on:click={() => (panelOpen = !panelOpen)}
		>
			{projectInitials($activeProject.name)}
		</button>
	{/if}

	<!-- Small gap between project tile and nav icons -->
	<div class="h-2"></div>

	<!-- Nav icons -->
	{#each items as item}
		<button
			title={item.tip}
			class="act-btn"
			class:active={$activeView === item.id}
			on:click={() => activeView.set(item.id)}
		>
			{item.icon}
		</button>
	{/each}

	<div class="spacer"></div>

	<button title="Settings" class="act-btn settings-btn">⚙</button>
</div>

<ProjectsPanel bind:open={panelOpen} />

<style>
	.activity-bar {
		width: 44px;
		background: var(--color-base-200, #10141e);
		border-right: 1px solid var(--color-neutral, #1e2840);
		display: flex;
		flex-direction: column;
		align-items: center;
		padding-top: 8px;
		flex-shrink: 0;
	}

	.logo {
		width: 28px;
		height: 28px;
		border-radius: 6px;
		background: rgba(68, 147, 248, 0.15);
		border: 1px solid rgba(68, 147, 248, 0.25);
		display: flex;
		align-items: center;
		justify-content: center;
		margin-bottom: 6px;
	}

	.logo-text {
		font-family: 'IBM Plex Mono', monospace;
		font-size: 9px;
		font-weight: 500;
		color: #4493f8;
		letter-spacing: -0.5px;
	}

	.act-btn {
		width: 32px;
		height: 32px;
		border-radius: 6px;
		border: 2px solid transparent;
		background: transparent;
		color: #45607f;
		font-size: 15px;
		cursor: pointer;
		margin-bottom: 2px;
		transition: all 0.12s;
		display: flex;
		align-items: center;
		justify-content: center;
	}

	.act-btn:hover {
		background: rgba(255, 255, 255, 0.06);
		color: #c5d5ee;
	}

	.act-btn.active {
		background: rgba(68, 147, 248, 0.12);
		color: #4493f8;
		border-left: 2px solid #4493f8;
	}

	.spacer {
		flex: 1;
	}

	.settings-btn {
		font-size: 14px;
		margin-bottom: 8px;
	}
</style>
