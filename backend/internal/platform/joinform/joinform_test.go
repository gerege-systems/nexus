package joinform

import "testing"

func TestNormalize(t *testing.T) {
	got, err := Normalize([]Field{
		{Label: " Албан тушаал ", Type: TypeText, Required: true},
		{Label: "Хэлтэс", Type: TypeSelect, Options: []string{" Санхүү ", "", "IT"}},
		{Key: "phone", Label: "Утас", Type: TypePhone, Options: []string{"dropped"}},
	})
	if err != nil {
		t.Fatal(err)
	}
	if got[0].Key != "f1" || got[0].Label != "Албан тушаал" || len(got[1].Options) != 2 || got[1].Options[0] != "Санхүү" || got[2].Options != nil {
		t.Fatalf("normalized = %+v", got)
	}
	for name, bad := range map[string][]Field{
		"no label":      {{Type: TypeText}},
		"unknown type":  {{Label: "x", Type: "file"}},
		"empty select":  {{Label: "x", Type: TypeSelect}},
		"repeated key":  {{Key: "a", Label: "x", Type: TypeText}, {Key: "a", Label: "y", Type: TypeText}},
		"malformed key": {{Key: "A B", Label: "x", Type: TypeText}},
	} {
		if _, err := Normalize(bad); err == nil {
			t.Errorf("%s was accepted", name)
		}
	}
}

func TestCheck(t *testing.T) {
	form := []Field{
		{Key: "role", Label: "Role", Type: TypeText, Required: true},
		{Key: "dept", Label: "Dept", Type: TypeSelect, Options: []string{"IT", "HR"}},
		{Key: "mail", Label: "Mail", Type: TypeEmail},
		{Key: "born", Label: "Born", Type: TypeDate},
	}
	got, err := Check(form, map[string]string{"role": " Engineer ", "dept": "IT", "mail": "a@b.mn", "born": "1990-01-31", "extra": "dropped"})
	if err != nil || got["role"] != "Engineer" || got["extra"] != "" || len(got) != 4 {
		t.Fatalf("Check = %v, %v", got, err)
	}
	for name, answers := range map[string]map[string]string{
		"missing required": {"dept": "IT"},
		"not an option":    {"role": "x", "dept": "Sales"},
		"bad email":        {"role": "x", "mail": "nope"},
		"bad date":         {"role": "x", "born": "31/01/1990"},
		"newline in text":  {"role": "a\nb"},
	} {
		if _, err := Check(form, answers); err == nil {
			t.Errorf("%s was accepted", name)
		}
	}
	if len(Parse([]byte("not json"))) != 0 || len(Parse(nil)) != 0 {
		t.Error("an unreadable form is not empty")
	}
}
