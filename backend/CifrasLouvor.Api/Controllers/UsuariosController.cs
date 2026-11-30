using CifrasLouvor.Api.Dtos;
using CifrasLouvor.Api.Seguranca;
using CifrasLouvor.Api.Servicos;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace CifrasLouvor.Api.Controllers;

/// <summary>Cadastro de pessoas e perfis de acesso (só administradores).</summary>
[ApiController]
[Route("api/usuarios")]
[Authorize(Policy = Politicas.Administrar)]
public class UsuariosController(UsuarioServico usuarios) : ControllerBase
{
    [HttpGet]
    public Task<List<UserDto>> Listar() => usuarios.Listar();

    [HttpPost]
    public async Task<ActionResult<UserDto>> Criar(CreateUserRequest req)
    {
        var criado = await usuarios.Criar(req);
        return Created($"/api/usuarios/{criado.Id}", criado);
    }

    [HttpPut("{id:guid}")]
    public Task<UserDto> Atualizar(Guid id, UpdateUserRequest req) => usuarios.Atualizar(id, req, User.UsuarioId());

    [HttpPost("{id:guid}/senha")]
    public Task<UserDto> RedefinirSenha(Guid id, ResetPasswordRequest req) => usuarios.RedefinirSenha(id, req);
}
