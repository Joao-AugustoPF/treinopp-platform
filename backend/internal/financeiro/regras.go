package financeiro

import (
	"errors"
	"strconv"
	"strings"
	"time"
	"unicode/utf8"
)

func dataCivil(s string) (time.Time, bool) {
	d, err := time.Parse("2006-01-02", s)
	return d, err == nil && d.Year() >= 1 && d.Format("2006-01-02") == s
}

func vencimento(inicio time.Time, duracao int, competencia string) (time.Time, bool) {
	mes, err := time.Parse("2006-01", competencia)
	if err != nil || mes.Year() < 1 || mes.Format("2006-01") != competencia || duracao < 1 || duracao > 1200 {
		return time.Time{}, false
	}
	delta := (mes.Year()-inicio.Year())*12 + int(mes.Month()-inicio.Month())
	if delta < 0 || delta >= duracao {
		return time.Time{}, false
	}
	ultimo := time.Date(mes.Year(), mes.Month()+1, 0, 0, 0, 0, 0, time.UTC).Day()
	dia := inicio.Day()
	if dia > ultimo {
		dia = ultimo
	}
	return time.Date(mes.Year(), mes.Month(), dia, 0, 0, 0, 0, time.UTC), true
}

func idPositivo(s string) (int64, bool) {
	n, err := strconv.ParseInt(s, 10, 64)
	return n, err == nil && n > 0
}

func textoValido(s string, max int) bool {
	return s != "" && utf8.RuneCountInString(s) <= max && !strings.ContainsRune(s, '\x00')
}

func formaValida(s string) bool { return s == "pix" || s == "dinheiro" }

var errInvalido = errors.New("dados inválidos")
var errProibido = errors.New("acesso negado")
var errConflito = errors.New("conflito")
var errCorpo = errors.New("corpo inválido")

type lista[T any] struct {
	Items []T   `json:"items"`
	Total int64 `json:"total"`
}
