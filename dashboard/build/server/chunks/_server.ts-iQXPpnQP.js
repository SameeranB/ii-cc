import { s as scan, r as resolveNewPrimitivePath, b as scaffoldContent } from './primitives-BVTyRFI6.js';
import { j as json, e as error } from './index-De89J4_m.js';
import { existsSync, mkdirSync, writeFileSync } from 'fs';
import { dirname } from 'path';
import 'gray-matter';
import 'os';
import './index-DBqjc0Yf.js';

//#region src/routes/api/primitives/+server.ts
var GET = async () => {
	return json(await scan());
};
var POST = async ({ request }) => {
	const { type, name } = await request.json();
	if (!type || !name || !/^[a-z0-9-_]+$/i.test(name)) throw error(400, "Invalid type or name");
	let targetPath;
	try {
		targetPath = resolveNewPrimitivePath(type, name);
	} catch (e) {
		throw error(400, String(e));
	}
	if (existsSync(targetPath)) throw error(409, "File already exists");
	mkdirSync(dirname(targetPath), { recursive: true });
	writeFileSync(targetPath, scaffoldContent(type, name), "utf-8");
	return json({ path: targetPath }, { status: 201 });
};

export { GET, POST };
//# sourceMappingURL=_server.ts-iQXPpnQP.js.map
