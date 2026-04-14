<script lang="ts">
	import { PRIMITIVE_ICONS, PRIMITIVE_LABELS, type PrimitiveType } from '$lib/types.js';

	export let type: PrimitiveType;
	export let count: number;
	export let active = false;
</script>

<button
	class="flex items-center gap-2 w-full text-left px-3 py-1.5 rounded transition-colors
		{active ? 'bg-base-300' : 'hover:bg-base-300/50'}"
	on:click
>
	<span class="w-2 h-2 rounded-full flex-shrink-0 bg-primitive-{type}"></span>
	<span class="text-xs font-mono font-medium text-base-content flex-1">
		{PRIMITIVE_ICONS[type]}
		{PRIMITIVE_LABELS[type]}
	</span>
	<span class="badge badge-sm font-mono {count === 0 ? 'opacity-30' : 'opacity-80'}">
		{count}
	</span>
</button>
