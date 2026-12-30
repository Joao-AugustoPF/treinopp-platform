package migracoes

import (
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"regexp"
	"sort"
	"strconv"
	"strings"
)

type arquivo struct {
	versao   int
	nome     string
	checksum string
	sql      string
}

var nomeValido = regexp.MustCompile(`^([0-9]{3,})_[a-z0-9_]+\.up\.sql$`)

func lerArquivos(diretorio string) ([]arquivo, error) {
	entradas, err := os.ReadDir(diretorio)
	if err != nil {
		return nil, errors.New("não foi possível ler o diretório de migrações")
	}
	var arquivos []arquivo
	for _, entrada := range entradas {
		nome := entrada.Name()
		if !strings.HasSuffix(nome, ".up.sql") {
			continue
		}
		partes := nomeValido.FindStringSubmatch(nome)
		if partes == nil || !entrada.Type().IsRegular() {
			return nil, errors.New("nome ou tipo inválido de arquivo de migração")
		}
		versao, err := strconv.Atoi(partes[1])
		if err != nil || versao < 1 {
			return nil, errors.New("versão inválida de migração")
		}
		dados, err := os.ReadFile(filepath.Join(diretorio, nome))
		if err != nil {
			return nil, fmt.Errorf("não foi possível ler %s", nome)
		}
		// A conversão de finais de linha do Git não altera a identidade da migração.
		conteudo := strings.ReplaceAll(string(dados), "\r\n", "\n")
		hash := sha256.Sum256([]byte(conteudo))
		corpo, err := corpoTransacional(conteudo)
		if err != nil {
			return nil, fmt.Errorf("%s: %w", nome, err)
		}
		arquivos = append(arquivos, arquivo{versao, nome, hex.EncodeToString(hash[:]), corpo})
	}
	sort.Slice(arquivos, func(i, j int) bool { return arquivos[i].versao < arquivos[j].versao })
	if len(arquivos) == 0 {
		return nil, errors.New("nenhuma migração encontrada")
	}
	for i, a := range arquivos {
		if a.versao != i+1 {
			return nil, errors.New("as versões devem ser únicas e contínuas a partir de 001")
		}
	}
	return arquivos, nil
}

// As migrações usam BEGIN e COMMIT externos. A transação do executor substitui
// esses limites para incluir o registro da versão no mesmo commit.
func corpoTransacional(conteudo string) (string, error) {
	texto := strings.TrimSpace(conteudo)
	if !strings.HasPrefix(texto, "BEGIN;") || !strings.HasSuffix(texto, "COMMIT;") {
		return "", errors.New("a migração deve conter BEGIN; e COMMIT; externos")
	}
	corpo := strings.TrimSpace(texto[len("BEGIN;") : len(texto)-len("COMMIT;")])
	if corpo == "" {
		return "", errors.New("migração vazia")
	}
	if err := validarTransacoes(corpo); err != nil {
		return "", err
	}
	return corpo, nil
}
