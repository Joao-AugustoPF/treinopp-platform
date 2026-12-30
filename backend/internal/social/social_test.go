package social

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"
)

func TestPublicacaoEntrada(t *testing.T) {
	for _, tc := range []struct {
		nome, body string
		valida     bool
	}{
		{"texto", `{"conteudo":"Treino de hoje","notificar":true}`, true},
		{"foto sem texto", `{"midiaId":42,"notificar":true}`, true},
		{"sem conteúdo", `{}`, false},
		{"mídia inválida", `{"conteudo":"Texto","midiaId":0}`, false},
		{"espaços", `{"conteudo":"  "}`, false},
	} {
		t.Run(tc.nome, func(t *testing.T) {
			var p struct {
				publicacaoEntrada
				Notificar bool `json:"notificar"`
			}
			dec := json.NewDecoder(strings.NewReader(tc.body))
			dec.DisallowUnknownFields()
			if err := dec.Decode(&p); err != nil {
				t.Fatal(err)
			}
			if p.valida() != tc.valida {
				t.Fatalf("validade inesperada para %s", tc.nome)
			}
			if strings.Contains(tc.body, `"notificar":true`) && !p.Notificar {
				t.Fatal("notificação não foi lida")
			}
		})
	}
}

func TestMetricasEData(t *testing.T) {
	for _, tc := range []struct {
		m      metricaEntrada
		valida bool
	}{
		{metricaEntrada{"weight", 75, "kg"}, true},
		{metricaEntrada{"weight", 75, "cm"}, false},
		{metricaEntrada{"body_fat_pct", 101, "%"}, false},
		{metricaEntrada{"weight", 0, "kg"}, false},
		{metricaEntrada{"desconhecido", 10, "kg"}, false},
	} {
		if tc.m.valida() != tc.valida {
			t.Errorf("métrica %+v com validade inesperada", tc.m)
		}
	}
	data := time.Now().Add(-time.Hour)
	m := metricaEntrada{"weight", 75, "kg"}
	if !(novaAvaliacao{Data: instante{data}, Metricas: []metricaEntrada{m}}).valida() {
		t.Fatal("avaliação válida recusada")
	}
	if (novaAvaliacao{Data: instante{data}, Metricas: []metricaEntrada{m, m}}).valida() {
		t.Fatal("tipo duplicado aceito")
	}
	if dataValida(time.Now().Add(time.Hour)) {
		t.Fatal("data futura aceita")
	}
}

func TestInstanteComFuso(t *testing.T) {
	for _, tc := range []struct {
		data   string
		valido bool
	}{
		{"2025-01-01T12:30:00-03:00", true},
		{"2025-01-01T15:30:00Z", true},
		{"2025-01-01T12:30:00", false},
		{"2025-01-01T12:30:00+24:00", false},
		{"2025-01-01T12:30:00+00:60", false},
		{"2025-02-30T12:30:00Z", false},
	} {
		var m novaMetrica
		raw := `{"tipo":"weight","valor":75,"unidade":"kg","registradoEm":"` + tc.data + `"}`
		err := json.Unmarshal([]byte(raw), &m)
		if (err == nil) != tc.valido {
			t.Errorf("data %s com resultado inesperado: %v", tc.data, err)
		}
		if tc.valido && (!m.valida() || m.RegistradoEm.Location() != time.UTC) {
			t.Errorf("métrica não foi interpretada corretamente: %+v", m)
		}
	}
}

func TestPreferenciasParciais(t *testing.T) {
	for _, tc := range []struct {
		raw    string
		valido bool
	}{
		{`{"darkMode":false}`, true}, {`{"desconhecido":true}`, false},
		{`{"DarkMode":false}`, false},
		{`{"darkMode":null}`, false}, {`{"darkMode":"sim"}`, false}, {`{}`, false},
	} {
		var p preferencias
		if objetoParcial(json.RawMessage(tc.raw), &p) != tc.valido {
			t.Errorf("preferência %s com validade inesperada", tc.raw)
		}
	}
}

func TestRotasExigemIdentidade(t *testing.T) {
	mux := http.NewServeMux()
	Register(mux, nil)
	for _, path := range []string{
		"/v1/academias/1/perfil",
		"/v1/academias/1/comunidade/publicacoes",
		"/v1/academias/1/comunidade/treinadores",
		"/v1/academias/1/alunos/1/metricas",
		"/v1/academias/1/alunos/1/avaliacoes-fisicas",
	} {
		w := httptest.NewRecorder()
		mux.ServeHTTP(w, httptest.NewRequest("GET", path, nil))
		if w.Code != 401 {
			t.Errorf("%s retornou %d", path, w.Code)
		}
	}
}
