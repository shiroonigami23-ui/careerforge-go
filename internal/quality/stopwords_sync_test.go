package quality

import (
	"os"
	"regexp"
	"strings"
	"testing"
)

// The on-device engine (frontend/src/engine/quality.js) must ignore exactly the same filler words.
func TestStopWordsMatchJSEngine(t *testing.T) {
	b, err := os.ReadFile("../../frontend/src/engine/quality.js")
	if err != nil {
		t.Fatal(err)
	}
	m := regexp.MustCompile("STOP_WORDS = new Set\\(`([^`]*)`").FindSubmatch(b)
	if m == nil {
		t.Fatal("STOP_WORDS not found in quality.js")
	}
	js := map[string]bool{}
	for _, w := range strings.Fields(string(m[1])) {
		js[w] = true
		if _, ok := stopWords[w]; !ok {
			t.Errorf("%q is a stop word in JS but not in Go", w)
		}
	}
	for w := range stopWords {
		if !js[w] {
			t.Errorf("%q is a stop word in Go but not in JS", w)
		}
	}
}

// The agent skill ships its own copy of the on-device engine; it must be the same code.
func TestAgentSkillEngineIsInSync(t *testing.T) {
	for _, f := range []string{"quality.js", "process.js"} {
		src, err := os.ReadFile("../../frontend/src/engine/" + f)
		if err != nil {
			t.Fatal(err)
		}
		dst, err := os.ReadFile("../../agent-skill/scripts/engine/" + f)
		if err != nil {
			t.Fatal(err)
		}
		if string(src) != string(dst) {
			t.Errorf("agent-skill/scripts/engine/%s differs from frontend/src/engine/%s: copy it over", f, f)
		}
	}
}
