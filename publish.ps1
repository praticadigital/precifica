# Script para Build e Push manual para Docker Hub
# Certifique-se de estar logado no Docker Desktop (docker login)

$IMAGE_NAME = "renatolima2026/precifica"

# Carrega variáveis do .env
if (Test-Path .env) {
    Get-Content .env | Foreach-Object {
        if ($_ -match "^([^=]+)=(.*)$") {
            Set-Variable -Name $matches[1] -Value $matches[2]
        }
    }
}

Write-Host "Iniciando Build da imagem: $IMAGE_NAME..." -ForegroundColor Cyan

docker build `
    --build-arg VITE_SUPABASE_URL=$VITE_SUPABASE_URL `
    --build-arg VITE_SUPABASE_ANON_KEY=$VITE_SUPABASE_ANON_KEY `
    --build-arg VITE_SUPABASE_SERVICE_ROLE_KEY=$VITE_SUPABASE_SERVICE_ROLE_KEY `
    -t "$($IMAGE_NAME):latest" .

if ($LASTEXITCODE -eq 0) {
    Write-Host "Build concluído com sucesso! Enviando para Docker Hub..." -ForegroundColor Green
    docker push "$($IMAGE_NAME):latest"
    Write-Host "Upload concluído! Agora basta rodar 'docker-compose pull' e 'docker-compose up -d' na sua VPS." -ForegroundColor Magenta
} else {
    Write-Host "Erro durante o build." -ForegroundColor Red
}
