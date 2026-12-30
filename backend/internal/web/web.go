package web

import (
	"bytes"
	"encoding/json"
	"io"
	"log/slog"
	"math"
	"net/http"
	"net/mail"
	"strconv"
	"strings"
)

func JSON(w http.ResponseWriter, status int, value any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	if err := json.NewEncoder(w).Encode(value); err != nil {
		slog.Error("falha_resposta_json", "codigo", status, "grupo", "resposta")
	}
}

func Error(w http.ResponseWriter, status int, code, message string) {
	JSON(w, status, struct {
		Code    string `json:"code"`
		Message string `json:"message"`
	}{code, message})
}

func Decode(w http.ResponseWriter, r *http.Request, dst any) bool {
	r.Body = http.MaxBytesReader(w, r.Body, 1<<20)
	body, err := io.ReadAll(r.Body)
	body = bytes.TrimSpace(body)
	if err != nil || len(body) == 0 || body[0] != '{' {
		Error(w, http.StatusBadRequest, "json_invalido", "Corpo JSON inválido.")
		return false
	}
	dec := json.NewDecoder(bytes.NewReader(body))
	dec.DisallowUnknownFields()
	if err := dec.Decode(dst); err != nil {
		Error(w, http.StatusBadRequest, "json_invalido", "Corpo JSON inválido.")
		return false
	}
	if err := dec.Decode(new(any)); err != io.EOF {
		Error(w, http.StatusBadRequest, "json_invalido", "Corpo JSON inválido.")
		return false
	}
	return true
}

func Pagination(w http.ResponseWriter, r *http.Request) (page, pageSize int, ok bool) {
	pageSize = 10
	for _, field := range []struct {
		name   string
		target *int
	}{{"page", &page}, {"pageSize", &pageSize}} {
		if values, exists := r.URL.Query()[field.name]; exists {
			if len(values) != 1 {
				Error(w, 400, "paginacao_invalida", "Paginação inválida.")
				return 0, 0, false
			}
			n, err := strconv.Atoi(values[0])
			if err != nil || n < 0 {
				Error(w, 400, "paginacao_invalida", "Paginação inválida.")
				return 0, 0, false
			}
			*field.target = n
		}
	}
	if pageSize < 1 || pageSize > 100 || page > math.MaxInt/pageSize {
		Error(w, 400, "paginacao_invalida", "Paginação inválida.")
		return 0, 0, false
	}
	return page, pageSize, true
}

func ValidEmail(email string) bool {
	addr, err := mail.ParseAddress(email)
	return err == nil && addr.Address == email && strings.Contains(email, "@")
}

// OptionalID aceita um único identificador positivo. Zero significa filtro ausente.
func OptionalID(w http.ResponseWriter, r *http.Request, name string) (int64, bool) {
	values, present := r.URL.Query()[name]
	if !present {
		return 0, true
	}
	n, err := strconv.ParseInt(values[0], 10, 64)
	if len(values) != 1 || err != nil || n < 1 || strconv.FormatInt(n, 10) != values[0] {
		Error(w, http.StatusBadRequest, "filtro_invalido", "Identificador de filtro inválido.")
		return 0, false
	}
	return n, true
}
