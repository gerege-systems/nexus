package reporting

import (
	"bytes"
	"encoding/csv"
	"testing"
	"time"
)

// A text cell that a spreadsheet would read as a formula is marked as text; a
// number — by the column's kind or by the value's own type — stays a number,
// sign and all.
func TestCSVCellsAreTextOrNumbersNeverFormulas(t *testing.T) {
	// Mid-morning UTC: the same calendar day in the platform's time zone.
	day := time.Date(2026, time.November, 12, 6, 0, 0, 0, time.UTC)
	cases := []struct {
		name  string
		value any
		kind  ColumnKind
		want  string
	}{
		{"plain text", "Гэрэгэ ХХК", ColumnText, "Гэрэгэ ХХК"},
		{"equals", "=1+1", ColumnText, "'=1+1"},
		{"plus", "+97611223344", ColumnText, "'+97611223344"},
		{"minus", "-тэмдэглэл", ColumnText, "'-тэмдэглэл"},
		{"at", "@handle", ColumnText, "'@handle"},
		{"tab", "\t=1+1", ColumnText, "'\t=1+1"},
		{"carriage return", "\r=1+1", ColumnText, "'\r=1+1"},
		{"line feed", "\n=1+1", ColumnText, "'\n=1+1"},
		{"a sign later in the text", "A-12 = B+3", ColumnText, "A-12 = B+3"},
		{"already marked", "'=1+1", ColumnText, "'=1+1"},
		{"empty", "", ColumnText, ""},
		{"absent", nil, ColumnText, ""},
		{"a kind nobody declared", "=1+1", ColumnKind(""), "'=1+1"},
		{"text that looks like an amount", "-12.50", ColumnText, "'-12.50"},

		{"negative money", -12.5, ColumnMoney, "-12.50"},
		{"negative number", int64(-3), ColumnNumber, "-3"},
		{"negative percent", -0.25, ColumnPercent, "-0.25"},
		{"text in a number column is a number", "=1+1", ColumnNumber, "0"},
		{"a float in a text column", -7.5, ColumnText, "-7.5"},
		{"an integer in a text column", -7, ColumnText, "-7"},

		{"a date", day, ColumnDate, "2026-11-12"},
		{"a month", day, ColumnMonth, "2026-11"},
		{"text in a date column", "=1+1", ColumnDate, "'=1+1"},
		{"text in a month column", "@2026-11", ColumnMonth, "'@2026-11"},
	}
	for _, c := range cases {
		if got := csvCell(c.value, c.kind); got != c.want {
			t.Errorf("%s: csvCell(%#v, %q) = %q, want %q", c.name, c.value, c.kind, got, c.want)
		}
	}
}

// The file itself, read back the way a spreadsheet would: headers, rows and
// totals each arrive as the cells above, in their columns.
func TestExportCSVMarksFormulaLookingTextAndKeepsNumbers(t *testing.T) {
	result := Result{
		Columns: []ColumnSpec{
			{Key: "label", Kind: ColumnText, Titles: map[string]string{"mn": "=Нэр"}},
			{Key: "amount", Kind: ColumnMoney, Total: true, Titles: map[string]string{"mn": "Дүн"}},
			{Key: "note", Kind: ColumnText, Titles: map[string]string{"mn": "Тайлбар"}},
		},
		Rows: []map[string]any{
			{"label": "=A1+B1", "amount": -1500.0, "note": "@нэг, \"хоёр\""},
			{"label": "Гэрэгэ", "amount": 250.0, "note": "+976"},
		},
		Totals: map[string]float64{"amount": -1250},
	}

	payload, err := Export(FormatCSV, "Туршилт", result, "mn")
	if err != nil {
		t.Fatalf("export: %v", err)
	}
	records, err := csv.NewReader(bytes.NewReader(bytes.TrimPrefix(payload, []byte("\xef\xbb\xbf")))).ReadAll()
	if err != nil {
		t.Fatalf("the export does not read back as CSV: %v", err)
	}

	want := [][]string{
		{"'=Нэр", "Дүн", "Тайлбар"},
		{"'=A1+B1", "-1500.00", "'@нэг, \"хоёр\""},
		{"Гэрэгэ", "250.00", "'+976"},
		{"Нийт", "-1250.00", ""},
	}
	if len(records) != len(want) {
		t.Fatalf("the export has %d lines, want %d: %q", len(records), len(want), records)
	}
	for line, record := range records {
		if len(record) != len(want[line]) {
			t.Fatalf("line %d has %d cells, want %d: %q", line, len(record), len(want[line]), record)
		}
		for column, cell := range record {
			if cell != want[line][column] {
				t.Errorf("line %d, column %d = %q, want %q", line, column, cell, want[line][column])
			}
		}
	}
}
