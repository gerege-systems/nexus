package signing

import (
	"bytes"
	"mime/multipart"
	"net/http"
	"net/http/httptest"
	"testing"
)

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

func markRequest(t *testing.T, marks string, images ...[]byte) *http.Request {
	t.Helper()
	var body bytes.Buffer
	w := multipart.NewWriter(&body)
	_ = w.WriteField("marks", marks)
	for _, img := range images {
		part, _ := w.CreateFormFile("mark", "mark.png")
		_, _ = part.Write(img)
	}
	_ = w.Close()
	r := httptest.NewRequest(http.MethodPost, "/", &body)
	r.Header.Set("Content-Type", w.FormDataContentType())
	if err := r.ParseMultipartForm(8 << 20); err != nil {
		t.Fatal(err)
	}
	return r
}

func TestTheSignersMarksAreReadWithTheirImages(t *testing.T) {
	marks, err := readMarks(markRequest(t, `[{"page":1,"x":36,"y":100,"width":160}]`, []byte("png")))
	if err != nil || len(marks) != 1 || marks[0].Width != 160 || string(marks[0].Image) != "png" {
		t.Fatalf("marks = %+v, %v", marks, err)
	}
	if _, err := readMarks(markRequest(t, `[{"page":1,"x":36,"y":100,"width":160}]`)); err == nil {
		t.Error("a mark without its image was accepted")
	}
	if _, err := readMarks(markRequest(t, `[{"page":0,"x":36,"y":100,"width":160}]`, []byte("png"))); err == nil {
		t.Error("a mark on page 0 was accepted")
	}
}
