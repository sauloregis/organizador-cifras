namespace CifrasLouvor.Api.Entidades;

public class Repertorio
{
    public Guid Id { get; set; }
    public string Nome { get; set; } = "";
    public DateOnly Data { get; set; }
    public string? Observacoes { get; set; }
    public List<RepertorioCifra> Itens { get; set; } = [];

    public int Versao { get; set; } = 1;
    public DateTime CriadoEm { get; set; }
    public DateTime AtualizadoEm { get; set; }
    public DateTime? ExcluidoEm { get; set; }
    public Guid? CriadoPorId { get; set; }
    public Usuario? CriadoPor { get; set; }
    public Guid? AtualizadoPorId { get; set; }
    public Usuario? AtualizadoPor { get; set; }
}

/// <summary>Uma música dentro de um repertório, com o tom e a ordem das partes daquele dia.</summary>
public class RepertorioCifra
{
    public Guid Id { get; set; }
    public Guid RepertorioId { get; set; }
    public Repertorio? Repertorio { get; set; }
    public Guid CifraId { get; set; }
    public Cifra? Cifra { get; set; }
    public int Ordem { get; set; }
    /// <summary>Tom do dia (vazio = tom original).</summary>
    public string? Tom { get; set; }
    /// <summary>Ordem das partes só para este repertório (vazio = ordem padrão).</summary>
    public List<string>? Arranjo { get; set; }
    public string? Observacao { get; set; }
}
