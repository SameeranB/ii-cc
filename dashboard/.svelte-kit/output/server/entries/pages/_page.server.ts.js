import { a as scan } from "../../chunks/primitives.js";
//#region src/routes/+page.server.ts
var load = async () => {
	return { primitives: await scan() };
};
//#endregion
export { load };
