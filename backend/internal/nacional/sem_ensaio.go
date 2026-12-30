//go:build !treinopp_qa

package nacional

func configurarEnsaio(*Cliente, string) error { return ErrConfiguracao }
