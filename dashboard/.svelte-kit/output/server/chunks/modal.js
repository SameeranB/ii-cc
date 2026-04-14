import { P as writable } from "./index-server.js";
import "./index-server2.js";
//#region src/lib/stores/view.ts
var activeView = writable("primitives");
var selectedWorkflow = writable("wf1");
//#endregion
//#region src/lib/mock.ts
var WORKFLOWS = [
	{
		id: "wf1",
		name: "Feature Scaffold",
		nodes: 16,
		runs: 47,
		tok: "24.1k",
		ok: 94,
		status: "active",
		ago: "12m"
	},
	{
		id: "wf2",
		name: "PR Review",
		nodes: 9,
		runs: 23,
		tok: "11.3k",
		ok: 100,
		status: "idle",
		ago: "2h"
	},
	{
		id: "wf3",
		name: "Test Generation",
		nodes: 12,
		runs: 8,
		tok: "18.7k",
		ok: 88,
		status: "idle",
		ago: "1d"
	},
	{
		id: "wf4",
		name: "Bug Triage",
		nodes: 7,
		runs: 31,
		tok: "7.2k",
		ok: 97,
		status: "idle",
		ago: "4h"
	},
	{
		id: "wf5",
		name: "CI Gate",
		nodes: 6,
		runs: 104,
		tok: "5.8k",
		ok: 91,
		status: "active",
		ago: "34m"
	}
];
var RUNS = [
	{
		id: "r1",
		wf: "Feature Scaffold",
		trigger: "AE-247: karma leaderboard",
		status: "success",
		dur: "4m 12s",
		tok: "22.1k",
		cost: "$0.18",
		ago: "12m"
	},
	{
		id: "r2",
		wf: "CI Gate",
		trigger: "push: feat/karma-calc",
		status: "success",
		dur: "1m 03s",
		tok: "5.2k",
		cost: "$0.04",
		ago: "34m"
	},
	{
		id: "r3",
		wf: "Feature Scaffold",
		trigger: "AE-243: subreddit unlock UI",
		status: "running",
		dur: "2m 41s",
		tok: "18.4k",
		cost: "…",
		ago: "now"
	},
	{
		id: "r4",
		wf: "PR Review",
		trigger: "PR #84: auth refactor",
		status: "success",
		dur: "2m 55s",
		tok: "12.1k",
		cost: "$0.10",
		ago: "2h"
	},
	{
		id: "r5",
		wf: "Bug Triage",
		trigger: "AE-251: karma sync race",
		status: "failed",
		dur: "1m 22s",
		tok: "6.8k",
		cost: "$0.06",
		ago: "4h"
	},
	{
		id: "r6",
		wf: "Test Generation",
		trigger: "feat/booking-flow",
		status: "success",
		dur: "5m 31s",
		tok: "19.2k",
		cost: "$0.16",
		ago: "1d"
	}
];
var CH = 1310;
var NODES = [
	{
		id: "start",
		type: "trigger",
		x: 326,
		y: 24,
		label: "Feature Request"
	},
	{
		id: "n1",
		type: "agentmd",
		x: 326,
		y: 112,
		label: "project.md"
	},
	{
		id: "n2",
		type: "procedure",
		x: 326,
		y: 198,
		label: "context-builder.py"
	},
	{
		id: "n3",
		type: "skill",
		x: 326,
		y: 284,
		label: "Ticket Parser"
	},
	{
		id: "n4",
		type: "condition",
		x: 326,
		y: 370,
		label: "Spec exists?"
	},
	{
		id: "n5a",
		type: "command",
		x: 60,
		y: 468,
		label: "/spec:create"
	},
	{
		id: "n5b",
		type: "agent",
		x: 592,
		y: 468,
		label: "Spec Writer"
	},
	{
		id: "n6",
		type: "mcp",
		x: 326,
		y: 566,
		label: "filesystem: write"
	},
	{
		id: "n7",
		type: "mode",
		x: 326,
		y: 652,
		label: "Switch → Code"
	},
	{
		id: "n8",
		type: "hook",
		x: 326,
		y: 738,
		label: "PreToolCall: Validate"
	},
	{
		id: "n9",
		type: "agent",
		x: 326,
		y: 824,
		label: "Implementer"
	},
	{
		id: "n10",
		type: "hook",
		x: 326,
		y: 910,
		label: "PostToolCall: Lint"
	},
	{
		id: "n11",
		type: "condition",
		x: 326,
		y: 996,
		label: "Lint passes?"
	},
	{
		id: "n12b",
		type: "cli",
		x: 60,
		y: 1094,
		label: "git-commit"
	},
	{
		id: "n12a",
		type: "agent",
		x: 592,
		y: 1094,
		label: "Error Fixer"
	},
	{
		id: "end",
		type: "end",
		x: 326,
		y: 1192,
		label: "Complete"
	}
];
var EDGES = [
	{
		id: "e0",
		from: "start",
		to: "n1"
	},
	{
		id: "e1",
		from: "n1",
		to: "n2"
	},
	{
		id: "e2",
		from: "n2",
		to: "n3"
	},
	{
		id: "e3",
		from: "n3",
		to: "n4"
	},
	{
		id: "e4",
		from: "n4",
		to: "n5a",
		label: "NO",
		br: "no"
	},
	{
		id: "e5",
		from: "n4",
		to: "n5b",
		label: "YES",
		br: "yes"
	},
	{
		id: "e6",
		from: "n5a",
		to: "n6"
	},
	{
		id: "e7",
		from: "n5b",
		to: "n6"
	},
	{
		id: "e8",
		from: "n6",
		to: "n7"
	},
	{
		id: "e9",
		from: "n7",
		to: "n8"
	},
	{
		id: "e10",
		from: "n8",
		to: "n9"
	},
	{
		id: "e11",
		from: "n9",
		to: "n10"
	},
	{
		id: "e12",
		from: "n10",
		to: "n11"
	},
	{
		id: "e13",
		from: "n11",
		to: "n12b",
		label: "PASS",
		br: "yes"
	},
	{
		id: "e14",
		from: "n11",
		to: "n12a",
		label: "FAIL",
		br: "no"
	},
	{
		id: "e15",
		from: "n12b",
		to: "end"
	},
	{
		id: "e16",
		from: "n12a",
		to: "n9",
		label: "retry",
		loop: true
	}
];
var RUN_SEQ = [
	"n1",
	"n2",
	"n3",
	"n4",
	"n5a",
	"n6",
	"n7",
	"n8",
	"n9",
	"n10",
	"n11",
	"n12b",
	"end"
];
var PT = {
	skill: {
		label: "Skill",
		color: "#a78bfa",
		icon: "◆"
	},
	cli: {
		label: "CLI",
		color: "#22d3ee",
		icon: ">"
	},
	procedure: {
		label: "Procedure",
		color: "#2dd4bf",
		icon: "⚙"
	},
	agent: {
		label: "Agent",
		color: "#818cf8",
		icon: "◉"
	},
	mcp: {
		label: "MCP",
		color: "#fb923c",
		icon: "⬡"
	},
	mode: {
		label: "Mode",
		color: "#f472b6",
		icon: "◈"
	},
	hook: {
		label: "Hook",
		color: "#fbbf24",
		icon: "⇅"
	},
	command: {
		label: "Command",
		color: "#60a5fa",
		icon: "/"
	},
	agentmd: {
		label: "Agent.md",
		color: "#34d399",
		icon: "≡"
	},
	trigger: {
		label: "Trigger",
		color: "#5a7090",
		icon: "▶"
	},
	condition: {
		label: "Branch",
		color: "#5a7090",
		icon: "◇"
	},
	end: {
		label: "End",
		color: "#5a7090",
		icon: "◼"
	}
};
//#endregion
//#region src/lib/stores/filters.ts
var ALL_SCOPES = new Set([
	"project",
	"user",
	"plugin-dev",
	"plugin-installed"
]);
var ALL_TYPES = new Set([
	"agentmd",
	"agent",
	"skill",
	"procedure",
	"mcp",
	"hook",
	"command"
]);
var filters = writable({
	scopes: new Set(ALL_SCOPES),
	types: new Set(ALL_TYPES),
	activeType: "all"
});
//#endregion
//#region src/lib/stores/primitives.ts
var primitives = writable([]);
var lastUpdatedId = writable(null);
var eventSource = null;
function initPrimitives(initial) {
	primitives.set(initial);
}
function connectSSE() {
	if (eventSource) return;
	eventSource = new EventSource("/api/events");
	eventSource.onmessage = (e) => {
		try {
			const delta = JSON.parse(e.data);
			if (delta.type === "add" || delta.type === "change") {
				primitives.update((list) => {
					const idx = list.findIndex((p) => p.id === delta.primitive.id);
					if (idx === -1) return [...list, delta.primitive];
					const next = [...list];
					next[idx] = delta.primitive;
					return next;
				});
				lastUpdatedId.set(delta.primitive.id);
				setTimeout(() => lastUpdatedId.set(null), 1500);
			} else if (delta.type === "remove") primitives.update((list) => list.filter((p) => p.id !== delta.primitive.id));
		} catch {}
	};
	eventSource.onerror = () => {
		eventSource?.close();
		eventSource = null;
		setTimeout(connectSSE, 3e3);
	};
}
function disconnectSSE() {
	eventSource?.close();
	eventSource = null;
}
//#endregion
//#region src/lib/types.ts
var PRIMITIVE_TYPES = [
	"agentmd",
	"agent",
	"skill",
	"procedure",
	"mcp",
	"hook",
	"command"
];
var PRIMITIVE_LABELS = {
	agentmd: "Agent.md",
	agent: "Agent",
	skill: "Skill",
	procedure: "Procedure",
	mcp: "MCP Server",
	hook: "Hook",
	command: "Command"
};
var PRIMITIVE_ICONS = {
	agentmd: "≡",
	agent: "◉",
	skill: "◆",
	procedure: "⚙",
	mcp: "⬡",
	hook: "⇅",
	command: "/"
};
//#endregion
//#region src/lib/stores/modal.ts
var newPrimitiveModal = writable(false);
//#endregion
export { WORKFLOWS as _, connectSSE as a, lastUpdatedId as c, CH as d, EDGES as f, RUN_SEQ as g, RUNS as h, PRIMITIVE_TYPES as i, primitives as l, PT as m, PRIMITIVE_ICONS as n, disconnectSSE as o, NODES as p, PRIMITIVE_LABELS as r, initPrimitives as s, newPrimitiveModal as t, filters as u, activeView as v, selectedWorkflow as y };
