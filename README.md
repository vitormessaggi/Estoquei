<p align="center">
  <img src="Documents/Logo%20Estoquei.jpg" alt="Logo do Estoquei" width="280">
</p>

# Estoquei

O **Estoquei** é um SaaS de gestão de estoque em desenvolvimento para lojistas e vendedores de marketplaces. Ele ajuda cada loja a acompanhar quanto tem de cada produto, entender como o saldo mudou e identificar itens que podem precisar de reposição.

## O que já está disponível

A primeira versão disponibiliza uma API que permite:

- Criar uma conta por loja, com acesso restrito aos próprios produtos e movimentações.
- Cadastrar produtos por SKU, atualizar seus dados e ativar ou inativar itens.
- Registrar entradas e saídas e consultar o saldo atual e o histórico de cada produto.
- Definir um estoque mínimo por produto e filtrar itens com saldo no mínimo ou abaixo dele.

A API usa Java 21, Spring Boot e Spring Data JPA, com PostgreSQL 17 e migrações gerenciadas pelo Flyway.

## Próximas etapas

A interface em React, a gestão de pedidos e as integrações com Mercado Livre, Shopee e TikTok Shop estão previstas para próximas etapas.

## Estrutura do repositório

- [Documents](Documents/) reúne os materiais do projeto, incluindo o logo.
- [Backend](Backend/) contém a API Java, as migrações do banco, o Docker Compose e o script de verificação.
- [Front-end](Front-end/) é a pasta reservada para a aplicação React.

## Executar localmente

Com o Docker Desktop aberto, entre na pasta `Backend` a partir da raiz do repositório e suba os serviços.

```powershell
cd Backend
docker compose up --build -d
docker compose logs -f api
```

A API fica em `http://localhost:8080/api/v1` após a mensagem de inicialização do Spring Boot. Para escolher outra porta, defina `$env:ESTOQUEI_PORT` antes de subir os serviços. O PostgreSQL mantém os dados em um volume Docker. Para parar, execute `docker compose down`.

Se já tiver Java 21, Maven e um PostgreSQL, crie um banco vazio, defina `SPRING_DATASOURCE_URL`, `SPRING_DATASOURCE_USERNAME` e `SPRING_DATASOURCE_PASSWORD`, e execute `mvn spring-boot:run` na pasta `Backend`. A aplicação cria o esquema na primeira inicialização.

## Contrato da API

A criação de conta recebe `email`, `nomeLoja` e `senha` (12 a 128 caracteres). Nas demais rotas, envie HTTP Basic com e-mail e senha. A configuração do Compose publica a API somente na máquina local. Em uma publicação, HTTP Basic exige HTTPS.

| Método | Rota relativa a `/api/v1` | Operação |
| --- | --- | --- |
| POST | `/contas` | Cadastrar loja e credenciais |
| GET | `/contas/me` | Consultar a conta autenticada |
| POST | `/produtos` | Cadastrar produto com saldo zero |
| GET | `/produtos` | Listar com `ativo` (padrão `true`), `estoqueBaixo`, `page` e `size` |
| GET | `/produtos/{id}` | Consultar produto e saldo atual |
| PUT | `/produtos/{id}` | Atualizar dados cadastrais |
| PUT | `/produtos/{id}/status` | Ativar ou inativar com `{"ativo":false}` ou `{"ativo":true}` |
| POST | `/produtos/{id}/movimentacoes` | Registrar entrada ou saída |
| GET | `/produtos/{id}/movimentacoes` | Consultar o histórico com `page` e `size` |

Em listas, `page` começa em zero e `size` aceita de 1 a 100, com padrão 20. O retorno traz `items`, `page`, `size`, `totalElements` e `totalPages`.

O SKU é único por loja e tratado em maiúsculas. O cadastro e a edição usam `sku`, `nome`, `descricao` (opcional) e `estoqueMinimo`. Um produto tem estoque baixo quando o saldo é menor ou igual ao mínimo. Ao inativá-lo, a API preserva seu saldo e histórico, e bloqueia novas movimentações até a reativação.

Cada movimentação recebe `idOperacao` (UUID), `tipo` (`ENTRADA` ou `SAIDA`), `quantidade` (inteiro positivo) e `motivo`. Guarde o UUID para reenviar a mesma operação após falha de comunicação. A primeira gravação retorna HTTP 201 e o reenvio idêntico retorna HTTP 200 com a movimentação original. Reusar o UUID com dados diferentes ou tentar baixar mais que o saldo retorna HTTP 409. O saldo e a movimentação são gravados na mesma transação.

## Exemplo de uso

No PowerShell, com a API rodando:

```powershell
$base = 'http://localhost:8080/api/v1'
$email = "loja-$([guid]::NewGuid().ToString('N'))@example.com"
$senha = 'senha-local-de-exemplo'

Invoke-RestMethod -Method Post -Uri "$base/contas" -ContentType 'application/json' -Body (
    @{ email = $email; nomeLoja = 'Minha Loja'; senha = $senha } | ConvertTo-Json
)

$token = [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes("${email}:${senha}"))
$headers = @{ Authorization = "Basic $token" }

$produto = Invoke-RestMethod -Method Post -Uri "$base/produtos" -Headers $headers -ContentType 'application/json' -Body (
    @{ sku = 'CAM-001'; nome = 'Camiseta'; estoqueMinimo = 5 } | ConvertTo-Json
)

$movimentos = "$base/produtos/$($produto.id)/movimentacoes"
Invoke-RestMethod -Method Post -Uri $movimentos -Headers $headers -ContentType 'application/json' -Body (
    @{ idOperacao = [guid]::NewGuid(); tipo = 'ENTRADA'; quantidade = 20; motivo = 'Compra inicial' } | ConvertTo-Json
)
Invoke-RestMethod -Uri $movimentos -Headers $headers
```

## Verificar a API

Com a API rodando, execute `./Backend/scripts/verificar-api.ps1` a partir da raiz do repositório no PowerShell 7. Se usar outra porta, passe `-BaseUrl http://localhost:18080/api/v1`. O teste cria contas e produtos de exemplo no banco e cobre isolamento entre lojas, estoque mínimo, idempotência, validação e duas baixas concorrentes.
