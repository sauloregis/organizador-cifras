using CifrasLouvor.Api.Dtos;
using CifrasLouvor.Api.Entidades;
using CifrasLouvor.Api.Infra;
using CifrasLouvor.Api.Servicos;
using Npgsql;

namespace CifrasLouvor.Api.Tests;

/// <summary>Testes que não precisam de banco.</summary>
public class UnidadeTests
{
    [Fact]
    public void Converte_a_url_do_Neon_para_o_formato_do_Npgsql()
    {
        var cs = ConexaoBanco.Normalizar(
            "postgresql://neondb_owner:s3nh%40forte@ep-cool-name-123456.sa-east-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require");
        var b = new NpgsqlConnectionStringBuilder(cs);
        Assert.Equal("ep-cool-name-123456.sa-east-1.aws.neon.tech", b.Host);
        Assert.Equal(5432, b.Port);
        Assert.Equal("neondb", b.Database);
        Assert.Equal("neondb_owner", b.Username);
        Assert.Equal("s3nh@forte", b.Password);
        Assert.Equal(SslMode.Require, b.SslMode);
    }

    [Fact]
    public void Mantem_connection_string_no_formato_Npgsql()
    {
        const string cs = "Host=localhost;Database=cifras;Username=postgres;Password=x";
        Assert.Equal(cs, ConexaoBanco.Normalizar(cs));
    }

    [Fact]
    public void Aplicar_limpa_secoes_e_arranjo()
    {
        var c = new Cifra();
        Conversoes.Aplicar(new SongDto
        {
            Title = " Título ",
            Artist = "  ",
            Sections = [new SectionDto("a", "A", "verse", "x"), new SectionDto("a", "Dup", "chorus", "y"), new SectionDto("b", "B", "??", "z")],
            Arrangement = ["zzz"],
        }, c);
        Assert.Equal("Título", c.Titulo);
        Assert.Null(c.Artista);
        Assert.Equal(4, c.Compasso);
        Assert.Equal(["a", "b"], c.Arranjo); // arranjo vazio/inválido vira "todas as partes na ordem"
        var dto = Conversoes.ParaDto(c);
        Assert.Equal(["verse", "other"], dto.Sections.Select(s => s.Type));
    }

    [Fact]
    public void Milissegundos_ida_e_volta()
    {
        var agora = DateTime.UtcNow;
        var ms = Conversoes.Ms(agora);
        Assert.Equal(ms, Conversoes.Ms(Conversoes.DeMs(ms)));
        Assert.True(Math.Abs((Conversoes.DeMs(ms) - agora).TotalMilliseconds) < 1);
    }

    [Fact]
    public void Nomes_de_perfil()
    {
        Assert.Equal(Perfil.Editor, Perfil.IdDe(" editor "));
        Assert.Null(Perfil.IdDe("chefe"));
        Assert.Equal("Administrador", Perfil.NomeDe(Perfil.Administrador));
    }
}
