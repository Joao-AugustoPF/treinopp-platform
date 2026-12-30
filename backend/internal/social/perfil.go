package social

import (
	"bytes"
	"database/sql"
	"encoding/json"
	"net/http"
	"reflect"
	"strings"
	"time"

	"treinopp/backend/internal/acesso"
	"treinopp/backend/internal/arquivos"
	"treinopp/backend/internal/cadastro"
	"treinopp/backend/internal/web"
)

func objetoParcial(raw json.RawMessage, destino any) bool {
	if len(raw) == 0 {
		return true
	}
	raw = bytes.TrimSpace(raw)
	if len(raw) == 0 || raw[0] != '{' {
		return false
	}
	var campos map[string]json.RawMessage
	if json.Unmarshal(raw, &campos) != nil || len(campos) == 0 {
		return false
	}
	tipo := reflect.TypeOf(destino).Elem()
	permitidos := make(map[string]bool, tipo.NumField())
	for i := 0; i < tipo.NumField(); i++ {
		permitidos[tipo.Field(i).Tag.Get("json")] = true
	}
	for nome, valor := range campos {
		if !permitidos[nome] {
			return false
		}
		if bytes.Equal(bytes.TrimSpace(valor), []byte("null")) {
			return false
		}
	}
	dec := json.NewDecoder(bytes.NewReader(raw))
	dec.DisallowUnknownFields()
	return dec.Decode(destino) == nil
}

func (h handlers) lerPerfil(r *http.Request, academia, usuario int64) (perfil, error) {
	p := padraoPerfil()
	p.ID, p.UsuarioID = usuario, usuario
	var foto sql.NullInt64
	var preferenciasJSON, privacidadeJSON, enderecoJSON []byte
	var telefone, nascimento sql.NullString
	err := h.db.QueryRowContext(r.Context(), `SELECT COALESCE(s.nome, a.nome, t.nome, ''), s.foto_id,
        COALESCE(s.preferencias,'{}'::jsonb), COALESCE(s.privacidade,'{}'::jsonb),
        a.telefone, a.data_nascimento::text, a.endereco
        FROM vinculos v
        LEFT JOIN perfis_sociais s ON s.academia_id=v.academia_id AND s.usuario_id=v.usuario_id
        LEFT JOIN alunos a ON a.academia_id=v.academia_id AND a.usuario_id=v.usuario_id
        LEFT JOIN treinadores t ON t.academia_id=v.academia_id AND t.usuario_id=v.usuario_id
        WHERE v.academia_id=$1 AND v.usuario_id=$2 AND v.ativo`, academia, usuario).
		Scan(&p.Nome, &foto, &preferenciasJSON, &privacidadeJSON, &telefone, &nascimento, &enderecoJSON)
	if err != nil {
		return p, err
	}
	if foto.Valid {
		p.FotoID = &foto.Int64
	}
	if telefone.Valid {
		p.Telefone = &telefone.String
	}
	if nascimento.Valid {
		p.DataNascimento = &nascimento.String
	}
	p.Endereco, err = cadastro.LerEndereco(enderecoJSON)
	if err != nil {
		return p, err
	}
	for _, par := range []struct {
		dados   []byte
		destino any
	}{
		{preferenciasJSON, &p.Preferencias}, {privacidadeJSON, &p.Privacidade},
	} {
		if err = json.Unmarshal(par.dados, par.destino); err != nil {
			return p, err
		}
	}
	return p, nil
}

func (h handlers) perfil(w http.ResponseWriter, r *http.Request) {
	academia, usuario, ok := acesso.Require(w, r, h.db)
	if !ok {
		return
	}
	p, err := h.lerPerfil(r, academia, usuario)
	if !falha(w, err) {
		web.JSON(w, 200, p)
	}
}

func (h handlers) alterarPerfil(w http.ResponseWriter, r *http.Request) {
	academia, usuario, ok := acesso.Require(w, r, h.db)
	if !ok {
		return
	}
	var entrada alteracaoPerfil
	if !web.Decode(w, r, &entrada) {
		return
	}
	invalido := entrada.Nome != nil && !textoValido(*entrada.Nome, 120)
	if entrada.Nome == nil && len(entrada.FotoID) == 0 && len(entrada.Preferencias) == 0 && len(entrada.Privacidade) == 0 && entrada.Telefone == nil && entrada.DataNascimento == nil && len(entrada.Endereco) == 0 {
		invalido = true
	}
	var foto *int64
	if len(entrada.FotoID) > 0 && (json.Unmarshal(entrada.FotoID, &foto) != nil || (foto != nil && *foto <= 0)) {
		invalido = true
	}
	var pref preferencias
	var priv privacidade
	if !objetoParcial(entrada.Preferencias, &pref) || !objetoParcial(entrada.Privacidade, &priv) {
		invalido = true
	}
	if len(entrada.Preferencias) > 0 {
		var campos map[string]json.RawMessage
		_ = json.Unmarshal(entrada.Preferencias, &campos)
		if _, existe := campos["language"]; existe && !textoValido(pref.Language, 40) {
			invalido = true
		}
	}
	if entrada.Telefone != nil && (!cadastro.TextoOpcional(entrada.Telefone, 40) || *entrada.Telefone == "") {
		invalido = true
	}
	if entrada.DataNascimento != nil {
		data, err := time.Parse("2006-01-02", *entrada.DataNascimento)
		if err != nil || data.Year() < 1 || data.After(time.Now()) {
			invalido = true
		}
	}
	var endereco *cadastro.Endereco
	if len(entrada.Endereco) > 0 {
		dec := json.NewDecoder(bytes.NewReader(entrada.Endereco))
		dec.DisallowUnknownFields()
		if dec.Decode(&endereco) != nil || !cadastro.ValidarEndereco(endereco) {
			invalido = true
		}
	}
	if invalido {
		web.Error(w, 400, "perfil_invalido", "Dados do perfil inválidos.")
		return
	}
	var nome any
	if entrada.Nome != nil {
		nome = strings.TrimSpace(*entrada.Nome)
	}
	normalizar := func(raw json.RawMessage) string {
		if len(raw) == 0 {
			return "{}"
		}
		return string(raw)
	}
	tx, err := h.db.BeginTx(r.Context(), nil)
	if falha(w, err) {
		return
	}
	defer tx.Rollback()
	if foto != nil {
		if falha(w, arquivos.ValidarFoto(r.Context(), tx, academia, usuario, *foto)) {
			return
		}
	}
	if entrada.Telefone != nil || entrada.DataNascimento != nil || len(entrada.Endereco) > 0 {
		resultado, err := tx.ExecContext(r.Context(), `UPDATE alunos SET telefone=COALESCE($3,telefone),
            data_nascimento=COALESCE($4::date,data_nascimento),
            endereco=CASE WHEN $5 THEN $6::jsonb ELSE endereco END, atualizado_em=clock_timestamp()
            WHERE academia_id=$1 AND usuario_id=$2`, academia, usuario, entrada.Telefone,
			entrada.DataNascimento, len(entrada.Endereco) > 0, cadastro.EnderecoSQL(endereco))
		if falha(w, err) {
			return
		}
		n, err := resultado.RowsAffected()
		if falha(w, err) {
			return
		}
		if n == 0 {
			falha(w, errNegado)
			return
		}
	}
	_, err = tx.ExecContext(r.Context(), `INSERT INTO perfis_sociais
        (academia_id,usuario_id,nome,foto_id,preferencias,privacidade)
        VALUES ($1,$2,$3,$4,$5::jsonb,$6::jsonb)
        ON CONFLICT (academia_id,usuario_id) DO UPDATE SET
        nome=COALESCE(EXCLUDED.nome,perfis_sociais.nome),
        foto_id=CASE WHEN $7 THEN EXCLUDED.foto_id ELSE perfis_sociais.foto_id END,
        preferencias=perfis_sociais.preferencias || EXCLUDED.preferencias,
        privacidade=perfis_sociais.privacidade || EXCLUDED.privacidade, atualizado_em=clock_timestamp()`,
		academia, usuario, nome, foto, normalizar(entrada.Preferencias), normalizar(entrada.Privacidade), len(entrada.FotoID) > 0)
	if falha(w, err) || falha(w, tx.Commit()) {
		return
	}
	p, err := h.lerPerfil(r, academia, usuario)
	if !falha(w, err) {
		web.JSON(w, 200, p)
	}
}
