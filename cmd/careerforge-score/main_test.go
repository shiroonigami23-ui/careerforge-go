package main

import (
	"bytes"
	"encoding/json"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

const resume = `Jane Doe
jane@example.com | +1 555 123 4567 | linkedin.com/in/janedoe

SKILLS
Languages: Python, SQL
Tools: Docker, Kubernetes

EXPERIENCE
- Built REST APIs serving 2000000 requests per day, cutting latency by 40%.
- Led 4 engineers and migrated 12 services in 2023.

EDUCATION
B.Tech Computer Science, 2019-2023
`

func write(t *testing.T, name, body string) string {
	t.Helper()
	p := filepath.Join(t.TempDir(), name)
	if err := os.WriteFile(p, []byte(body), 0o600); err != nil {
		t.Fatal(err)
	}
	return p
}

func do(args []string, stdin string) (int, string, string) {
	var out, errb bytes.Buffer
	code := run(args, strings.NewReader(stdin), &out, &errb)
	return code, out.String(), errb.String()
}

func TestScoresAFile(t *testing.T) {
	r := write(t, "r.txt", resume)
	j := write(t, "j.txt", "We need Python, Docker, Kubernetes and Redis. You will build APIs.")
	code, out, _ := do([]string{"--resume", r, "--jd", j, "--compact"}, "")
	if code != 0 {
		t.Fatalf("exit %d", code)
	}
	var rep map[string]any
	if err := json.Unmarshal([]byte(out), &rep); err != nil {
		t.Fatal(err)
	}
	if rep["keyword_coverage"].(float64) < 60 {
		t.Errorf("coverage too low: %v", rep["keyword_coverage"])
	}
	// the phone number, the e-mail, the link and the years are not achievements: 40%, 4 and 12 only
	// ("2000000" counts as well), so 4 numbers in total.
	if got := rep["quantified_achievement_count"].(float64); got != 4 {
		t.Errorf("quantified = %v, want 4", got)
	}
	if !strings.Contains(out, `"redis"`) {
		t.Error("redis should be reported as missing")
	}
}

func TestMinScoreExitCode(t *testing.T) {
	r := write(t, "r.txt", resume)
	if code, _, _ := do([]string{"--resume", r, "--jd-text", "Rust Haskell Erlang", "--min", "90"}, ""); code != 2 {
		t.Errorf("exit %d, want 2", code)
	}
	if code, _, _ := do([]string{"--resume", r, "--jd-text", "Python", "--min", "0"}, ""); code != 0 {
		t.Errorf("exit %d, want 0", code)
	}
}

func TestStandardInputAndHeadinglessText(t *testing.T) {
	code, out, _ := do([]string{"--resume", "-", "--jd-text", "python docker"}, "I write python and docker tooling every day for a living")
	if code != 0 {
		t.Fatalf("exit %d, out %s", code, out)
	}
	if !strings.Contains(out, `"keyword_coverage": 100`) {
		t.Errorf("headingless text should still be scored:\n%s", out)
	}
}

func TestBadInput(t *testing.T) {
	cases := [][]string{
		{},
		{"--resume", "nope.txt", "--jd-text", "x"},
		{"--resume", "-", "--jd", "-"},
		{"--resume", write(t, "empty.txt", "  \n"), "--jd-text", "python"},
		{"--resume", write(t, "r.txt", resume), "--jd-text", "   "},
		{"--resume", write(t, "pic.png", "x"), "--jd-text", "python"},
	}
	for i, args := range cases {
		if code, _, _ := do(args, ""); code != 1 {
			t.Errorf("case %d: exit %d, want 1", i, code)
		}
	}
}
