//#region src/lib/server/events.ts
var listeners = /* @__PURE__ */ new Set();
function subscribe(listener) {
	listeners.add(listener);
}
function unsubscribe(listener) {
	listeners.delete(listener);
}
function publish(event) {
	for (const l of listeners) try {
		l(event);
	} catch {}
}
//#endregion
export { subscribe as n, unsubscribe as r, publish as t };
