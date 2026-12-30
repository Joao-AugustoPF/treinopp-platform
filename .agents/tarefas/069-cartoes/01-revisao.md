# CORRIGIR
Versão 67af4990ed300910

## Impedimentos
- R01 · P1 · C1 · equipamentos/index.tsx:291. O link do equipamento tem “exerc�cios” com caractere de substituição U+FFFD. O leitor de tela e o usuário recebem a palavra corrompida e o ensaio não encontra “138 exercícios”. Gravar em UTF-8 e confirmar com busca pelo caractere e por exercícios no próprio arquivo. Ao corrigir, respeitar o singular quando houver um exercício.

## Conferência
Na raiz os 15 testes unitários, ESLint sem avisos e Prettier no escopo passaram. Li os três arquivos alterados e conferi a base e os diffs do Git. As demais mudanças de hierarquia, altura e alinhamento atendem à ficha.
