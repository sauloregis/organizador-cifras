using System.Text.Json;
using CifrasLouvor.Api.Dtos;
using CifrasLouvor.Api.Entidades;

namespace CifrasLouvor.Api.Servicos;

public static class Conversoes
{
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);
    private static readonly HashSet<string> TiposValidos =
        ["intro", "verse", "prechorus", "chorus", "bridge", "instrumental", "tag", "outro", "other"];

    public static long Ms(DateTime utc) =>
        new DateTimeOffset(DateTime.SpecifyKind(utc, DateTimeKind.Utc)).ToUnixTimeMilliseconds();

    public static DateTime DeMs(long ms) => DateTimeOffset.FromUnixTimeMilliseconds(ms).UtcDateTime;

    public static SongDto ParaDto(Cifra c)
    {
        if (c.ExcluidoEm is not null)
            return new SongDto { Id = c.Id, Deleted = true, UpdatedAt = Ms(c.AtualizadoEm), Version = c.Versao };
        return new SongDto
        {
            Id = c.Id,
            Title = c.Titulo,
            Artist = c.Artista,
            Key = c.Tom,
            Bpm = c.Bpm,
            BeatsPerBar = c.Compasso,
            Notes = c.Observacoes,
            Sections = JsonSerializer.Deserialize<List<SectionDto>>(c.Secoes, Json) ?? [],
            Arrangement = c.Arranjo,
            CreatedAt = Ms(c.CriadoEm),
            UpdatedAt = Ms(c.AtualizadoEm),
            Version = c.Versao,
            UpdatedBy = c.AtualizadoPor?.Nome,
        };
    }

    /// <summary>Copia os dados editáveis do DTO para a entidade, já limpos e validados.</summary>
    public static void Aplicar(SongDto d, Cifra c)
    {
        var secoes = d.Sections
            .GroupBy(s => s.Id).Select(g => g.First()) // ids de seção únicos
            .Select(s => s with { Type = TiposValidos.Contains(s.Type) ? s.Type : "other", Content = s.Content ?? "" })
            .ToList();
        var ids = secoes.Select(s => s.Id).ToHashSet();
        c.Titulo = d.Title.Trim();
        c.Artista = string.IsNullOrWhiteSpace(d.Artist) ? null : d.Artist.Trim();
        c.Tom = d.Key?.Trim() ?? "";
        c.Bpm = d.Bpm;
        c.Compasso = (short)(d.BeatsPerBar ?? 4);
        c.Observacoes = string.IsNullOrWhiteSpace(d.Notes) ? null : d.Notes.Trim();
        c.Secoes = JsonSerializer.Serialize(secoes, Json);
        c.Arranjo = d.Arrangement.Where(ids.Contains).ToList();
        if (c.Arranjo.Count == 0) c.Arranjo = secoes.Select(s => s.Id).ToList();
    }

    public static SetlistDto ParaDto(Repertorio r)
    {
        if (r.ExcluidoEm is not null)
            return new SetlistDto { Id = r.Id, Deleted = true, UpdatedAt = Ms(r.AtualizadoEm), Version = r.Versao };
        return new SetlistDto
        {
            Id = r.Id,
            Name = r.Nome,
            Date = r.Data.ToString("yyyy-MM-dd"),
            Notes = r.Observacoes,
            Items = r.Itens.OrderBy(i => i.Ordem).Select(i => new SetlistItemDto
            {
                Id = i.Id.ToString(),
                SongId = i.CifraId,
                Key = i.Tom,
                Arrangement = i.Arranjo,
                Notes = i.Observacao,
            }).ToList(),
            CreatedAt = Ms(r.CriadoEm),
            UpdatedAt = Ms(r.AtualizadoEm),
            Version = r.Versao,
            UpdatedBy = r.AtualizadoPor?.Nome,
        };
    }

    public static UserDto ParaDto(Usuario u) =>
        new(u.Id, u.Nome, u.Email, Perfil.NomeDe(u.PerfilId), u.Ativo, u.TrocarSenha);

    public static string NormalizarEmail(string email) => email.Trim().ToLowerInvariant();
}
