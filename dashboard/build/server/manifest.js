const manifest = (() => {
function __memo(fn) {
	let value;
	return () => value ??= (value = fn());
}

return {
	appDir: "_app",
	appPath: "_app",
	assets: new Set([]),
	mimeTypes: {},
	_: {
		client: {start:"_app/immutable/entry/start.BM84wOKu.js",app:"_app/immutable/entry/app.tFCPtXoK.js",imports:["_app/immutable/entry/start.BM84wOKu.js","_app/immutable/chunks/DvagrcBf.js","_app/immutable/chunks/DN8pG5wV.js","_app/immutable/chunks/BzWJs1EE.js","_app/immutable/chunks/C7qTAmtZ.js","_app/immutable/entry/app.tFCPtXoK.js","_app/immutable/chunks/CHncfsjL.js","_app/immutable/chunks/DN8pG5wV.js","_app/immutable/chunks/BzWJs1EE.js","_app/immutable/chunks/D1hYfEew.js"],stylesheets:[],fonts:[],uses_env_dynamic_public:false},
		nodes: [
			__memo(() => import('./chunks/0-DZwuw4Yj.js')),
			__memo(() => import('./chunks/1-AWtmJBNK.js')),
			__memo(() => import('./chunks/2-CCBohfDD.js'))
		],
		remotes: {
			
		},
		routes: [
			{
				id: "/",
				pattern: /^\/$/,
				params: [],
				page: { layouts: [0,], errors: [1,], leaf: 2 },
				endpoint: null
			},
			{
				id: "/api/events",
				pattern: /^\/api\/events\/?$/,
				params: [],
				page: null,
				endpoint: __memo(() => import('./chunks/_server.ts-C0PEn-gr.js'))
			},
			{
				id: "/api/primitives",
				pattern: /^\/api\/primitives\/?$/,
				params: [],
				page: null,
				endpoint: __memo(() => import('./chunks/_server.ts-iQXPpnQP.js'))
			},
			{
				id: "/api/primitives/[...key]",
				pattern: /^\/api\/primitives(?:\/([^]*))?\/?$/,
				params: [{"name":"key","optional":false,"rest":true,"chained":true}],
				page: null,
				endpoint: __memo(() => import('./chunks/_server.ts-B1ozICeN.js'))
			}
		],
		prerendered_routes: new Set([]),
		matchers: async () => {
			
			return {  };
		},
		server_assets: {}
	}
}
})();

const prerendered = new Set([]);

const base = "";

export { base, manifest, prerendered };
//# sourceMappingURL=manifest.js.map
