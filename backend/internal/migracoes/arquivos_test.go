package migracoes

import (
	"os"
	"path/filepath"
	"strings"
	"testing"
)

// A execução direta no psql não passa pelo validador do comando migrate.
func TestMigracoesDoProjeto(t *testing.T) {
	if _, err := lerArquivos(filepath.Join("..", "..", "db", "migrations")); err != nil {
		t.Fatal(err)
	}
}

func TestLerArquivos(t *testing.T) {
	dir := t.TempDir()
	gravar := func(nome, conteudo string) {
		t.Helper()
		if err := os.WriteFile(filepath.Join(dir, nome), []byte(conteudo), 0600); err != nil {
			t.Fatal(err)
		}
	}
	gravar("002_segunda.up.sql", "BEGIN;\nCREATE TABLE segunda (id int);\nCOMMIT;")
	gravar("001_primeira.up.sql", "BEGIN;\r\nCREATE TABLE primeira (id int);\r\nCOMMIT;")
	gravar("001_primeira.down.sql", "DROP TABLE primeira;")
	arquivos, err := lerArquivos(dir)
	if err != nil || len(arquivos) != 2 || arquivos[0].versao != 1 || arquivos[1].versao != 2 {
		t.Fatalf("ordem inválida: %v, %v", arquivos, err)
	}
	hash := arquivos[0].checksum
	gravar("001_primeira.up.sql", "BEGIN;\nCREATE TABLE primeira (id int);\nCOMMIT;")
	arquivos, err = lerArquivos(dir)
	if err != nil || arquivos[0].checksum != hash {
		t.Fatal("finais de linha devem preservar o checksum")
	}
	gravar("001_primeira.up.sql", "BEGIN;\nCREATE TABLE primeira (id bigint);\nCOMMIT;")
	arquivos, err = lerArquivos(dir)
	if err != nil || arquivos[0].checksum == hash {
		t.Fatal("mudança de SQL deve alterar o checksum")
	}
	gravar("002_duplicada.up.sql", "BEGIN; SELECT 1; COMMIT;")
	if _, err := lerArquivos(dir); err == nil {
		t.Fatal("versão duplicada foi aceita")
	}
	if err := os.Remove(filepath.Join(dir, "002_duplicada.up.sql")); err != nil {
		t.Fatal(err)
	}
	if err := os.Remove(filepath.Join(dir, "001_primeira.up.sql")); err != nil {
		t.Fatal(err)
	}
	if _, err := lerArquivos(dir); err == nil {
		t.Fatal("lacuna de versões foi aceita")
	}
}

func TestCorpoTransacional(t *testing.T) {
	validos := []string{
		"BEGIN; CREATE TABLE teste (nome text DEFAULT 'a;''b'); COMMIT;",
		"BEGIN; /* externo /* interno */ fim */ SELECT $$a; COMMIT;$$; COMMIT;",
		"BEGIN; SELECT $texto$a; ROLLBACK;$texto$; -- comentário\nSELECT 1; COMMIT;",
	}
	for _, sql := range validos {
		if _, err := corpoTransacional(sql); err != nil {
			t.Errorf("SQL válido recusado: %v", err)
		}
	}
	invalidos := []string{
		"CREATE TABLE teste (id int);",
		"BEGIN; COMMIT;",
		"BEGIN; CREATE TABLE teste (id int); COMMIT; BEGIN; SELECT 1; COMMIT;",
		"BEGIN; SELECT 1; -- comentário\rCOMMIT; SELECT 2; COMMIT;",
		"BEGIN; SELECT 1; ROLLBACK; COMMIT;",
		"BEGIN; SELECT 'sem fim; COMMIT;",
		"BEGIN; SELECT $1$; COMMIT; SELECT $1$; COMMIT;",
		"BEGIN; SELECT foo$tag$; COMMIT; SELECT $tag$; COMMIT;",
		"BEGIN; SELECT E'a\\'b'; COMMIT;",
		"BEGIN; /* sem fim SELECT 1; COMMIT;",
	}
	for _, sql := range invalidos {
		if _, err := corpoTransacional(sql); err == nil {
			t.Errorf("SQL inválido aceito: %s", strings.ReplaceAll(sql, "\r", "\\r"))
		}
	}
}
