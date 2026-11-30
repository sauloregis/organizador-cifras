using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using CifrasLouvor.Api.Dtos;

namespace CifrasLouvor.Api.Tests;

public class AcessoTests(ApiFixture fx) : TesteApi(fx)
{
    [Fact]
    public async Task Saude_responde_sem_login_e_o_resto_exige_login()
    {
        var anonimo = Fx.NovoCliente();
        Assert.Equal(HttpStatusCode.OK, (await anonimo.GetAsync("/api/saude")).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await anonimo.GetAsync("/api/cifras")).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await anonimo.GetAsync("/api/sync")).StatusCode);
    }

    [Fact]
    public async Task Login_com_senha_errada_falha_com_mensagem()
    {
        var resp = await Fx.NovoCliente().PostAsJsonAsync("/api/auth/login", new LoginRequest(ApiFixture.AdminEmail, "errada"));
        Assert.Equal(HttpStatusCode.BadRequest, resp.StatusCode);
        Assert.Contains("incorretos", await resp.Content.ReadAsStringAsync());
    }

    [Fact]
    public async Task Administrador_inicial_existe_e_deve_trocar_senha()
    {
        var eu = await Admin.GetFromJsonAsync<UserDto>("/api/auth/eu");
        Assert.Equal("Administrador", eu!.Role);
        Assert.True(eu.MustChangePassword);
    }

    [Fact]
    public async Task Leitor_so_le()
    {
        var (leitor, _) = await Fx.NovaPessoa("Leitor");
        Assert.Equal(HttpStatusCode.OK, (await leitor.GetAsync("/api/cifras")).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await leitor.GetAsync("/api/sync")).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await leitor.PostAsJsonAsync("/api/cifras", NovaMusica())).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await leitor.PostAsJsonAsync("/api/repertorios",
            new SetlistDto { Name = "x", Date = "2026-12-06" })).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await leitor.GetAsync("/api/usuarios")).StatusCode);
    }

    [Fact]
    public async Task Editor_edita_mas_nao_gerencia_pessoas()
    {
        var (editor, _) = await Fx.NovaPessoa("Editor");
        Assert.Equal(HttpStatusCode.Created, (await editor.PostAsJsonAsync("/api/cifras", NovaMusica())).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await editor.GetAsync("/api/usuarios")).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await editor.PostAsJsonAsync("/api/usuarios",
            new CreateUserRequest("X", "x@teste.local", "Administrador", "123456"))).StatusCode);
    }

    [Fact]
    public async Task Mudar_perfil_vale_na_hora_sem_novo_login()
    {
        var (cliente, u) = await Fx.NovaPessoa("Leitor");
        Assert.Equal(HttpStatusCode.Forbidden, (await cliente.PostAsJsonAsync("/api/cifras", NovaMusica())).StatusCode);

        (await Admin.PutAsJsonAsync($"/api/usuarios/{u.Id}", new UpdateUserRequest(u.Name, "Editor", true))).EnsureSuccessStatusCode();
        Assert.Equal(HttpStatusCode.Created, (await cliente.PostAsJsonAsync("/api/cifras", NovaMusica())).StatusCode);
    }

    [Fact]
    public async Task Desativar_pessoa_derruba_o_login_dela()
    {
        var (cliente, u) = await Fx.NovaPessoa("Editor");
        (await Admin.PutAsJsonAsync($"/api/usuarios/{u.Id}", new UpdateUserRequest(u.Name, "Editor", false))).EnsureSuccessStatusCode();

        Assert.Equal(HttpStatusCode.Unauthorized, (await cliente.GetAsync("/api/cifras")).StatusCode);
        var login = await Fx.NovoCliente().PostAsJsonAsync("/api/auth/login", new LoginRequest(u.Email, "senha123"));
        Assert.Equal(HttpStatusCode.BadRequest, login.StatusCode);
        Assert.Contains("desativado", await login.Content.ReadAsStringAsync());
    }

    [Fact]
    public async Task Trocar_senha_gera_novo_login_e_invalida_o_antigo()
    {
        var (cliente, u) = await Fx.NovaPessoa("Leitor", "provisoria");
        Assert.True(u.MustChangePassword);

        var errada = await cliente.PostAsJsonAsync("/api/auth/senha", new ChangePasswordRequest("nao-e-essa", "nova-senha"));
        Assert.Equal(HttpStatusCode.BadRequest, errada.StatusCode);

        var resp = await cliente.PostAsJsonAsync("/api/auth/senha", new ChangePasswordRequest("provisoria", "nova-senha"));
        resp.EnsureSuccessStatusCode();
        var novo = (await resp.Content.ReadFromJsonAsync<LoginResponse>())!;
        Assert.False(novo.User.MustChangePassword);

        Assert.Equal(HttpStatusCode.Unauthorized, (await cliente.GetAsync("/api/cifras")).StatusCode);
        cliente.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", novo.Token);
        Assert.Equal(HttpStatusCode.OK, (await cliente.GetAsync("/api/cifras")).StatusCode);
        await Fx.Logar(u.Email, "nova-senha");
    }

    [Fact]
    public async Task Renovar_devolve_token_novo_que_funciona()
    {
        var (cliente, u) = await Fx.NovaPessoa("Leitor");
        var resp = await cliente.PostAsync("/api/auth/renovar", null);
        resp.EnsureSuccessStatusCode();
        var novo = (await resp.Content.ReadFromJsonAsync<LoginResponse>())!;
        Assert.Equal(u.Id, novo.User.Id);
        var outro = Fx.NovoCliente();
        outro.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", novo.Token);
        Assert.Equal(HttpStatusCode.OK, (await outro.GetAsync("/api/cifras")).StatusCode);
    }

    [Fact]
    public async Task Senha_provisoria_redefinida_pelo_admin()
    {
        var (_, u) = await Fx.NovaPessoa("Leitor", "primeira");
        (await Admin.PostAsJsonAsync($"/api/usuarios/{u.Id}/senha", new ResetPasswordRequest("segunda"))).EnsureSuccessStatusCode();
        await Fx.Logar(u.Email, "segunda");
    }

    [Fact]
    public async Task Email_repetido_e_perfil_invalido_sao_recusados()
    {
        var (_, u) = await Fx.NovaPessoa("Leitor");
        var repetido = await Admin.PostAsJsonAsync("/api/usuarios", new CreateUserRequest("Outro", u.Email.ToUpperInvariant(), "Leitor", "123456"));
        Assert.Equal(HttpStatusCode.BadRequest, repetido.StatusCode);
        var perfil = await Admin.PostAsJsonAsync("/api/usuarios", new CreateUserRequest("Outro", "outro@teste.local", "Chefe", "123456"));
        Assert.Equal(HttpStatusCode.BadRequest, perfil.StatusCode);
    }

    [Fact]
    public async Task Administrador_nao_tira_o_proprio_acesso()
    {
        var eu = (await Admin.GetFromJsonAsync<UserDto>("/api/auth/eu"))!;
        var resp = await Admin.PutAsJsonAsync($"/api/usuarios/{eu.Id}", new UpdateUserRequest(eu.Name, "Editor", true));
        Assert.Equal(HttpStatusCode.BadRequest, resp.StatusCode);
        Assert.Equal("Administrador", (await Admin.GetFromJsonAsync<UserDto>("/api/auth/eu"))!.Role);
    }
}
