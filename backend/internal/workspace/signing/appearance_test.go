package signing

import "testing"

func TestTheSignaturesPlaceIsReadOrRefused(t *testing.T) {
	if a, err := parseAppearance(""); a != nil || err != nil {
		t.Errorf("no place = %+v, %v; want an invisible signature", a, err)
	}
	a, err := parseAppearance(`{"page":2,"x":40.5,"y":60,"width":180,"height":60}`)
	if err != nil || a.Page != 2 || a.X != 40.5 || !a.Exact {
		t.Errorf("a placed signature = %+v, %v", a, err)
	}
	for _, bad := range []string{`{"page":-1,"x":1,"y":1,"width":180,"height":60}`, `{"page":1,"x":-5,"y":1,"width":180,"height":60}`,
		`{"page":1,"x":1,"y":1,"width":3,"height":60}`, `not json`} {
		if _, err := parseAppearance(bad); err == nil {
			t.Errorf("%s was accepted", bad)
		}
	}
}
