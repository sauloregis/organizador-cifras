using System;
using System.Collections.Generic;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

#pragma warning disable CA1814 // Prefer jagged arrays over multidimensional

namespace CifrasLouvor.Api.Dados.Migrations
{
    /// <inheritdoc />
    public partial class Inicial : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "perfil",
                columns: table => new
                {
                    id = table.Column<short>(type: "smallint", nullable: false),
                    nome = table.Column<string>(type: "character varying(30)", maxLength: 30, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_perfil", x => x.id);
                });

            migrationBuilder.CreateTable(
                name: "usuario",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    nome = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: false),
                    email = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                    senha_hash = table.Column<string>(type: "text", nullable: false),
                    perfil_id = table.Column<short>(type: "smallint", nullable: false),
                    ativo = table.Column<bool>(type: "boolean", nullable: false),
                    trocar_senha = table.Column<bool>(type: "boolean", nullable: false),
                    versao_token = table.Column<int>(type: "integer", nullable: false),
                    criado_em = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    atualizado_em = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_usuario", x => x.id);
                    table.ForeignKey(
                        name: "fk_usuario_perfil_perfil_id",
                        column: x => x.perfil_id,
                        principalTable: "perfil",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "cifra",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    titulo = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                    artista = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: true),
                    tom = table.Column<string>(type: "character varying(10)", maxLength: 10, nullable: false),
                    bpm = table.Column<int>(type: "integer", nullable: true),
                    compasso = table.Column<short>(type: "smallint", nullable: false),
                    observacoes = table.Column<string>(type: "text", nullable: true),
                    secoes = table.Column<string>(type: "jsonb", nullable: false),
                    arranjo = table.Column<List<string>>(type: "text[]", nullable: false),
                    versao = table.Column<int>(type: "integer", nullable: false),
                    criado_em = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    atualizado_em = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    excluido_em = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    criado_por_id = table.Column<Guid>(type: "uuid", nullable: true),
                    atualizado_por_id = table.Column<Guid>(type: "uuid", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_cifra", x => x.id);
                    table.ForeignKey(
                        name: "fk_cifra_usuario_atualizado_por_id",
                        column: x => x.atualizado_por_id,
                        principalTable: "usuario",
                        principalColumn: "id",
                        onDelete: ReferentialAction.SetNull);
                    table.ForeignKey(
                        name: "fk_cifra_usuario_criado_por_id",
                        column: x => x.criado_por_id,
                        principalTable: "usuario",
                        principalColumn: "id",
                        onDelete: ReferentialAction.SetNull);
                });

            migrationBuilder.CreateTable(
                name: "repertorio",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    nome = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                    data = table.Column<DateOnly>(type: "date", nullable: false),
                    observacoes = table.Column<string>(type: "text", nullable: true),
                    versao = table.Column<int>(type: "integer", nullable: false),
                    criado_em = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    atualizado_em = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    excluido_em = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    criado_por_id = table.Column<Guid>(type: "uuid", nullable: true),
                    atualizado_por_id = table.Column<Guid>(type: "uuid", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_repertorio", x => x.id);
                    table.ForeignKey(
                        name: "fk_repertorio_usuario_atualizado_por_id",
                        column: x => x.atualizado_por_id,
                        principalTable: "usuario",
                        principalColumn: "id",
                        onDelete: ReferentialAction.SetNull);
                    table.ForeignKey(
                        name: "fk_repertorio_usuario_criado_por_id",
                        column: x => x.criado_por_id,
                        principalTable: "usuario",
                        principalColumn: "id",
                        onDelete: ReferentialAction.SetNull);
                });

            migrationBuilder.CreateTable(
                name: "repertorio_cifra",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    repertorio_id = table.Column<Guid>(type: "uuid", nullable: false),
                    cifra_id = table.Column<Guid>(type: "uuid", nullable: false),
                    ordem = table.Column<int>(type: "integer", nullable: false),
                    tom = table.Column<string>(type: "character varying(10)", maxLength: 10, nullable: true),
                    arranjo = table.Column<List<string>>(type: "text[]", nullable: true),
                    observacao = table.Column<string>(type: "text", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_repertorio_cifra", x => x.id);
                    table.ForeignKey(
                        name: "fk_repertorio_cifra_cifra_cifra_id",
                        column: x => x.cifra_id,
                        principalTable: "cifra",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "fk_repertorio_cifra_repertorio_repertorio_id",
                        column: x => x.repertorio_id,
                        principalTable: "repertorio",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.InsertData(
                table: "perfil",
                columns: new[] { "id", "nome" },
                values: new object[,]
                {
                    { (short)1, "Administrador" },
                    { (short)2, "Editor" },
                    { (short)3, "Leitor" }
                });

            migrationBuilder.CreateIndex(
                name: "ix_cifra_atualizado_em",
                table: "cifra",
                column: "atualizado_em");

            migrationBuilder.CreateIndex(
                name: "ix_cifra_atualizado_por_id",
                table: "cifra",
                column: "atualizado_por_id");

            migrationBuilder.CreateIndex(
                name: "ix_cifra_criado_por_id",
                table: "cifra",
                column: "criado_por_id");

            migrationBuilder.CreateIndex(
                name: "ix_perfil_nome",
                table: "perfil",
                column: "nome",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_repertorio_atualizado_em",
                table: "repertorio",
                column: "atualizado_em");

            migrationBuilder.CreateIndex(
                name: "ix_repertorio_atualizado_por_id",
                table: "repertorio",
                column: "atualizado_por_id");

            migrationBuilder.CreateIndex(
                name: "ix_repertorio_criado_por_id",
                table: "repertorio",
                column: "criado_por_id");

            migrationBuilder.CreateIndex(
                name: "ix_repertorio_cifra_cifra_id",
                table: "repertorio_cifra",
                column: "cifra_id");

            migrationBuilder.CreateIndex(
                name: "ix_repertorio_cifra_repertorio_id_ordem",
                table: "repertorio_cifra",
                columns: new[] { "repertorio_id", "ordem" });

            migrationBuilder.CreateIndex(
                name: "ix_usuario_email",
                table: "usuario",
                column: "email",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_usuario_perfil_id",
                table: "usuario",
                column: "perfil_id");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "repertorio_cifra");

            migrationBuilder.DropTable(
                name: "cifra");

            migrationBuilder.DropTable(
                name: "repertorio");

            migrationBuilder.DropTable(
                name: "usuario");

            migrationBuilder.DropTable(
                name: "perfil");
        }
    }
}
