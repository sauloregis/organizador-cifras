using CifrasLouvor.Api.Entidades;
using Microsoft.EntityFrameworkCore;

namespace CifrasLouvor.Api.Dados;

public class AppDbContext(DbContextOptions<AppDbContext> options) : DbContext(options)
{
    public DbSet<Perfil> Perfis => Set<Perfil>();
    public DbSet<Usuario> Usuarios => Set<Usuario>();
    public DbSet<Cifra> Cifras => Set<Cifra>();
    public DbSet<Repertorio> Repertorios => Set<Repertorio>();
    public DbSet<RepertorioCifra> RepertorioCifras => Set<RepertorioCifra>();

    protected override void OnModelCreating(ModelBuilder b)
    {
        b.Entity<Perfil>(e =>
        {
            e.ToTable("perfil");
            e.Property(p => p.Id).ValueGeneratedNever();
            e.Property(p => p.Nome).HasMaxLength(30);
            e.HasIndex(p => p.Nome).IsUnique();
            e.HasData(
                new Perfil { Id = Perfil.Administrador, Nome = "Administrador" },
                new Perfil { Id = Perfil.Editor, Nome = "Editor" },
                new Perfil { Id = Perfil.Leitor, Nome = "Leitor" });
        });

        b.Entity<Usuario>(e =>
        {
            e.ToTable("usuario");
            e.Property(u => u.Nome).HasMaxLength(120);
            e.Property(u => u.Email).HasMaxLength(200);
            e.HasIndex(u => u.Email).IsUnique();
            e.HasOne(u => u.Perfil).WithMany().HasForeignKey(u => u.PerfilId).OnDelete(DeleteBehavior.Restrict);
        });

        b.Entity<Cifra>(e =>
        {
            e.ToTable("cifra");
            e.Property(c => c.Titulo).HasMaxLength(200);
            e.Property(c => c.Artista).HasMaxLength(200);
            e.Property(c => c.Tom).HasMaxLength(10);
            e.Property(c => c.Secoes).HasColumnType("jsonb");
            e.Property(c => c.Versao).IsConcurrencyToken();
            e.HasIndex(c => c.AtualizadoEm);
            e.HasOne(c => c.CriadoPor).WithMany().HasForeignKey(c => c.CriadoPorId).OnDelete(DeleteBehavior.SetNull);
            e.HasOne(c => c.AtualizadoPor).WithMany().HasForeignKey(c => c.AtualizadoPorId).OnDelete(DeleteBehavior.SetNull);
        });

        b.Entity<Repertorio>(e =>
        {
            e.ToTable("repertorio");
            e.Property(r => r.Nome).HasMaxLength(200);
            e.Property(r => r.Versao).IsConcurrencyToken();
            e.HasIndex(r => r.AtualizadoEm);
            e.HasMany(r => r.Itens).WithOne(i => i.Repertorio).HasForeignKey(i => i.RepertorioId).OnDelete(DeleteBehavior.Cascade);
            e.HasOne(r => r.CriadoPor).WithMany().HasForeignKey(r => r.CriadoPorId).OnDelete(DeleteBehavior.SetNull);
            e.HasOne(r => r.AtualizadoPor).WithMany().HasForeignKey(r => r.AtualizadoPorId).OnDelete(DeleteBehavior.SetNull);
        });

        b.Entity<RepertorioCifra>(e =>
        {
            e.ToTable("repertorio_cifra");
            e.Property(i => i.Tom).HasMaxLength(10);
            e.Property(i => i.Id).ValueGeneratedNever();
            e.HasOne(i => i.Cifra).WithMany().HasForeignKey(i => i.CifraId).OnDelete(DeleteBehavior.Restrict);
            e.HasIndex(i => new { i.RepertorioId, i.Ordem });
        });
    }
}
