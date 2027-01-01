package social

import (
	"encoding/json"
	"math"
	"regexp"
	"strings"
	"time"
	"unicode/utf8"

	"treinopp/backend/internal/cadastro"
)

type preferencias struct {
	Notifications        bool   `json:"notifications"`
	EmailUpdates         bool   `json:"emailUpdates"`
	DarkMode             bool   `json:"darkMode"`
	OfflineMode          bool   `json:"offlineMode"`
	HapticFeedback       bool   `json:"hapticFeedback"`
	AutoUpdate           bool   `json:"autoUpdate"`
	Language             string `json:"language"`
	ShowNotificationIcon bool   `json:"showNotificationIcon"`
}
type privacidade struct {
	PublicProfile  bool `json:"publicProfile"`
	ShowWorkouts   bool `json:"showWorkouts"`
	ShowProgress   bool `json:"showProgress"`
	ShowClasses    bool `json:"showClasses"`
	ShowEvaluation bool `json:"showEvaluation"`
}
type perfil struct {
	ID             int64              `json:"id"`
	UsuarioID      int64              `json:"usuarioId"`
	Nome           string             `json:"nome"`
	FotoID         *int64             `json:"fotoId"`
	Preferencias   preferencias       `json:"preferencias"`
	Privacidade    privacidade        `json:"privacidade"`
	Telefone       *string            `json:"telefone,omitempty"`
	DataNascimento *string            `json:"dataNascimento,omitempty"`
	Endereco       *cadastro.Endereco `json:"endereco,omitempty"`
}

func padraoPerfil() perfil {
	return perfil{
		Preferencias: preferencias{Notifications: true, EmailUpdates: true, DarkMode: true, HapticFeedback: true, AutoUpdate: true, Language: "Português", ShowNotificationIcon: true},
		Privacidade:  privacidade{PublicProfile: true, ShowWorkouts: true, ShowProgress: true, ShowClasses: true, ShowEvaluation: true},
	}
}

type alteracaoPerfil struct {
	Nome           *string         `json:"nome"`
	FotoID         json.RawMessage `json:"fotoId"`
	Preferencias   json.RawMessage `json:"preferencias"`
	Privacidade    json.RawMessage `json:"privacidade"`
	Telefone       *string         `json:"telefone"`
	DataNascimento *string         `json:"dataNascimento"`
	Endereco       json.RawMessage `json:"endereco"`
}

func textoValido(s string, limite int) bool {
	return utf8.ValidString(s) && !strings.ContainsRune(s, '\x00') && utf8.RuneCountInString(strings.TrimSpace(s)) > 0 && utf8.RuneCountInString(s) <= limite
}

type publicacaoEntrada struct {
	Conteudo string `json:"conteudo"`
	MidiaID  *int64 `json:"midiaId"`
}

func (p publicacaoEntrada) valida() bool {
	return (p.Conteudo == "" || textoValido(p.Conteudo, 4000)) &&
		(p.MidiaID == nil || *p.MidiaID > 0) && (strings.TrimSpace(p.Conteudo) != "" || p.MidiaID != nil)
}

type autor struct {
	UsuarioID int64  `json:"usuarioId"`
	Nome      string `json:"nome"`
	FotoID    *int64 `json:"fotoId"`
	Papel     string `json:"papel"`
}
type publicacao struct {
	Comentarios            int64     `json:"comentarios"`
	ComentariosDenunciados bool      `json:"comentariosDenunciados,omitempty"`
	Denunciada             bool      `json:"denunciada,omitempty"`
	ID                     int64     `json:"id"`
	Conteudo               string    `json:"conteudo"`
	MidiaID                *int64    `json:"midiaId"`
	CriadoEm               time.Time `json:"criadoEm"`
	AtualizadoEm           time.Time `json:"atualizadoEm"`
	Autor                  autor     `json:"autor"`
	Curtidas               int64     `json:"curtidas"`
	Curtida                bool      `json:"curtida"`
}
type treinador struct {
	ID       int64  `json:"id"`
	Nome     string `json:"nome"`
	FotoID   *int64 `json:"fotoId"`
	Seguindo bool   `json:"seguindo"`
}
type metricaEntrada struct {
	Tipo    string  `json:"tipo"`
	Valor   float64 `json:"valor"`
	Unidade string  `json:"unidade"`
}
type registroMetrica struct {
	ID int64 `json:"id"`
	metricaEntrada
	RegistradoEm time.Time `json:"registradoEm"`
	AvaliacaoID  *int64    `json:"avaliacaoId"`
}
type novaMetrica struct {
	metricaEntrada
	RegistradoEm instante `json:"registradoEm"`
}
type novaAvaliacao struct {
	Data        instante         `json:"data"`
	Metricas    []metricaEntrada `json:"metricas"`
	Observacoes string           `json:"observacoes"`
}
type avaliacao struct {
	ID          int64             `json:"id"`
	Data        time.Time         `json:"data"`
	Metricas    []registroMetrica `json:"metricas"`
	Observacoes string            `json:"observacoes"`
}

// Cada tipo tem uma unidade fixa para permitir comparar o histórico.
var unidades = map[string]string{
	"weight": "kg", "body_fat_pct": "%", "lean_mass_pct": "%", "bmi": "kg/m2",
	"muscle_mass": "kg", "bone_mass": "kg", "body_water_pct": "%", "bmr": "kcal/dia",
	"metabolic_age": "anos", "visceral_fat": "nivel", "waist_circ": "cm", "hip_circ": "cm",
	"wh_ratio": "razao", "chest_circ": "cm", "arm_circ": "cm", "thigh_circ": "cm", "calf_circ": "cm",
	"rest_hr": "bpm", "bp_systolic": "mmHg", "bp_diastolic": "mmHg", "vo2max": "ml/kg/min",
	"height": "cm", "body_temp": "°C",
}

func (m metricaEntrada) valida() bool {
	unidade, ok := unidades[m.Tipo]
	return ok && m.Unidade == unidade && !math.IsNaN(m.Valor) && !math.IsInf(m.Valor, 0) && m.Valor > 0 && (unidade != "%" || m.Valor <= 100)
}
func dataValida(t time.Time) bool {
	return !t.IsZero() && t.Year() >= 1900 && !t.After(time.Now())
}

type instante struct{ time.Time }

var formatoInstante = regexp.MustCompile(`^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}(\.[0-9]+)?(Z|[+-]([01][0-9]|2[0-3]):[0-5][0-9])$`)

func (i *instante) UnmarshalJSON(raw []byte) error {
	var texto string
	if err := json.Unmarshal(raw, &texto); err != nil {
		return err
	}
	if !formatoInstante.MatchString(texto) {
		return &time.ParseError{Layout: time.RFC3339, Value: texto, LayoutElem: time.RFC3339, ValueElem: texto}
	}
	t, err := time.Parse(time.RFC3339Nano, texto)
	if err != nil {
		return err
	}
	i.Time = t.UTC().Truncate(time.Microsecond)
	return nil
}

func (a novaAvaliacao) valida() bool {
	if !dataValida(a.Data.Time) || len(a.Metricas) == 0 || len(a.Metricas) > len(unidades) || len([]rune(a.Observacoes)) > 4000 || strings.ContainsRune(a.Observacoes, '\x00') {
		return false
	}
	tipos := map[string]bool{}
	for _, m := range a.Metricas {
		if !m.valida() || tipos[m.Tipo] {
			return false
		}
		tipos[m.Tipo] = true
	}
	return true
}
