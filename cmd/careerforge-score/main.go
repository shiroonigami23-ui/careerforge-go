// careerforge-score scores a résumé against a job description from the command line.
//
// It is the same engine as the web app's quality report (internal/quality) and needs no server,
// database or API key: the job description is treated as one chunk, exactly like the server does
// when no Gemini key is set.
//
//	careerforge-score --resume resume.pdf --jd job.txt
//	careerforge-score --resume resume.docx --jd-text "We need Python and Docker" --min 70
//
// Exit codes: 0 ok, 1 bad input, 2 the quality score is below --min.
package main

import (
	"encoding/json"
	"flag"
	"fmt"
	"io"
	"os"
	"strings"

	"github.com/shiroonigami23-ui/careerforge-go/internal/extract"
	"github.com/shiroonigami23-ui/careerforge-go/internal/process"
	"github.com/shiroonigami23-ui/careerforge-go/internal/quality"
	"github.com/shiroonigami23-ui/careerforge-go/internal/store"
)

func main() {
	os.Exit(run(os.Args[1:], os.Stdin, os.Stdout, os.Stderr))
}

func run(args []string, stdin io.Reader, stdout, stderr io.Writer) int {
	fs := flag.NewFlagSet("careerforge-score", flag.ContinueOnError)
	fs.SetOutput(stderr)
	resume := fs.String("resume", "", "résumé file (.pdf, .docx, .txt, .md) or - for standard input")
	jd := fs.String("jd", "", "job description file (.pdf, .docx, .txt, .md) or - for standard input")
	jdText := fs.String("jd-text", "", "job description as plain text")
	minScore := fs.Int("min", 0, "exit with code 2 when quality_score is below this")
	compact := fs.Bool("compact", false, "print one-line JSON")
	if err := fs.Parse(args); err != nil {
		return 1
	}
	if *resume == "" || (*jd == "" && *jdText == "") {
		fmt.Fprintln(stderr, "usage: careerforge-score --resume FILE (--jd FILE | --jd-text TEXT) [--min N] [--compact]")
		return 1
	}
	if *resume == "-" && *jd == "-" {
		fmt.Fprintln(stderr, "only one of --resume and --jd can read standard input")
		return 1
	}
	rText, err := readText(*resume, stdin)
	if err != nil {
		fmt.Fprintf(stderr, "résumé: %v\n", err)
		return 1
	}
	jText := *jdText
	if *jd != "" {
		if jText, err = readText(*jd, stdin); err != nil {
			fmt.Fprintf(stderr, "job description: %v\n", err)
			return 1
		}
	}
	rep, err := Score(rText, jText)
	if err != nil {
		fmt.Fprintln(stderr, err)
		return 1
	}
	enc := json.NewEncoder(stdout)
	if !*compact {
		enc.SetIndent("", "  ")
	}
	if err := enc.Encode(rep); err != nil {
		fmt.Fprintln(stderr, err)
		return 1
	}
	if rep.QualityScore < *minScore {
		return 2
	}
	return 0
}

// Score runs the résumé through the same cleaner and sectioner as an upload, then scores it.
func Score(resumeText, jdText string) (*quality.Report, error) {
	if strings.TrimSpace(resumeText) == "" {
		return nil, fmt.Errorf("the résumé has no readable text")
	}
	if strings.TrimSpace(jdText) == "" {
		return nil, fmt.Errorf("the job description has no readable text")
	}
	vs := store.New()
	process.CleanText(resumeText, "cli", vs)
	if sv, ok := vs.Get("cli"); !ok || len(sv.Resume) == 0 {
		// No recognisable headings: score the whole text as one block, like the on-device engine does.
		vs.EmbedChunks("cli", "resume", []store.ChunkMeta{{ChunkText: strings.TrimSpace(resumeText), Section: "resume"}})
	}
	vs.EmbedChunks("cli", "jd", []store.ChunkMeta{{ChunkText: jdText, Section: "job_description"}})
	rep := quality.Build("cli", vs)
	if rep == nil {
		return nil, fmt.Errorf("could not find any résumé sections in the text")
	}
	return rep, nil
}

func readText(path string, stdin io.Reader) (string, error) {
	if path == "-" {
		b, err := io.ReadAll(stdin)
		return string(b), err
	}
	if extract.KindFromPath(path) == extract.Image {
		return "", fmt.Errorf("images need an API key for text recognition; export the résumé as PDF, DOCX or text")
	}
	return extract.TextFromFile(path, "", nil)
}
