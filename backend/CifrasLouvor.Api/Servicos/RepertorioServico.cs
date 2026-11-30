using CifrasLouvor.Api.Dados;
using CifrasLouvor.Api.Dtos;
using CifrasLouvor.Api.Entidades;
using Microsoft.EntityFrameworkCore;

namespace CifrasLouvor.Api.Servicos;

public class RepertorioServico(AppDbContext db)
{
    private const string MsgConflito = "Outra pessoa alterou este repertório enquanto você editava.";

    public async Task<List<SetlistDto>> Listar() =>
        (await Consulta().AsNoTracking().Where(r => r.ExcluidoEm == null).OrderByDescending(r => r.Data).ToListAsync())
        .Select(Conversoes.ParaDto).ToList();

    public async Task<SetlistDto> Obter(Guid id) => Conversoes.ParaDto(await Carregar(id));

    public async Task<SetlistDto> Criar(SetlistDto dto, Guid usuarioId)
    {
        var agora = DateTime.UtcNow;
        var r = new Repertorio
        {
            Id = Guid.NewGuid(),
            CriadoEm = agora,
            AtualizadoEm = agora,
            CriadoPorId = usuarioId,
            AtualizadoPorId = usuarioId,
        };
        await Aplicar(dto, r);
        db.Repertorios.Add(r);
        await db.SaveChangesAsync();
        return await Obter(r.Id);
    }

    public async Task<SetlistDto> Atualizar(Guid id, SetlistDto dto, Guid usuarioId)
    {
        var r = await Carregar(id);
        if (dto.Version != r.Versao) throw new ConflitoException(MsgConflito, Conversoes.ParaDto(r));
        await Aplicar(dto, r);
        r.Versao++;
        r.AtualizadoEm = DateTime.UtcNow;
        r.AtualizadoPorId = usuarioId;
        try
        {
            await db.SaveChangesAsync();
        }
        catch (DbUpdateConcurrencyException)
        {
            db.ChangeTracker.Clear();
            throw new ConflitoException(MsgConflito, await Obter(id));
        }
        return await Obter(id);
    }

    public async Task Excluir(Guid id, Guid usuarioId)
    {
        var r = await Carregar(id);
        var agora = DateTime.UtcNow;
        r.ExcluidoEm = agora;
        r.AtualizadoEm = agora;
        r.AtualizadoPorId = usuarioId;
        r.Versao++;
        await db.SaveChangesAsync();
    }

    /// <summary>Copia nome/data/itens. Itens existentes são atualizados no lugar; os demais, criados ou removidos.</summary>
    private async Task Aplicar(SetlistDto d, Repertorio r)
    {
        if (!DateOnly.TryParseExact(d.Date, "yyyy-MM-dd", out var data)) throw new RegraException("Data inválida.");
        var songIds = d.Items.Select(i => i.SongId).Distinct().ToList();
        var existentes = await db.Cifras
            .Where(c => songIds.Contains(c.Id) && c.ExcluidoEm == null)
            .Select(c => c.Id).ToListAsync();
        if (songIds.Except(existentes).Any())
            throw new RegraException("Uma das músicas do repertório não existe mais. Atualize o app e tente de novo.");

        r.Nome = d.Name.Trim();
        r.Data = data;
        r.Observacoes = string.IsNullOrWhiteSpace(d.Notes) ? null : d.Notes.Trim();

        var atuais = r.Itens.ToDictionary(i => i.Id);
        var manter = new HashSet<Guid>();
        for (var ordem = 0; ordem < d.Items.Count; ordem++)
        {
            var it = d.Items[ordem];
            var id = Guid.TryParse(it.Id, out var g) && !manter.Contains(g) ? g : Guid.NewGuid();
            if (!atuais.TryGetValue(id, out var item))
            {
                item = new RepertorioCifra { Id = id, RepertorioId = r.Id };
                r.Itens.Add(item);
            }
            manter.Add(id);
            item.CifraId = it.SongId;
            item.Ordem = ordem;
            item.Tom = string.IsNullOrWhiteSpace(it.Key) ? null : it.Key.Trim();
            item.Arranjo = it.Arrangement is { Count: > 0 } ? it.Arrangement : null;
            item.Observacao = string.IsNullOrWhiteSpace(it.Notes) ? null : it.Notes.Trim();
        }
        foreach (var antigo in r.Itens.Where(i => !manter.Contains(i.Id)).ToList())
        {
            r.Itens.Remove(antigo);
            db.RepertorioCifras.Remove(antigo);
        }
    }

    private IQueryable<Repertorio> Consulta() =>
        db.Repertorios.Include(r => r.Itens).Include(r => r.AtualizadoPor);

    private async Task<Repertorio> Carregar(Guid id) =>
        await Consulta().FirstOrDefaultAsync(r => r.Id == id && r.ExcluidoEm == null)
        ?? throw new NaoEncontradoException("Repertório não encontrado.");
}
