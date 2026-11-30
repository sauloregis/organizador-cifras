using CifrasLouvor.Api.Dtos;
using CifrasLouvor.Api.Seguranca;
using CifrasLouvor.Api.Servicos;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace CifrasLouvor.Api.Controllers;

[ApiController]
[Route("api/auth")]
public class AuthController(UsuarioServico usuarios) : ControllerBase
{
    [HttpPost("login")]
    [AllowAnonymous]
    [EnableRateLimiting("login")]
    public Task<LoginResponse> Login(LoginRequest req) => usuarios.Login(req);

    /// <summary>Dados de quem está logado (o app usa para atualizar o perfil).</summary>
    [HttpGet("eu")]
    public Task<UserDto> Eu() => usuarios.Obter(User.UsuarioId());

    /// <summary>Troca o token por um novo (o app chama ao abrir, para o login não vencer de quem usa sempre).</summary>
    [HttpPost("renovar")]
    public Task<LoginResponse> Renovar() => usuarios.Renovar(User.UsuarioId());

    [HttpPost("senha")]
    [EnableRateLimiting("login")]
    public Task<LoginResponse> TrocarSenha(ChangePasswordRequest req) => usuarios.TrocarSenha(User.UsuarioId(), req);
}
