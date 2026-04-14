import { s as scan, c as resolveRawPath } from './primitives-BVTyRFI6.js';
import { e as error } from './index-De89J4_m.js';
import { rmSync, readdirSync, rmdirSync, readFileSync, writeFileSync } from 'fs';
import { dirname, basename } from 'path';
import 'gray-matter';
import 'os';
import './index-DBqjc0Yf.js';

//#region src/routes/api/primitives/[...key]/+server.ts
var GET = async ({ params }) => {
	const id = params.key;
	if (!id) throw error(400, "Missing primitive id");
	await scan();
	const absolutePath = resolveRawPath(id);
	if (!absolutePath) throw error(404, "Primitive not found or path not accessible");
	try {
		const content = readFileSync(absolutePath, "utf-8");
		return new Response(content, { headers: {
			"content-type": "text/plain; charset=utf-8",
			"cache-control": "no-store"
		} });
	} catch {
		throw error(500, "Could not read file");
	}
};
var PUT = async ({ params, request }) => {
	const id = params.key;
	if (!id) throw error(400, "Missing primitive id");
	await scan();
	const absolutePath = resolveRawPath(id);
	if (!absolutePath) throw error(404, "Primitive not found");
	const body = await request.text();
	try {
		writeFileSync(absolutePath, body, "utf-8");
		return new Response(null, { status: 204 });
	} catch {
		throw error(500, "Could not write file");
	}
};
var DELETE = async ({ params }) => {
	const id = params.key;
	if (!id) throw error(400, "Missing primitive id");
	await scan();
	const absolutePath = resolveRawPath(id);
	if (!absolutePath) throw error(404, "Primitive not found");
	try {
		rmSync(absolutePath);
		const dir = dirname(absolutePath);
		if (basename(dirname(dir)) === "skills" && readdirSync(dir).length === 0) rmdirSync(dir);
		return new Response(null, { status: 204 });
	} catch {
		throw error(500, "Could not delete file");
	}
};

export { DELETE, GET, PUT };
//# sourceMappingURL=_server.ts-B1ozICeN.js.map
