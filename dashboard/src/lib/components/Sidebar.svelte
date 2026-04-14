<script lang="ts">
	import type { ViewId } from '$lib/stores/view.js';
	import ComposerSidebar from './ComposerSidebar.svelte';
	import PrimsSidebar from './PrimsSidebar.svelte';
	import WfSidebar from './WfSidebar.svelte';
	import RunsSidebar from './RunsSidebar.svelte';

	export let view: ViewId;
	export let running = false;
	export let step = -1;
</script>

<div class="sidebar">
	{#if view === 'composer'}
		<ComposerSidebar {running} {step} />
	{:else if view === 'primitives'}
		<PrimsSidebar />
	{:else if view === 'workflows'}
		<WfSidebar />
	{:else if view === 'runs'}
		<RunsSidebar />
	{/if}
</div>

<style>
	.sidebar {
		width: 196px;
		background: var(--color-base-200, #10141e);
		border-right: 1px solid var(--color-neutral, #1e2840);
		display: flex;
		flex-direction: column;
		flex-shrink: 0;
		overflow: hidden;
	}
</style>
