using System.ComponentModel.DataAnnotations;

namespace CifrasLouvor.Api.Dtos;

// O formato dos dados segue o que o app (React) já usa, para evitar conversões no celular.
// Datas de criação/alteração vão como milissegundos desde 1970 (igual a Date.now() no JavaScript).

public record SectionDto(
    [Required, MaxLength(60)] string Id,
    [Required, MaxLength(80)] string Label,
    [Required, MaxLength(20)] string Type,
    [MaxLength(20_000)] string Content);

public class SongDto
{
    public Guid? Id { get; set; }
    [Required, MaxLength(200)] public string Title { get; set; } = "";
    [MaxLength(200)] public string? Artist { get; set; }
    [MaxLength(10)] public string Key { get; set; } = "";
    [Range(20, 300)] public int? Bpm { get; set; }
    [Range(2, 12)] public int? BeatsPerBar { get; set; }
    [MaxLength(2000)] public string? Notes { get; set; }
    [MaxLength(60)] public List<SectionDto> Sections { get; set; } = [];
    [MaxLength(200)] public List<string> Arrangement { get; set; } = [];
    public long CreatedAt { get; set; }
    public long UpdatedAt { get; set; }
    /// <summary>Versão que o aparelho tinha ao começar a editar (controle de edição simultânea).</summary>
    public int Version { get; set; }
    public bool Deleted { get; set; }
    public string? UpdatedBy { get; set; }
}

public class SetlistItemDto
{
    public string? Id { get; set; }
    [Required] public Guid SongId { get; set; }
    [MaxLength(10)] public string? Key { get; set; }
    [MaxLength(200)] public List<string>? Arrangement { get; set; }
    [MaxLength(500)] public string? Notes { get; set; }
}

public class SetlistDto
{
    public Guid? Id { get; set; }
    [Required, MaxLength(200)] public string Name { get; set; } = "";
    /// <summary>AAAA-MM-DD</summary>
    [Required, RegularExpression(@"^\d{4}-\d{2}-\d{2}$")] public string Date { get; set; } = "";
    [MaxLength(2000)] public string? Notes { get; set; }
    [MaxLength(100)] public List<SetlistItemDto> Items { get; set; } = [];
    public long CreatedAt { get; set; }
    public long UpdatedAt { get; set; }
    public int Version { get; set; }
    public bool Deleted { get; set; }
    public string? UpdatedBy { get; set; }
}

public record SyncResponse(long Now, List<SongDto> Songs, List<SetlistDto> Setlists);

/// <summary>Envio dos dados que estavam só no celular (formato do backup do app).</summary>
public class ImportRequest
{
    [MaxLength(2000)] public List<LegacySongDto> Songs { get; set; } = [];
    [MaxLength(500)] public List<LegacySetlistDto> Setlists { get; set; } = [];
}

public class LegacySongDto : SongDto
{
    /// <summary>Id antigo (gerado no celular), usado só para ligar os repertórios às músicas.</summary>
    public new string? Id { get; set; }
}

public class LegacySetlistDto
{
    public string? Id { get; set; }
    [Required, MaxLength(200)] public string Name { get; set; } = "";
    public string Date { get; set; } = "";
    public string? Notes { get; set; }
    public List<LegacySetlistItemDto> Items { get; set; } = [];
}

public class LegacySetlistItemDto
{
    public string? SongId { get; set; }
    public string? Key { get; set; }
    public List<string>? Arrangement { get; set; }
    public string? Notes { get; set; }
}

public record ImportResponse(int Songs, int Setlists);

// ---- usuários e login

public record LoginRequest([Required, EmailAddress] string Email, [Required] string Password);

public record UserDto(Guid Id, string Name, string Email, string Role, bool Active, bool MustChangePassword);

public record LoginResponse(string Token, UserDto User);

public record ChangePasswordRequest([Required] string CurrentPassword, [Required, MinLength(6), MaxLength(100)] string NewPassword);

public record CreateUserRequest(
    [Required, MaxLength(120)] string Name,
    [Required, EmailAddress, MaxLength(200)] string Email,
    [Required] string Role,
    [Required, MinLength(6), MaxLength(100)] string TemporaryPassword);

public record UpdateUserRequest([Required, MaxLength(120)] string Name, [Required] string Role, bool Active);

public record ResetPasswordRequest([Required, MinLength(6), MaxLength(100)] string TemporaryPassword);
