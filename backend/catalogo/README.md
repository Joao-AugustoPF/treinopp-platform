# Exercícios do TreinOPP

Os dados são de [MoveKit](https://movekit.com), publicados sob [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). A [versão de origem](https://github.com/movekit-dev/exercise-database/tree/cbc2d87cd509eee820e0ea661379e3e7842cec09/data) foi adaptada para o TreinOPP. Mantemos identificadores e nomes originais, aliases, resumos e classificações em português. A tradução da fonte cobre 697 itens. Completamos os 11 títulos ausentes e compusemos seus resumos com os grupos musculares e equipamentos. As [regras de atribuição](https://github.com/movekit-dev/exercise-database/blob/cbc2d87cd509eee820e0ea661379e3e7842cec09/ATTRIBUTION.md) excluem as mídias de demonstração. Nenhum vídeo, imagem ou URL de prévia acompanha a carga.

## Instalação

A migração 012 contém o catálogo completo e funciona offline. Na mesma transação que cria a academia, a API instala os 708 exercícios com IDs próprios. Academias anteriores recebem o catálogo ao migrar. A função ignora colisões de nome e de ID da origem, inclusive de exercícios arquivados. A edição é local. Cada treino mantém sua cópia do nome ao ser atribuído.

A API pesquisa nomes, sinônimos, equipamento, movimento e músculos principais com ou sem acentos. O identificador numérico do exercício da academia é usado na prescrição. O campo opcional `movekit.id` identifica a fonte e é uma string. Os clientes exibem os créditos e a licença junto ao catálogo.

## Reprodutibilidade

Em `backend/`, `node catalogo/movekit.mjs` regenera a migração **somente** com a revisão original e os hashes fixados. Para reprodução sem rede, passe uma pasta com `exercises.json` e `pt-BR.json` dessa revisão. Compare a saída byte a byte antes de usar. Para atualizar a base em produção, crie uma nova migração preservando as adaptações de cada academia. Nunca altere migrações já aplicadas.

O cenário `qa/cenarios/exercicios.mjs` percorre todas as páginas de uma academia nova e verifica isolamento, pesquisa, edição, arquivo e reexecução.
