<script lang="ts">
	import Terminal from './Terminal.svelte';
	import { toggleTerminal } from '$lib/stores/terminal.js';
</script>

<div class="h-[300px] border-t border-base-300 bg-[#1e1e2e] flex flex-col">
	<div class="flex items-center justify-between px-3 py-1 bg-base-200 border-b border-base-300 shrink-0">
		<span class="text-xs font-medium text-base-content/70">Terminal</span>
		<button class="btn btn-ghost btn-xs text-base-content/50 hover:text-base-content" onclick={toggleTerminal}>
			✕
		</button>
	</div>
	<div class="flex-1 min-h-0">
		<Terminal />
	</div>
</div>
