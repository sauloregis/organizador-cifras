using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;
using CifrasLouvor.Api.Entidades;
using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.Tokens;

namespace CifrasLouvor.Api.Seguranca;

public class TokenServico(IOptions<JwtOpcoes> opcoes)
{
    private readonly JwtOpcoes _op = opcoes.Value;

    public string Gerar(Usuario u)
    {
        var claims = new[]
        {
            new Claim(JwtRegisteredClaimNames.Sub, u.Id.ToString()),
            new Claim(JwtRegisteredClaimNames.Name, u.Nome),
            new Claim(ClaimsApp.VersaoToken, u.VersaoToken.ToString()),
            new Claim(JwtRegisteredClaimNames.Jti, Guid.NewGuid().ToString()),
        };
        var credenciais = new SigningCredentials(Chave(_op), SecurityAlgorithms.HmacSha256);
        var token = new JwtSecurityToken(
            issuer: _op.Emissor,
            audience: _op.Audiencia,
            claims: claims,
            expires: DateTime.UtcNow.AddDays(_op.DiasValidade),
            signingCredentials: credenciais);
        return new JwtSecurityTokenHandler().WriteToken(token);
    }

    public static SymmetricSecurityKey Chave(JwtOpcoes op)
    {
        if (string.IsNullOrWhiteSpace(op.Chave) || op.Chave.Length < 32)
            throw new InvalidOperationException("Configure Jwt:Chave com pelo menos 32 caracteres.");
        return new SymmetricSecurityKey(Encoding.UTF8.GetBytes(op.Chave));
    }
}

public static class ClaimsPrincipalExtensions
{
    public static Guid UsuarioId(this ClaimsPrincipal user) =>
        Guid.Parse(user.FindFirstValue(JwtRegisteredClaimNames.Sub) ?? user.FindFirstValue(ClaimTypes.NameIdentifier)!);
}
