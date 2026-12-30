# APROVADA
Versão d95e36f403c383e3

## Conferência

- R01 atendido na migração, view e cenários separados para desistência e cancelamento pela academia. Na composição, o coordenador habilita o novo campo apenas na baixa de reservas por cancelamento de aula. R02 atendido com o limite de criação do seguimento e testes para posts antigos e perfil oculto.
- R03 atendido. Rodei o teste TestFilaPostgres com a tag treinopp_qa, variável de ambiente e banco descartável de qa/banco.mjs. Passou com duas preparações, dois trabalhadores, recibo, baixa, leitura, preferência, transferência de dispositivo, revogação, espera, limite de tentativas e desativação por token inválido. As 17 migrações deixaram 43 tabelas depois de subir, reverter e reaplicar. O esquema extra e o banco de ensaio foram descartados.
- Repeti gofmt, go vet e go test dos pacotes, compilação dos testes sob a tag, node --check, leitura da parte de contrato e 12 testes de contrato e verificador. Li o código e os testes novos, inclusive restrições de conexão do ensaio e rollback da migração. Nenhum envio externo. Restam composição do runner e ensaio HTTP do conjunto. A entrega externa ainda depende de um dispositivo e projeto Expo configurados.
