//go:build treinopp_qa

package mercadopago

import (
	"errors"
	"strconv"
)

// NewQA aceita somente uma porta de loopback, em uma compilação exclusiva de ensaio.
func NewQA(c Config, port string) (*Service, error) {
	n, err := strconv.Atoi(port)
	if err != nil || n < 1 || n > 65535 || strconv.Itoa(n) != port {
		return nil, errors.New("porta de QA inválida")
	}
	s, err := New(c)
	if err != nil {
		return nil, err
	}
	s.base = "http://127.0.0.1:" + port
	return s, nil
}
