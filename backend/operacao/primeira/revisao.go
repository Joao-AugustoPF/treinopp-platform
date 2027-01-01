package main

import (
	"context"
	"database/sql"
	"fmt"
	"os"
)

const emailRevisao = "revisao.ios@demo.treinopp.invalid"

// Só roda no contêiner de operação. Não expõe cadastro nem recuperação via HTTP.
func revisar(ctx context.Context) error {
	host := os.Getenv("LOGIN_HOST")
	if (host != "login.treinopp.com" && host != "login.example.org") ||
		os.Getenv("TREINOPP_CADASTRO") != "fechado" ||
		os.Getenv("DEMO_CONFIRMAR") != "TreinOPP Demo - revisao Apple" ||
		os.Getenv("KC_BOOTSTRAP_ADMIN_PASSWORD") == "" {
		return etapa("Confirme a revisão na demonstração fechada.")
	}
	senha, pacote, err := senhaInicial(os.Getenv("REVISAO_CHAVE_PUBLICA"))
	if err != nil {
		return err
	}
	db, err := sql.Open("pgx", os.Getenv("DATABASE_URL"))
	if err != nil {
		return err
	}
	defer db.Close()
	tx, err := db.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer tx.Rollback()
	issuer := "https://" + host + "/realms/treinopp"
	var academia int64
	err = tx.QueryRowContext(ctx, `SELECT g.id FROM academias g
        JOIN liberacoes_espacos l ON l.academia_id=g.id AND l.tipo='academia'
        JOIN vinculos v ON v.academia_id=g.id AND v.usuario_id=l.usuario_id AND v.ativo
        JOIN papeis_do_vinculo p ON p.academia_id=v.academia_id AND p.usuario_id=v.usuario_id
        JOIN usuarios u ON u.id=v.usuario_id AND u.issuer=$1
        WHERE g.id=(SELECT min(id) FROM academias) AND g.nome='TreinOPP Demo' AND g.tipo='academia'
          AND (SELECT count(*) FROM academias WHERE nome=g.nome)=1 AND p.papel='admin'
          AND EXISTS (SELECT FROM despesas WHERE academia_id=g.id AND chave='demo-v1-0-1')
          AND NOT EXISTS (SELECT FROM mp_conexoes WHERE academia_id=g.id AND desconectado_em IS NULL)
          AND NOT EXISTS (SELECT FROM wa_canais WHERE academia_id=g.id AND ativo)
          AND NOT EXISTS (SELECT FROM fiscal_configuracoes WHERE academia_id=g.id AND ativa)
        FOR UPDATE OF g NOWAIT`, issuer).Scan(&academia)
	if err != nil {
		return etapa("Academia de demonstração indisponível ou com integrações.")
	}

	aluno, err := prepararFicha(ctx, tx, academia)
	if err != nil {
		return err
	}
	k := novoCliente(host)
	if err = k.autenticar(ctx); err != nil {
		return err
	}
	// A criação recusa duplicidade no Keycloak. Não altera senhas de contas existentes.
	subject, err := k.novaConta(ctx, emailRevisao, "Alex", "Revisão", senha, false)
	if err != nil {
		return err
	}
	fmt.Println("Entrega cifrada:", pacote)
	var usuario int64
	if err = tx.QueryRowContext(ctx, `INSERT INTO usuarios(issuer,subject) VALUES($1,$2) RETURNING id`, issuer, subject).Scan(&usuario); err != nil {
		return err
	}
	if _, err = tx.ExecContext(ctx, `INSERT INTO vinculos(academia_id,usuario_id) VALUES($1,$2)`, academia, usuario); err != nil {
		return err
	}
	if _, err = tx.ExecContext(ctx, `INSERT INTO papeis_do_vinculo(academia_id,usuario_id,papel) VALUES($1,$2,'aluno')`, academia, usuario); err != nil {
		return err
	}
	if err = tx.QueryRowContext(ctx, `UPDATE alunos SET usuario_id=$1
        WHERE academia_id=$2 AND id=$3 AND usuario_id IS NULL RETURNING id`, usuario, academia, aluno).Scan(&aluno); err != nil {
		return err
	}
	if err = tx.Commit(); err != nil {
		return err
	}
	fmt.Println("REVISAO_OK aluno vinculado sem assinatura financeira.")
	return nil
}

func prepararFicha(ctx context.Context, tx *sql.Tx, academia int64) (int64, error) {
	var aluno int64
	err := tx.QueryRowContext(ctx, `INSERT INTO alunos(academia_id,treinador_id,status,nome,email,telefone,data_nascimento)
        SELECT $1,t.id,'ativo','Alex Revisão',$2,'00902000999',DATE '1996-05-10'
        FROM treinadores t WHERE t.academia_id=$1 AND t.email='equipe.2@demo.treinopp.invalid' AND t.status='ativo'
          AND (SELECT count(*) FROM vinculos WHERE academia_id=$1)=1
          AND NOT EXISTS (SELECT FROM alunos WHERE lower(email)=$2)
        RETURNING id`, academia, emailRevisao).Scan(&aluno)
	if err != nil {
		return 0, etapa("Demonstração já utilizada ou equipe inesperada. Nenhuma conta alterada.")
	}
	var treino int64
	err = tx.QueryRowContext(ctx, `INSERT INTO treinos(academia_id,aluno_id,modelo_id,nome,tipo,frequencia_semanal,orientacoes)
        SELECT $1,$2,id,nome,tipo,frequencia_semanal,orientacoes FROM modelos_treino
        WHERE academia_id=$1 AND nome='Adaptação • Corpo inteiro' AND arquivado_em IS NULL
        ORDER BY id LIMIT 1 RETURNING id`, academia, aluno).Scan(&treino)
	if err != nil {
		return 0, etapa("Modelo de demonstração indisponível.")
	}
	res, err := tx.ExecContext(ctx, `INSERT INTO treino_exercicios(academia_id,treino_id,exercicio_id,nome,descricao,ficha,posicao,
            series,repeticoes,peso_gramas,descanso_segundos,orientacoes,equipamento_id,video_id)
        SELECT t.academia_id,t.id,e.id,e.nome,coalesce(e.descricao,''),c.ficha,x.posicao,
            x.series,x.repeticoes,x.peso_gramas,x.descanso_segundos,x.orientacoes,x.equipamento_id,e.video_id
        FROM treinos t JOIN modelos_treino_exercicios x ON x.academia_id=t.academia_id AND x.modelo_id=t.modelo_id
        JOIN exercicios e ON e.academia_id=x.academia_id AND e.id=x.exercicio_id AND e.arquivado_em IS NULL
        JOIN catalogo_movekit c ON c.id=e.movekit_id WHERE t.academia_id=$1 AND t.id=$2`, academia, treino)
	if err != nil {
		return 0, err
	}
	if n, err := res.RowsAffected(); err != nil || n < 2 {
		return 0, etapa("Ficha de demonstração incompleta.")
	}
	return aluno, nil
}
