using CifrasLouvor.Api.Dados;
using CifrasLouvor.Api.Dtos;
using CifrasLouvor.Api.Entidades;
using Microsoft.EntityFrameworkCore;

namespace CifrasLouvor.Api.Servicos;

/// <summary>
/// Sobe para o servidor as músicas e repertórios que estavam só no celular (versão antiga do app ou backup).
/// Músicas com mesmo título e artista de uma já existente não são duplicadas.
/// </summary>
public class ImportacaoServico(AppDbContext db)
{
    public async Task<ImportResponse> Importar(ImportRequest req, Guid usuarioId)
    {
        var agora = DateTime.UtcNow;
        var existentes = await db.Cifras.Where(c => c.ExcluidoEm == null)
            .Select(c => new { c.Id, c.Titulo, c.Artista }).ToListAsync();
        var porChave = new Dictionary<string, Guid>();
        foreach (var e in existentes) porChave.TryAdd(Chave(e.Titulo, e.Artista), e.Id);

        var idsAntigos = new Dictionary<string, Guid>();
        var novasCifras = 0;
        foreach (var s in req.Songs)
        {
            if (string.IsNullOrWhiteSpace(s.Title)) continue;
            var chave = Chave(s.Title, s.Artist);
            if (!porChave.TryGetValue(chave, out var id))
            {
                var c = new Cifra
                {
                    Id = Guid.NewGuid(),
                    CriadoEm = agora,
                    AtualizadoEm = agora,
                    CriadoPorId = usuarioId,
                    AtualizadoPorId = usuarioId,
                };
                Conversoes.Aplicar(s, c);
                db.Cifras.Add(c);
                id = c.Id;
                porChave[chave] = id;
                novasCifras++;
            }
            if (!string.IsNullOrEmpty(s.Id)) idsAntigos[s.Id] = id;
        }

        var novosRepertorios = 0;
        foreach (var sl in req.Setlists)
        {
            if (string.IsNullOrWhiteSpace(sl.Name)) continue;
            var r = new Repertorio
            {
                Id = Guid.NewGuid(),
                Nome = sl.Name.Trim(),
                Data = DateOnly.TryParseExact(sl.Date, "yyyy-MM-dd", out var d) ? d : DateOnly.FromDateTime(agora),
                Observacoes = string.IsNullOrWhiteSpace(sl.Notes) ? null : sl.Notes.Trim(),
                CriadoEm = agora,
                AtualizadoEm = agora,
                CriadoPorId = usuarioId,
                AtualizadoPorId = usuarioId,
            };
            var ordem = 0;
            foreach (var it in sl.Items)
            {
                if (it.SongId is null || !idsAntigos.TryGetValue(it.SongId, out var cifraId)) continue;
                r.Itens.Add(new RepertorioCifra
                {
                    Id = Guid.NewGuid(),
                    RepertorioId = r.Id,
                    CifraId = cifraId,
                    Ordem = ordem++,
                    Tom = string.IsNullOrWhiteSpace(it.Key) ? null : it.Key.Trim(),
                    Arranjo = it.Arrangement is { Count: > 0 } ? it.Arrangement : null,
                    Observacao = string.IsNullOrWhiteSpace(it.Notes) ? null : it.Notes.Trim(),
                });
            }
            db.Repertorios.Add(r);
            novosRepertorios++;
        }

        await db.SaveChangesAsync();
        return new ImportResponse(novasCifras, novosRepertorios);
    }

    private static string Chave(string titulo, string? artista) =>
        $"{titulo.Trim().ToLowerInvariant()}|{artista?.Trim().ToLowerInvariant()}";
}
