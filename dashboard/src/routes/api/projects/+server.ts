import { json, error } from '@sveltejs/kit';
import { existsSync } from 'fs';
import { isAbsolute } from 'path';
import { registerProject, getProjects } from '$lib/server/projects.js';
import { addProjectRoot } from '$lib/server/watcher.js';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = () => {
	return json(
		getProjects().map((p) => ({
			root: p.root,
			name: p.name,
			registeredAt: p.registeredAt.toISOString()
		}))
	);
};

export const POST: RequestHandler = async ({ request }) => {
	const body = await request.json();
	const { root } = body ?? {};

	if (!root || typeof root !== 'string') {
		throw error(400, 'root is required');
	}
	if (!isAbsolute(root)) {
		throw error(400, 'root must be an absolute path');
	}
	if (!existsSync(root)) {
		throw error(400, `Directory does not exist: ${root}`);
	}

	const record = registerProject(root);
	// Start watching the new project root for file changes
	addProjectRoot(root);

	return json({
		root: record.root,
		name: record.name,
		registeredAt: record.registeredAt.toISOString()
	});
};
