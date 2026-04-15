import { json, error } from '@sveltejs/kit';
import { loadPipeline } from '$lib/server/pipelines.js';
import { getFirstProject } from '$lib/server/projects.js';
import { pipelineToGraph } from '$lib/pipelines/toGraph.js';
import { layoutGraph } from '$lib/pipelines/layout.js';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = ({ params, url }) => {
	const { name } = params;
	const rootParam = url.searchParams.get('root');
	const root = rootParam ?? getFirstProject()?.root;
	const pipeline = loadPipeline(name, undefined, root);
	if (!pipeline) {
		throw error(404, `Pipeline "${name}" not found`);
	}
	const graph = pipelineToGraph(pipeline);
	const laid = layoutGraph(graph);
	return json({ pipeline, graph: laid });
};
