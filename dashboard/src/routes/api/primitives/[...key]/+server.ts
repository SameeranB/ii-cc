import { error } from '@sveltejs/kit';
import { readFileSync, writeFileSync, rmSync, readdirSync, rmdirSync } from 'fs';
import { dirname, basename } from 'path';
import { resolveRawPath, scan } from '$lib/server/primitives.js';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ params }) => {
	const id = params.key;
	if (!id) throw error(400, 'Missing primitive id');

	// Ensure the index is populated
	await scan();

	const absolutePath = resolveRawPath(id);
	if (!absolutePath) {
		throw error(404, 'Primitive not found or path not accessible');
	}

	try {
		const content = readFileSync(absolutePath, 'utf-8');
		return new Response(content, {
			headers: {
				'content-type': 'text/plain; charset=utf-8',
				'cache-control': 'no-store'
			}
		});
	} catch {
		throw error(500, 'Could not read file');
	}
};

export const PUT: RequestHandler = async ({ params, request }) => {
	const id = params.key;
	if (!id) throw error(400, 'Missing primitive id');
	await scan();
	const absolutePath = resolveRawPath(id);
	if (!absolutePath) throw error(404, 'Primitive not found');

	const body = await request.text();
	try {
		writeFileSync(absolutePath, body, 'utf-8');
		return new Response(null, { status: 204 });
	} catch {
		throw error(500, 'Could not write file');
	}
};

export const DELETE: RequestHandler = async ({ params }) => {
	const id = params.key;
	if (!id) throw error(400, 'Missing primitive id');
	await scan();
	const absolutePath = resolveRawPath(id);
	if (!absolutePath) throw error(404, 'Primitive not found');
	try {
		rmSync(absolutePath);
		// If it was a skill in its own dir and the dir is now empty, remove the dir
		const dir = dirname(absolutePath);
		const parentDir = basename(dirname(dir));
		if (parentDir === 'skills' && readdirSync(dir).length === 0) {
			rmdirSync(dir);
		}
		return new Response(null, { status: 204 });
	} catch {
		throw error(500, 'Could not delete file');
	}
};
