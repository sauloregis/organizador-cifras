using CifrasLouvor.Api.Dtos;
using CifrasLouvor.Api.Seguranca;
using CifrasLouvor.Api.Servicos;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace CifrasLouvor.Api.Controllers;

[ApiController]
[Route("api/cifras")]
public class CifrasController(CifraServico cifras) : ControllerBase
{
    [HttpGet]
    public Task<List<SongDto>> Listar() => cifras.Listar();

    [HttpGet("{id:guid}")]
    public Task<SongDto> Obter(Guid id) => cifras.Obter(id);

    [HttpPost]
    [Authorize(Policy = Politicas.Editar)]
    public async Task<ActionResult<SongDto>> Criar(SongDto dto)
    {
        var criada = await cifras.Criar(dto, User.UsuarioId());
        return CreatedAtAction(nameof(Obter), new { id = criada.Id }, criada);
    }

    [HttpPut("{id:guid}")]
    [Authorize(Policy = Politicas.Editar)]
    public Task<SongDto> Atualizar(Guid id, SongDto dto) => cifras.Atualizar(id, dto, User.UsuarioId());

    [HttpDelete("{id:guid}")]
    [Authorize(Policy = Politicas.Editar)]
    public async Task<IActionResult> Excluir(Guid id)
    {
        await cifras.Excluir(id, User.UsuarioId());
        return NoContent();
    }
}
