# CORRIGIR
Versão b64c96bb489c244b

## Impedimentos
- R03 · P2 · C1 · campo-fuso.tsx. O autoFocus foi posto sobre o contêiner Autocomplete, que não é o campo de texto. Passe ao TextField de renderInput. O novo botão “Concluir troca e manter último fuso válido” é ambíguo e extenso para a metade da linha. Use “Concluir” se válido, “Manter fuso anterior” se inválido. Garanta que ao concluir um IANA livre válido (clicar sem Tab) o valor atual seja o usado em vez de depender de um onBlur prévio. Teste os arquivos e entregue, sem outras alterações.
## Conferência
Verifiquei R01/R02 no código incluindo foco nas coordenadas, tratamento de texto inválido e preservação do contexto de exibição em conversas. Na raiz repeti 40 testes, ESLint, Prettier e git diff --check. Typecheck e icones:check passaram. Validação de teclado ocorrerá na integração.
