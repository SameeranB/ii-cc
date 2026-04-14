import { s as scan } from './primitives-BVTyRFI6.js';
import 'fs';
import 'path';
import 'gray-matter';
import 'os';

//#region src/routes/+page.server.ts
var load = async () => {
	return { primitives: await scan() };
};

var _page_server_ts = /*#__PURE__*/Object.freeze({
	__proto__: null,
	load: load
});

const index = 2;
let component_cache;
const component = async () => component_cache ??= (await import('./_page.svelte-HSbxlqyR.js')).default;
const server_id = "src/routes/+page.server.ts";
const imports = ["_app/immutable/nodes/2.Bjzfagg8.js","_app/immutable/chunks/CHncfsjL.js","_app/immutable/chunks/DN8pG5wV.js","_app/immutable/chunks/BzWJs1EE.js","_app/immutable/chunks/D1hYfEew.js","_app/immutable/chunks/Ce_lDk4n.js","_app/immutable/chunks/C7qTAmtZ.js"];
const stylesheets = ["_app/immutable/assets/2.7CmwhWxt.css"];
const fonts = [];

export { component, fonts, imports, index, _page_server_ts as server, server_id, stylesheets };
//# sourceMappingURL=2-CCBohfDD.js.map
