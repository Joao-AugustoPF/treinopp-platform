//go:build !treinopp_qa

package mercadopago

import "errors"

func NewQA(_ Config, _ string) (*Service, error) {
	return nil, errors.New("provedor local disponível somente na compilação de QA")
}
