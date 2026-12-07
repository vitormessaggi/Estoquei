#Requires -Version 7.0
param(
    [string]$BaseUrl = 'http://localhost:8080/api/v1',
    [string]$AdminPassword = $env:ESTOQUEI_ADMIN_PASSWORD,
    [string]$OwnerPassword = $env:ESTOQUEI_OWNER_PASSWORD,
    [string]$EmployeePassword = $env:ESTOQUEI_EMPLOYEE_PASSWORD
)

$ErrorActionPreference = 'Stop'
if (!$AdminPassword -or !$OwnerPassword -or !$EmployeePassword) {
    throw 'Informe as senhas das três contas locais para verificar as permissões.'
}
$client = [Net.Http.HttpClient]::new()

function Get-ApiToken($Email, $Password) {
    [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes("${Email}:${Password}"))
}

function Start-ApiRequest($Method, $Path, $Headers, $Body) {
    $request = [Net.Http.HttpRequestMessage]::new([Net.Http.HttpMethod]::new($Method), "$BaseUrl$Path")
    if ($Headers) {
        $request.Headers.Authorization = [Net.Http.Headers.AuthenticationHeaderValue]::new('Basic', $Headers)
    }
    if ($null -ne $Body) {
        $request.Content = [Net.Http.StringContent]::new(
            ($Body | ConvertTo-Json -Compress), [Text.Encoding]::UTF8, 'application/json'
        )
    }

    [pscustomobject]@{ Request = $request; Task = $client.SendAsync($request) }
}

function Receive-ApiResponse($Pending) {
    try {
        $response = $Pending.Task.GetAwaiter().GetResult()
        try {
            $content = $response.Content.ReadAsStringAsync().GetAwaiter().GetResult()
            $data = if ($content) { $content | ConvertFrom-Json }
            [pscustomobject]@{ Status = [int]$response.StatusCode; Data = $data }
        } finally {
            $response.Dispose()
        }
    } finally {
        $Pending.Request.Dispose()
    }
}

function Invoke-ApiCheck($Method, $Path, $Headers, $Body, $ExpectedStatus, $ExpectedCode) {
    $result = Receive-ApiResponse (Start-ApiRequest $Method $Path $Headers $Body)
    if ($result.Status -ne $ExpectedStatus -or ($ExpectedCode -and $result.Data.code -ne $ExpectedCode)) {
        throw "$Method $Path retornou HTTP $($result.Status) ($($result.Data.code)); esperado $ExpectedStatus ($ExpectedCode)."
    }
    $result.Data
}

try {
    Invoke-ApiCheck GET '/produtos' $null $null 401 | Out-Null
    $password = 'teste-local-estoquei'
    $emailA = "loja-$([guid]::NewGuid().ToString('N'))@example.com"
    $emailB = "loja-$([guid]::NewGuid().ToString('N'))@example.com"
    $dataA = @{ email = $emailA; nomeLoja = 'Loja A'; senha = $password }
    $admin = Get-ApiToken 'admin@estoquei.test' $AdminPassword
    $dono = Get-ApiToken 'dono@estoquei.test' $OwnerPassword
    $employee = Get-ApiToken 'funcionario@estoquei.test' $EmployeePassword
    Invoke-ApiCheck POST '/contas' $null $dataA 401 | Out-Null
    Invoke-ApiCheck POST '/lojas' $null $dataA 401 | Out-Null
    Invoke-ApiCheck POST '/lojas' $dono $dataA 403 | Out-Null
    Invoke-ApiCheck POST '/lojas' $employee $dataA 403 | Out-Null
    Invoke-ApiCheck GET '/lojas' $admin $null 200 | Out-Null
    Invoke-ApiCheck GET '/produtos' $admin $null 403 | Out-Null
    $lojaA = Invoke-ApiCheck POST '/lojas' $admin $dataA 201
    Invoke-ApiCheck POST '/lojas' $admin $dataA 409 'EMAIL_DUPLICADO' | Out-Null
    Invoke-ApiCheck POST '/lojas' $admin @{ email = $emailB; nomeLoja = 'Loja B'; senha = $password } 201 | Out-Null
    $a = Get-ApiToken $emailA $password
    $b = Get-ApiToken $emailB $password
    if ((Invoke-ApiCheck GET '/contas/me' $a $null 200).id -ne $lojaA.id) {
        throw 'A API retornou outra loja para a conta autenticada.'
    }

    $cadastro = @{ sku = 'cam-001'; nome = 'Camiseta'; estoqueMinimo = 5 }
    $produto = Invoke-ApiCheck POST '/produtos' $a $cadastro 201
    Invoke-ApiCheck POST '/produtos' $a $cadastro 409 'SKU_DUPLICADO' | Out-Null
    if ((Invoke-ApiCheck GET '/produtos' $b $null 200).totalElements -ne 0) {
        throw 'O catálogo de uma loja ficou visível para outra.'
    }
    Invoke-ApiCheck POST '/produtos' $b $cadastro 201 | Out-Null
    $path = "/produtos/$($produto.id)"
    $movements = "$path/movimentacoes"
    Invoke-ApiCheck GET $path $b $null 404 | Out-Null
    Invoke-ApiCheck GET $movements $b $null 404 | Out-Null
    Invoke-ApiCheck PUT $path $a $cadastro 200 | Out-Null
    Invoke-ApiCheck GET '/produtos?size=101' $a $null 400 'PAGINACAO_INVALIDA' | Out-Null

    $entrada = @{ idOperacao = [guid]::NewGuid(); tipo = 'ENTRADA'; quantidade = 10; motivo = 'Compra' }
    Invoke-ApiCheck POST $movements $b $entrada 404 | Out-Null
    Invoke-ApiCheck POST $movements $employee $entrada 404 | Out-Null
    Invoke-ApiCheck POST $movements $a $entrada 201 | Out-Null
    $replay = Invoke-ApiCheck POST $movements $a $entrada 200
    if ($replay.saldoApos -ne 10) { throw 'O reenvio alterou o saldo original.' }
    $alterada = $entrada.Clone()
    $alterada.quantidade = 9
    Invoke-ApiCheck POST $movements $a $alterada 409 'OPERACAO_REUTILIZADA' | Out-Null
    $alterada.quantidade = 0
    Invoke-ApiCheck POST $movements $a $alterada 400 'DADOS_INVALIDOS' | Out-Null
    $alterada.quantidade = 1.5
    Invoke-ApiCheck POST $movements $a $alterada 400 | Out-Null

    $saida = @{ idOperacao = [guid]::NewGuid(); tipo = 'SAIDA'; quantidade = 7; motivo = 'Venda' }
    $outraSaida = $saida.Clone()
    $outraSaida.idOperacao = [guid]::NewGuid()
    $first = Start-ApiRequest POST $movements $a $saida
    $second = Start-ApiRequest POST $movements $a $outraSaida
    $results = @((Receive-ApiResponse $first), (Receive-ApiResponse $second))
    if (($results.Status | Sort-Object) -join ',' -ne '201,409' -or
        ($results | Where-Object Status -eq 409).Data.code -ne 'SALDO_INSUFICIENTE') {
        throw "Resultado inesperado para as duas baixas concorrentes: $($results.Status -join ', ')."
    }

    $saldoBaixo = Invoke-ApiCheck GET '/produtos?estoqueBaixo=true' $a $null 200
    $historico = Invoke-ApiCheck GET $movements $a $null 200
    if ($saldoBaixo.totalElements -ne 1 -or $saldoBaixo.items[0].saldo -ne 3 -or
        $historico.totalElements -ne 2 -or $historico.items[0].saldoApos -ne 3) {
        throw 'Saldo ou histórico divergente após as movimentações.'
    }

    Invoke-ApiCheck PUT "$path/status" $a @{ ativo = $false } 200 | Out-Null
    Invoke-ApiCheck POST $movements $a @{ idOperacao = [guid]::NewGuid(); tipo = 'ENTRADA'; quantidade = 1; motivo = 'Compra' } 409 'PRODUTO_INATIVO' | Out-Null
    if ((Invoke-ApiCheck GET '/produtos?ativo=false' $a $null 200).totalElements -ne 1) {
        throw 'O produto inativo não apareceu no filtro.'
    }
    Invoke-ApiCheck PUT "$path/status" $a @{ ativo = $true } 200 | Out-Null

    $sku = 'OP-' + [guid]::NewGuid().ToString('N')
    $employeeProduct = Invoke-ApiCheck POST '/produtos' $dono @{
        sku = $sku; nome = 'Produto da operação'; descricao = 'Dados internos'; estoqueMinimo = 5
    } 201
    $employeePath = "/produtos/$($employeeProduct.id)"
    Invoke-ApiCheck GET '/produtos' $employee $null 403 | Out-Null
    Invoke-ApiCheck GET '/lojas' $employee $null 403 | Out-Null
    Invoke-ApiCheck GET "$employeePath/movimentacoes" $employee $null 403 | Out-Null
    Invoke-ApiCheck PUT "$employeePath/status" $employee @{ ativo = $false } 403 | Out-Null
    $visible = (Invoke-ApiCheck GET '/produtos/operacao?size=100' $employee $null 200).items |
        Where-Object id -eq $employeeProduct.id
    if (!$visible -or $visible.PSObject.Properties.Name -contains 'descricao' -or
        $visible.PSObject.Properties.Name -contains 'estoqueMinimo') {
        throw 'A listagem de funcionário retornou dados incorretos.'
    }
    Invoke-ApiCheck POST "$employeePath/movimentacoes" $employee $entrada 201 | Out-Null
    if ((Invoke-ApiCheck GET $employeePath $dono $null 200).saldo -ne 10) {
        throw 'A movimentação do funcionário não atualizou o saldo da loja.'
    }
    $memberEmail = "equipe-$([guid]::NewGuid())@example.com"
    Invoke-ApiCheck POST '/equipe' $a @{ email=$memberEmail; senha=$password } 200 | Out-Null
    $member = Get-ApiToken $memberEmail $password
    foreach ($privatePath in '/compras','/equipe') {
        Invoke-ApiCheck GET $privatePath $member $null 403 | Out-Null
    }
    $proposal = Invoke-ApiCheck POST '/sugestoes' $member @{sku='APROVAR';nome='Em análise'} 200
    if ((Invoke-ApiCheck GET '/produtos/operacao' $member $null 200).totalElements -ne 1) { throw 'Produto pendente no estoque.' }
    Invoke-ApiCheck POST "/sugestoes/$($proposal.id)/aprovar" $member $null 403 | Out-Null
    Invoke-ApiCheck POST "/sugestoes/$($proposal.id)/aprovar" $b $null 404 | Out-Null
    Invoke-ApiCheck POST "/sugestoes/$($proposal.id)/aprovar" $a $null 200 | Out-Null
    if ((Invoke-ApiCheck GET '/produtos/operacao' $member $null 200).totalElements -ne 2) { throw 'Produto aprovado ausente.' }
    $purchase = Invoke-ApiCheck POST '/compras' $a @{ fornecedor='Fornecedor';pedido='001' } 200
    if ($purchase.nf) { throw 'Compra nova já faturada.' }
    $invoice = Invoke-ApiCheck PUT "/compras/$($purchase.id)/nf" $a @{ nf='00042' } 200
    if ($invoice.nf -ne '00042') { throw 'NF incorreta.' }
    $saleData = @{plataforma='MELI';pedido='P001';produtoId=$produto.id;quantidade=1}
    $sale = Invoke-ApiCheck POST '/vendas' $a $saleData 200
    Invoke-ApiCheck POST '/vendas' $a $saleData 409 | Out-Null
    if ((Invoke-ApiCheck GET $path $a $null 200).saldo -ne 3) { throw 'A venda pendente alterou o saldo.' }
    if (Invoke-ApiCheck GET '/vendas/indicadores' $a $null 200) { throw 'A venda pendente entrou nos indicadores.' }
    $otherData = $saleData.Clone()
    $otherData.pedido = 'P002'
    $otherData.quantidade = 3
    $other = Invoke-ApiCheck POST '/vendas' $a $otherData 200
    Invoke-ApiCheck POST "/vendas/$($sale.id)/embalar" $b $null 404 | Out-Null
    $packed = Invoke-ApiCheck POST "/vendas/$($sale.id)/embalar" $member $null 200
    if (!$packed.embalado) { throw 'Embalagem não confirmada.' }
    Invoke-ApiCheck POST "/vendas/$($sale.id)/embalar" $member $null 200 | Out-Null
    Invoke-ApiCheck POST "/vendas/$($other.id)/embalar" $member $null 409 'SALDO_INSUFICIENTE' | Out-Null
    if ((Invoke-ApiCheck GET $path $a $null 200).saldo -ne 2) { throw 'Saldo incorreto após embalagem.' }
    $stats = Invoke-ApiCheck GET '/vendas/indicadores' $a $null 200
    if ($stats.unidades -ne 1 -or $stats.plataforma -ne 'MELI') { throw 'Indicador de embalagens incorreto.' }
    $history = Invoke-ApiCheck GET $movements $a $null 200
    if ($history.items[0].responsavel -ne $memberEmail) { throw 'Baixa atribuída ao responsável incorreto.' }
    if ((Invoke-ApiCheck GET "$employeePath/movimentacoes" $dono $null 200).items[0].responsavel -ne 'funcionario@estoquei.test') { throw 'Responsável incorreto.' }
    $storePath = "/lojas/$($lojaA.id)"
    Invoke-ApiCheck POST "$storePath/renovar" $a $null 403 | Out-Null
    $renewed = Invoke-ApiCheck POST "$storePath/renovar" $admin $null 200
    if ($renewed.diasRestantes -ne 60) { throw 'Renovação incorreta.' }
    foreach ($action in 'pausar','desativar') {
        Invoke-ApiCheck POST "$storePath/$action" $admin $null 200 | Out-Null
        $blocked = if ($action -eq 'pausar') { 423 } else { 401 }
        Invoke-ApiCheck GET '/contas/me' $member $null $blocked | Out-Null
        Invoke-ApiCheck GET '/contas/me' $a $null $blocked | Out-Null
        Invoke-ApiCheck POST "$storePath/ativar" $admin $null 200 | Out-Null
        Invoke-ApiCheck GET '/contas/me' $member $null 200 | Out-Null
    }
    Invoke-ApiCheck POST "$storePath/excluir" $admin $null 200 | Out-Null
    Invoke-ApiCheck GET '/contas/me' $member $null 401 | Out-Null
    Invoke-ApiCheck POST "$storePath/ativar" $admin $null 404 | Out-Null
    Write-Output 'API verificada com sucesso.'
} finally {
    $client.Dispose()
}
