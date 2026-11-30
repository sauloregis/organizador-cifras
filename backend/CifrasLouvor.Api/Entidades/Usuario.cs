namespace CifrasLouvor.Api.Entidades;

public class Usuario
{
    public Guid Id { get; set; }
    public string Nome { get; set; } = "";
    /// <summary>Sempre em minúsculas.</summary>
    public string Email { get; set; } = "";
    public string SenhaHash { get; set; } = "";
    public short PerfilId { get; set; }
    public Perfil? Perfil { get; set; }
    public bool Ativo { get; set; } = true;
    /// <summary>Obriga a pessoa a trocar a senha provisória no próximo login.</summary>
    public bool TrocarSenha { get; set; } = true;
    /// <summary>Muda quando a senha é trocada ou o acesso é desativado: invalida os logins antigos.</summary>
    public int VersaoToken { get; set; } = 1;
    public DateTime CriadoEm { get; set; }
    public DateTime AtualizadoEm { get; set; }
}
