package live

import "testing"

// An event reaches the streams of the users it names, and no one else's.
func TestAnEventReachesOnlyItsUsers(t *testing.T) {
	h := &Hub{streams: map[string]map[*stream]struct{}{}}
	a, a2, b := &stream{user: "a", ch: make(chan string, 4)}, &stream{user: "a", ch: make(chan string, 4)}, &stream{user: "b", ch: make(chan string, 4)}
	for _, s := range []*stream{a, a2, b} {
		h.add(s)
	}
	h.dispatch(`{"t":"partners","u":["a"]}`)
	if len(a.ch) != 1 || len(a2.ch) != 1 || len(b.ch) != 0 {
		t.Fatalf("a %d, a2 %d, b %d", len(a.ch), len(a2.ch), len(b.ch))
	}
	if got := <-a.ch; got != "partners" {
		t.Fatalf("topic %q", got)
	}
	h.dispatch(`not json`)
	h.everyone("all")
	if len(b.ch) != 1 {
		t.Fatal("everyone missed b")
	}
	h.remove(b)
	h.dispatch(`{"t":"messages","u":["b"]}`)
	if len(b.ch) != 1 {
		t.Fatal("a removed stream still got an event")
	}
}
