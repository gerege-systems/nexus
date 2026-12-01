/**
 * A stand-in for the browser's EventSource behind shared/live: `liveSay("messages")` is the server saying a
 * topic changed. Stub it before the screen renders: `vi.stubGlobal("EventSource", FakeEventSource)`.
 */
export class FakeEventSource extends EventTarget {
  static last: FakeEventSource | null = null;
  onopen: (() => void) | null = null;
  onerror: (() => void) | null = null;
  constructor(public url: string) {
    super();
    FakeEventSource.last = this;
  }
  close() {}
}

export function liveSay(topic: string) {
  FakeEventSource.last?.dispatchEvent(new Event(topic));
}
