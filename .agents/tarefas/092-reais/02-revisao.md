# APROVADA
Versão 8b506a6ed80c21b2

## Conferência
Verifiquei R01 e R02 na nova versão, incluindo distinção de texto em edição, colagem e formatação, validação por precoDigitadoEmReais/centavosDeTexto, revalidação de preço, recuperação da despesa e estado da linha em remoção. Os formulários não alteram o valor ao perder o foco. Revisei unidades e seleção de medida disponível. Na raiz repeti 36 testes, ESLint/Prettier do escopo e git diff --check. A integração fará salvamento com comparação de centavos, foco, teclado e três medidas no Chromium.
