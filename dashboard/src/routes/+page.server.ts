import { scan } from '$lib/server/primitives.js';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async () => {
	const primitives = await scan();
	return { primitives };
};
