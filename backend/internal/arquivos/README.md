# Arquivos privados

Membros ativos enviam JPEG, PNG ou WebP de até 10 MiB por `POST /v1/academias/{id}/arquivos`, com o tipo de conteúdo correspondente e o corpo binário. Administradores e treinadores também podem enviar MP4 de até 50 MiB. A resposta contém o `id` numérico.

Associe o ID da imagem ao próprio perfil em `fotoId` ou à publicação do proprietário em `midiaId`. A equipe pode associar um vídeo da academia ao exercício em `videoId`. A atribuição de treino guarda o ID do vídeo na prescrição. O catálogo MoveKit continua sem prévias.

`GET /v1/academias/{id}/arquivos/{arquivoId}/link` verifica o vínculo e a visibilidade atual. A resposta contém uma URL relativa `/midia/…` válida por cinco minutos. A URL funciona como credencial temporária. Não a registre nem a compartilhe. A leitura aceita requisições Range e responde com `Cache-Control: no-store` e `X-Content-Type-Options: nosniff`.

O piloto guarda os bytes no PostgreSQL. Cada envio limpa até 100 arquivos sem referência, criados há mais de 24 horas, e links expirados da academia. Referências de perfil, publicação, exercício ou prescrição impedem a remoção. Backups do banco incluem os arquivos. A chave e os tokens são gerados com aleatoriedade criptográfica. O banco guarda apenas o hash dos tokens de leitura.
