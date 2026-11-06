/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// Package knowledge is what the assistant knows about the platform itself: the docs,
// the API routes and the console's settings, built from the
// checkout into pack.json (go run ./cmd/knowledge-pack) and shipped in the binary.
// It is the product's own documentation — no person's or organisation's data — so the
// model may read it under every data policy (llm.Readable, platform_docs).
package knowledge

import (
	_ "embed"
	"encoding/json"
	"math"
	"slices"
	"strings"
	"sync"
	"unicode"
)

// Chunk is one passage: a section of a document, a group of routes or settings.
type Chunk struct {
	Title   string `json:"title"`
	Content string `json:"content"`
	Source  string `json:"source"`
}

//go:embed pack.json
var pack []byte

var (
	once   sync.Once
	chunks []Chunk
	index  []map[string]int // per chunk: stem → count (title counted twice)
	length []int
	df     map[string]int
	avg    float64
)

func load() {
	_ = json.Unmarshal(pack, &chunks)
	df = map[string]int{}
	total := 0
	for _, c := range chunks {
		terms := map[string]int{}
		for _, t := range stems(c.Title + " " + c.Title + " " + c.Content) {
			terms[t]++
		}
		n := 0
		for t, k := range terms {
			df[t]++
			n += k
		}
		index = append(index, terms)
		length = append(length, n)
		total += n
	}
	if len(chunks) > 0 {
		avg = float64(total) / float64(len(chunks))
	}
}

// Chunks is the whole pack (tests, the generator's comparison).
func Chunks() []Chunk {
	once.Do(load)
	return chunks
}

// Search returns the n passages that best match the query (BM25 over word stems, so
// "холбох", "холболт" and "холбосон" meet), best first.
func Search(query string, n int) []Chunk {
	once.Do(load)
	q := stems(query)
	if len(q) == 0 {
		return nil
	}
	type scored struct {
		i     int
		score float64
	}
	var hits []scored
	const k1, b = 1.2, 0.75
	for i, terms := range index {
		score := 0.0
		for _, t := range q {
			f := float64(terms[t])
			if f == 0 {
				continue
			}
			idf := math.Log(1 + (float64(len(chunks))-float64(df[t])+0.5)/(float64(df[t])+0.5))
			score += idf * f * (k1 + 1) / (f + k1*(1-b+b*float64(length[i])/avg))
		}
		if score > 0 {
			hits = append(hits, scored{i, score})
		}
	}
	slices.SortFunc(hits, func(a, b scored) int {
		switch {
		case a.score > b.score:
			return -1
		case a.score < b.score:
			return 1
		}
		return a.i - b.i
	})
	out := make([]Chunk, 0, n)
	for _, h := range hits[:min(n, len(hits))] {
		out = append(out, chunks[h.i])
	}
	return out
}

// stems are the words of s, lower case, each cut to its first five letters: Mongolian
// builds words with suffixes, and a five-letter stem lets the forms of one word meet.
// ponytail: a prefix stem, not a morphological analyser — swap in one if recall suffers.
func stems(s string) []string {
	var out []string
	for _, w := range strings.FieldsFunc(strings.ToLower(s), func(r rune) bool { return !unicode.IsLetter(r) && !unicode.IsDigit(r) }) {
		r := []rune(w)
		if len(r) < 2 {
			continue
		}
		if len(r) > 5 {
			r = r[:5]
		}
		out = append(out, string(r))
	}
	return out
}
