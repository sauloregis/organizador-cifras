namespace CifrasLouvor.Api.Seguranca;

public class JwtOpcoes
{
    /// <summary>Chave secreta (mín. 32 caracteres). Em produção vem de variável de ambiente.</summary>
    public string Chave { get; set; } = "";
    public string Emissor { get; set; } = "cifras-louvor";
    public string Audiencia { get; set; } = "cifras-louvor-app";
    /// <summary>Login longo: o app é muito usado offline.</summary>
    public int DiasValidade { get; set; } = 30;
}

public static class Politicas
{
    /// <summary>Administrador ou Editor.</summary>
    public const string Editar = "Editar";
    /// <summary>Só Administrador.</summary>
    public const string Administrar = "Administrar";
}

public static class ClaimsApp
{
    public const string VersaoToken = "ver";
}
