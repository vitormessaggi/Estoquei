<p align="center">
  <img src="Documents/Logo%20Estoquei.jpg" alt="Logo do Estoquei" width="280">
</p>

# Estoquei

O **Estoquei** é um SaaS de gestão de estoque em desenvolvimento para lojistas e vendedores de marketplaces. Ele ajuda cada loja a acompanhar quanto tem de cada produto, entender como o saldo mudou e identificar itens que podem precisar de reposição.

## O que já está disponível

A interface web e a API permitem:

- Administrar o cadastro de lojas e isolar os produtos e as movimentações de cada loja.
- Cadastrar produtos por SKU, atualizar seus dados e ativar ou inativar itens.
- Registrar entradas e saídas e consultar o saldo atual e o histórico de cada produto.
- Definir um estoque mínimo por produto e filtrar itens com saldo no mínimo ou abaixo dele.

A API usa Java 21, Spring Boot e Spring Data JPA, com PostgreSQL 17 e migrações gerenciadas pelo Flyway.

## Próximas etapas

A sincronização de pedidos e estoque com marketplaces, os vínculos de anúncios e kits no banco e os indicadores financeiros da loja estão previstos para próximas etapas.

## Estrutura do repositório

- [Documents](Documents/) reúne os materiais do projeto, incluindo o logo.
- [Backend](Backend/) contém a API Java, as migrações do banco, o Docker Compose e o script de verificação.
- [Front-end](Front-end/) contém a interface responsiva em Next.js, React e Tailwind CSS.

## Abrir a interface

Com o Docker Desktop aberto, execute na raiz do repositório:

```powershell
docker compose -f Backend/compose.yaml up --build -d
docker compose -f Front-end/compose.yaml up --build -d
```

Acesse [localhost:3000](http://localhost:3000) e entre com o e-mail e a senha de uma conta cadastrada para abrir a área do seu perfil.

## Perfis de acesso

| Perfil | Acesso |
| --- | --- |
| Administrador | Lista e cadastra lojas. Cada cadastro cria as credenciais do dono. |
| Dono | Gerencia o catálogo, o saldo, os alertas e o histórico da própria loja. |
| Funcionário | Consulta nome, SKU e saldo dos produtos ativos da própria loja e registra entradas e saídas. |

Para provisionar os três acessos de demonstração, defina senhas individuais com 12 a 128 caracteres em `ESTOQUEI_ADMIN_PASSWORD`, `ESTOQUEI_OWNER_PASSWORD` e `ESTOQUEI_EMPLOYEE_PASSWORD` antes de subir a API. Os e-mails são `admin@estoquei.test`, `dono@estoquei.test` e `funcionario@estoquei.test`, respectivamente. Dono e funcionário ficam vinculados à mesma loja de demonstração. As senhas são usadas na criação inicial de cada conta.

Se as variáveis estiverem em um arquivo local `Backend/.env.acessos-locais`, inicie a API com `docker compose --env-file Backend/.env.acessos-locais -f Backend/compose.yaml up --build -d`. Mantenha esse arquivo fora do Git.

Para desenvolver a interface com Node.js 24, execute `npm ci` e `npm run dev` na pasta `Front-end`, com a API rodando em `http://127.0.0.1:8080/api/v1`. Use `ESTOQUEI_API_URL` para apontar para outra URL de API. Por padrão, a sessão local expira quando o processo web reinicia. Defina `ESTOQUEI_SESSION_SECRET` com um segredo aleatório de alta entropia para manter as sessões entre reinícios.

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

Envie HTTP Basic com e-mail e senha. O cadastro de lojas recebe `email`, `nomeLoja` e `senha` (12 a 128 caracteres) e exige o perfil de administrador. A configuração do Compose publica a API somente na máquina local. Em uma publicação, HTTP Basic exige HTTPS.

| Método | Rota relativa a `/api/v1` | Operação |
| --- | --- | --- |
| GET | `/lojas` | Listar lojas cadastradas como administrador |
| POST | `/lojas` | Cadastrar loja e credenciais do dono como administrador |
| GET | `/contas/me` | Consultar a conta autenticada e seu perfil |
| GET | `/produtos/operacao` | Consultar produtos disponíveis para movimentação como funcionário |
| POST | `/produtos` | Cadastrar produto com saldo zero |
| GET | `/produtos` | Listar com `ativo` (padrão `true`), `estoqueBaixo`, `page` e `size` |
| GET | `/produtos/{id}` | Consultar produto e saldo atual |
| PUT | `/produtos/{id}` | Atualizar dados cadastrais |
| PUT | `/produtos/{id}/status` | Ativar ou inativar com `{"ativo":false}` ou `{"ativo":true}` |
| POST | `/produtos/{id}/movimentacoes` | Registrar entrada ou saída como dono ou funcionário da loja |
| GET | `/produtos/{id}/movimentacoes` | Consultar o histórico com `page` e `size` |

Em listas, `page` começa em zero e `size` aceita de 1 a 100, com padrão 20. O retorno traz `items`, `page`, `size`, `totalElements` e `totalPages`.

O SKU é único por loja e tratado em maiúsculas. O cadastro e a edição usam `sku`, `nome`, `descricao` (opcional) e `estoqueMinimo`. Um produto tem estoque baixo quando o saldo é menor ou igual ao mínimo. Ao inativá-lo, a API preserva seu saldo e histórico, e bloqueia novas movimentações até a reativação.

Cada movimentação recebe `idOperacao` (UUID), `tipo` (`ENTRADA` ou `SAIDA`), `quantidade` (inteiro positivo) e `motivo`. Guarde o UUID para reenviar a mesma operação após falha de comunicação. A primeira gravação retorna HTTP 201 e o reenvio idêntico retorna HTTP 200 com a movimentação original. Reusar o UUID com dados diferentes ou tentar baixar mais que o saldo retorna HTTP 409. O saldo e a movimentação são gravados na mesma transação.

## Exemplo de uso

No PowerShell, com a API rodando:

```powershell
$base = 'http://localhost:8080/api/v1'
$email = "loja-$([guid]::NewGuid().ToString('N'))@example.com"
$senha = [guid]::NewGuid().ToString('N')
$admin = [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes(
    "admin@estoquei.test:$env:ESTOQUEI_ADMIN_PASSWORD"
))

Invoke-RestMethod -Method Post -Uri "$base/lojas" -Headers @{ Authorization = "Basic $admin" } -ContentType 'application/json' -Body (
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

Com uma API de teste rodando e as três senhas locais nas variáveis de ambiente, execute `./Backend/scripts/verificar-api.ps1` no PowerShell 7. Se usar outra porta, passe `-BaseUrl http://localhost:18080/api/v1`. O teste cria lojas e produtos de exemplo e cobre as permissões dos três perfis, o isolamento entre lojas e as regras de movimentação.
