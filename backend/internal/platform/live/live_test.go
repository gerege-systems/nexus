package live

import (
	"context"
	"testing"
)

// An event reaches the streams of the users it names, and no one else's.
func TestAnEventReachesOnlyItsUsers(t *testing.T) {
	h := &Hub{streams: map[string]map[*stream]struct{}{}}
	a, a2, b := &stream{user: "a", ch: make(chan frame, 4)}, &stream{user: "a", ch: make(chan frame, 4)}, &stream{user: "b", ch: make(chan frame, 4)}
	for _, s := range []*stream{a, a2, b} {
		h.add(s)
	}
	h.dispatch(context.Background(), `{"t":"partners","u":["a"]}`)
	if len(a.ch) != 1 || len(a2.ch) != 1 || len(b.ch) != 0 {
		t.Fatalf("a %d, a2 %d, b %d", len(a.ch), len(a2.ch), len(b.ch))
	}
	if got := <-a.ch; got != (frame{"partners", "{}"}) {
		t.Fatalf("topic %v", got)
	}
	h.dispatch(context.Background(), `not json`)
	h.everyone("all")
	if len(b.ch) != 1 {
		t.Fatal("everyone missed b")
	}
	h.remove(b)
	h.dispatch(context.Background(), `{"t":"messages","u":["b"]}`)
	if len(b.ch) != 1 {
		t.Fatal("a removed stream still got an event")
	}
}

// A signal reaches its one user, as one line of data, without naming that user.
func TestASignalReachesItsUserOnOneLine(t *testing.T) {
	h := &Hub{streams: map[string]map[*stream]struct{}{}}
	a, b := &stream{user: "a", ch: make(chan frame, 4)}, &stream{user: "b", ch: make(chan frame, 4)}
	h.add(a)
	h.add(b)
	h.dispatchSignal(`{"u":"a","c":"c1","f":"p1","d":{"sdp":"v=0\r\no=- 1",
	  "type":"offer"}}`)
	if len(a.ch) != 1 || len(b.ch) != 0 {
		t.Fatalf("a %d, b %d", len(a.ch), len(b.ch))
	}
	got := <-a.ch
	want := `{"c":"c1","d":{"sdp":"v=0\r\no=- 1","type":"offer"},"from":"p1"}`
	if got.event != "signal" || got.data != want {
		t.Fatalf("got %v\nwant %s", got, want)
	}
	h.dispatchSignal(`{"u":"a","c":"c1","f":"p1"}`)
	h.dispatchSignal(`nope`)
	if len(a.ch) != 0 {
		t.Fatal("a signal without data, or not JSON, went out")
	}
}

// "typing" rides the same channel under its own event name; any other name is dropped.
func TestTypingIsItsOwnEventAndNothingElseIs(t *testing.T) {
	h := &Hub{streams: map[string]map[*stream]struct{}{}}
	a := &stream{user: "a", ch: make(chan frame, 4)}
	h.add(a)
	h.dispatchSignal(`{"e":"typing","u":"a","c":"c1","f":"p1","d":{}}`)
	if got := <-a.ch; got.event != "typing" {
		t.Fatalf("event %q", got.event)
	}
	h.dispatchSignal(`{"e":"messages","u":"a","c":"c1","f":"p1","d":{}}`)
	if len(a.ch) != 0 {
		t.Fatal("an event name outside the set went out")
	}
}
