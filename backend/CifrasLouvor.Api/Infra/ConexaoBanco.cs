using System.Text.RegularExpressions;
using Npgsql;

namespace CifrasLouvor.Api.Infra;

public static partial class ConexaoBanco
{
    private const string Dica =
        "Configure ConnectionStrings__Padrao só com a URL do Neon, começando em postgresql:// (sem \"psql\" e sem aspas).";

    /// <summary>
    /// Aceita tanto o formato do Npgsql ("Host=...;Database=...") quanto a URL que o Neon mostra
    /// ("postgresql://usuario:senha@host/banco?sslmode=require"), inclusive colada com o comando
    /// "psql '...'" ou entre aspas.
    /// </summary>
    public static string Normalizar(string valor)
    {
        valor = valor.Trim();
        var url = UrlPostgres().Match(valor);
        if (!url.Success)
        {
            // formato .NET do Neon ("Host=...; Password=...;"), às vezes copiado com aspas, ";" ou quebras de linha
            valor = valor.Replace("\r", "").Replace("\n", "").Trim('"', '\'', ' ', ';', '\t');
            try
            {
                return new NpgsqlConnectionStringBuilder(valor).ConnectionString;
            }
            catch (ArgumentException)
            {
                // a mensagem não repete o valor, para a senha não aparecer nos logs
                throw new InvalidOperationException("Conexão com o banco em formato inválido. " + Dica);
            }
        }

        Uri uri;
        try
        {
            uri = new Uri(url.Value);
        }
        catch (UriFormatException)
        {
            throw new InvalidOperationException("URL do banco inválida. " + Dica);
        }
        var credenciais = uri.UserInfo.Split(':', 2);
        var csb = new NpgsqlConnectionStringBuilder
        {
            Host = uri.Host,
            Port = uri.IsDefaultPort || uri.Port <= 0 ? 5432 : uri.Port,
            Database = Uri.UnescapeDataString(uri.AbsolutePath.TrimStart('/')),
            Username = Uri.UnescapeDataString(credenciais[0]),
            Password = credenciais.Length > 1 ? Uri.UnescapeDataString(credenciais[1]) : null,
            SslMode = SslMode.Require,
        };
        foreach (var par in uri.Query.TrimStart('?').Split('&', StringSplitOptions.RemoveEmptyEntries))
        {
            var kv = par.Split('=', 2);
            var chave = Uri.UnescapeDataString(kv[0]).ToLowerInvariant();
            var v = kv.Length > 1 ? Uri.UnescapeDataString(kv[1]) : "";
            if (chave == "sslmode" && Enum.TryParse<SslMode>(v.Replace("-", ""), true, out var modo)) csb.SslMode = modo;
            // channel_binding e outros parâmetros da URL do Neon são ignorados (o Npgsql negocia sozinho).
        }
        return csb.ConnectionString;
    }

    /// <summary>A URL postgres(ql)://... em qualquer lugar do texto, até um espaço ou aspas.</summary>
    [GeneratedRegex(@"postgres(?:ql)?://[^\s'""]+", RegexOptions.IgnoreCase)]
    private static partial Regex UrlPostgres();
}
