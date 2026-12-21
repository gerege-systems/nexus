package settings

import "testing"

func TestLabelMatchers(t *testing.T) {
	for _, ok := range []string{`job="geregeapp"`, ` job = "a" , instance!~"10\\..*" `, `a="x,y"`, `a=""`, `a="q\"t"`} {
		if err := LabelMatchers(ok); err != nil {
			t.Errorf("%s refused: %v", ok, err)
		}
	}
	for _, bad := range []string{`job`, `{job="a"}`, `job="a"}`, `job='a'`, `job="a" or vector(1)`, `1job="a"`, `job=="a"`, `job="a",`, `job="a"} or up{`} {
		if LabelMatchers(bad) == nil {
			t.Errorf("%s accepted", bad)
		}
	}
	spec, _ := Lookup(PrometheusSelector)
	if spec.Validate("") != nil || spec.Validate(`job="x"`) != nil || spec.Validate(`up`) == nil {
		t.Error("the selector setting does not validate through LabelMatchers")
	}
}
