using CifrasLouvor.Api.Dados;
using CifrasLouvor.Api.Dtos;
using CifrasLouvor.Api.Entidades;
using Microsoft.EntityFrameworkCore;

namespace CifrasLouvor.Api.Servicos;

public class CifraServico(AppDbContext db)
{
    private const string MsgConflito = "Outra pessoa alterou esta música enquanto você editava.";

    public async Task<List<SongDto>> Listar() =>
        (await db.Cifras.AsNoTracking().Include(c => c.AtualizadoPor)
            .Where(c => c.ExcluidoEm == null).OrderBy(c => c.Titulo).ToListAsync())
        .Select(Conversoes.ParaDto).ToList();

    public async Task<SongDto> Obter(Guid id) => Conversoes.ParaDto(await Carregar(id));

    public async Task<SongDto> Criar(SongDto dto, Guid usuarioId)
    {
        var agora = DateTime.UtcNow;
        var c = new Cifra
        {
            Id = Guid.NewGuid(),
            CriadoEm = agora,
            AtualizadoEm = agora,
            CriadoPorId = usuarioId,
            AtualizadoPorId = usuarioId,
        };
        Conversoes.Aplicar(dto, c);
        db.Cifras.Add(c);
        await db.SaveChangesAsync();
        return await Obter(c.Id);
    }

    public async Task<SongDto> Atualizar(Guid id, SongDto dto, Guid usuarioId)
    {
        var c = await Carregar(id);
        if (dto.Version != c.Versao) throw new ConflitoException(MsgConflito, Conversoes.ParaDto(c));
        Conversoes.Aplicar(dto, c);
        c.Versao++;
        c.AtualizadoEm = DateTime.UtcNow;
        c.AtualizadoPorId = usuarioId;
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

    /// <summary>Exclusão lógica; também tira a música dos repertórios (que são marcados como alterados).</summary>
    public async Task Excluir(Guid id, Guid usuarioId)
    {
        var c = await Carregar(id);
        var agora = DateTime.UtcNow;
        c.ExcluidoEm = agora;
        c.AtualizadoEm = agora;
        c.AtualizadoPorId = usuarioId;
        c.Versao++;

        var itens = await db.RepertorioCifras.Where(i => i.CifraId == id).ToListAsync();
        var repertorioIds = itens.Select(i => i.RepertorioId).Distinct().ToList();
        db.RepertorioCifras.RemoveRange(itens);
        var repertorios = await db.Repertorios.Where(r => repertorioIds.Contains(r.Id)).ToListAsync();
        foreach (var r in repertorios)
        {
            r.AtualizadoEm = agora;
            r.Versao++;
        }
        await db.SaveChangesAsync();
    }

    private async Task<Cifra> Carregar(Guid id) =>
        await db.Cifras.Include(c => c.AtualizadoPor).FirstOrDefaultAsync(c => c.Id == id && c.ExcluidoEm == null)
        ?? throw new NaoEncontradoException("Música não encontrada.");
}
