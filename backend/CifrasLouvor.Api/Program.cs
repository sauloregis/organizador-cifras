using System.Security.Claims;
using System.Threading.RateLimiting;
using CifrasLouvor.Api.Dados;
using CifrasLouvor.Api.Entidades;
using CifrasLouvor.Api.Infra;
using CifrasLouvor.Api.Seguranca;
using CifrasLouvor.Api.Servicos;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.HttpOverrides;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.Tokens;

var builder = WebApplication.CreateBuilder(args);

// O Render informa a porta pela variável PORT.
if (Environment.GetEnvironmentVariable("PORT") is { Length: > 0 } porta)
    builder.WebHost.UseUrls($"http://0.0.0.0:{porta}");

// ---- banco (Postgres no Neon)
builder.Services.AddDbContext<AppDbContext>((sp, o) =>
{
    var cfg = sp.GetRequiredService<IConfiguration>();
    // Banco:EmMemoria=true → banco temporário na memória, para testar sem Postgres (some ao parar a API).
    if (cfg.GetValue<bool>("Banco:EmMemoria"))
    {
        o.UseInMemoryDatabase("cifras-louvor").UseSnakeCaseNamingConvention();
        return;
    }
    var conexao = cfg.GetConnectionString("Padrao") ?? cfg["DATABASE_URL"]
        ?? throw new InvalidOperationException("Configure ConnectionStrings:Padrao (ou DATABASE_URL) com a conexão do Neon.");
    o.UseNpgsql(ConexaoBanco.Normalizar(conexao), npg => npg.EnableRetryOnFailure(3)).UseSnakeCaseNamingConvention();
});

// ---- serviços (regras de negócio)
builder.Services.AddScoped<CifraServico>();
builder.Services.AddScoped<RepertorioServico>();
builder.Services.AddScoped<SyncServico>();
builder.Services.AddScoped<ImportacaoServico>();
builder.Services.AddScoped<UsuarioServico>();
builder.Services.AddScoped<TokenServico>();
builder.Services.AddScoped<IPasswordHasher<Usuario>, PasswordHasher<Usuario>>();

// ---- autenticação (JWT) e perfis
builder.Services.AddOptions<JwtOpcoes>().BindConfiguration("Jwt");
builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme).AddJwtBearer();
builder.Services.AddOptions<JwtBearerOptions>(JwtBearerDefaults.AuthenticationScheme)
    .Configure<IOptions<JwtOpcoes>>((o, opcoes) =>
    {
        var jwt = opcoes.Value;
        o.MapInboundClaims = false;
        o.TokenValidationParameters = new TokenValidationParameters
        {
            ValidIssuer = jwt.Emissor,
            ValidAudience = jwt.Audiencia,
            IssuerSigningKey = TokenServico.Chave(jwt),
            NameClaimType = "name",
            RoleClaimType = ClaimTypes.Role,
            ClockSkew = TimeSpan.FromMinutes(2),
        };
        o.Events = new JwtBearerEvents
        {
            // A cada requisição confere no banco se a pessoa continua ativa e qual o perfil atual:
            // trocar o perfil ou desativar alguém vale na hora, sem esperar o token vencer.
            OnTokenValidated = async ctx =>
            {
                var db = ctx.HttpContext.RequestServices.GetRequiredService<AppDbContext>();
                var id = Guid.TryParse(ctx.Principal?.FindFirstValue("sub"), out var g) ? g : Guid.Empty;
                var u = await db.Usuarios.AsNoTracking()
                    .Where(x => x.Id == id)
                    .Select(x => new { x.Ativo, x.VersaoToken, x.PerfilId })
                    .FirstOrDefaultAsync();
                if (u is null || !u.Ativo || ctx.Principal?.FindFirstValue(ClaimsApp.VersaoToken) != u.VersaoToken.ToString())
                {
                    ctx.Fail("Sessão encerrada.");
                    return;
                }
                ctx.Principal!.AddIdentity(new ClaimsIdentity([new Claim(ClaimTypes.Role, Perfil.NomeDe(u.PerfilId))]));
            },
        };
    });
builder.Services.AddAuthorizationBuilder()
    // Tudo exige login, a não ser o que estiver marcado com [AllowAnonymous].
    .SetFallbackPolicy(new AuthorizationPolicyBuilder().RequireAuthenticatedUser().Build())
    .AddPolicy(Politicas.Editar, p => p.RequireRole(nameof(Perfil.Administrador), nameof(Perfil.Editor)))
    .AddPolicy(Politicas.Administrar, p => p.RequireRole(nameof(Perfil.Administrador)));

// ---- proteção contra tentativas de senha em massa
builder.Services.AddRateLimiter(o =>
{
    o.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
    o.AddPolicy("login", ctx => RateLimitPartition.GetFixedWindowLimiter(
        ctx.Connection.RemoteIpAddress?.ToString() ?? "?",
        _ => new FixedWindowRateLimiterOptions
        {
            PermitLimit = ctx.RequestServices.GetRequiredService<IConfiguration>().GetValue("Seguranca:LoginsPorMinuto", 10),
            Window = TimeSpan.FromMinutes(1),
        }));
});

// ---- o app (Vercel) está em outro domínio
// Cors__Origens = "https://seu-app.vercel.app" (várias separadas por vírgula)
builder.Services.AddCors();
builder.Services.AddOptions<Microsoft.AspNetCore.Cors.Infrastructure.CorsOptions>()
    .Configure<IConfiguration>((o, cfg) =>
    {
        var origens = cfg.GetSection("Cors:Origens").Get<string[]>() is { Length: > 0 } lista
            ? lista
            : cfg["Cors:Origens"]?.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries) ?? [];
        o.AddDefaultPolicy(p => p.WithOrigins(origens).AllowAnyHeader().AllowAnyMethod()
            .SetPreflightMaxAge(TimeSpan.FromHours(1)));
    });

// O Render fica na frente da API (proxy): usa o IP real de quem acessa.
builder.Services.Configure<ForwardedHeadersOptions>(o =>
{
    o.ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto;
    o.KnownIPNetworks.Clear();
    o.KnownProxies.Clear();
});

builder.Services.AddExceptionHandler<TratadorErros>();
builder.Services.AddProblemDetails();
builder.Services.AddControllers();
builder.Services.AddOpenApi();

var app = builder.Build();

// ---- cria/atualiza as tabelas e o primeiro administrador
var config = app.Configuration;
if (config.GetValue("Banco:MigrarAoIniciar", true))
{
    using var scope = app.Services.CreateScope();
    var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
    if (db.Database.IsRelational()) await db.Database.MigrateAsync();
    else await db.Database.EnsureCreatedAsync();
    await scope.ServiceProvider.GetRequiredService<UsuarioServico>().CriarAdministradorInicial(
        config["Admin:Nome"], config["Admin:Email"], config["Admin:Senha"], app.Logger);
}

app.UseForwardedHeaders();
app.UseExceptionHandler();
if (app.Environment.IsDevelopment()) app.MapOpenApi().AllowAnonymous();

app.UseCors();
app.UseRateLimiter();
app.UseAuthentication();
app.UseAuthorization();

app.MapGet("/api/saude", () => Results.Ok(new { status = "ok" })).AllowAnonymous();
app.MapControllers();

app.Run();

/// <summary>Visível para os testes de integração (WebApplicationFactory).</summary>
public partial class Program;
