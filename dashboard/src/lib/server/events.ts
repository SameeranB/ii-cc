export interface PrimitiveEvent {
	type: 'add' | 'change' | 'remove';
	primitive: import('./primitives.js').Primitive;
	projectRoot?: string;
}

export interface PipelineEvent {
	type: 'pipeline:changed' | 'pipeline:deleted';
	pipelineName: string;
	projectRoot?: string;
}

export type DashboardEvent = PrimitiveEvent | PipelineEvent;

type Listener = (event: DashboardEvent) => void;
const listeners = new Set<Listener>();

export function subscribe(listener: Listener): void {
	listeners.add(listener);
}

export function unsubscribe(listener: Listener): void {
	listeners.delete(listener);
}

export function publish(event: DashboardEvent): void {
	for (const l of listeners) {
		try {
			l(event);
		} catch {
			// don't let one broken listener kill others
		}
	}
}
