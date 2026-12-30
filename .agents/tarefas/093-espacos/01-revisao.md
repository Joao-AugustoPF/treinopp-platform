# CORRIGIR
Versão 21949bac1da26dfc

## Impedimentos
- R01 · P2 · C1 · campo-fuso.tsx usa value null com entrada e indicação próprias. Ao confirmar por Enter um texto inválido no freeSolo a opção fica sem erro (setVisitado(false)) e o botão salvar fica com a indicação antiga simultaneamente. Garanta foco ao abrir, manter um valor válido corretamente identificado, tratar texto livre inválido ao confirmar inclusive por Enter, permitir sair da troca sem esquecer o último fuso válido. Garanta que uma cidade como Manaus escolhida por teclado resulte no IANA exato e nunca em texto do rótulo. Em academias-gestao.tsx o erro de latitude/longitude é geral no topo sem indicação na coordenada que falhou. Indique o campo com problema e ponha o foco nele.
- R02 · P2 · C2 · atendimento-view e conversa-view agora exibem telefone adicional mesmo quando já há nome. Preserve o contexto anterior de exposição de dados pessoais e a densidade da lista. Use formatação onde o telefone já aparecia. Para o campo de consentimento obrigatório com + e DDI inclua exemplo curto com formato internacional sem preencher.
## Conferência
Na raiz passaram os 40 testes, ESLint, Prettier, icones:check e git diff --check. Sem erro TS do escopo. Valido teclado, coordenadas e consentimento em Chromium na integração.
