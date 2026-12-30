# CORRIGIR
Versão 5bd326da507636df

## Impedimentos
- R01 · P1 · C2 · backend/internal/arquivos/arquivos.go em link. Ao mudar a recepção que enviou o arquivo para treinador, a obtenção de novo link para a foto da ficha retornou 200. O teste novo em arquivos.mjs admite isso. O papel precisa ser conferido para mídia vinculada à ficha mesmo quando o solicitante foi o autor.
- R02 · P1 · C2 · No PostgreSQL descartável, cadastrei uma foto no aluno, confirmei que outro aluno não obtinha o link e usei o mesmo arquivo no perfil público do autor. O outro aluno passou a receber o link com 200. Trate vínculos da ficha como exclusivos, sem exposição por perfil ou publicação, inclusive ao tentar fazer a associação na ordem inversa. Garanta por consulta de leitura que só administração ou recepção possa gerar links no caso de dupla referência, preserve a lógica de mídia comum e adicione regressão real aos cenários.

## Verificações
Em backend/ passaram gofmt -l internal/cadastro internal/arquivos, go test -count=1 ./internal/cadastro ./internal/arquivos, node --test api/verificar.test.mjs api/contrato.test.mjs, node api/gerar.mjs --check e npm --prefix clientes test. Rodei arquivos.mjs via withDatabase, withServer e checkAccess com 33 migrações novas, sem alterar o banco local. A suíte de arquivos passou mas o teste adicional reproduziu o acesso pelo perfil. Os campos opcionais, preservação em PUT e remoção estão implementados.
