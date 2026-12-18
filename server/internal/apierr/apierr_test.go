package apierr

import (
	"encoding/json"
	"go/ast"
	"go/parser"
	"go/token"
	"io/fs"
	"os"
	"path"
	"regexp"
	"strconv"
	"strings"
	"testing"
)

// The repository, from this package: its server's code, its page's words.
var repo = os.DirFS(path.Join("..", "..", ".."))

// The page words what the server answers: each code (errors.<code>) and
// each field an error names (fields.<field>), in every language.
func TestEveryCodeAndFieldIsWorded(t *testing.T) {
	t.Parallel()

	codes := codesOf(t, "apierr.go")
	fields := fieldsOf(t, "server/internal/*/*.go")

	if len(codes) == 0 || len(fields) == 0 {
		t.Fatalf("found %d codes and %d fields, want some of each", len(codes), len(fields))
	}

	for _, lang := range []string{"fr", "en"} {
		words := wordsOf(t, lang)
		for _, code := range codes {
			if _, ok := words.Common.Errors[code]; !ok {
				t.Errorf("%s.json: no errors.%s", lang, code)
			}
		}

		for field := range fields {
			if _, ok := words.Common.Fields[field]; !ok {
				t.Errorf("%s.json: no fields.%s", lang, field)
			}
		}
	}
}

// codesOf reads the string constants of file.
func codesOf(t *testing.T, file string) []string {
	t.Helper()

	f, err := parser.ParseFile(token.NewFileSet(), file, nil, 0)
	if err != nil {
		t.Fatal(err)
	}

	var codes []string

	ast.Inspect(f, func(n ast.Node) bool {
		if lit, ok := n.(*ast.BasicLit); ok && lit.Kind == token.STRING {
			code, err := strconv.Unquote(lit.Value)
			if err != nil {
				t.Fatal(err)
			}

			codes = append(codes, code)
		}

		return true
	})

	return codes
}

// fieldsOf finds the fields named by the errors of the code in pattern:
// field: "x" (the text rules) or "field": "x" (their params).
func fieldsOf(t *testing.T, pattern string) map[string]bool {
	t.Helper()

	files, err := fs.Glob(repo, pattern)
	if err != nil {
		t.Fatal(err)
	}

	named := regexp.MustCompile(`"?field"?:\s*"(\w+)"`)
	fields := map[string]bool{}

	for _, file := range files {
		if strings.HasSuffix(file, "_test.go") {
			continue
		}

		src, err := fs.ReadFile(repo, file)
		if err != nil {
			t.Fatal(err)
		}

		for _, m := range named.FindAllStringSubmatch(string(src), -1) {
			fields[m[1]] = true
		}
	}

	return fields
}

type words struct {
	Common struct {
		Errors map[string]any `json:"errors"`
		Fields map[string]any `json:"fields"`
	} `json:"common"`
}

func wordsOf(t *testing.T, lang string) words {
	t.Helper()

	src, err := fs.ReadFile(repo, "ui/src/locales/"+lang+".json")
	if err != nil {
		t.Fatal(err)
	}

	var w words
	if err := json.Unmarshal(src, &w); err != nil {
		t.Fatal(err)
	}

	return w
}
