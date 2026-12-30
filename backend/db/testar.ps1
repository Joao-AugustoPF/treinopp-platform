$ErrorActionPreference = 'Stop'
$projeto = 'treinopp-002-' + [guid]::NewGuid().ToString('N')
$ensaioIniciado = $false

function Confirmar-ResultadoDocker {
    if ($LASTEXITCODE -ne 0) {
        throw "O comando Docker terminou com código $LASTEXITCODE."
    }
}

function Executar-SqlDoEnsaio {
    param([string]$Arquivo)
    Write-Host "Get-Content -Raw $Arquivo | docker compose -f compose.yaml -f db/compose.ensaio.yaml -p $projeto exec -T db psql -X -v ON_ERROR_STOP=1 -U treinopp_teste -d treinopp_teste"
    Get-Content -Raw -LiteralPath $Arquivo | docker compose -f compose.yaml -f db/compose.ensaio.yaml -p $projeto exec -T db psql -X -v ON_ERROR_STOP=1 -U treinopp_teste -d treinopp_teste
    Confirmar-ResultadoDocker
}

Push-Location (Split-Path -Parent $PSScriptRoot)
try {
    if ($env:DOCKER_HOST -and $env:DOCKER_HOST -notmatch '^(unix://|npipe:////\./pipe/)') {
        throw 'O ensaio exige um endpoint Docker local.'
    }
    $endpoint = docker context inspect --format '{{.Endpoints.docker.Host}}'
    Confirmar-ResultadoDocker
    if ($endpoint -notmatch '^(unix://|npipe:////\./pipe/)') {
        throw 'O contexto Docker selecionado não é local.'
    }

    docker compose version
    Confirmar-ResultadoDocker
    docker compose -f compose.yaml -p $projeto config --quiet
    Confirmar-ResultadoDocker
    docker compose -f compose.yaml -f db/compose.ensaio.yaml -p $projeto config --quiet
    Confirmar-ResultadoDocker

    $filtro = "label=com.docker.compose.project=$projeto"
    $containers = @(docker ps -aq --filter $filtro)
    Confirmar-ResultadoDocker
    $volumes = @(docker volume ls -q --filter $filtro)
    Confirmar-ResultadoDocker
    $redes = @(docker network ls -q --filter $filtro)
    Confirmar-ResultadoDocker
    if ($containers.Count -or $volumes.Count -or $redes.Count) {
        throw 'O projeto já possui recursos. O ensaio não será iniciado.'
    }

    Write-Host "Projeto exclusivo do ensaio $projeto"
    $ensaioIniciado = $true
    docker compose -f compose.yaml -f db/compose.ensaio.yaml -p $projeto up -d --wait --wait-timeout 90 db
    Confirmar-ResultadoDocker
    $container = docker compose -f compose.yaml -f db/compose.ensaio.yaml -p $projeto ps -q db
    Confirmar-ResultadoDocker
    if (-not $container) { throw 'O contêiner do banco não foi encontrado.' }
    $projetoDoContainer = docker inspect --format '{{index .Config.Labels "com.docker.compose.project"}}' $container
    Confirmar-ResultadoDocker
    $saude = docker inspect --format '{{.State.Health.Status}}' $container
    Confirmar-ResultadoDocker
    if ($projetoDoContainer -ne $projeto -or $saude -ne 'healthy') {
        throw 'O contêiner não pertence ao ensaio ou não está saudável.'
    }
    Write-Host "Saúde do banco $saude"

    Executar-SqlDoEnsaio 'db/testes/esquema_ausente.sql'
    Executar-SqlDoEnsaio 'db/migrations/001_fundacao.up.sql'
    Executar-SqlDoEnsaio 'db/testes/001_fundacao.sql'
    Executar-SqlDoEnsaio 'db/migrations/001_fundacao.down.sql'
    Executar-SqlDoEnsaio 'db/testes/esquema_ausente.sql'
    Executar-SqlDoEnsaio 'db/migrations/001_fundacao.up.sql'
    Executar-SqlDoEnsaio 'db/testes/001_fundacao.sql'
    Write-Host 'Aplicação, testes, reversão e reaplicação concluídos.'
}
finally {
    try {
        if ($ensaioIniciado) {
            Write-Host "docker compose -f compose.yaml -f db/compose.ensaio.yaml -p $projeto down --volumes"
            docker compose -f compose.yaml -f db/compose.ensaio.yaml -p $projeto down --volumes
            Confirmar-ResultadoDocker
        }
    }
    finally {
        Pop-Location
    }
}
