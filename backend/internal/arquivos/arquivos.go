// Package arquivos guarda mídia privada do piloto no PostgreSQL. Links são capacidades temporárias.
package arquivos

import (
	"bytes"
	"context"
	"crypto/rand"
	"crypto/sha256"
	"database/sql"
	"encoding/base64"
	"encoding/binary"
	"errors"
	"image"
	_ "image/jpeg"
	_ "image/png"
	"io"
	"mime"
	"net/http"
	"strconv"
	"strings"
	"time"

	"treinopp/backend/internal/acesso"
	"treinopp/backend/internal/web"
)

const limiteImagem = 10 << 20
const limiteVideo = 50 << 20

type consultas interface {
	QueryRowContext(context.Context, string, ...any) *sql.Row
}

// ValidarFoto valida a foto social e impede reutilizar uma foto da ficha.
func ValidarFoto(ctx context.Context, db consultas, academia, usuario, id int64) error {
	var encontrado int64
	return db.QueryRowContext(ctx, `SELECT f.id FROM arquivos_privados f
        WHERE f.academia_id=$1 AND f.usuario_id=$2 AND f.id=$3 AND f.tipo LIKE 'image/%'
        AND NOT EXISTS (SELECT 1 FROM academias ac WHERE ac.id=f.academia_id AND ac.capa_id=f.id)
        AND NOT EXISTS (SELECT 1 FROM alunos a WHERE a.academia_id=f.academia_id AND a.foto_id=f.id)
        AND NOT EXISTS (SELECT 1 FROM treinadores t WHERE t.academia_id=f.academia_id AND t.foto_id=f.id)
        FOR UPDATE OF f`, academia, usuario, id).Scan(&encontrado)
}

// ValidarFotoCadastro exige imagem própria sem vínculo social.
func ValidarFotoCadastro(ctx context.Context, db consultas, academia, usuario, id int64) error {
	var encontrado int64
	return db.QueryRowContext(ctx, `SELECT f.id FROM arquivos_privados f
        WHERE f.academia_id=$1 AND f.usuario_id=$2 AND f.id=$3 AND f.tipo LIKE 'image/%'
        AND NOT EXISTS (SELECT 1 FROM academias ac WHERE ac.id=f.academia_id AND ac.capa_id=f.id)
        AND NOT EXISTS (SELECT 1 FROM treinadores t WHERE t.academia_id=f.academia_id AND t.foto_id=f.id)
        AND NOT EXISTS (SELECT 1 FROM perfis_sociais s WHERE s.academia_id=f.academia_id AND s.foto_id=f.id)
        AND NOT EXISTS (SELECT 1 FROM publicacoes_sociais p WHERE p.academia_id=f.academia_id AND p.midia_id=f.id)
        FOR UPDATE OF f`, academia, usuario, id).Scan(&encontrado)
}

// ValidarFotoTreinador impede vincular mídia de outra conta, ficha de aluno ou perfil social.
func ValidarFotoTreinador(ctx context.Context, db consultas, academia, usuario, id int64) error {
	var encontrado int64
	return db.QueryRowContext(ctx, `SELECT f.id FROM arquivos_privados f
		WHERE f.academia_id=$1 AND f.usuario_id=$2 AND f.id=$3 AND f.tipo LIKE 'image/%'
        AND NOT EXISTS (SELECT 1 FROM academias ac WHERE ac.id=f.academia_id AND ac.capa_id=f.id)
		AND NOT EXISTS (SELECT 1 FROM alunos a WHERE a.academia_id=f.academia_id AND a.foto_id=f.id)
		AND NOT EXISTS (SELECT 1 FROM perfis_sociais s WHERE s.academia_id=f.academia_id AND s.foto_id=f.id)
		AND NOT EXISTS (SELECT 1 FROM publicacoes_sociais p WHERE p.academia_id=f.academia_id AND p.midia_id=f.id)
		FOR UPDATE OF f`, academia, usuario, id).Scan(&encontrado)
}

// ValidarMidia exige propriedade da mídia e ausência de vínculo com ficha.
func ValidarMidia(ctx context.Context, db consultas, academia, usuario, id int64) error {
	var encontrado int64
	return db.QueryRowContext(ctx, `SELECT f.id FROM arquivos_privados f
        WHERE f.academia_id=$1 AND f.usuario_id=$2 AND f.id=$3
        AND NOT EXISTS (SELECT 1 FROM academias ac WHERE ac.id=f.academia_id AND ac.capa_id=f.id)
        AND NOT EXISTS (SELECT 1 FROM alunos a WHERE a.academia_id=f.academia_id AND a.foto_id=f.id)
        AND NOT EXISTS (SELECT 1 FROM treinadores t WHERE t.academia_id=f.academia_id AND t.foto_id=f.id)
        FOR UPDATE OF f`, academia, usuario, id).Scan(&encontrado)
}

// ValidarCapa aceita uma imagem enviada pelo próprio administrador neste espaço.
func ValidarCapa(ctx context.Context, db consultas, academia, usuario, id int64) error {
	var encontrado int64
	return db.QueryRowContext(ctx, `SELECT f.id FROM arquivos_privados f
        WHERE f.academia_id=$1 AND f.usuario_id=$2 AND f.id=$3 AND f.tipo LIKE 'image/%'
        AND NOT EXISTS (SELECT 1 FROM alunos a WHERE a.academia_id=f.academia_id AND a.foto_id=f.id)
        AND NOT EXISTS (SELECT 1 FROM treinadores t WHERE t.academia_id=f.academia_id AND t.foto_id=f.id)
        AND NOT EXISTS (SELECT 1 FROM perfis_sociais s WHERE s.academia_id=f.academia_id AND s.foto_id=f.id)
        AND NOT EXISTS (SELECT 1 FROM publicacoes_sociais p WHERE p.academia_id=f.academia_id AND p.midia_id=f.id)
        FOR UPDATE OF f`, academia, usuario, id).Scan(&encontrado)
}

// ValidarVideo exige um vídeo da academia enviado pelo responsável pela alteração.
func ValidarVideo(ctx context.Context, db consultas, academia, usuario, id int64) error {
	var encontrado int64
	return db.QueryRowContext(ctx, `SELECT id FROM arquivos_privados
		WHERE academia_id=$1 AND usuario_id=$2 AND id=$3 AND tipo='video/mp4' FOR SHARE`, academia, usuario, id).Scan(&encontrado)
}

// Register registra as operações autenticadas.
func Register(mux *http.ServeMux, db *sql.DB) {
	h := handler{db}
	mux.HandleFunc("POST /v1/academias/{id}/arquivos", h.enviar)
	mux.HandleFunc("GET /v1/academias/{id}/arquivos/{arquivoId}/link", h.link)
}

// RegisterMidia registra a leitura pública por capacidade temporária.
func RegisterMidia(mux *http.ServeMux, db *sql.DB) {
	h := handler{db}
	mux.HandleFunc("GET /midia/{arquivoId}", h.ler)
}

type handler struct{ db *sql.DB }

func aleatorio() (string, error) {
	b := make([]byte, 32)
	if _, err := rand.Read(b); err != nil {
		return "", err
	}
	return base64.RawURLEncoding.EncodeToString(b), nil
}

func hashToken(token string) []byte {
	soma := sha256.Sum256([]byte(token))
	return soma[:]
}

func tipoArquivo(conteudo []byte, tipo string) bool {
	if http.DetectContentType(conteudo) != tipo {
		// O detector do Go identifica WebP como image/webp e MP4 como video/mp4.
		return false
	}
	switch tipo {
	case "image/jpeg", "image/png":
		cfg, formato, err := image.DecodeConfig(bytes.NewReader(conteudo))
		if err != nil || cfg.Width <= 0 || cfg.Height <= 0 || int64(cfg.Width)*int64(cfg.Height) > 40000000 {
			return false
		}
		if !((tipo == "image/jpeg" && formato == "jpeg") || (tipo == "image/png" && formato == "png")) {
			return false
		}
		_, _, err = image.Decode(bytes.NewReader(conteudo))
		return err == nil
	case "image/webp":
		return webpValido(conteudo)
	case "video/mp4":
		return mp4Valido(conteudo)
	}
	return false
}

func webpValido(b []byte) bool {
	if len(b) < 20 || string(b[:4]) != "RIFF" || string(b[8:12]) != "WEBP" ||
		uint64(binary.LittleEndian.Uint32(b[4:8]))+8 != uint64(len(b)) {
		return false
	}
	return blocosWebPValidos(b[12:], true)
}

func blocosWebPValidos(b []byte, permiteAnimacao bool) bool {
	var imagem bool
	for len(b) >= 8 {
		tipo := string(b[:4])
		n := uint64(binary.LittleEndian.Uint32(b[4:8]))
		padded := n + n%2
		if padded > uint64(len(b)-8) {
			return false
		}
		dados := b[8 : 8+n]
		switch tipo {
		case "VP8 ":
			if len(dados) < 10 || !bytes.Equal(dados[3:6], []byte{0x9d, 0x01, 0x2a}) {
				return false
			}
			w, h := binary.LittleEndian.Uint16(dados[6:8])&0x3fff, binary.LittleEndian.Uint16(dados[8:10])&0x3fff
			if w == 0 || h == 0 || int64(w)*int64(h) > 40000000 {
				return false
			}
			imagem = true
		case "VP8L":
			if len(dados) < 5 || dados[0] != 0x2f {
				return false
			}
			dimensoes := binary.LittleEndian.Uint32(dados[1:5])
			w, h := (dimensoes&0x3fff)+1, ((dimensoes>>14)&0x3fff)+1
			if int64(w)*int64(h) > 40000000 {
				return false
			}
			imagem = true
		case "VP8X":
			if len(dados) != 10 {
				return false
			}
			w := uint32(dados[4]) | uint32(dados[5])<<8 | uint32(dados[6])<<16
			h := uint32(dados[7]) | uint32(dados[8])<<8 | uint32(dados[9])<<16
			if int64(w+1)*int64(h+1) > 40000000 {
				return false
			}
		case "ANMF":
			if !permiteAnimacao || len(dados) < 16 || !blocosWebPValidos(dados[16:], false) {
				return false
			}
			imagem = true
		}
		b = b[8+padded:]
	}
	return len(b) == 0 && imagem
}

// Percorre caixas ISO BMFF sem aceitar tamanhos truncados ou sobrepostos.
func caixasMP4(b []byte, visitar func(string, []byte)) bool {
	for len(b) >= 8 {
		tamanho := uint64(binary.BigEndian.Uint32(b[:4]))
		cabecalho := uint64(8)
		if tamanho == 1 {
			if len(b) < 16 {
				return false
			}
			tamanho, cabecalho = binary.BigEndian.Uint64(b[8:16]), 16
		} else if tamanho == 0 {
			tamanho = uint64(len(b))
		}
		if tamanho < cabecalho || tamanho > uint64(len(b)) {
			return false
		}
		visitar(string(b[4:8]), b[cabecalho:tamanho])
		b = b[tamanho:]
	}
	return len(b) == 0
}

func trilhaVideo(b []byte) bool {
	var video, dados bool
	valido := caixasMP4(b, func(tipo string, conteudo []byte) {
		if tipo != "mdia" {
			return
		}
		var handler, minf bool
		if !caixasMP4(conteudo, func(tipo string, dados []byte) {
			switch tipo {
			case "hdlr":
				handler = len(dados) >= 12 && string(dados[8:12]) == "vide"
			case "minf":
				minf = len(dados) > 0
			}
		}) {
			return
		}
		video, dados = handler, minf
	})
	return valido && video && dados
}

// Exige uma trilha de vídeo, metadados e dados de mídia.
func mp4Valido(b []byte) bool {
	var ftyp, moov, mdat bool
	valido := caixasMP4(b, func(tipo string, conteudo []byte) {
		switch tipo {
		case "ftyp":
			ftyp = len(conteudo) >= 8
		case "mdat":
			mdat = len(conteudo) > 0
		case "moov":
			var cabecalho, video bool
			if caixasMP4(conteudo, func(tipo string, dados []byte) {
				if tipo == "mvhd" && len(dados) > 0 {
					cabecalho = true
				}
				if tipo == "trak" && trilhaVideo(dados) {
					video = true
				}
			}) {
				moov = cabecalho && video
			}
		}
	})
	return valido && ftyp && moov && mdat
}

func (h handler) enviar(w http.ResponseWriter, r *http.Request) {
	academia, usuario, ok := acesso.Require(w, r, h.db)
	if !ok {
		return
	}
	tipo, _, err := mime.ParseMediaType(r.Header.Get("Content-Type"))
	if err != nil || (tipo != "image/jpeg" && tipo != "image/png" && tipo != "image/webp" && tipo != "video/mp4") {
		web.Error(w, 415, "tipo_invalido", "Tipo de arquivo não aceito.")
		return
	}
	limite := limiteImagem
	if tipo == "video/mp4" {
		if _, _, ok := acesso.Require(w, r, h.db, "admin", "treinador"); !ok {
			return
		}
		limite = limiteVideo
	}
	if r.ContentLength > int64(limite) {
		web.Error(w, 413, "arquivo_grande", "Arquivo excede o tamanho permitido.")
		return
	}
	r.Body = http.MaxBytesReader(w, r.Body, int64(limite))
	dados, err := io.ReadAll(r.Body)
	var grande *http.MaxBytesError
	if errors.As(err, &grande) || r.ContentLength > int64(limite) {
		web.Error(w, 413, "arquivo_grande", "Arquivo excede o tamanho permitido.")
		return
	}
	if err != nil || !tipoArquivo(dados, tipo) {
		web.Error(w, 400, "arquivo_invalido", "Conteúdo do arquivo inválido.")
		return
	}
	chave, err := aleatorio()
	if err != nil {
		erroInterno(w)
		return
	}
	tx, err := h.db.BeginTx(r.Context(), nil)
	if err != nil {
		erroInterno(w)
		return
	}
	defer tx.Rollback()
	if err = limpar(r.Context(), tx, academia); err != nil {
		erroInterno(w)
		return
	}
	var id int64
	err = tx.QueryRowContext(r.Context(), `INSERT INTO arquivos_privados (academia_id,usuario_id,chave,tipo,conteudo)
		VALUES ($1,$2,$3,$4,$5) RETURNING id`, academia, usuario, chave, tipo, dados).Scan(&id)
	if err != nil || tx.Commit() != nil {
		erroInterno(w)
		return
	}
	web.JSON(w, 201, map[string]int64{"id": id})
}

// Apenas arquivos antigos sem referências ou links válidos são removidos.
func limpar(ctx context.Context, tx *sql.Tx, academia int64) error {
	if _, err := tx.ExecContext(ctx, `DELETE FROM links_arquivos WHERE academia_id=$1 AND expira_em <= clock_timestamp()`, academia); err != nil {
		return err
	}
	_, err := tx.ExecContext(ctx, `WITH candidatos AS (
		SELECT f.id FROM arquivos_privados f WHERE f.academia_id=$1 AND f.criado_em < clock_timestamp()-interval '24 hours'
        AND NOT EXISTS (SELECT 1 FROM academias ac WHERE ac.id=f.academia_id AND ac.capa_id=f.id)
		AND NOT EXISTS (SELECT 1 FROM alunos a WHERE a.academia_id=f.academia_id AND a.foto_id=f.id)
		AND NOT EXISTS (SELECT 1 FROM treinadores t WHERE t.academia_id=f.academia_id AND t.foto_id=f.id)
        AND NOT EXISTS (SELECT 1 FROM perfis_sociais s WHERE s.academia_id=f.academia_id AND s.foto_id=f.id)
		AND NOT EXISTS (SELECT 1 FROM publicacoes_sociais p WHERE p.academia_id=f.academia_id AND p.midia_id=f.id)
		AND NOT EXISTS (SELECT 1 FROM exercicios e WHERE e.academia_id=f.academia_id AND e.video_id=f.id)
		AND NOT EXISTS (SELECT 1 FROM treino_exercicios e WHERE e.academia_id=f.academia_id AND e.video_id=f.id)
		AND NOT EXISTS (SELECT 1 FROM ia_materiais m WHERE m.academia_id=f.academia_id AND m.video_id=f.id)
        AND NOT EXISTS (SELECT 1 FROM links_arquivos l WHERE l.academia_id=f.academia_id AND l.arquivo_id=f.id)
		FOR UPDATE OF f SKIP LOCKED LIMIT 100)
		DELETE FROM arquivos_privados f USING candidatos c WHERE f.id=c.id`, academia)
	return err
}

func erroInterno(w http.ResponseWriter) {
	web.Error(w, 500, "erro_interno", "Não foi possível acessar o arquivo.")
}

func arquivoID(r *http.Request) (int64, bool) {
	id, err := strconv.ParseInt(r.PathValue("arquivoId"), 10, 64)
	return id, err == nil && id > 0
}

func (h handler) link(w http.ResponseWriter, r *http.Request) {
	academia, usuario, ok := acesso.Require(w, r, h.db)
	if !ok {
		return
	}
	id, ok := arquivoID(r)
	if !ok {
		web.Error(w, 400, "id_invalido", "Identificador inválido.")
		return
	}
	tx, err := h.db.BeginTx(r.Context(), nil)
	if err != nil {
		erroInterno(w)
		return
	}
	defer tx.Rollback()
	var encontrado int64
	// A visibilidade acompanha a referência atual, inclusive a privacidade do autor.
	err = tx.QueryRowContext(r.Context(), `SELECT f.id FROM arquivos_privados f
		WHERE f.academia_id=$1 AND f.id=$2 AND (
        EXISTS (SELECT 1 FROM academias ac WHERE ac.id=f.academia_id AND ac.capa_id=f.id) OR
        (EXISTS (SELECT 1 FROM alunos a WHERE a.academia_id=f.academia_id AND a.foto_id=f.id)
         AND EXISTS (SELECT 1 FROM vinculos v JOIN papeis_do_vinculo p
           ON p.academia_id=v.academia_id AND p.usuario_id=v.usuario_id
           WHERE v.academia_id=f.academia_id AND v.usuario_id=$3 AND v.ativo AND p.papel IN ('admin','recepcao'))) OR
        EXISTS (SELECT 1 FROM treinadores t WHERE t.academia_id=f.academia_id AND t.foto_id=f.id
           AND ((t.status='ativo' AND t.foto_agenda_id=f.id) OR t.usuario_id=$3 OR EXISTS (SELECT 1 FROM papeis_do_vinculo p
               WHERE p.academia_id=f.academia_id AND p.usuario_id=$3 AND p.papel IN ('admin','recepcao','treinador')))) OR
        (NOT EXISTS (SELECT 1 FROM alunos a WHERE a.academia_id=f.academia_id AND a.foto_id=f.id)
         AND NOT EXISTS (SELECT 1 FROM treinadores t WHERE t.academia_id=f.academia_id AND t.foto_id=f.id) AND (
        f.usuario_id=$3 OR
		EXISTS (SELECT 1 FROM perfis_sociais s JOIN vinculos v ON v.academia_id=s.academia_id AND v.usuario_id=s.usuario_id AND v.ativo
		WHERE s.academia_id=f.academia_id AND s.foto_id=f.id AND contato_social(s.academia_id,$3,s.usuario_id)
		AND COALESCE(s.privacidade->>'publicProfile','true')='true') OR
		EXISTS (SELECT 1 FROM publicacoes_sociais p JOIN vinculos v ON v.academia_id=p.academia_id AND v.usuario_id=p.autor_usuario_id AND v.ativo
		LEFT JOIN perfis_sociais s
		ON s.academia_id=p.academia_id AND s.usuario_id=p.autor_usuario_id
		WHERE p.academia_id=f.academia_id AND p.midia_id=f.id AND post_visivel(p.academia_id,$3,p.autor_usuario_id,p.id) AND COALESCE(s.privacidade->>'publicProfile','true')='true') OR
		EXISTS (SELECT 1 FROM exercicios e WHERE e.academia_id=f.academia_id AND e.video_id=f.id) OR
		EXISTS (SELECT 1 FROM treino_exercicios e WHERE e.academia_id=f.academia_id AND e.video_id=f.id AND
		EXISTS (SELECT 1 FROM treinos t JOIN alunos a ON a.academia_id=t.academia_id AND a.id=t.aluno_id
		WHERE t.academia_id=e.academia_id AND t.id=e.treino_id AND a.usuario_id=$3))))) FOR SHARE OF f`, academia, id, usuario).Scan(&encontrado)
	if errors.Is(err, sql.ErrNoRows) {
		web.Error(w, 404, "nao_encontrado", "Arquivo não encontrado.")
		return
	}
	if err != nil {
		erroInterno(w)
		return
	}
	url, err := LinkTemporario(r.Context(), tx, academia, id)
	if err != nil || tx.Commit() != nil {
		erroInterno(w)
		return
	}
	w.Header().Set("Cache-Control", "no-store")
	web.JSON(w, 200, map[string]string{"url": url})
}

// LinkTemporario exige que o chamador valide e bloqueie a referência autorizada na mesma transação.
func LinkTemporario(ctx context.Context, tx *sql.Tx, academia, id int64) (string, error) {
	token, err := aleatorio()
	if err != nil {
		return "", err
	}
	_, err = tx.ExecContext(ctx, `INSERT INTO links_arquivos (token_hash,academia_id,arquivo_id,expira_em) VALUES ($1,$2,$3,clock_timestamp()+interval '5 minutes')`, hashToken(token), academia, id)
	if err != nil {
		return "", err
	}
	return "/midia/" + strconv.FormatInt(id, 10) + "?t=" + token, nil
}

func (h handler) ler(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Cache-Control", "no-store")
	w.Header().Set("X-Content-Type-Options", "nosniff")
	w.Header().Set("Referrer-Policy", "no-referrer")
	id, ok := arquivoID(r)
	token := r.URL.Query().Get("t")
	if !ok || len(token) != 43 || strings.Contains(token, "=") {
		http.NotFound(w, r)
		return
	}
	var tipo string
	var dados []byte
	err := h.db.QueryRowContext(r.Context(), `SELECT f.tipo,f.conteudo FROM links_arquivos l
		JOIN arquivos_privados f ON f.academia_id=l.academia_id AND f.id=l.arquivo_id
		WHERE l.token_hash=$1 AND l.arquivo_id=$2 AND l.expira_em>clock_timestamp()`, hashToken(token), id).Scan(&tipo, &dados)
	if errors.Is(err, sql.ErrNoRows) {
		http.NotFound(w, r)
		return
	}
	if err != nil {
		erroInterno(w)
		return
	}
	w.Header().Set("Content-Type", tipo)
	http.ServeContent(w, r, "", time.Time{}, bytes.NewReader(dados))
}
