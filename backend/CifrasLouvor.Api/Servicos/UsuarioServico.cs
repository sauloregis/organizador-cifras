using CifrasLouvor.Api.Dados;
using CifrasLouvor.Api.Dtos;
using CifrasLouvor.Api.Entidades;
using CifrasLouvor.Api.Seguranca;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace CifrasLouvor.Api.Servicos;

public class UsuarioServico(AppDbContext db, IPasswordHasher<Usuario> hasher, TokenServico tokens)
{
    private const string MsgLoginInvalido = "E-mail ou senha incorretos.";

    public async Task<LoginResponse> Login(LoginRequest req)
    {
        var email = Conversoes.NormalizarEmail(req.Email);
        var u = await db.Usuarios.FirstOrDefaultAsync(x => x.Email == email);
        if (u is null)
        {
            // Gasta o mesmo tempo de quando o e-mail existe, para não revelar quem tem conta.
            hasher.HashPassword(new Usuario(), req.Password);
            throw new RegraException(MsgLoginInvalido);
        }
        var resultado = hasher.VerifyHashedPassword(u, u.SenhaHash, req.Password);
        if (resultado == PasswordVerificationResult.Failed) throw new RegraException(MsgLoginInvalido);
        if (!u.Ativo) throw new RegraException("Seu acesso está desativado. Fale com o administrador.");
        if (resultado == PasswordVerificationResult.SuccessRehashNeeded)
        {
            u.SenhaHash = hasher.HashPassword(u, req.Password);
            await db.SaveChangesAsync();
        }
        return new LoginResponse(tokens.Gerar(u), Conversoes.ParaDto(u));
    }

    public async Task<UserDto> Obter(Guid id) => Conversoes.ParaDto(await Carregar(id));

    public async Task<LoginResponse> Renovar(Guid id)
    {
        var u = await Carregar(id);
        return new LoginResponse(tokens.Gerar(u), Conversoes.ParaDto(u));
    }

    /// <summary>Troca a própria senha. Desconecta os outros aparelhos e devolve um login novo.</summary>
    public async Task<LoginResponse> TrocarSenha(Guid id, ChangePasswordRequest req)
    {
        var u = await Carregar(id);
        if (hasher.VerifyHashedPassword(u, u.SenhaHash, req.CurrentPassword) == PasswordVerificationResult.Failed)
            throw new RegraException("A senha atual não confere.");
        if (req.CurrentPassword == req.NewPassword) throw new RegraException("A nova senha deve ser diferente da atual.");
        u.SenhaHash = hasher.HashPassword(u, req.NewPassword);
        u.TrocarSenha = false;
        u.VersaoToken++;
        u.AtualizadoEm = DateTime.UtcNow;
        await db.SaveChangesAsync();
        return new LoginResponse(tokens.Gerar(u), Conversoes.ParaDto(u));
    }

    // ---- administração

    public async Task<List<UserDto>> Listar() =>
        (await db.Usuarios.AsNoTracking().OrderBy(u => u.Nome).ToListAsync()).Select(Conversoes.ParaDto).ToList();

    public async Task<UserDto> Criar(CreateUserRequest req)
    {
        var email = Conversoes.NormalizarEmail(req.Email);
        if (await db.Usuarios.AnyAsync(u => u.Email == email)) throw new RegraException("Já existe alguém com esse e-mail.");
        var agora = DateTime.UtcNow;
        var u = new Usuario
        {
            Id = Guid.NewGuid(),
            Nome = req.Name.Trim(),
            Email = email,
            PerfilId = PerfilValido(req.Role),
            Ativo = true,
            TrocarSenha = true,
            CriadoEm = agora,
            AtualizadoEm = agora,
        };
        u.SenhaHash = hasher.HashPassword(u, req.TemporaryPassword);
        db.Usuarios.Add(u);
        await db.SaveChangesAsync();
        return Conversoes.ParaDto(u);
    }

    public async Task<UserDto> Atualizar(Guid id, UpdateUserRequest req, Guid quemAltera)
    {
        var u = await Carregar(id);
        var perfil = PerfilValido(req.Role);
        var deixaDeSerAdmin = u.PerfilId == Perfil.Administrador && u.Ativo && (perfil != Perfil.Administrador || !req.Active);
        if (deixaDeSerAdmin)
        {
            if (id == quemAltera) throw new RegraException("Você não pode tirar o seu próprio acesso de administrador.");
            var outrosAdmins = await db.Usuarios.CountAsync(x => x.Id != id && x.Ativo && x.PerfilId == Perfil.Administrador);
            if (outrosAdmins == 0) throw new RegraException("Precisa existir pelo menos um administrador ativo.");
        }
        if (u.Ativo && !req.Active) u.VersaoToken++; // desconecta na hora
        u.Nome = req.Name.Trim();
        u.PerfilId = perfil;
        u.Ativo = req.Active;
        u.AtualizadoEm = DateTime.UtcNow;
        await db.SaveChangesAsync();
        return Conversoes.ParaDto(u);
    }

    /// <summary>Define uma senha provisória (a pessoa esqueceu a dela).</summary>
    public async Task<UserDto> RedefinirSenha(Guid id, ResetPasswordRequest req)
    {
        var u = await Carregar(id);
        u.SenhaHash = hasher.HashPassword(u, req.TemporaryPassword);
        u.TrocarSenha = true;
        u.VersaoToken++;
        u.AtualizadoEm = DateTime.UtcNow;
        await db.SaveChangesAsync();
        return Conversoes.ParaDto(u);
    }

    /// <summary>No primeiro start (banco vazio), cria o administrador definido na configuração.</summary>
    public async Task CriarAdministradorInicial(string? nome, string? email, string? senha, ILogger logger)
    {
        if (await db.Usuarios.AnyAsync()) return;
        if (string.IsNullOrWhiteSpace(email) || string.IsNullOrWhiteSpace(senha) || senha.Length < 6)
        {
            logger.LogWarning("Nenhum usuário cadastrado. Defina Admin__Email e Admin__Senha para criar o primeiro administrador.");
            return;
        }
        await Criar(new CreateUserRequest(string.IsNullOrWhiteSpace(nome) ? "Administrador" : nome, email, "Administrador", senha));
        logger.LogInformation("Administrador inicial criado: {Email}", Conversoes.NormalizarEmail(email));
    }

    private static short PerfilValido(string role) =>
        Perfil.IdDe(role) ?? throw new RegraException("Perfil inválido. Use Administrador, Editor ou Leitor.");

    private async Task<Usuario> Carregar(Guid id) =>
        await db.Usuarios.FirstOrDefaultAsync(u => u.Id == id) ?? throw new NaoEncontradoException("Pessoa não encontrada.");
}
