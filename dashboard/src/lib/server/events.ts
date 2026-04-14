export interface PrimitiveEvent {
	type: 'add' | 'change' | 'remove';
	primitive: import('./primitives.js').Primitive;
}

type Listener = (event: PrimitiveEvent) => void;
const listeners = new Set<Listener>();

export function subscribe(listener: Listener): void {
	listeners.add(listener);
}

export function unsubscribe(listener: Listener): void {
	listeners.delete(listener);
}

export function publish(event: PrimitiveEvent): void {
	for (const l of listeners) {
		try {
			l(event);
		} catch {
			// don't let one broken listener kill others
		}
	}
}
