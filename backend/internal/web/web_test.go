package web

import (
	"net/http/httptest"
	"strings"
	"testing"
)

func TestDecode(t *testing.T) {
	for _, tc := range []struct {
		name, body string
		valid      bool
	}{
		{"válido", `{"nome":"Ana"}`, true},
		{"desconhecido", `{"nome":"Ana","extra":1}`, false},
		{"vazio", "", false},
		{"null", "null", false},
		{"segundo objeto", `{"nome":"Ana"} {}`, false},
		{"excessivo", `{"nome":"` + strings.Repeat("a", 1<<20) + `"}`, false},
	} {
		t.Run(tc.name, func(t *testing.T) {
			rec := httptest.NewRecorder()
			req := httptest.NewRequest("POST", "/", strings.NewReader(tc.body))
			var dst struct {
				Nome string `json:"nome"`
			}
			if got := Decode(rec, req, &dst); got != tc.valid {
				t.Fatalf("Decode = %v", got)
			}
			if !tc.valid && rec.Code != 400 {
				t.Fatalf("status = %d", rec.Code)
			}
		})
	}
}

func TestPagination(t *testing.T) {
	for _, tc := range []struct {
		query      string
		page, size int
		valid      bool
	}{
		{"", 0, 10, true}, {"?page=2&pageSize=100", 2, 100, true},
		{"?page=-1", 0, 0, false}, {"?pageSize=101", 0, 0, false},
		{"?pageSize=0", 0, 0, false}, {"?page=999999999999999999999", 0, 0, false},
		{"?page=1&page=2", 0, 0, false}, {"?page=9223372036854775807&pageSize=2", 0, 0, false},
	} {
		rec := httptest.NewRecorder()
		page, size, ok := Pagination(rec, httptest.NewRequest("GET", "/"+tc.query, nil))
		if ok != tc.valid || ok && (page != tc.page || size != tc.size) {
			t.Fatalf("%s: %d %d %v", tc.query, page, size, ok)
		}
	}
}

func TestValidEmail(t *testing.T) {
	if !ValidEmail("ana@example.com") || ValidEmail("Ana <ana@example.com>") || ValidEmail("inválido") {
		t.Fatal("validação de email incorreta")
	}
}
