package sign

import (
	"bytes"
	"context"
	"errors"
	"image"
	"image/png"
	"testing"

	pdfcpumodel "github.com/pdfcpu/pdfcpu/pkg/pdfcpu/model"
)

// onePagePDF is an empty A4 page.
const onePagePDF = "%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n" +
	"3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n"

func pngOf(t *testing.T, w, h int) []byte {
	t.Helper()
	var buf bytes.Buffer
	if err := png.Encode(&buf, image.NewRGBA(image.Rect(0, 0, w, h))); err != nil {
		t.Fatal(err)
	}
	return buf.Bytes()
}

// The signer's signature and stamp go onto the page as images before it is
// signed; one that cannot — not an image, a page the document has not — stops it.
func TestASignersMarksAreDrawnOntoTheirPage(t *testing.T) {
	ctx := context.Background()
	out, err := ApplyMarks(ctx, []byte(onePagePDF), []Mark{
		{Page: 1, X: 36, Y: 120, Width: 160, Image: pngOf(t, 320, 100)},
		{Page: 1, X: 400, Y: 120, Width: 90, Image: pngOf(t, 200, 200)},
	})
	if err != nil {
		t.Fatalf("marks: %v", err)
	}
	if !bytes.Contains(out, []byte("/Image")) {
		t.Error("no image was drawn into the document")
	}
	for _, bad := range []Mark{{Page: 2, Width: 10, Image: pngOf(t, 4, 4)}, {Page: 1, Width: 10, Image: []byte("not an image")}} {
		if _, err := ApplyMarks(ctx, []byte(onePagePDF), []Mark{bad}); !errors.Is(err, ErrBadMark) {
			t.Errorf("mark on page %d answered %v, want ErrBadMark", bad.Page, err)
		}
	}
}

// The production container's file system is read-only: pdfcpu must never try
// to create its configuration directory, or every signature with a mark panics.
func TestPdfcpuNeverWritesAConfigDirectory(t *testing.T) {
	if pdfcpumodel.ConfigPath != "disable" {
		t.Fatalf("pdfcpu config path is %q, want disable", pdfcpumodel.ConfigPath)
	}
}
