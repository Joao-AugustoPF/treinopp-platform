//go:build treinopp_qa

package avisos

import (
	"context"
	"crypto/rand"
	"database/sql"
	"encoding/hex"
	"errors"
	"net"
	"net/url"
	"os"
	"path/filepath"
	"strings"
	"sync/atomic"
	"testing"
	"time"

	_ "github.com/jackc/pgx/v5/stdlib"
)

type transporteEnsaio struct {
	envios, recibos  atomic.Int32
	iniciou, liberar chan struct{}
	falhar, invalido bool
}

func (f *transporteEnsaio) Enviar(ctx context.Context, _ string, _ int64) (string, string, error) {
	f.envios.Add(1)
	if f.invalido {
		return "", "DeviceNotRegistered", errors.New("dispositivo inválido")
	}
	if f.falhar {
		return "", "", errors.New("transporte indisponível")
	}
	if f.iniciou != nil {
		close(f.iniciou)
		select {
		case <-f.liberar:
		case <-ctx.Done():
			return "", "", ctx.Err()
		}
	}
	return "ticket-ensaio", "", nil
}
func (f *transporteEnsaio) Recibo(_ context.Context, ticket string) (string, error) {
	if ticket != "ticket-ensaio" {
		return "ticket_invalido", context.Canceled
	}
	f.recibos.Add(1)
	return "", nil
}

// O esquema exclusivo é criado apenas no banco descartável identificado pelo runner.
func TestFilaPostgres(t *testing.T) {
	if os.Getenv("TREINOPP_AVISOS_QA") != "1" {
		t.Fatal("ensaio explícito obrigatório")
	}
	u, err := url.Parse(os.Getenv("TREINOPP_AVISOS_QA_URL"))
	if err != nil || u.Scheme != "postgres" || u.User == nil || u.User.Username() != "treinopp_teste" ||
		u.Path != "/treinopp_teste" || net.ParseIP(u.Hostname()) == nil || !net.ParseIP(u.Hostname()).IsLoopback() ||
		u.RawQuery != "sslmode=disable" || u.Fragment != "" {
		t.Fatal("conexão descartável inválida")
	}
	ctx, cancel := context.WithTimeout(context.Background(), 90*time.Second)
	defer cancel()
	base, err := sql.Open("pgx", u.String())
	if err != nil {
		t.Fatal("conexão inválida")
	}
	defer base.Close()
	var banco, login string
	if base.QueryRowContext(ctx, "SELECT current_database(),current_user").Scan(&banco, &login) != nil ||
		banco != "treinopp_teste" || login != "treinopp_teste" {
		t.Fatal("banco descartável não confirmado")
	}
	var aleatorio [12]byte
	if _, err = rand.Read(aleatorio[:]); err != nil {
		t.Fatal("não foi possível criar identificação")
	}
	esquema := "avisos_qa_" + hex.EncodeToString(aleatorio[:])
	if _, err = base.ExecContext(ctx, "CREATE SCHEMA "+esquema); err != nil {
		t.Fatal("criação do esquema falhou")
	}
	defer func() {
		limpeza, parar := context.WithTimeout(context.Background(), 20*time.Second)
		defer parar()
		if _, err := base.ExecContext(limpeza, "DROP SCHEMA "+esquema+" CASCADE"); err != nil {
			t.Error("remoção do esquema de ensaio falhou")
		}
	}()
	q := u.Query()
	q.Set("search_path", esquema+",public")
	u.RawQuery = q.Encode()
	db, err := sql.Open("pgx", u.String())
	if err != nil {
		t.Fatal("conexão de ensaio inválida")
	}
	defer db.Close()
	db.SetMaxOpenConns(6)
	arquivos, err := os.ReadDir(filepath.Join("..", "..", "db", "migrations"))
	if err != nil {
		t.Fatal("migrações indisponíveis")
	}
	for _, arquivo := range arquivos {
		if !strings.HasSuffix(arquivo.Name(), ".up.sql") {
			continue
		}
		b, err := os.ReadFile(filepath.Join("..", "..", "db", "migrations", arquivo.Name()))
		if err != nil {
			t.Fatal("migração indisponível")
		}
		if _, err = db.ExecContext(ctx, string(b)); err != nil {
			t.Fatalf("migração de ensaio falhou: %s", arquivo.Name())
		}
	}
	executar := func(query string, args ...any) {
		t.Helper()
		if _, err := db.ExecContext(ctx, query, args...); err != nil {
			t.Fatal("alteração do ensaio falhou")
		}
	}
	id := func(query string, args ...any) int64 {
		t.Helper()
		var n int64
		if db.QueryRowContext(ctx, query, args...).Scan(&n) != nil {
			t.Fatal("consulta do ensaio falhou")
		}
		return n
	}
	academia := id("INSERT INTO academias(nome) VALUES('Academia de ensaio') RETURNING id")
	usuario := id("INSERT INTO usuarios(issuer,subject) VALUES('ensaio','um') RETURNING id")
	outro := id("INSERT INTO usuarios(issuer,subject) VALUES('ensaio','dois') RETURNING id")
	executar("INSERT INTO vinculos(academia_id,usuario_id) VALUES($1,$2),($1,$3)", academia, usuario, outro)
	dispositivo := id("INSERT INTO dispositivos_avisos(token,academia_id,usuario_id) VALUES('ExpoPushToken[ensaio]', $1,$2) RETURNING id", academia, usuario)
	novoAviso := func(chave string) int64 {
		t.Helper()
		comunicado := id(`INSERT INTO comunicados(academia_id,autor_id,chave,titulo,mensagem,tipo)
            VALUES($1,$2,$3,'Ensaio','Mensagem','info') RETURNING id`, academia, usuario, chave)
		return id(`INSERT INTO avisos(academia_id,usuario_id,origem,referencia,comunicado_id,titulo,mensagem,tipo)
            VALUES($1,$2,'manual',$3,$3,'Ensaio','Mensagem','info') RETURNING id`, academia, usuario, comunicado)
	}
	preparar := func() {
		t.Helper()
		if Preparar(ctx, db) != nil {
			t.Fatal("preparação falhou")
		}
	}
	estado := func(aviso int64, esperado string) {
		t.Helper()
		var atual string
		if db.QueryRowContext(ctx, "SELECT estado FROM entregas_avisos WHERE aviso_id=$1 AND dispositivo_id=$2", aviso, dispositivo).Scan(&atual) != nil || atual != esperado {
			t.Fatalf("estado esperado %s", esperado)
		}
	}
	processar := func(f Transporte) {
		t.Helper()
		ok, err := ProcessarUma(ctx, db, f)
		if err != nil || !ok {
			t.Fatal("processamento falhou")
		}
	}
	primeiro := novoAviso("primeiro")
	preparar()
	preparar()
	if id("SELECT count(*) FROM entregas_avisos WHERE aviso_id=$1", primeiro) != 1 {
		t.Fatal("entrega duplicada")
	}
	f := &transporteEnsaio{iniciou: make(chan struct{}), liberar: make(chan struct{})}
	done := make(chan bool, 1)
	go func() { ok, err := ProcessarUma(ctx, db, f); done <- ok && err == nil }()
	select {
	case <-f.iniciou:
	case <-done:
		t.Fatal("trabalhador falhou antes do envio")
	case <-ctx.Done():
		t.Fatal("trabalhador não iniciou")
	}
	ok, err := ProcessarUma(ctx, db, f)
	close(f.liberar)
	if err != nil || ok || !<-done {
		t.Fatal("bloqueio concorrente falhou")
	}
	estado(primeiro, "recibo")
	executar("UPDATE entregas_avisos SET disponivel_em=clock_timestamp() WHERE aviso_id=$1", primeiro)
	processar(f)
	estado(primeiro, "concluido")
	if f.envios.Load() != 1 || f.recibos.Load() != 1 {
		t.Fatal("envio ou recibo duplicado")
	}
	for _, caso := range []string{"lido", "limpo", "preferencia", "transferencia", "revogado"} {
		aviso := novoAviso(caso)
		preparar()
		switch caso {
		case "lido":
			executar("UPDATE avisos SET lido_em=now() WHERE id=$1", aviso)
		case "limpo":
			executar("UPDATE avisos SET limpo_em=now() WHERE id=$1", aviso)
		case "preferencia":
			executar(`INSERT INTO perfis_sociais(academia_id,usuario_id,preferencias) VALUES($1,$2,'{"notifications":false}')`, academia, usuario)
		case "transferencia":
			executar("UPDATE dispositivos_avisos SET usuario_id=$1,geracao=geracao+1,cadastrado_em=clock_timestamp() WHERE id=$2", outro, dispositivo)
		case "revogado":
			executar("UPDATE vinculos SET ativo=false WHERE academia_id=$1 AND usuario_id=$2", academia, usuario)
		}
		processar(f)
		estado(aviso, "suprimido")
		if f.envios.Load() != 1 {
			t.Fatal("aviso suprimido foi enviado")
		}
		if caso == "preferencia" {
			executar("UPDATE perfis_sociais SET preferencias='{}' WHERE academia_id=$1 AND usuario_id=$2", academia, usuario)
		}
		if caso == "transferencia" {
			executar("UPDATE dispositivos_avisos SET usuario_id=$1,geracao=geracao+1,cadastrado_em=clock_timestamp() WHERE id=$2", usuario, dispositivo)
		}
	}
	executar("UPDATE vinculos SET ativo=true WHERE academia_id=$1 AND usuario_id=$2", academia, usuario)
	aluno := id(`INSERT INTO alunos(academia_id,usuario_id,nome,email,telefone,data_nascimento)
        VALUES($1,$2,'Aluno','aluno@example.org','11999999999','1990-01-01') RETURNING id`, academia, usuario)
	plano := id("INSERT INTO planos(academia_id,nome,valor_centavos,duracao_meses) VALUES($1,'Plano',1000,1) RETURNING id", academia)
	assinatura := id(`INSERT INTO assinaturas(academia_id,aluno_id,plano_id,inicio,fim,nome_plano,condicoes,valor_centavos,duracao_meses)
        VALUES($1,$2,$3,current_date-2,current_date+28,'Plano','',1000,1) RETURNING id`, academia, aluno, plano)
	mensalidade := id(`INSERT INTO mensalidades(academia_id,assinatura_id,aluno_id,competencia,vencimento,valor_centavos)
        VALUES($1,$2,$3,date_trunc('month',current_date)::date,current_date-1,1000) RETURNING id`, academia, assinatura, aluno)
	preparar()
	avisoCobranca := id("SELECT id FROM avisos WHERE origem='cobranca' AND referencia=$1", mensalidade)
	executar(`INSERT INTO pagamentos(academia_id,mensalidade_id,forma,baixado_por,motivo_baixa)
        VALUES($1,$2,'pix',$3,'Ensaio')`, academia, mensalidade, usuario)
	processar(f)
	estado(avisoCobranca, "suprimido")
	if f.envios.Load() != 1 {
		t.Fatal("cobrança paga foi enviada")
	}

	avisoFalha := novoAviso("falha")
	preparar()
	falha := &transporteEnsaio{falhar: true}
	for i := 0; i < 5; i++ {
		processar(falha)
		if i < 4 {
			estado(avisoFalha, "pendente")
			executar("UPDATE entregas_avisos SET disponivel_em=now() WHERE aviso_id=$1", avisoFalha)
		}
	}
	estado(avisoFalha, "falhou")
	if falha.envios.Load() != 5 {
		t.Fatal("limite de tentativas inválido")
	}
	avisoInvalido := novoAviso("invalido")
	preparar()
	processar(&transporteEnsaio{invalido: true})
	estado(avisoInvalido, "falhou")
	if id("SELECT count(*) FROM dispositivos_avisos WHERE id=$1 AND NOT ativo", dispositivo) != 1 {
		t.Fatal("dispositivo inválido permaneceu ativo")
	}
}
