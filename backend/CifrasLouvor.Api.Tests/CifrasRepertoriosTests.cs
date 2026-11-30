using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using CifrasLouvor.Api.Dtos;

namespace CifrasLouvor.Api.Tests;

public class CifrasRepertoriosTests(ApiFixture fx) : TesteApi(fx)
{
    private async Task<SongDto> Criar(SongDto dto)
    {
        var resp = await Admin.PostAsJsonAsync("/api/cifras", dto);
        Assert.Equal(HttpStatusCode.Created, resp.StatusCode);
        return (await resp.Content.ReadFromJsonAsync<SongDto>())!;
    }

    private async Task<SetlistDto> CriarRepertorio(params Guid[] musicas)
    {
        var resp = await Admin.PostAsJsonAsync("/api/repertorios", new SetlistDto
        {
            Name = "Culto de domingo",
            Date = "2026-12-06",
            Items = musicas.Select(m => new SetlistItemDto { SongId = m }).ToList(),
        });
        Assert.Equal(HttpStatusCode.Created, resp.StatusCode);
        return (await resp.Content.ReadFromJsonAsync<SetlistDto>())!;
    }

    [Fact]
    public async Task Cria_le_e_limpa_os_dados_da_musica()
    {
        var dto = NovaMusica("  Grande é o Senhor  ");
        dto.Sections.Add(new SectionDto("s1", "Duplicada", "verse", "repetida")); // id repetido é descartado
        dto.Sections.Add(new SectionDto("s3", "Estranha", "tipo-que-nao-existe", "x"));
        dto.Arrangement.Add("nao-existe");

        var criada = await Criar(dto);
        Assert.NotNull(criada.Id);
        Assert.Equal("Grande é o Senhor", criada.Title);
        Assert.Equal(1, criada.Version);
        Assert.Equal("Admin Teste", criada.UpdatedBy);
        Assert.Equal(["s1", "s2", "s3"], criada.Sections.Select(s => s.Id));
        Assert.Equal("other", criada.Sections[2].Type);
        Assert.Equal(["s1", "s2", "s1", "s2"], criada.Arrangement);
        Assert.Contains("G       D", criada.Sections[0].Content); // espaços das cifras preservados

        var lida = await Admin.GetFromJsonAsync<SongDto>($"/api/cifras/{criada.Id}");
        Assert.Equal(criada.Title, lida!.Title);
    }

    [Fact]
    public async Task Dados_invalidos_sao_recusados()
    {
        var semTitulo = NovaMusica("");
        Assert.Equal(HttpStatusCode.BadRequest, (await Admin.PostAsJsonAsync("/api/cifras", semTitulo)).StatusCode);
        var dataRuim = new SetlistDto { Name = "x", Date = "06/12/2026" };
        Assert.Equal(HttpStatusCode.BadRequest, (await Admin.PostAsJsonAsync("/api/repertorios", dataRuim)).StatusCode);
        var musicaInexistente = new SetlistDto { Name = "x", Date = "2026-12-06", Items = [new SetlistItemDto { SongId = Guid.NewGuid() }] };
        Assert.Equal(HttpStatusCode.BadRequest, (await Admin.PostAsJsonAsync("/api/repertorios", musicaInexistente)).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await Admin.GetAsync($"/api/cifras/{Guid.NewGuid()}")).StatusCode);
    }

    [Fact]
    public async Task Edicao_simultanea_gera_conflito_com_a_versao_atual()
    {
        var original = await Criar(NovaMusica("Conflito"));

        var (editor, _) = await Fx.NovaPessoa("Editor");
        original.Title = "Conflito (editada pelo editor)";
        var primeira = await editor.PutAsJsonAsync($"/api/cifras/{original.Id}", original);
        primeira.EnsureSuccessStatusCode();
        Assert.Equal(2, (await primeira.Content.ReadFromJsonAsync<SongDto>())!.Version);

        original.Title = "Conflito (editada pelo admin com versão velha)";
        var segunda = await Admin.PutAsJsonAsync($"/api/cifras/{original.Id}", original);
        Assert.Equal(HttpStatusCode.Conflict, segunda.StatusCode);
        using var corpo = JsonDocument.Parse(await segunda.Content.ReadAsStringAsync());
        Assert.Equal("Conflito (editada pelo editor)", corpo.RootElement.GetProperty("current").GetProperty("title").GetString());
        Assert.Equal(2, corpo.RootElement.GetProperty("current").GetProperty("version").GetInt32());
    }

    [Fact]
    public async Task Repertorio_reordena_mantendo_os_itens()
    {
        var a = await Criar(NovaMusica("A"));
        var b = await Criar(NovaMusica("B"));
        var c = await Criar(NovaMusica("C"));
        var rep = await CriarRepertorio(a.Id!.Value, b.Id!.Value, c.Id!.Value);
        Assert.Equal([a.Id, b.Id, c.Id], rep.Items.Select(i => (Guid?)i.SongId));

        var idItemA = rep.Items[0].Id;
        rep.Items[0].Key = "A";
        rep.Items[0].Arrangement = ["s2", "s1"];
        rep.Items = [rep.Items[2], rep.Items[0]]; // tira B, inverte a ordem
        var resp = await Admin.PutAsJsonAsync($"/api/repertorios/{rep.Id}", rep);
        resp.EnsureSuccessStatusCode();
        var salvo = (await resp.Content.ReadFromJsonAsync<SetlistDto>())!;

        Assert.Equal([c.Id, a.Id], salvo.Items.Select(i => (Guid?)i.SongId));
        Assert.Equal(idItemA, salvo.Items[1].Id);
        Assert.Equal("A", salvo.Items[1].Key);
        Assert.Equal(["s2", "s1"], salvo.Items[1].Arrangement!);
        Assert.Equal(2, salvo.Version);
    }

    [Fact]
    public async Task Excluir_musica_tira_ela_dos_repertorios_e_aparece_no_sync()
    {
        var inicio = (await Admin.GetFromJsonAsync<SyncResponse>("/api/sync"))!.Now;
        var a = await Criar(NovaMusica("Fica"));
        var b = await Criar(NovaMusica("Sai"));
        var rep = await CriarRepertorio(a.Id!.Value, b.Id!.Value);

        Assert.Equal(HttpStatusCode.NoContent, (await Admin.DeleteAsync($"/api/cifras/{b.Id}")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await Admin.GetAsync($"/api/cifras/{b.Id}")).StatusCode);

        var depois = (await Admin.GetFromJsonAsync<SetlistDto>($"/api/repertorios/{rep.Id}"))!;
        Assert.Equal([a.Id], depois.Items.Select(i => (Guid?)i.SongId));

        var sync = (await Admin.GetFromJsonAsync<SyncResponse>($"/api/sync?desde={inicio}"))!;
        Assert.Contains(sync.Songs, s => s.Id == b.Id && s.Deleted);
        Assert.Contains(sync.Songs, s => s.Id == a.Id && !s.Deleted);
        Assert.Contains(sync.Setlists, s => s.Id == rep.Id && s.Items.Count == 1);

        var completo = (await Admin.GetFromJsonAsync<SyncResponse>("/api/sync?desde=0"))!;
        Assert.DoesNotContain(completo.Songs, s => s.Id == b.Id);
    }

    [Fact]
    public async Task Excluir_repertorio()
    {
        var a = await Criar(NovaMusica());
        var rep = await CriarRepertorio(a.Id!.Value);
        Assert.Equal(HttpStatusCode.NoContent, (await Admin.DeleteAsync($"/api/repertorios/{rep.Id}")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await Admin.GetAsync($"/api/repertorios/{rep.Id}")).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await Admin.GetAsync($"/api/cifras/{a.Id}")).StatusCode);
    }

    [Fact]
    public async Task Importa_dados_do_celular_ligando_repertorios_e_sem_duplicar()
    {
        var titulo = $"Importada {Guid.NewGuid():N}";
        LegacySongDto Antiga(string id) => new()
        {
            Id = id, Title = titulo, Artist = "Ministério", Key = "D",
            Sections = [new SectionDto("x1", "Refrão", "chorus", "D  A\nTexto")], Arrangement = ["x1"],
        };
        var req = new ImportRequest
        {
            Songs = [Antiga("id-local-1")],
            Setlists = [new LegacySetlistDto
            {
                Id = "rep-local", Name = "Ensaio", Date = "2026-12-01",
                Items = [new LegacySetlistItemDto { SongId = "id-local-1", Key = "E" }, new LegacySetlistItemDto { SongId = "sumiu" }],
            }],
        };
        var resp = await Admin.PostAsJsonAsync("/api/importar", req);
        resp.EnsureSuccessStatusCode();
        Assert.Equal(new ImportResponse(1, 1), await resp.Content.ReadFromJsonAsync<ImportResponse>());

        // Outro celular manda a mesma música: não duplica, mas o repertório dele aponta para a existente.
        req.Songs = [Antiga("outro-id")];
        req.Setlists[0].Items = [new LegacySetlistItemDto { SongId = "outro-id" }];
        var segunda = await (await Admin.PostAsJsonAsync("/api/importar", req)).Content.ReadFromJsonAsync<ImportResponse>();
        Assert.Equal(new ImportResponse(0, 1), segunda);

        var cifras = (await Admin.GetFromJsonAsync<List<SongDto>>("/api/cifras"))!.Where(s => s.Title == titulo).ToList();
        var unica = Assert.Single(cifras);
        var reps = (await Admin.GetFromJsonAsync<List<SetlistDto>>("/api/repertorios"))!
            .Where(r => r.Items.Any(i => i.SongId == unica.Id)).ToList();
        Assert.Equal(2, reps.Count);
        Assert.Contains(reps, r => r.Items.Count == 1 && r.Items[0].Key == "E");
    }

    [Fact]
    public async Task Leitor_nao_importa()
    {
        var (leitor, _) = await Fx.NovaPessoa("Leitor");
        Assert.Equal(HttpStatusCode.Forbidden, (await leitor.PostAsJsonAsync("/api/importar", new ImportRequest())).StatusCode);
    }
}
