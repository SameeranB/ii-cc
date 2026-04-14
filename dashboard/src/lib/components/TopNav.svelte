<script lang="ts">
	let activeTab = 'library';
</script>

<div class="navbar bg-base-200 border-b border-neutral px-4 min-h-12">
	<div class="navbar-start">
		<span class="font-mono text-sm font-semibold text-primary tracking-tight">
			ii<span class="text-base-content/60 font-normal"> / primitive library</span>
		</span>
	</div>
	<div class="navbar-end gap-1">
		<button
			class="btn btn-sm {activeTab === 'library' ? 'btn-primary' : 'btn-ghost'}"
			on:click={() => (activeTab = 'library')}
		>
			Library
		</button>
		<button class="btn btn-sm btn-ghost opacity-40 cursor-not-allowed" disabled>
			Composer
		</button>
		<button class="btn btn-sm btn-ghost opacity-40 cursor-not-allowed" disabled>
			Runs
		</button>
	</div>
</div>
