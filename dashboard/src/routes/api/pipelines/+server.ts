import { json } from '@sveltejs/kit';
import { loadPipelines } from '$lib/server/pipelines.js';
import { getFirstProject } from '$lib/server/projects.js';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = ({ url }) => {
	const rootParam = url.searchParams.get('root');
	const root = rootParam ?? getFirstProject()?.root;
	const pipelines = loadPipelines(undefined, root);
	const list = pipelines.map((p) => ({
		name: p.name,
		description: p.description ?? null,
		stepCount: p.steps.length,
		scope: p.scope,
		pluginName: p.pluginName ?? null
	}));
	return json(list);
};
