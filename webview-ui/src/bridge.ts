import type { HostToWebview, WebviewToHost } from '../../src/shared/protocol';

const api = acquireVsCodeApi();

type Listener = (message: HostToWebview) => void;
const listeners = new Set<Listener>();

window.addEventListener('message', (event: MessageEvent<HostToWebview>) => {
  for (const listener of listeners) {
    listener(event.data);
  }
});

export function onHostMessage(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function postToHost(message: WebviewToHost): void {
  api.postMessage(message);
}

export function saveUiState(state: unknown): void {
  api.setState(state);
}

export function loadUiState<T>(): T | undefined {
  return api.getState<T>();
}
