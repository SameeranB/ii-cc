// ── Mock data — Workflows and Runs views (still mocked; Composer is now live) ─

export const WORKFLOWS = [
	{ id: 'wf1', name: 'Feature Scaffold', nodes: 16, runs: 47, tok: '24.1k', ok: 94, status: 'active', ago: '12m' },
	{ id: 'wf2', name: 'PR Review', nodes: 9, runs: 23, tok: '11.3k', ok: 100, status: 'idle', ago: '2h' },
	{ id: 'wf3', name: 'Test Generation', nodes: 12, runs: 8, tok: '18.7k', ok: 88, status: 'idle', ago: '1d' },
	{ id: 'wf4', name: 'Bug Triage', nodes: 7, runs: 31, tok: '7.2k', ok: 97, status: 'idle', ago: '4h' },
	{ id: 'wf5', name: 'CI Gate', nodes: 6, runs: 104, tok: '5.8k', ok: 91, status: 'active', ago: '34m' },
];

export const RUNS = [
	{ id: 'r1', wf: 'Feature Scaffold', trigger: 'AE-247: karma leaderboard', status: 'success', dur: '4m 12s', tok: '22.1k', cost: '$0.18', ago: '12m' },
	{ id: 'r2', wf: 'CI Gate', trigger: 'push: feat/karma-calc', status: 'success', dur: '1m 03s', tok: '5.2k', cost: '$0.04', ago: '34m' },
	{ id: 'r3', wf: 'Feature Scaffold', trigger: 'AE-243: subreddit unlock UI', status: 'running', dur: '2m 41s', tok: '18.4k', cost: '…', ago: 'now' },
	{ id: 'r4', wf: 'PR Review', trigger: 'PR #84: auth refactor', status: 'success', dur: '2m 55s', tok: '12.1k', cost: '$0.10', ago: '2h' },
	{ id: 'r5', wf: 'Bug Triage', trigger: 'AE-251: karma sync race', status: 'failed', dur: '1m 22s', tok: '6.8k', cost: '$0.06', ago: '4h' },
	{ id: 'r6', wf: 'Test Generation', trigger: 'feat/booking-flow', status: 'success', dur: '5m 31s', tok: '19.2k', cost: '$0.16', ago: '1d' },
];
