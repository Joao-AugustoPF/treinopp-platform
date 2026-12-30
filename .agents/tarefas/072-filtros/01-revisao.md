# CORRIGIR
Versão 38a989dac13a0323

## Impedimentos
- R01 · P1 · C3 · Em ListaAulas a substituição de busca ? buscaDebounce : '' por buscaDebounce mantém a busca antiga ativa por 500 ms ao limpar todos os filtros. Exemplo: pesquise “Yoga” com um treinador selecionado e limpe. A consulta passa a combinar o nome antigo com o treinador zerado até o próximo debounce. Com o mesmo termo na cache pode haver duas solicitações e total temporariamente errado. Preserve o debounce na digitação e faça busca vazia valer imediatamente na consulta e na comparação com a busca exibida, com um único valor derivado. A integração vai conferir as consultas da limpeza.
- R02 · P2 · C1 e C2 · MuiPickersOutlinedInput e MuiPickersInputBase da versão local não herdam as substituições de MuiOutlinedInput e MuiInputBase do tema Minimal (ver src/theme/core/components/textfield.tsx). Hoje as datas ainda herdam a borda padrão de 23% preto/branco, distinta do cinza 500 a 20% do painel, e tamanhos próprios. Use uma regra local da barra para igualar altura efetiva de 56 px em todos os campos e contorno em repouso, preservando erro, hover e foco. Em largura intermediária, as três primeiras caixas podem formar uma linha deixando o treinador sozinho em toda a linha seguinte. Dê preferência a duas colunas alinhadas por espaço disponível quando não couberem os quatro campos e ação na mesma linha.

## Conferência
Revisei o estado inicial, diff, o toolbar, o seletor e o catálogo local. Na raiz passaram 16/16 nos dois testes em conjunto, ESLint --max-warnings 0 e Prettier --check do escopo, e 69 ícones com node scripts/icones.mjs --check. Boa preservação dos slotProps do seletor e de período inválido. Aguardo nova versão para a conferência visual e de rede conjunta.
