import { subscribe, unsubscribe } from '$lib/server/events.js';
import type { DashboardEvent } from '$lib/server/events.js';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = ({ request }) => {
	const encoder = new TextEncoder();

	const stream = new ReadableStream({
		start(controller) {
			const listener = (event: DashboardEvent) => {
				try {
					const data = `data: ${JSON.stringify(event)}\n\n`;
					controller.enqueue(encoder.encode(data));
				} catch {
					// client disconnected mid-write
				}
			};

			subscribe(listener);

			// Send an initial comment to establish the connection
			controller.enqueue(encoder.encode(': connected\n\n'));

			// Clean up on client disconnect
			request.signal.addEventListener('abort', () => {
				unsubscribe(listener);
				try {
					controller.close();
				} catch {
					// already closed
				}
			});
		}
	});

	return new Response(stream, {
		headers: {
			'content-type': 'text/event-stream',
			'cache-control': 'no-cache',
			connection: 'keep-alive',
			'x-accel-buffering': 'no'
		}
	});
};
