import { json, error } from '@sveltejs/kit';
import { existsSync, mkdirSync, writeFileSync } from 'fs';
import { dirname } from 'path';
import { scan, resolveNewPrimitivePath, scaffoldContent } from '$lib/server/primitives.js';
import { getFirstProject } from '$lib/server/projects.js';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ url }) => {
	const rootParam = url.searchParams.get('root');
	const root = rootParam ?? getFirstProject()?.root;
	const primitives = await scan(root);
	return json(primitives);
};

export const POST: RequestHandler = async ({ request }) => {
	const { type, name } = await request.json();
	if (!type || !name || !/^[a-z0-9-_]+$/i.test(name)) {
		throw error(400, 'Invalid type or name');
	}

	let targetPath: string;
	try {
		targetPath = resolveNewPrimitivePath(type, name);
	} catch (e) {
		throw error(400, String(e));
	}

	if (existsSync(targetPath)) throw error(409, 'File already exists');

	mkdirSync(dirname(targetPath), { recursive: true });
	writeFileSync(targetPath, scaffoldContent(type, name), 'utf-8');
	return json({ path: targetPath }, { status: 201 });
};
