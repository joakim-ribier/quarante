package place

import (
	"strings"
	"testing"
)

// line is a GeoNames line with only the columns read filled.
func line(name, lat, lon string) string {
	return lineOf(name, lat, lon, "PPL")
}

func lineOf(name, lat, lon, feature string) string {
	cols := make([]string, colCount)
	cols[colName], cols[colLatitude], cols[colLongitude], cols[colFeature] = name, lat, lon, feature

	return strings.Join(cols, "\t")
}

func TestNearest(t *testing.T) {
	t.Parallel()

	idx, err := Read(strings.NewReader(strings.Join([]string{
		line("Cassis", "43.21571", "5.53730"),
		line("Marseille", "43.29695", "5.38107"),
		line("Saint-Paul", "-21.00964", "55.26966"),
		line("Paris", "48.85341", "2.3488"),
		lineOf("Paris 16 Passy", "48.8572", "2.2799", "PPLX"),
	}, "\n")))
	if err != nil {
		t.Fatal(err)
	}

	tests := []struct {
		name     string
		lat, lon float64
		expected string
	}{
		{name: "in town", lat: 43.2140, lon: 5.5390, expected: "Cassis"},
		{name: "nearer the other", lat: 43.2900, lon: 5.4000, expected: "Marseille"},
		{name: "le maïdo", lat: -21.0717, lon: 55.3833, expected: "Saint-Paul"},
		{name: "at sea", lat: 40.0, lon: 5.0, expected: ""},
		{name: "a town, not its section", lat: 48.8584, lon: 2.2945, expected: "Paris"},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			t.Parallel()

			if got := idx.Nearest(tt.lat, tt.lon); got != tt.expected {
				t.Errorf("Nearest(%v, %v) = %q, want %q", tt.lat, tt.lon, got, tt.expected)
			}
		})
	}
}

func TestNearest_NoIndex(t *testing.T) {
	t.Parallel()

	var idx *Index
	if got := idx.Nearest(43.2, 5.5); got != "" || idx.Len() != 0 {
		t.Errorf("nil index: got %q, %d towns", got, idx.Len())
	}
}

func TestRead_BadLine(t *testing.T) {
	t.Parallel()

	if _, err := Read(strings.NewReader("too\tfew")); err == nil {
		t.Error("got no error")
	}

	if _, err := Read(strings.NewReader(line("X", "north", "5"))); err == nil {
		t.Error("bad position: got no error")
	}
}
