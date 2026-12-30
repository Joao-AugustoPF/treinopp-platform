package agenda

import (
	"net/http"
	"regexp"
	"strconv"
	"strings"
	"time"
	"unicode/utf8"
)

var formatoInstante = regexp.MustCompile(`^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})$`)

type aulaEntrada struct {
	Nome        string  `json:"nome"`
	Tipo        *string `json:"tipo"`
	Status      *string `json:"status"`
	TreinadorID int64   `json:"treinadorId"`
	Inicio      string  `json:"inicio"`
	Fim         string  `json:"fim"`
	Capacidade  int64   `json:"capacidade"`
	Local       string  `json:"local"`
	inicio, fim time.Time
}

func (a *aulaEntrada) validar() bool {
	a.Nome = strings.TrimSpace(a.Nome)
	a.Local = strings.TrimSpace(a.Local)
	if !textoValido(a.Nome) || !textoValido(a.Local) || a.TreinadorID <= 0 || a.Capacidade <= 0 {
		return false
	}
	if a.Tipo == nil {
		tipo := "outro"
		a.Tipo = &tipo
	}
	if a.Status == nil {
		status := "scheduled"
		a.Status = &status
	}
	if !tipoValido(*a.Tipo) || (*a.Status != "scheduled" && *a.Status != "confirmed") {
		return false
	}
	var ok bool
	a.inicio, a.fim, ok = intervalo(a.Inicio, a.Fim)
	return ok
}

func tipoValido(tipo string) bool {
	return tipo == "yoga" || tipo == "funcional" || tipo == "outro"
}

func statusValido(status string) bool {
	switch status {
	case "scheduled", "confirmed", "cancelled", "in_progress", "completed":
		return true
	}
	return false
}

func textoValido(s string) bool {
	return s != "" && utf8.ValidString(s) && utf8.RuneCountInString(s) <= 160 && !strings.ContainsRune(s, '\x00')
}

func instante(s string) (time.Time, bool) {
	if !formatoInstante.MatchString(s) {
		return time.Time{}, false
	}
	if s[len(s)-1] != 'Z' {
		fuso := s[len(s)-5:]
		horas, _ := strconv.Atoi(fuso[:2])
		minutos, _ := strconv.Atoi(fuso[3:])
		if horas > 23 || minutos > 59 {
			return time.Time{}, false
		}
	}
	t, err := time.Parse(time.RFC3339Nano, s)
	if err != nil || t.Year() < 1 || t.UTC().Year() < 1 || t.UTC().Year() > 9999 {
		return time.Time{}, false
	}
	return t.UTC().Truncate(time.Microsecond), true
}

func intervalo(inicio, fim string) (time.Time, time.Time, bool) {
	a, okA := instante(inicio)
	b, okB := instante(fim)
	return a, b, okA && okB && a.Before(b)
}

func chaveIdempotencia(r *http.Request) (string, bool) {
	valores := r.Header.Values("Idempotency-Key")
	if len(valores) == 0 {
		return "", true
	}
	if len(valores) != 1 || len(valores[0]) == 0 || len(valores[0]) > 128 {
		return "", false
	}
	for _, c := range valores[0] {
		if c < 0x21 || c > 0x7e {
			return "", false
		}
	}
	return valores[0], true
}
