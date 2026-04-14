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

export { publish as p, subscribe as s, unsubscribe as u };
//# sourceMappingURL=events-ChArd2ZL.js.map
