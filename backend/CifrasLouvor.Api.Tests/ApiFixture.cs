using System.Net.Http.Headers;
using System.Net.Http.Json;
using CifrasLouvor.Api.Dtos;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.Configuration;
using Npgsql;
using Testcontainers.PostgreSql;

namespace CifrasLouvor.Api.Tests;

/// <summary>
/// Sobe a API inteira para os testes de integração.
/// O banco vem de:
///   - CIFRAS_TEST_DB: conexão de um banco SÓ PARA TESTES (ex.: um banco "cifras_test" no Neon).
///     O nome do banco precisa conter "test", porque as tabelas são apagadas a cada execução.
///   - ou CIFRAS_TEST_DOCKER=1: cria um Postgres temporário no Docker (Testcontainers).
/// Sem nenhum dos dois, usa o banco em memória do EF (cobre as regras, mas não o SQL do Postgres).
/// </summary>
public class ApiFixture : IAsyncLifetime
{
    public const string AdminEmail = "admin@teste.local";
    public const string AdminSenha = "senha-do-admin";

    private PostgreSqlContainer? _container;
    private WebApplicationFactory<Program>? _factory;

    public bool Disponivel { get; private set; }
    public string MotivoIndisponivel { get; private set; } = "";
    public HttpClient Admin { get; private set; } = null!;

    public async ValueTask InitializeAsync()
    {
        var conexao = Environment.GetEnvironmentVariable("CIFRAS_TEST_DB");
        if (string.IsNullOrWhiteSpace(conexao) && Environment.GetEnvironmentVariable("CIFRAS_TEST_DOCKER") == "1")
        {
            _container = new PostgreSqlBuilder("postgres:17-alpine").WithDatabase("cifras_test").Build();
            await _container.StartAsync();
            conexao = _container.GetConnectionString();
        }
        var config = new Dictionary<string, string?>
        {
            ["Jwt:Chave"] = "chave-de-teste-com-mais-de-32-caracteres!!",
            ["Admin:Nome"] = "Admin Teste",
            ["Admin:Email"] = AdminEmail,
            ["Admin:Senha"] = AdminSenha,
            ["Seguranca:LoginsPorMinuto"] = "10000",
        };
        if (string.IsNullOrWhiteSpace(conexao))
        {
            config["Banco:EmMemoria"] = "true";
            await Iniciar(config);
            return;
        }

        conexao = Infra.ConexaoBanco.Normalizar(conexao);
        var banco = new NpgsqlConnectionStringBuilder(conexao).Database ?? "";
        if (!banco.Contains("test", StringComparison.OrdinalIgnoreCase))
            throw new InvalidOperationException($"Por segurança, o banco de testes precisa ter \"test\" no nome (recebido: \"{banco}\").");

        await using (var con = new NpgsqlConnection(conexao))
        {
            await con.OpenAsync();
            await using var cmd = new NpgsqlCommand("DROP SCHEMA IF EXISTS public CASCADE; CREATE SCHEMA public;", con);
            await cmd.ExecuteNonQueryAsync();
        }

        config["ConnectionStrings:Padrao"] = conexao;
        await Iniciar(config);
    }

    private async Task Iniciar(Dictionary<string, string?> config)
    {
        _factory = new WebApplicationFactory<Program>().WithWebHostBuilder(b =>
        {
            b.UseEnvironment("Testing");
            b.ConfigureAppConfiguration((_, cfg) => cfg.AddInMemoryCollection(config));
        });
        Admin = await Logar(AdminEmail, AdminSenha);
        Disponivel = true;
    }

    public HttpClient NovoCliente() => _factory!.CreateClient();

    public async Task<HttpClient> Logar(string email, string senha)
    {
        var c = NovoCliente();
        var resp = await c.PostAsJsonAsync("/api/auth/login", new LoginRequest(email, senha));
        resp.EnsureSuccessStatusCode();
        var login = (await resp.Content.ReadFromJsonAsync<LoginResponse>())!;
        c.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", login.Token);
        return c;
    }

    /// <summary>Cadastra uma pessoa nova com o perfil pedido e devolve um cliente já logado como ela.</summary>
    public async Task<(HttpClient Cliente, UserDto Usuario)> NovaPessoa(string perfil, string senha = "senha123")
    {
        var email = $"{perfil.ToLowerInvariant()}-{Guid.NewGuid():N}@teste.local";
        var resp = await Admin.PostAsJsonAsync("/api/usuarios", new CreateUserRequest($"{perfil} Teste", email, perfil, senha));
        resp.EnsureSuccessStatusCode();
        var u = (await resp.Content.ReadFromJsonAsync<UserDto>())!;
        return (await Logar(email, senha), u);
    }

    public async ValueTask DisposeAsync()
    {
        if (_factory is not null) await _factory.DisposeAsync();
        if (_container is not null) await _container.DisposeAsync();
    }
}

[CollectionDefinition(Nome)]
public class ColecaoApi : ICollectionFixture<ApiFixture>
{
    public const string Nome = "api";
}

/// <summary>Base dos testes de integração: pula quando não há banco de teste configurado.</summary>
[Collection(ColecaoApi.Nome)]
public abstract class TesteApi(ApiFixture fx)
{
    protected ApiFixture Fx
    {
        get
        {
            Assert.SkipUnless(fx.Disponivel, fx.MotivoIndisponivel);
            return fx;
        }
    }

    protected HttpClient Admin => Fx.Admin;

    protected static SongDto NovaMusica(string titulo = "Música de teste") => new()
    {
        Title = titulo,
        Artist = "Artista",
        Key = "G",
        Bpm = 72,
        Sections =
        [
            new SectionDto("s1", "Estrofe 1", "verse", "G       D\nLetra da estrofe"),
            new SectionDto("s2", "Refrão", "chorus", "C    G\nLetra do refrão"),
        ],
        Arrangement = ["s1", "s2", "s1", "s2"],
    };
}
