using CifrasLouvor.Api.Servicos;
using Microsoft.AspNetCore.Diagnostics;

namespace CifrasLouvor.Api.Infra;

/// <summary>
/// Converte as exceções de negócio em respostas JSON { message } (e { message, current } no 409),
/// para os controllers ficarem enxutos.
/// </summary>
public class TratadorErros(ILogger<TratadorErros> logger) : IExceptionHandler
{
    public async ValueTask<bool> TryHandleAsync(HttpContext ctx, Exception ex, CancellationToken ct)
    {
        (int status, object corpo) = ex switch
        {
            NaoEncontradoException e => (StatusCodes.Status404NotFound, new { message = e.Message }),
            RegraException e => (StatusCodes.Status400BadRequest, new { message = e.Message }),
            ConflitoException e => (StatusCodes.Status409Conflict, (object)new { message = e.Message, current = e.Atual }),
            BadHttpRequestException e => (e.StatusCode, new { message = "Requisição inválida." }),
            _ => (StatusCodes.Status500InternalServerError, new { message = "Erro inesperado no servidor. Tente de novo." }),
        };
        if (status >= 500) logger.LogError(ex, "Erro não tratado em {Path}", ctx.Request.Path);
        ctx.Response.StatusCode = status;
        await ctx.Response.WriteAsJsonAsync(corpo, ct);
        return true;
    }
}
