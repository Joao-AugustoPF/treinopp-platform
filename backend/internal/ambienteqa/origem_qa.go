//go:build treinopp_qa

package ambienteqa

import (
	"errors"
	"os"
	"strconv"
)

func Origem(variavel, oficial string) (string, error) {
	porta := os.Getenv(variavel)
	if porta == "" {
		return oficial, nil
	}
	n, err := strconv.Atoi(porta)
	if err != nil || n < 1 || n > 65535 || strconv.Itoa(n) != porta {
		return "", errors.New("porta de ensaio inválida")
	}
	return "http://127.0.0.1:" + porta, nil
}
