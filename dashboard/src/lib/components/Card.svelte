<script lang="ts">
	import { createEventDispatcher } from 'svelte';
	import { PRIMITIVE_ICONS, type PrimitiveType } from '$lib/types.js';
	import type { Primitive } from '$lib/types.js';

	export let primitive: Primitive;
	export let highlighted = false;

	const dispatch = createEventDispatcher<{ select: Primitive }>();

	function scopeLabel(p: Primitive): string {
		if (p.scope === 'project') return 'project';
		if (p.scope === 'user') return 'user';
		return `plugin:${p.pluginName ?? 'unknown'}`;
	}

	function scopeColor(p: Primitive): string {
		if (p.scope === 'project') return 'badge-success';
		if (p.scope === 'user') return 'badge-primary';
		return p.isDev ? 'badge-warning' : 'badge-secondary';
	}
</script>

<button
	class="card bg-base-200 border border-neutral hover:border-neutral-content/30
		transition-all duration-200 cursor-pointer text-left relative overflow-hidden w-full
		{highlighted ? 'ring-2 ring-primitive-' + primitive.type + ' ring-opacity-60' : ''}"
	on:click={() => dispatch('select', primitive)}
>
	<!-- Left edge type bar -->
	<div class="absolute left-0 top-0 bottom-0 w-0.5 bg-primitive-{primitive.type}"></div>

	<div class="card-body p-3 pl-4">
		<div class="flex items-start justify-between gap-2">
			<span class="font-mono text-sm font-medium text-base-content leading-tight truncate">
				{PRIMITIVE_ICONS[primitive.type as PrimitiveType]}
				{primitive.name}
			</span>
		</div>

		{#if primitive.description}
			<p class="text-xs text-neutral-content line-clamp-2 mt-0.5">
				{primitive.description}
			</p>
		{/if}

		<div class="flex items-center justify-between mt-1.5 gap-2">
			<span class="font-mono text-xs text-neutral-content/60 truncate">
				{primitive.relPath}
			</span>
			<div class="flex items-center gap-1.5 flex-shrink-0">
				<span class="font-mono text-xs text-neutral-content/40">{primitive.lineCount}L</span>
				<span class="badge badge-xs {scopeColor(primitive)}">{scopeLabel(primitive)}</span>
			</div>
		</div>
	</div>
</button>
