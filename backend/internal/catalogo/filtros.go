package catalogo

import (
	"net/http"
	"strconv"
	"strings"
	"treinopp/backend/internal/web"
)

func filtrosExercicios(w http.ResponseWriter, r *http.Request) (string, string, []string, bool) {
	q := r.URL.Query()
	equipamento, musculo := q.Get("equipamento"), q.Get("musculo")
	invalido := func() (string, string, []string, bool) {
		web.Error(w, 400, "filtro_invalido", "Filtro inválido.")
		return "", "", nil, false
	}
	if q.Has("equipamento") && (len(q["equipamento"]) != 1 || !equipamentoValido(equipamento)) ||
		q.Has("musculo") && (len(q["musculo"]) != 1 || !musculoValido(musculo)) {
		return invalido()
	}
	var destaques []string
	if q.Has("destaques") {
		if len(q["destaques"]) != 1 {
			return invalido()
		}
		destaques = strings.Split(q.Get("destaques"), ",")
		if len(destaques) > 12 {
			return invalido()
		}
		vistos := make(map[string]bool)
		for _, id := range destaques {
			n, err := strconv.ParseUint(id, 10, 30)
			if err != nil || n == 0 || len(id) > 9 || strconv.FormatUint(n, 10) != id || vistos[id] {
				return invalido()
			}
			vistos[id] = true
		}
	}
	return equipamento, musculo, destaques, true
}
func equipamentoValido(s string) bool {
	switch s {
	case "Anilha", "Banco", "Barra", "Barra fixa", "Barras paralelas", "Bastão", "Bicicleta", "Bola medicinal", "Bola suíça", "Cadeira", "Caixote", "Corda naval", "Disco deslizante", "Elástico", "Fitas de suspensão", "Halter", "Kettlebell", "Landmine", "Máquina", "Mochila", "Parede", "Peso corporal", "Polia", "Poste ou bastão de apoio", "Rack de agachamento", "Rolo de punho", "Rolo miofascial", "Toalha", "Trenó":
		return true
	}
	return false
}
func musculoValido(s string) bool {
	switch s {
	case "Adutores", "Antebraços", "Bíceps", "Core", "Costas", "Glúteos", "Lombar", "Ombros", "Panturrilhas", "Peitoral", "Pescoço", "Posteriores de coxa", "Quadríceps", "Tibial anterior", "Trapézio", "Tríceps":
		return true
	}
	return false
}
