namespace CifrasLouvor.Api.Entidades;

/// <summary>Perfil de acesso (tabela fixa: Administrador, Editor, Leitor).</summary>
public class Perfil
{
    public const short Administrador = 1;
    public const short Editor = 2;
    public const short Leitor = 3;

    public short Id { get; set; }
    public string Nome { get; set; } = "";

    public static string NomeDe(short id) => id switch
    {
        Administrador => nameof(Administrador),
        Editor => nameof(Editor),
        _ => nameof(Leitor),
    };

    public static short? IdDe(string? nome) => nome?.Trim().ToLowerInvariant() switch
    {
        "administrador" => Administrador,
        "editor" => Editor,
        "leitor" => Leitor,
        _ => null,
    };
}
