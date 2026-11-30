using Npgsql;

namespace CifrasLouvor.Api.Infra;

public static class ConexaoBanco
{
    /// <summary>
    /// Aceita tanto o formato do Npgsql ("Host=...;Database=...") quanto a URL que o Neon mostra
    /// ("postgresql://usuario:senha@host/banco?sslmode=require").
    /// </summary>
    public static string Normalizar(string valor)
    {
        valor = valor.Trim();
        if (!valor.StartsWith("postgres://") && !valor.StartsWith("postgresql://")) return valor;

        var uri = new Uri(valor);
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
}
