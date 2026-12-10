/** Sent by a device screen's iframe to ask the desk to zoom back out. */
const exitMessage = 'portfolio-exit';

export function requestDeskExit() {
	window.parent.postMessage({ type: exitMessage }, location.origin);
}

export function isDeskExitRequest(event: MessageEvent) {
	return event.origin === location.origin && event.data?.type === exitMessage;
}
