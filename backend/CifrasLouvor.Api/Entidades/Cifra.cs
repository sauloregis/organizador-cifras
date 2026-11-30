namespace CifrasLouvor.Api.Entidades;

public class Cifra
{
    public Guid Id { get; set; }
    public string Titulo { get; set; } = "";
    public string? Artista { get; set; }
    /// <summary>Tom original, ex.: "G", "Em".</summary>
    public string Tom { get; set; } = "";
    public int? Bpm { get; set; }
    public short Compasso { get; set; } = 4;
    public string? Observacoes { get; set; }
    /// <summary>Partes da música (JSON): [{ id, label, type, content }].</summary>
    public string Secoes { get; set; } = "[]";
    /// <summary>Ordem padrão das partes (ids das seções; pode repetir).</summary>
    public List<string> Arranjo { get; set; } = [];

    /// <summary>Controle de edição simultânea: aumenta a cada alteração.</summary>
    public int Versao { get; set; } = 1;
    public DateTime CriadoEm { get; set; }
    public DateTime AtualizadoEm { get; set; }
    /// <summary>Exclusão lógica: os aparelhos precisam saber o que foi apagado.</summary>
    public DateTime? ExcluidoEm { get; set; }
    public Guid? CriadoPorId { get; set; }
    public Usuario? CriadoPor { get; set; }
    public Guid? AtualizadoPorId { get; set; }
    public Usuario? AtualizadoPor { get; set; }
}
