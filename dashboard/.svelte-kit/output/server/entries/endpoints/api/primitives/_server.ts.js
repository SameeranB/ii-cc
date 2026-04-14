import { a as scan, i as scaffoldContent, n as resolveNewPrimitivePath } from "../../../../chunks/primitives.js";
import { error, json } from "@sveltejs/kit";
import { existsSync, mkdirSync, writeFileSync } from "fs";
import { dirname } from "path";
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
//#endregion
export { GET, POST };
