using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

#pragma warning disable CA1814 // Prefer jagged arrays over multidimensional

namespace RagApi.Migrations
{
    /// <inheritdoc />
    public partial class AddUsersAuthChat : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<Guid>(
                name: "user_id",
                table: "documents",
                type: "uuid",
                nullable: false,
                defaultValue: new Guid("00000000-0000-0000-0000-000000000000"));

            migrationBuilder.CreateTable(
                name: "conversations",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    user_id = table.Column<Guid>(type: "uuid", nullable: false),
                    title = table.Column<string>(type: "text", nullable: false),
                    created_at = table.Column<DateTime>(type: "timestamptz", nullable: false),
                    updated_at = table.Column<DateTime>(type: "timestamptz", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_conversations", x => x.id);
                });

            migrationBuilder.CreateTable(
                name: "messages",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    conversation_id = table.Column<Guid>(type: "uuid", nullable: false),
                    role = table.Column<string>(type: "text", nullable: false),
                    content = table.Column<string>(type: "text", nullable: false),
                    sources_json = table.Column<string>(type: "jsonb", nullable: true),
                    created_at = table.Column<DateTime>(type: "timestamptz", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_messages", x => x.id);
                });

            migrationBuilder.CreateTable(
                name: "otp_sessions",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    phone = table.Column<string>(type: "text", nullable: false),
                    request_id = table.Column<string>(type: "text", nullable: false),
                    prefix = table.Column<string>(type: "text", nullable: false),
                    purpose = table.Column<string>(type: "text", nullable: false),
                    expires_at = table.Column<DateTime>(type: "timestamptz", nullable: false),
                    created_at = table.Column<DateTime>(type: "timestamptz", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_otp_sessions", x => x.id);
                });

            migrationBuilder.CreateTable(
                name: "schools",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    name = table.Column<string>(type: "text", nullable: false),
                    short_name = table.Column<string>(type: "text", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_schools", x => x.id);
                });

            migrationBuilder.CreateTable(
                name: "users",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    phone = table.Column<string>(type: "text", nullable: false),
                    username = table.Column<string>(type: "text", nullable: true),
                    school_id = table.Column<Guid>(type: "uuid", nullable: true),
                    created_at = table.Column<DateTime>(type: "timestamptz", nullable: false),
                    last_login_at = table.Column<DateTime>(type: "timestamptz", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_users", x => x.id);
                });

            migrationBuilder.InsertData(
                table: "schools",
                columns: new[] { "id", "name", "short_name" },
                values: new object[,]
                {
                    { new Guid("0053fcf8-9f7e-6265-3dbe-930c73da59f8"), "Akenten Appiah-Menka University", "AAMUSTED" },
                    { new Guid("046ec149-f27a-cbcd-164e-41985690dace"), "University of Health and Allied Sciences", "UHAS" },
                    { new Guid("11e3a576-b651-aa4e-5f6d-3e1b46901712"), "Ghana Communication Technology University", "GCTU" },
                    { new Guid("2b214950-bf46-a658-3a7d-d0abdc12e340"), "C. K. Tedam University of Technology and Applied Sciences", "CKT-UTAS" },
                    { new Guid("3934d2bf-3710-1b8a-537c-3c8036a5c07e"), "Pentecost University", "PU" },
                    { new Guid("4ce20910-d733-1520-03ba-4f7f1298d21b"), "University of Education, Winneba", "UEW" },
                    { new Guid("5b417d14-601c-ce2a-3005-9f4ac72a8d41"), "University of Mines and Technology", "UMaT" },
                    { new Guid("5f354fd0-fb59-a390-181b-250ad003e496"), "Ashesi University", "Ashesi" },
                    { new Guid("75073fc8-a334-cb73-63a0-a91969fdce54"), "Central University", "CU" },
                    { new Guid("7a889eda-3e2c-2080-effe-b85af6fe0890"), "Kwame Nkrumah University of Science and Technology", "KNUST" },
                    { new Guid("8b0c4d6e-842f-c56f-fdf0-5b097957fa5b"), "Ghana Institute of Management and Public Administration", "GIMPA" },
                    { new Guid("99851682-75a5-bc3b-22bd-e0b2e9d0d738"), "University of Energy and Natural Resources", "UENR" },
                    { new Guid("cb08b21d-f2cf-e673-72b3-acc7a3a37a3e"), "University of Ghana", "UG" },
                    { new Guid("ced165b3-465f-ce4c-104b-1e21ba11b315"), "University of Cape Coast", "UCC" },
                    { new Guid("dc8d56db-d3b8-8130-55f1-9bdbadf655ca"), "University for Development Studies", "UDS" }
                });

            migrationBuilder.CreateIndex(
                name: "idx_documents_user_id",
                table: "documents",
                column: "user_id");

            migrationBuilder.CreateIndex(
                name: "idx_conversations_user_id",
                table: "conversations",
                column: "user_id");

            migrationBuilder.CreateIndex(
                name: "idx_messages_conversation_id",
                table: "messages",
                column: "conversation_id");

            migrationBuilder.CreateIndex(
                name: "idx_otp_sessions_phone_purpose",
                table: "otp_sessions",
                columns: new[] { "phone", "purpose" });

            migrationBuilder.CreateIndex(
                name: "idx_users_phone",
                table: "users",
                column: "phone",
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "conversations");

            migrationBuilder.DropTable(
                name: "messages");

            migrationBuilder.DropTable(
                name: "otp_sessions");

            migrationBuilder.DropTable(
                name: "schools");

            migrationBuilder.DropTable(
                name: "users");

            migrationBuilder.DropIndex(
                name: "idx_documents_user_id",
                table: "documents");

            migrationBuilder.DropColumn(
                name: "user_id",
                table: "documents");
        }
    }
}
