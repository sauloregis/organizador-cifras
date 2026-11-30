using CifrasLouvor.Api.Dtos;
using CifrasLouvor.Api.Seguranca;
using CifrasLouvor.Api.Servicos;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace CifrasLouvor.Api.Controllers;

[ApiController]
[Route("api")]
public class SyncController(SyncServico sync, ImportacaoServico importacao) : ControllerBase
{
    /// <summary>
    /// O que mudou desde <paramref name="desde"/> (milissegundos; 0 = tudo).
    /// O app guarda o campo "now" da resposta e manda de volta na próxima vez.
    /// </summary>
    [HttpGet("sync")]
    public Task<SyncResponse> Sync([FromQuery] long desde = 0) => sync.Alteracoes(desde);

    /// <summary>Envia para o servidor os dados que estavam só no celular.</summary>
    [HttpPost("importar")]
    [Authorize(Policy = Politicas.Editar)]
    [RequestSizeLimit(20_000_000)]
    public Task<ImportResponse> Importar(ImportRequest req) => importacao.Importar(req, User.UsuarioId());
}
