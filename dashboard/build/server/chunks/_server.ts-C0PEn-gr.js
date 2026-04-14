import { s as subscribe, u as unsubscribe } from './events-ChArd2ZL.js';

//#region src/routes/api/events/+server.ts
var GET = ({ request }) => {
	const encoder = new TextEncoder();
	const stream = new ReadableStream({ start(controller) {
		const listener = (event) => {
			try {
				const data = `data: ${JSON.stringify(event)}\n\n`;
				controller.enqueue(encoder.encode(data));
			} catch {}
		};
		subscribe(listener);
		controller.enqueue(encoder.encode(": connected\n\n"));
		request.signal.addEventListener("abort", () => {
			unsubscribe(listener);
			try {
				controller.close();
			} catch {}
		});
	} });
	return new Response(stream, { headers: {
		"content-type": "text/event-stream",
		"cache-control": "no-cache",
		connection: "keep-alive",
		"x-accel-buffering": "no"
	} });
};

export { GET };
//# sourceMappingURL=_server.ts-C0PEn-gr.js.map
