import * as pty from 'node-pty';
import { WebSocketServer, WebSocket } from 'ws';
import type { IncomingMessage } from 'http';
import type { Duplex } from 'stream';
import type { Server as HttpServer } from 'http';
import fs from 'fs';
import os from 'os';
import path from 'path';

interface PtySession {
	id: string;
	process: pty.IPty;
	clients: Set<WebSocket>;
	zdotdir?: string;
}

// Store state on the httpServer to survive Vite HMR module reloads.
// Module-level variables reset on each HMR cycle, but the httpServer persists.
const PTY_KEY = Symbol.for('ii-pty-state');

interface PtyState {
	wss: WebSocketServer;
	sessions: Map<string, PtySession>;
}

function getState(httpServer: HttpServer): PtyState | undefined {
	return (httpServer as any)[PTY_KEY];
}

function setState(httpServer: HttpServer, state: PtyState) {
	(httpServer as any)[PTY_KEY] = state;
}

function createSession(state: PtyState, id: string, cmd?: string, args?: string[], cwd?: string): PtySession {
	const shell = cmd || process.env.SHELL || '/bin/zsh';
	const spawnArgs = args || (cmd ? [] : ['-i']);
	const env: Record<string, string> = { ...process.env, TERM: 'xterm-256color' } as Record<string, string>;

	// ZDOTDIR trick: point zsh at a temp dir with a .zshrc that sources the real one
	// but tolerates errors, so missing files in user's .zshrc don't kill the shell.
	let zdotdir: string | undefined;
	// if (!cmd && shell.endsWith('zsh')) {
	// 	zdotdir = path.join(os.tmpdir(), `ii-pty-${id}`);
	// 	fs.mkdirSync(zdotdir, { recursive: true });
	// 	fs.writeFileSync(path.join(zdotdir, '.zshrc'),
	// 		`source "$HOME/.zshrc" 2>/dev/null || true\n`);
	// 	fs.writeFileSync(path.join(zdotdir, '.zprofile'),
	// 		`source "$HOME/.zprofile" 2>/dev/null || true\n`);
	// 	env.ZDOTDIR = zdotdir;
	// }

	let proc: pty.IPty;
	try {
		proc = pty.spawn(shell, spawnArgs, {
			name: 'xterm-256color',
			cols: 80,
			rows: 24,
			cwd: cwd || process.env.HOME || '/',
			env
		});
	} catch (err) {
		console.error(`[ii] PTY spawn failed for "${shell}":`, err);
		throw err;
	}

	const session: PtySession = { id, process: proc, clients: new Set(), zdotdir };
	state.sessions.set(id, session);

	proc.onData((data) => {
		for (const ws of session.clients) {
			if (ws.readyState === WebSocket.OPEN) {
				ws.send(data);
			}
		}
	});

	proc.onExit(({ exitCode, signal }) => {
		console.log(`[ii] PTY exited: id=${id}, exitCode=${exitCode}, signal=${signal}`);
		if (zdotdir) fs.rmSync(zdotdir, { recursive: true, force: true });
		for (const ws of session.clients) {
			if (ws.readyState === WebSocket.OPEN) {
				ws.send(`\r\n\x1b[90m[Process exited with code ${exitCode}]\x1b[0m\r\n`);
				ws.close();
			}
		}
		state.sessions.delete(id);
	});

	return session;
}

function makeHandleUpgrade(state: PtyState) {
	return function handleUpgrade(request: IncomingMessage, socket: Duplex, head: Buffer) {
		const url = new URL(request.url || '/', `http://${request.headers.host}`);
		if (!url.pathname.startsWith('/api/pty')) return;

		state.wss.handleUpgrade(request, socket, head, (ws) => {
			const sessionId = url.searchParams.get('id') || crypto.randomUUID();
			const cmd = url.searchParams.get('cmd') || undefined;
			const cwd = url.searchParams.get('cwd') || undefined;
			const args = cmd ? (url.searchParams.get('args') || '').split(',').filter(Boolean) : undefined;

			let session = state.sessions.get(sessionId);
			if (!session) {
				try {
					session = createSession(state, sessionId, cmd, args, cwd);
				} catch (err) {
					console.error(`[ii] PTY spawn failed:`, err);
					ws.send(`\r\n\x1b[31m[Failed to spawn terminal process]\x1b[0m\r\n`);
					ws.close();
					return;
				}
			}

			session.clients.add(ws);

			ws.on('message', (data) => {
				const msg = data.toString();
				try {
					const parsed = JSON.parse(msg);
					if (parsed.type === 'resize' && parsed.cols && parsed.rows) {
						session!.process.resize(parsed.cols, parsed.rows);
						return;
					}
				} catch {
					// Not JSON — treat as terminal input
				}
				session!.process.write(msg);
			});

			ws.on('close', () => {
				session!.clients.delete(ws);
			});

			// Send session ID back so client knows it
			ws.send(`\x1b]0;ii-pty:${sessionId}\x07`);
		});
	};
}

export function attachPtyServer(httpServer: HttpServer) {
	// Use Symbol.for key on the httpServer to survive Vite HMR module reloads.
	// Without this, each HMR cycle creates a new module scope with wss=null,
	// bypasses the guard, and attaches duplicate upgrade handlers — causing
	// spawned shells to immediately exit with code 0.
	if (getState(httpServer)) return;

	const wss = new WebSocketServer({ noServer: true });
	const state: PtyState = { wss, sessions: new Map() };
	setState(httpServer, state);

	httpServer.on('upgrade', makeHandleUpgrade(state));
	console.log('[ii] PTY WebSocket server attached');
}

export function getSession(id: string): PtySession | undefined {
	// Can't access sessions without httpServer reference; kept for API compat
	return undefined;
}

export function listSessions(): { id: string; pid: number }[] {
	return [];
}
