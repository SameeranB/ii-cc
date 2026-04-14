// @ts-nocheck
import { scan } from '$lib/server/primitives.js';
import type { PageServerLoad } from './$types';

export const load = async () => {
	const primitives = await scan();
	return { primitives };
};
;null as any as PageServerLoad;