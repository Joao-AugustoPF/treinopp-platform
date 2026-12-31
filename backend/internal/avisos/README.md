# Avisos

As operações HTTP exigem vínculo ativo na academia. A criação manual exige
`Idempotency-Key` por autor. Administradores consultam e cancelam comunicados.
O aplicativo registra ou remove seu token por `/dispositivos`. A transferência
de um token altera sua geração e invalida entregas anteriores.

A listagem `GET /v1/academias/{id}/notificacoes` aceita `q`, `tipo`, `lida`, `page` e `pageSize`. Na mesma transação, retorna `items` da página e os totais da seleção antes de paginar em `total`, `naoLidas` e `porTipo`. O sino do painel usa a primeira página com dez itens e não precisa buscar o histórico inteiro.

A API atualiza a caixa a cada minuto junto com as outras rotinas. A opção
`api -uma-vez` também processa os avisos. Essa etapa funciona com o perfil
`push` desligado e não cria entregas externas. Avisos já lidos ou limpos
mantêm o estado quando o evento volta a aparecer.

O comando de push prepara as entregas e processa a fila. Configure
`DATABASE_URL` no servidor. O envio ao Expo exige habilitação explícita.

```powershell
go run ./cmd/avisos -habilitar-expo -repetir
```

Defina também `AVISOS_EXPO_HABILITADO=true` apenas no servidor autorizado.
Sem `-repetir`, o comando executa uma passagem. O recibo é consultado após
15 minutos. Falhas transitórias recebem até cinco tentativas com espera.
O envio contém somente texto genérico e o identificador do aviso.
Consulte [a documentação Expo](https://docs.expo.dev/push-notifications/sending-notifications/).

O bloqueio serializa a transferência do dispositivo durante o envio. Uma queda
entre a aceitação pelo Expo e o commit pode repetir a entrega. O identificador
do aviso permite deduplicação no aplicativo. `DeviceNotRegistered` desativa
somente a geração correspondente. Tokens não devem ser registrados em logs.

Sem `-habilitar-expo`, o comando apenas prepara a fila, sem contato externo.
