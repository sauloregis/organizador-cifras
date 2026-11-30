using CifrasLouvor.Api.Dtos;
using CifrasLouvor.Api.Seguranca;
using CifrasLouvor.Api.Servicos;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace CifrasLouvor.Api.Controllers;

[ApiController]
[Route("api/repertorios")]
public class RepertoriosController(RepertorioServico repertorios) : ControllerBase
{
    [HttpGet]
    public Task<List<SetlistDto>> Listar() => repertorios.Listar();

    [HttpGet("{id:guid}")]
    public Task<SetlistDto> Obter(Guid id) => repertorios.Obter(id);

    [HttpPost]
    [Authorize(Policy = Politicas.Editar)]
    public async Task<ActionResult<SetlistDto>> Criar(SetlistDto dto)
    {
        var criado = await repertorios.Criar(dto, User.UsuarioId());
        return CreatedAtAction(nameof(Obter), new { id = criado.Id }, criado);
    }

    [HttpPut("{id:guid}")]
    [Authorize(Policy = Politicas.Editar)]
    public Task<SetlistDto> Atualizar(Guid id, SetlistDto dto) => repertorios.Atualizar(id, dto, User.UsuarioId());

    [HttpDelete("{id:guid}")]
    [Authorize(Policy = Politicas.Editar)]
    public async Task<IActionResult> Excluir(Guid id)
    {
        await repertorios.Excluir(id, User.UsuarioId());
        return NoContent();
    }
}
