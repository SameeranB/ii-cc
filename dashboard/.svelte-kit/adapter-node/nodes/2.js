import * as server from '../entries/pages/_page.server.ts.js';

export const index = 2;
let component_cache;
export const component = async () => component_cache ??= (await import('../entries/pages/_page.svelte.js')).default;
export { server };
export const server_id = "src/routes/+page.server.ts";
export const imports = ["_app/immutable/nodes/2.Bjzfagg8.js","_app/immutable/chunks/CHncfsjL.js","_app/immutable/chunks/DN8pG5wV.js","_app/immutable/chunks/BzWJs1EE.js","_app/immutable/chunks/D1hYfEew.js","_app/immutable/chunks/Ce_lDk4n.js","_app/immutable/chunks/C7qTAmtZ.js"];
export const stylesheets = ["_app/immutable/assets/2.7CmwhWxt.css"];
export const fonts = [];
