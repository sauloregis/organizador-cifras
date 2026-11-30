using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Design;

namespace CifrasLouvor.Api.Dados;

/// <summary>
/// Usada só pelo "dotnet ef migrations add": gera as migrations sem precisar de banco nem de configuração.
/// Para aplicar no Neon, a API roda as migrations sozinha ao iniciar.
/// </summary>
public class FabricaDesignTime : IDesignTimeDbContextFactory<AppDbContext>
{
    public AppDbContext CreateDbContext(string[] args) =>
        new(new DbContextOptionsBuilder<AppDbContext>()
            .UseNpgsql("Host=localhost;Database=cifras_design")
            .UseSnakeCaseNamingConvention()
            .Options);
}
