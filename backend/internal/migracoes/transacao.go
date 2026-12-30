package migracoes

import (
	"errors"
	"strings"
)

// Rejeita comandos de controle internos antes de abrir a transação. Comentários
// e literais podem conter ponto e vírgula sem encerrar uma instrução.
func validarTransacoes(sql string) error {
	inicio := true
	for i := 0; i < len(sql); {
		switch {
		case strings.ContainsRune(" \t\r\n", rune(sql[i])):
			i++
		case strings.HasPrefix(sql[i:], "--"):
			if fim := strings.IndexAny(sql[i:], "\r\n"); fim >= 0 {
				i += fim + 1
			} else {
				i = len(sql)
			}
		case strings.HasPrefix(sql[i:], "/*"):
			nivel := 1
			i += 2
			for i < len(sql) && nivel > 0 {
				switch {
				case strings.HasPrefix(sql[i:], "/*"):
					nivel++
					i += 2
				case strings.HasPrefix(sql[i:], "*/"):
					nivel--
					i += 2
				default:
					i++
				}
			}
			if nivel != 0 {
				return errors.New("comentário SQL incompleto")
			}
		case sql[i] == ';':
			inicio = true
			i++
		default:
			if inicio {
				fim := i
				for fim < len(sql) && letra(sql[fim]) {
					fim++
				}
				if fim == i {
					return errors.New("início de instrução SQL inválido")
				}
				switch strings.ToUpper(sql[i:fim]) {
				case "BEGIN", "START", "COMMIT", "END", "ROLLBACK", "ABORT",
					"SAVEPOINT", "RELEASE", "PREPARE", "SET":
					return errors.New("controle de transação interno não permitido")
				}
				inicio = false
				i = fim
				continue
			}
			switch sql[i] {
			case '\'', '"':
				aspas := sql[i]
				i++
				fechado := false
				for i < len(sql) {
					if sql[i] == '\\' && aspas == '\'' {
						return errors.New("escape com barra em literal SQL não permitido")
					}
					if sql[i] == aspas {
						i++
						if i < len(sql) && sql[i] == aspas {
							i++
							continue
						}
						fechado = true
						break
					}
					i++
				}
				if !fechado {
					return errors.New("literal SQL incompleto")
				}
			case '$':
				// PostgreSQL interpreta uma marca adjacente a um identificador
				// como parte dele. Marcas também não podem começar por dígito.
				if i > 0 && (letra(sql[i-1]) || sql[i-1] >= '0' && sql[i-1] <= '9' || sql[i-1] == '$' || sql[i-1] >= 128) {
					i++
					continue
				}
				fim := i + 1
				if fim < len(sql) && letra(sql[fim]) {
					fim++
				}
				for fim > i+1 && fim < len(sql) && (letra(sql[fim]) || sql[fim] >= '0' && sql[fim] <= '9') {
					fim++
				}
				if fim < len(sql) && sql[fim] == '$' {
					marca := sql[i : fim+1]
					resto := strings.Index(sql[fim+1:], marca)
					if resto < 0 {
						return errors.New("literal SQL delimitado incompleto")
					}
					i = fim + 1 + resto + len(marca)
				} else {
					i++
				}
			default:
				i++
			}
		}
	}
	return nil
}

func letra(c byte) bool {
	return c >= 'a' && c <= 'z' || c >= 'A' && c <= 'Z' || c == '_'
}
