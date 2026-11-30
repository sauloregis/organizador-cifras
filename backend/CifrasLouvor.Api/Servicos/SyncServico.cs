using CifrasLouvor.Api.Dados;
using CifrasLouvor.Api.Dtos;
using Microsoft.EntityFrameworkCore;

namespace CifrasLouvor.Api.Servicos;

/// <summary>
/// Entrega ao celular o que mudou desde a última sincronização (inclusive exclusões),
/// para ele guardar tudo no IndexedDB e funcionar offline.
/// </summary>
public class SyncServico(AppDbContext db)
{
    /// <summary>Margem para não perder gravações que terminaram logo depois da última consulta.</summary>
    private const long MargemMs = 5_000;

    public async Task<SyncResponse> Alteracoes(long desde)
    {
        var agora = Conversoes.Ms(DateTime.UtcNow);
        var completo = desde <= 0;
        var limite = Conversoes.DeMs(Math.Max(0, desde - MargemMs));

        var cifras = db.Cifras.AsNoTracking().Include(c => c.AtualizadoPor).AsQueryable();
        var repertorios = db.Repertorios.AsNoTracking().Include(r => r.Itens).Include(r => r.AtualizadoPor).AsQueryable();
        if (completo)
        {
            cifras = cifras.Where(c => c.ExcluidoEm == null);
            repertorios = repertorios.Where(r => r.ExcluidoEm == null);
        }
        else
        {
            cifras = cifras.Where(c => c.AtualizadoEm > limite);
            repertorios = repertorios.Where(r => r.AtualizadoEm > limite);
        }

        var songs = (await cifras.ToListAsync()).Select(Conversoes.ParaDto).ToList();
        var setlists = (await repertorios.ToListAsync()).Select(Conversoes.ParaDto).ToList();
        return new SyncResponse(agora, songs, setlists);
    }
}
