# RagApi

A minimal, production-shaped **Retrieval-Augmented Generation (RAG) ingestion backend** built with
**ASP.NET Core (.NET 8)**, **PostgreSQL + pgvector**, and **Google Gemini embeddings**.

It covers everything up to (but **not** including) LLM answer generation:

1. PDF upload
2. PDF storage (on disk, never in the database)
3. PDF text extraction (UglyToad.PdfPig)
4. Text cleaning
5. Type-aware document chunking
6. Embedding generation (Gemini)
7. Vector storage (pgvector)
8. Vector retrieval (cosine distance)
9. Prompt construction for future LLM integration

> The upload endpoint **never** waits for embedding generation. Uploads return `202 Accepted`
> immediately and a `BackgroundService` does the heavy lifting off the request thread.

---

## Architecture

```
            POST /documents/upload (multipart)
                        │
                        ▼
        ┌───────────────────────────────┐
        │   DocumentIngestionService     │
        │  1. validate PDF               │
        │  2. save PDF to disk           │
        │  3. create Document (Pending)  │
        │  4. queue background job       │
        │  5. return documentId          │
        └───────────────┬───────────────┘
                        │ Channel<Guid>
                        ▼
        ┌───────────────────────────────┐
        │   DocumentProcessingWorker     │  (BackgroundService)
        │  load → extract → clean →      │
        │  chunk → embed → save chunks   │
        │  → mark Completed / Failed     │
        └───────────────┬───────────────┘
                        │
                        ▼
        ┌───────────────────────────────┐
        │  PostgreSQL + pgvector         │
        │  documents / document_chunks   │
        │  HNSW index (vector_cosine_ops)│
        └───────────────────────────────┘

            POST /search → embed query → ORDER BY embedding <=> query → topK
            POST /ask    → search → build prompt → Gemini generateContent → answer
```

### Project structure

```
src/RagApi
├── Controllers/        DocumentsController, SearchController, AskController
├── Services/           Ingestion, Gemini embeddings + LLM, vector search, RAG query, prompt builder,
│                       PdfPig extractor, text cleaner, file storage, document processor
├── BackgroundJobs/     IBackgroundTaskQueue, BackgroundTaskQueue (Channel<Guid>), worker
├── Chunking/           strategy interface + Pasco/Handout/OnePager/Manual + factory
├── Data/               RagDbContext, EF configurations, design-time factory
├── Models/             Document, DocumentChunk, status/type constants
├── Contracts/          Requests + Responses
├── Options/            GeminiOptions, StorageOptions
├── Validators/         FluentValidation validators
├── Extensions/         DI registration
└── Migrations/         EF Core migration (+ HNSW index)
```

---

## Tech stack

- ASP.NET Core Web API (controllers)
- Entity Framework Core 8 + `Npgsql.EntityFrameworkCore.PostgreSQL`
- PostgreSQL + `pgvector` (`Pgvector` + `Pgvector.EntityFrameworkCore`)
- Google Gemini embeddings via `IHttpClientFactory` (typed client) + Polly retry
- `BackgroundService` + `Channel<T>` queue
- FluentValidation, `ILogger`, Options pattern

---

## Prerequisites

- [.NET 8 SDK](https://dotnet.microsoft.com/download/dotnet/8.0)
- Docker (for PostgreSQL + pgvector) — or your own Postgres with the `vector` extension
- A **Google Gemini API key** (Generative Language API) — https://aistudio.google.com/app/apikey

---

## 1. Start PostgreSQL + pgvector

```bash
docker compose up -d
```

This launches `pgvector/pgvector:pg16` on `localhost:5433` (host port `5433` is mapped to the
container's `5432` to avoid clashing with any native PostgreSQL already using `5432`) with:

| Setting   | Value         |
|-----------|---------------|
| Database  | `ragdb`       |
| Username  | `raguser`     |
| Password  | `ragpassword` |

The container also runs `db/init/01-create-extension.sql` which executes:

```sql
CREATE EXTENSION IF NOT EXISTS vector;
```

> EF Core migrations also create the extension (`HasPostgresExtension("vector")`), so this is
> belt-and-braces.

---

## 2. Configure the Gemini API key

Set it in `src/RagApi/appsettings.Development.json` **or** (preferred) via environment variable /
user-secrets so it is not committed:

```bash
cd src/RagApi
dotnet user-secrets init
dotnet user-secrets set "Gemini:ApiKey" "YOUR_GEMINI_API_KEY"
```

Key options (`appsettings.json` → `Gemini`):

| Key               | Default                  | Notes                                                  |
|-------------------|--------------------------|--------------------------------------------------------|
| `ApiKey`          | _(required)_             | Gemini API key                                         |
| `BaseUrl`         | generativelanguage host  | API base address                                       |
| `Model`           | `gemini-embedding-001`   | Embedding model; must support `outputDimensionality`   |
| `ChatModel`       | `gemini-2.5-flash`       | Chat model for `POST /ask` (`:generateContent`)        |
| `Dimensions`      | `1536`                   | **Must match** the `vector(1536)` column               |
| `Temperature`     | `0.2`                    | Chat sampling temperature                              |
| `MaxOutputTokens` | `1024`                   | Max tokens per answer                                  |
| `MaxRetries`      | `3`                      | Transient-failure retries (Polly)                      |
| `TimeoutSeconds`  | `100`                    | Per-request timeout                                    |

Storage options (`appsettings.json` → `Storage`):

| Key                | Default      | Notes                                  |
|--------------------|--------------|----------------------------------------|
| `RootPath`         | `uploads`    | Root folder for stored PDFs            |
| `MaxFileSizeBytes` | `52428800`   | Max upload size (50 MB) — also enforced by Kestrel/form limits |

---

## 3. Run the API

Migrations are applied automatically on startup (`Database.MigrateAsync()`), which creates the
tables, the pgvector extension, and the HNSW index.

```bash
cd src/RagApi
dotnet run
```

Swagger UI is available in Development at `/swagger`.

To run/inspect migrations manually:

```bash
# from repo root
dotnet tool restore
dotnet dotnet-ef database update --project src/RagApi
```

---

## Database schema

### `documents`

| Column               | Type          | Notes                                   |
|----------------------|---------------|-----------------------------------------|
| `id`                 | `uuid`        | PK                                      |
| `title`              | `text`        | not null                                |
| `type`               | `text`        | `Pasco` / `Handout` / `OnePager` / `Manual` |
| `original_file_name` | `text`        | not null                                |
| `storage_path`       | `text`        | relative path of the PDF on disk        |
| `uploaded_at`        | `timestamptz` | not null                                |
| `processed_at`       | `timestamptz` | null until processing finishes          |
| `status`             | `text`        | `Pending` / `Processing` / `Completed` / `Failed` |

### `document_chunks`

| Column        | Type           | Notes                                     |
|---------------|----------------|-------------------------------------------|
| `id`          | `uuid`         | PK                                        |
| `document_id` | `uuid`         | **No FK / no navigation / no EF relationship** |
| `chunk_text`  | `text`         | not null                                  |
| `embedding`   | `vector(1536)` | pgvector column                           |

HNSW index (created by the migration):

```sql
CREATE INDEX idx_document_chunks_embedding
ON document_chunks
USING hnsw (embedding vector_cosine_ops);
```

`<=>` is the **cosine distance** operator — the recommended metric for semantic search.

---

## API

### `POST /documents/upload` — `multipart/form-data`

Fields: `title`, `type`, `file`.

Validation: file required, **PDF only**, supported `type` only, configurable max size.

```bash
curl -k -X POST https://localhost:7000/documents/upload \
  -F "title=Newtonian Mechanics" \
  -F "type=Handout" \
  -F "file=@mechanics.pdf;type=application/pdf"
```

Response `202 Accepted`:

```json
{ "documentId": "3f1d...", "status": "Pending" }
```

### `GET /documents/{id}` — status / metadata

```json
{
  "id": "3f1d...",
  "title": "Newtonian Mechanics",
  "type": "Handout",
  "originalFileName": "mechanics.pdf",
  "uploadedAt": "2026-06-05T04:50:00Z",
  "processedAt": null,
  "status": "Processing"
}
```

### `POST /search` — semantic retrieval (chunks only)

```json
{ "query": "What is Newton's First Law?", "topK": 5 }
```

Response:

```json
{
  "chunks": [
    { "documentId": "3f1d...", "chunkText": "Newton's first law states that..." }
  ]
}
```

### `POST /ask` — full RAG (retrieve + Gemini answer)

```json
{ "query": "What is Newton's First Law?", "topK": 5 }
```

Response:

```json
{
  "answer": "Newton's first law states that an object at rest stays at rest unless acted on by an unbalanced force...",
  "sources": [
    { "documentId": "3f1d...", "chunkText": "Newton's first law states that..." }
  ]
}
```

---

## MRA — mobile platform

The backend has been extended into **MRA**, a Ghana-focused mobile revision assistant. Students
sign in with a phone OTP, upload their own PDFs, and ask questions grounded in **only their own
documents**. An Android app (`android/`) consumes these APIs.

### Authentication (phone OTP via Hubtel + JWT)

OTP is sent via [Hubtel](https://api-otp.hubtel.com). Hubtel prepends a short **prefix** to the
SMS (e.g. `AB-1234`); the user types only the 4-digit code, and the backend verifies it together
with the stored `requestId` and `prefix`.

For local development without Hubtel credentials, set `HubtelOtp:UseMock = true` (the default).
In mock mode the backend accepts the fixed code **`1234`** for any number, and `SendOtpResponse.isMock`
is `true` so the app can show a hint.

| Method | Route | Auth | Purpose |
|--------|-------|------|---------|
| POST | `/auth/login/otp/send` | — | Send a login code (fails if the number is not registered) |
| POST | `/auth/login/otp/verify` | — | Verify and receive an `accessToken` + user |
| POST | `/auth/signup/otp/send` | — | Send a signup code (fails if already registered) |
| POST | `/auth/signup/otp/verify` | — | Verify and receive a short-lived `signupToken` |
| POST | `/auth/signup/complete` | signup token | Set username + school, receive `accessToken` |
| POST | `/auth/otp/resend` | — | Resend a code for `{ phone, purpose }` |
| GET | `/auth/me` | access token | Current user profile |
| POST | `/auth/logout` | access token | Stateless logout (client clears the token) |
| GET | `/schools` | — | Ghana universities for the signup dropdown |

Tokens are signed JWTs carrying a `token_type` claim (`access` or `signup`). The default
authorization policy requires an `access` token; `/auth/signup/complete` requires a `signup` token.

### User-scoped documents & chat

All document, search, ask and conversation endpoints now require an access token and operate only
on the calling user's data. PDFs are stored per user at `uploads/documents/{userId}/{documentId}.pdf`,
and vector search is restricted to that user's documents.

| Method | Route | Purpose |
|--------|-------|---------|
| GET | `/documents` | List the current user's documents |
| POST | `/documents/upload` | Upload (owner taken from the JWT) |
| GET | `/documents/{id}` | Document status (owner-scoped) |
| GET | `/conversations` | List the user's chat threads |
| POST | `/conversations` | Create a thread (optional title) |
| GET | `/conversations/{id}` | Thread + all messages |
| POST | `/conversations/{id}/ask` | Run RAG, persist the Q&A pair, return the answer + sources |

`POST /search` and `POST /ask` remain for debugging but are also access-token protected.

### New configuration

```json
"Auth": { "JwtSecret": "<32+ char secret>", "Issuer": "MRA", "Audience": "MRA-Mobile", "AccessTokenMinutes": 10080, "SignupTokenMinutes": 10 },
"HubtelOtp": { "BaseUrl": "https://api-otp.hubtel.com", "ApiKey": "", "SenderId": "MRA", "UseMock": true, "ExpiryMinutes": 5 },
"Cors": { "AllowedOrigins": [ "*" ] }
```

For production, set a strong `Auth:JwtSecret` and the Hubtel `ApiKey`/`SenderId` via user-secrets,
turn off `HubtelOtp:UseMock`, and tighten `Cors:AllowedOrigins`.

### Android app (`android/`)

Kotlin + Jetpack Compose, Clean Architecture (data / domain / presentation), Hilt, Retrofit/OkHttp,
DataStore for the JWT, and Navigation Compose. Screens: Splash, Hero, Login/Signup OTP, profile
completion, Home (documents + upload sheet), Chat list, Chat thread, and Account.

```bash
# Open RagApi/android in Android Studio, or build from the CLI:
cd android
./gradlew assembleDebug
```

The API base URL is read from `android/local.properties` (`MRA_API_BASE_URL`). The default
`http://10.0.2.2:5235/` targets the host machine from the Android emulator; cleartext to
`10.0.2.2`/`localhost` is permitted only for development via the network security config.

### University demo script

1. Start Postgres (`docker compose up -d`) and the API (`cd src/RagApi && dotnet run`).
2. Run the Android app on an emulator (mock OTP is on by default).
3. **Sign up** with any Ghana number, enter code **`1234`**, pick a username and school.
4. On **Home**, tap **Upload**, choose a PDF (e.g. a past-questions paper), pick its type, and upload.
   Watch the status pill move `Queued → Processing → Ready`.
5. Open **Chat**, start a new chat, and ask a question about the uploaded document.
6. Read the grounded answer and expand **Sources** to see the retrieved chunks.
7. Go back to the **Chat** list to show the conversation was saved, and visit **Account** to log out.

---

## How it works

### Upload flow (synchronous, fast)
1. `UploadDocumentRequestValidator` enforces PDF-only + supported type + size.
2. `FileStorageService.SaveAsync` writes the PDF to `uploads/documents/{documentId}.pdf`.
3. A `Document` row is inserted with `Status = Pending`.
4. The `documentId` is pushed onto the `Channel<Guid>` queue.
5. `202 Accepted` is returned. **No extraction/chunking/embedding happens on the request thread.**

### Indexing flow (asynchronous, background)
`DocumentProcessingWorker` dequeues an id and (in its own DI scope) runs `DocumentProcessor`:
1. Load document, set `Status = Processing`.
2. Open the PDF from disk.
3. `PdfPigTextExtractor` extracts text page-by-page with `----- PAGE n -----` markers
   (images, annotations and metadata are ignored).
4. `PdfTextCleaner` normalizes line endings/whitespace, removes repeated headers/footers and
   redundant blank lines while preserving paragraph boundaries.
5. `IDocumentChunkingStrategyFactory` picks a strategy by document type:
   - **Pasco** — detects `Question … A. B. C. D. … Answer` blocks; each Q+A pair → one chunk.
   - **Handout / Manual** — one paragraph per chunk.
   - **OnePager** — one sentence per chunk.
6. Each chunk is embedded via Gemini (`outputDimensionality = 1536`).
7. Chunks (with `Vector` embeddings) are saved.
8. `Status = Completed`, `ProcessedAt = now` (on error: `Status = Failed`, exception logged).

### Search flow
1. The query is embedded with the same Gemini model.
2. `ORDER BY embedding <=> @queryVector LIMIT topK` (cosine distance, HNSW-accelerated).
3. The top-K chunks are returned.

### Ask flow (RAG + LLM)
`RagQueryService` runs: vector search → `PromptBuilder` → `GeminiLlmService` (`:generateContent`).
Configure the chat model via `Gemini:ChatModel` (default `gemini-2.5-flash`).

### Prompt building
`PromptBuilder.BuildPrompt(question, chunks)` produces:

```
You are a helpful assistant.

Context:

<chunk 1>

<chunk 2>

Question:

<user question>

Answer:
```

This prompt is sent to Gemini by `POST /ask`.

---

## Notes & next steps

- `gemini-embedding-001` supports a configurable `outputDimensionality`; this project requests
  `1536` to match the `vector(1536)` column. If you change `Gemini:Dimensions`, update the column
  size + migration accordingly.
- The queue is in-process (`Channel<Guid>`). For multi-instance deployments, swap
  `IBackgroundTaskQueue` for a durable queue (e.g. RabbitMQ / Azure Service Bus) and persist job state.
- LLM answer generation is available via `POST /ask` using `Gemini:ChatModel`.
```
