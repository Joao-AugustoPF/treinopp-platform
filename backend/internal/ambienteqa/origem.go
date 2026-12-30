//go:build !treinopp_qa

// Package ambienteqa mantém destinos de ensaio fora do binário comum.
package ambienteqa

import (
	"errors"
	"os"
)

func Origem(variavel, oficial string) (string, error) {
	if os.Getenv(variavel) != "" {
		return "", errors.New("porta de ensaio recusada nesta compilação")
	}
	return oficial, nil
}
