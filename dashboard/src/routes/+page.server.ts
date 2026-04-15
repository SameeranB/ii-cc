import { scan } from '$lib/server/primitives.js';
import { getProjects } from '$lib/server/projects.js';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async () => {
	const primitives = await scan();
	// Seed project list for initial render without a client-side fetch round-trip
	const projects = getProjects().map((p) => ({
		root: p.root,
		name: p.name,
		registeredAt: p.registeredAt.toISOString()
	}));
	return { primitives, projects };
};
