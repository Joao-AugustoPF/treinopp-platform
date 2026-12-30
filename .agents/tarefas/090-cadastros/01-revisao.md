# CORRIGIR
Versão 9bebe1bb0011c387

## Impedimentos
- R01 · P1 · C2 · src/features/alunos/sections/aluno-form.tsx 325. autoComplete no slot do DatePicker gera TS2353. Remover se não suportado. Não suprimir erro.
- R02 · P1 · C1/C2 · treinador-cadastro.tsx 97–118, 280, 336. CEP inválido procura treinador-cep que não existe e não mostra erro junto ao campo. Evite inferir o campo por falha.includes e temporizador. Exponha campo e mensagem estruturados, mantendo validarTreinador externo se necessário. Use inputRef e erros em CamposDeEndereco, helper do CPF, abrir só o bloco necessário e limpar erro em edição. Bloquear o endereço enquanto estiver salvando nos dois modais, não disparar atualização em requisição em andamento. Revise register no render do Controller de endereço do aluno para não duplicar registros e quebrar o foco do CEP.
- R03 · P2 · C2 · perfil-gestao.tsx e academias-gestao.tsx dependem das regras de treinador e essas telas não focam nem sinalizam junto ao telefone ou CEP inválido. Use nestes TSX o helper compartilhado telefoneCadastroValido que 089 irá disponibilizar em src/components/campos-br/formatacao.ts e as refs. Preserve dados sem edição. Garanta que mascara e validação nacionais não rejeitem telefone com DDI 55 SEM sinal (12 ou 13 dígitos), preservando o dado digitado sem inventar sinal. Revise o telefone obrigatório do aluno inicialmente vazio (telefoneAnterior vazio não pode dispensar sua obrigatoriedade).
## Conferência
Repeti na raiz testes de gestao, alunos, treinadores, cadastros e validacoes-cadastro (41/41), ESLint e Prettier do escopo. tsc --noEmit --pretty false encontrou TS2353 aqui e TS2339 em 091. Vou repetir typecheck e conferir navegador na integração.
