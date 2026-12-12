// Package place names the town nearest to a photo's GPS position, from a
// list of towns kept on the server: no position leaves it.
//
// The list is GeoNames' cities1000.txt (every town of 1,000 people or more,
// https://download.geonames.org/export/dump/), licensed CC BY 4.0 by
// GeoNames (https://www.geonames.org). `make places` downloads it.
package place

import (
	"bufio"
	"fmt"
	"io"
	"math"
	"os"
	"strconv"
	"strings"
)

// MaxDistanceKm is how far a town may be from the position and still name
// it: past that, the photo was taken at sea or in the wild.
const MaxDistanceKm = 30

const earthRadiusKm = 6371

// The columns of a GeoNames line (tab separated).
const (
	colName      = 1
	colLatitude  = 4
	colLongitude = 5
	colFeature   = 7
	colCount     = 19
)

// skipped are the feature codes that do not name a town: a section of one
// ("Paris 16 Passy"), or a place historical, destroyed or abandoned.
var skipped = map[string]bool{"PPLX": true, "PPLH": true, "PPLW": true, "PPLQ": true}

type town struct {
	name     string
	lat, lon float64 // radians
}

// Index is the list of towns. A nil Index names nothing.
type Index struct {
	towns []town
}

// Open reads the towns of a GeoNames file.
func Open(path string) (*Index, error) {
	f, err := os.Open(path) //nolint:gosec // G304: path is the admin's own configuration, not user input
	if err != nil {
		return nil, fmt.Errorf("open towns: %w", err)
	}
	defer f.Close() //nolint:errcheck // read only: closing cannot lose data

	return Read(f)
}

// Read reads towns in GeoNames' format.
func Read(r io.Reader) (*Index, error) {
	idx := &Index{}
	lines := bufio.NewScanner(r)
	lines.Buffer(make([]byte, 0, 64*1024), 1024*1024) // alternate names run long

	for n := 1; lines.Scan(); n++ {
		cols := strings.Split(lines.Text(), "\t")
		if len(cols) < colCount {
			return nil, fmt.Errorf("towns line %d: %d columns, want %d", n, len(cols), colCount)
		}

		if skipped[cols[colFeature]] {
			continue
		}

		lat, errLat := strconv.ParseFloat(cols[colLatitude], 64)
		lon, errLon := strconv.ParseFloat(cols[colLongitude], 64)

		if errLat != nil || errLon != nil {
			return nil, fmt.Errorf("towns line %d: bad position", n)
		}

		idx.towns = append(idx.towns, town{name: cols[colName], lat: radians(lat), lon: radians(lon)})
	}

	if err := lines.Err(); err != nil {
		return nil, fmt.Errorf("read towns: %w", err)
	}

	return idx, nil
}

// Len is how many towns the index knows.
func (idx *Index) Len() int {
	if idx == nil {
		return 0
	}

	return len(idx.towns)
}

// Nearest names the town nearest to the position (degrees), or "" when
// none is within MaxDistanceKm. A plain scan: one lookup per photo sent.
func (idx *Index) Nearest(lat, lon float64) string {
	if idx == nil {
		return ""
	}

	best, bestKm := "", float64(MaxDistanceKm)
	la, lo := radians(lat), radians(lon)

	for _, t := range idx.towns {
		if km := distanceKm(la, lo, t.lat, t.lon); km <= bestKm {
			best, bestKm = t.name, km
		}
	}

	return best
}

// distanceKm is the great-circle distance between two positions (radians).
func distanceKm(lat1, lon1, lat2, lon2 float64) float64 {
	sinLat := math.Sin((lat2 - lat1) / 2)
	sinLon := math.Sin((lon2 - lon1) / 2)
	h := sinLat*sinLat + math.Cos(lat1)*math.Cos(lat2)*sinLon*sinLon

	return 2 * earthRadiusKm * math.Asin(math.Sqrt(math.Min(1, h)))
}

func radians(deg float64) float64 { return deg * math.Pi / 180 }
