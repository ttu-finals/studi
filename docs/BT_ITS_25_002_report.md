# MRA: A Retrieval-Augmented Mobile Revision Assistant for Ghanaian Tertiary Students

**Final Project Report**

---

TAKORADI TECHNICAL UNIVERSITY

FACULTY OF APPLIED ARTS AND TECHNOLOGY

DEPARTMENT OF COMPUTER SCIENCE

---

**Course Code and Title:** BIT 333 — Mini Project IV
**Programme:** BTech Information Technology (Top-up), Software Engineering Option
**Academic Year:** 2025/2026, Second Semester
**Course Weight:** 3 Credit Hours

**Project Title:** MRA — A Retrieval-Augmented Mobile Revision Assistant for Ghanaian Tertiary Students

**Submitted by:**
Charles Manu
BT/ITS/25/002

**Supervisor:** Augustine D. Yeboah, Department of Computer Science, Takoradi Technical University

**Date of Submission:** 16th August, 2026.

---

## Declaration

I hereby declare that this project report titled *"MRA — A Retrieval-Augmented Mobile Revision Assistant for Ghanaian Tertiary Students"* is the result of my own original work carried out under the supervision of Mr. Augustine D. Yeboah, and that it has not been submitted, either in whole or in part, for any other degree or qualification in this or any other institution. All sources of information consulted have been duly acknowledged in the references. All source code presented in this report and in the accompanying repository was written by me, except where third-party libraries and services are explicitly credited.

Student's Signature: ............................................  Date: ......................

Charles Manu, BT/ITS/25/002

**Supervisor's Certification**

I certify that this project was carried out under my supervision in accordance with the requirements of BIT 333 — Mini Project IV.

Supervisor's Signature: ............................................  Date: ......................

Augustine D. Yeboah

---

## Abstract

Tertiary students in Ghana revise largely from unstructured PDF material: lecture handouts, past questions ("PASCO"), laboratory manuals and one-page summaries collected across a semester and shared informally through messaging apps. Searching this material is manual and slow, and general-purpose chatbots answer from the open internet rather than from the specific document a lecturer set, which makes their answers unreliable for examination preparation.

This project designs and implements **MRA (Mobile Revision Assistant)**, a mobile platform that lets a student upload their own PDFs and then ask natural-language questions that are answered **only from those uploaded documents**. The system is built on the Retrieval-Augmented Generation (RAG) pattern: uploaded PDFs are parsed, cleaned, split into semantically meaningful chunks, converted into 1536-dimensional embedding vectors using Google's `gemini-embedding-001` model, and stored in PostgreSQL using the `pgvector` extension with an HNSW cosine-distance index. At question time, the query is embedded with the same model, the nearest chunks belonging to that student are retrieved, and those chunks are supplied as grounding context to the `gemini-2.5-flash` language model, which produces an answer that is returned to the student together with the source chunks used.

The solution consists of two deliverables: a backend REST API built with ASP.NET Core 8, Entity Framework Core 8 and PostgreSQL; and an Android client built with Kotlin, Jetpack Compose, Hilt and Retrofit following Clean Architecture. Authentication uses phone-number one-time passwords delivered through Hubtel, exchanged for signed JSON Web Tokens, with a mock provider for offline demonstration. A key architectural decision is that document ingestion is asynchronous: uploads return HTTP 202 Accepted immediately, and a hosted `BackgroundService` performs extraction, chunking and embedding off the request thread, keeping the mobile experience responsive over unreliable mobile networks.

The system was developed using an Agile, milestone-driven process aligned to the supervision schedule of BIT 333. Functional verification was performed through Swagger-driven API testing, end-to-end testing on an Android emulator against a locally hosted backend, and a scripted user-acceptance walkthrough. The completed system demonstrates that a grounded, per-student question-answering assistant can be built with commodity cloud embeddings and an open-source vector database, and identifies clear extension paths including optical character recognition for scanned PASCO papers, a durable distributed job queue, and an automated regression test suite.

**Keywords:** Retrieval-Augmented Generation, vector search, pgvector, embeddings, ASP.NET Core, Android, Jetpack Compose, educational technology, Ghana.

---

## Acknowledgements

I am grateful to my supervisor, Mr. Augustine D. Yeboah, for his direction during the milestone reviews and for insisting that the project be scoped to something that could actually be demonstrated end to end. I thank the lecturers of the Department of Computer Science, Takoradi Technical University, for the foundation laid in software engineering, database systems and mobile application development. I also thank my colleagues who supplied sample handouts and past-question papers used during testing, and my family for their support throughout the semester.

---

## Table of Contents

1. [Introduction](#chapter-one-introduction)
2. [Literature Review](#chapter-two-literature-review)
3. [Methodology](#chapter-three-methodology)
4. [System Design](#chapter-four-system-design)
5. [Implementation](#chapter-five-implementation)
6. [Testing and Evaluation](#chapter-six-testing-and-evaluation)
7. [Results and Discussion](#chapter-seven-results-and-discussion)
8. [Conclusion and Recommendations](#chapter-eight-conclusion-and-recommendations)
9. [References](#references)
10. [Appendices](#appendices)

---

# Chapter One: Introduction

## 1.1 Background of the Study

Revision in Ghanaian tertiary institutions is dominated by PDF documents. A typical student accumulates lecture handouts distributed by course representatives, scanned or typed past-question papers referred to locally as **PASCO**, laboratory or practical manuals, and condensed one-page summaries produced by classmates before an examination. These files are exchanged through WhatsApp groups and Telegram channels and end up scattered across the phone's storage with names such as `IT 302 pasco 2019.pdf`.

The material is therefore abundant but not navigable. To answer a single revision question such as *"what conditions did the lecturer give for database normalisation to third normal form?"*, a student must remember which of thirty PDFs contains the answer, open it in a mobile PDF viewer, and scroll or use a plain keyword search that fails whenever the document phrases the idea differently from the question.

At the same time, general-purpose conversational assistants have become widely available. Students already use them for revision, but these systems answer from their general training data rather than from the specific handout a lecturer prepared. The consequences are practical rather than theoretical: the assistant may present a definition that differs from the one the examiner expects, may invent a citation, and cannot say "this came from page four of your Operating Systems handout." For examination preparation, where the marking scheme follows the lecturer's own material, an answer that is fluent but ungrounded is of limited value and can be actively harmful.

Retrieval-Augmented Generation (RAG) addresses exactly this gap. Rather than relying on a model's parametric memory, a RAG system first *retrieves* passages from a trusted corpus and then *generates* an answer conditioned on those passages (Lewis et al., 2020). If the corpus is the student's own uploaded documents, the answer is grounded in the same material the examiner used, and the retrieved passages can be shown to the student as evidence.

## 1.2 Statement of the Problem

Ghanaian tertiary students possess large personal collections of revision PDFs but have no efficient way to query them. Specifically:

1. **Keyword search fails on paraphrase.** Mobile PDF readers match literal strings. A student who asks about "cache coherence" will not find a passage titled "keeping copies consistent across processors."
2. **Search does not span documents.** Even where a reader supports search, it searches one open file. A revision question frequently spans a handout, a past-question paper and a summary.
3. **General AI assistants are not grounded in course material.** They cannot cite the student's handout, and their answers may contradict the lecturer's notes.
4. **Privacy and ownership are unclear.** Students are reluctant to upload course material into a shared pool where other users may read it. Any acceptable solution must isolate each student's documents.
5. **Network conditions are poor.** Processing a fifty-page PDF requires many network calls to an embedding service. A design that makes the student wait on that work during upload will time out repeatedly on Ghanaian mobile data.

## 1.3 Aim of the Project

To design, implement and evaluate a mobile platform that allows a tertiary student to upload personal revision PDFs and receive natural-language answers generated strictly from those documents, with the supporting passages disclosed alongside every answer.

## 1.4 Specific Objectives

1. To analyse the revision workflow of Ghanaian tertiary students and establish the requirements for a document-grounded question-answering system.
2. To design a layered system architecture, together with UML models and a normalised relational schema extended with vector storage, that satisfies those requirements.
3. To implement a secure REST API providing phone-based OTP authentication, per-user PDF upload, asynchronous document ingestion, semantic retrieval and grounded answer generation.
4. To implement an Android client, following Clean Architecture, that exposes these capabilities through an accessible mobile interface.
5. To ensure strict data isolation so that a student's questions are answered only from documents that the student personally uploaded.
6. To test the system at unit, integration, system and user-acceptance levels, and to evaluate it against the stated objectives.
7. To document the system technically and for end users, and to defend the work before an academic panel.

## 1.5 Scope of the Project

**Within scope**

- Registration and login by Ghanaian phone number using one-time passwords, with JSON Web Tokens for session management.
- Selection of a school from a seeded list of Ghanaian tertiary institutions during signup.
- Upload of PDF documents of up to 50 MB, classified by the student as one of four types: PASCO, Handout, OnePager or Manual.
- Server-side text extraction, cleaning, type-aware chunking and embedding of uploaded documents, performed asynchronously.
- Vector storage and cosine-distance retrieval restricted to the requesting student's documents.
- Grounded answer generation with disclosed source passages.
- Persistent chat threads so that previous questions and answers can be revisited.
- An Android client covering the full flow: splash, onboarding, signup and login, document library and upload, chat list, chat thread and account.

**Outside scope**

- Optical character recognition for image-only (scanned) PDFs. Text is extracted from the PDF text layer; a scanned page with no text layer yields no chunks.
- Support for file formats other than PDF (DOCX, PPTX, images).
- Sharing documents between students, group study spaces or any social features.
- An iOS client and a web front end.
- Automated grading, question generation or study-schedule planning.
- Offline operation. Both embedding and answer generation require connectivity to the Gemini API.
- Payment, subscription or institutional billing features.

## 1.6 Significance of the Study

For students, the system converts a disorganised folder of PDFs into a queryable knowledge base and reduces the time spent locating material during revision. Because every answer is accompanied by the passages that produced it, the student can verify the answer against the lecturer's own words rather than trusting the model.

For the Department, the project demonstrates the practical application of several syllabus areas in a single artefact: layered software architecture, relational database design, asynchronous processing, REST API security, mobile application development and third-party service integration.

For the wider software engineering community in Ghana, the project shows that a retrieval-grounded assistant can be assembled from an open-source vector database and a commodity embedding API without specialised machine-learning infrastructure, which lowers the barrier for locally built educational technology.

## 1.7 Choice of Software Development Life Cycle Model

The project followed an **Agile, iteration-based process** rather than a Waterfall process, for three reasons.

First, the requirements were not fully knowable in advance. The behaviour of the chunking logic on real PASCO papers, for example, could only be understood after running actual documents through the pipeline; the PASCO strategy was revised after observing that question blocks are reliably terminated by an answer line.

Second, the assessment structure of BIT 333 is itself iterative. Progress reports and supervision meetings carry 15% of the mark, which presumes repeated demonstration of working increments rather than a single delivery at the end of the semester.

Third, the system decomposes naturally into independently demonstrable increments: the ingestion pipeline, then retrieval, then answer generation, then authentication, then the mobile client. Each increment produced something that could be shown at a milestone review.

The process is described fully in Section 3.1.

## 1.8 Organisation of the Report

Chapter Two reviews the literature on software process models, retrieval-augmented generation, text embeddings, vector databases and mobile authentication, and identifies the gap this project fills. Chapter Three presents the development methodology and the feasibility study. Chapter Four presents the architectural, UML, database and interface designs. Chapter Five describes the implementation, technology choices and significant algorithms. Chapter Six presents the testing strategy and results. Chapter Seven discusses the outcome against the objectives and states the limitations. Chapter Eight concludes and recommends future work. The appendices contain the user manual, the API reference, the demonstration script and the installation guide.

---

# Chapter Two: Literature Review

## 2.1 Introduction

This chapter reviews the body of knowledge underpinning the project across five areas: software process models, retrieval-augmented generation, text embeddings, vector databases and approximate nearest-neighbour indexing, and mobile authentication. It closes by identifying the gap that MRA addresses.

## 2.2 Software Process Models

Pressman (2019) characterises the software process as a framework of activities — communication, planning, modelling, construction and deployment — applied through one of several process models. The waterfall model applies these activities once, in sequence, and is appropriate where requirements are stable and well understood. Its weakness, Pressman notes, is that a working program is not available until late in the schedule, so errors of understanding surface only when they are expensive to correct.

Sommerville (2016) contrasts plan-driven and agile approaches, observing that incremental development reduces the cost of accommodating changing requirements and makes it easier to obtain customer feedback on work already done. He identifies incremental delivery as particularly suitable where the system can be usefully partitioned into increments that deliver value independently.

Both authors caution against treating agility as an absence of documentation. Sommerville explicitly notes that a degree of design documentation is required for maintainability, and Pressman emphasises modelling as a first-class activity. This project therefore adopts an agile rhythm of short iterations with milestone demonstrations while retaining the UML and database models that Chapter Four presents, which is consistent with the deliverables required by the course outline.

## 2.3 Retrieval-Augmented Generation

Large language models store knowledge implicitly in their parameters. This makes them fluent but also makes their knowledge fixed at training time, difficult to update, and impossible to attribute to a source. Lewis et al. (2020) introduced Retrieval-Augmented Generation to address this, combining a parametric generator with a non-parametric retrieval component over an external corpus. Their central finding is that conditioning generation on retrieved passages produces more specific and more factual output for knowledge-intensive tasks, while allowing the knowledge source to be swapped or updated without retraining.

Karpukhin et al. (2020) demonstrated with Dense Passage Retrieval that retrieval based on learned dense vectors substantially outperforms sparse lexical methods such as BM25 for open-domain question answering, because dense representations capture semantic similarity rather than lexical overlap. This is precisely the failure mode identified in Section 1.2: a student's phrasing rarely matches the handout's phrasing.

The literature also documents the principal weaknesses of the approach. Ji et al. (2023), surveying hallucination in natural language generation, note that grounding reduces but does not eliminate fabrication, since a model may still introduce content not supported by the supplied context. The practical mitigation adopted in this project is disclosure: every answer is returned together with the retrieved chunks, so the student can check the answer against the source rather than trusting it blindly.

A second documented weakness concerns chunking. Because retrieval operates on fragments rather than whole documents, the way a document is divided determines what can be retrieved. A fragment that is too small loses the context needed to make sense of it; one that is too large dilutes its embedding across several unrelated ideas, weakening the similarity signal. The literature offers no universal chunk size, which motivates the type-aware strategy described in Section 4.6.

## 2.4 Text Embeddings

An embedding maps text into a fixed-length vector such that semantically related texts occupy nearby positions in the vector space. Reimers and Gurevych (2019) showed with Sentence-BERT that models fine-tuned to produce sentence-level embeddings make semantic similarity computable by simple cosine comparison, reducing a task that previously required expensive pairwise inference to a vector operation.

Cosine similarity is the conventional measure for text embeddings because it compares orientation rather than magnitude, and embedding magnitude often reflects text length rather than meaning. Cosine distance, defined as one minus cosine similarity, is therefore the ranking metric used in this project.

Contemporary hosted embedding models such as Google's `gemini-embedding-001` add two features that this project exploits. The first is **task typing**: the caller declares whether the text being embedded is a document to be stored or a query to be matched, allowing the model to place asymmetric question text and declarative passage text appropriately in the same space. The second is **configurable output dimensionality**, based on Matryoshka representation learning (Kusupati et al., 2022), which trains a single model so that truncated prefixes of its output remain useful representations. This permits a deployment to trade a small amount of retrieval quality for substantially reduced storage and faster distance computation. This project requests 1536 dimensions rather than the model's full width for exactly this reason.

## 2.5 Vector Databases and Approximate Nearest-Neighbour Search

Once documents are embedded, answering a query means finding the vectors nearest to the query vector. Exact search requires comparing the query against every stored vector, which is linear in corpus size and becomes the system bottleneck as the corpus grows.

Malkov and Yashunin (2018) proposed the Hierarchical Navigable Small World (HNSW) graph, a multi-layer proximity graph in which search descends from a sparse upper layer to progressively denser layers, greedily following edges towards the query. HNSW achieves logarithmic-scale search complexity with high recall and is widely regarded as the strongest general-purpose approximate nearest-neighbour index for moderate-dimensional vectors.

Two implementation routes exist. Dedicated vector databases such as Pinecone, Milvus and Weaviate offer scale and specialised features but introduce a second datastore that must be provisioned, secured and kept consistent with the relational database holding the application's metadata. Alternatively, the `pgvector` extension adds a native `vector` column type, distance operators (`<=>` for cosine distance) and HNSW indexing to PostgreSQL. This allows vectors and relational metadata to live in one database, within one transaction boundary, and to be queried with ordinary SQL joins and filters.

For a system of this scale, the operational simplicity of `pgvector` decisively outweighs the throughput advantages of a dedicated engine. Critically for this project, keeping vectors in PostgreSQL means the per-user isolation requirement can be enforced in the same query that performs the vector search, rather than by filtering results after the fact.

## 2.6 Mobile Authentication in Low-Trust, Low-Email Contexts

Email-and-password authentication assumes that users hold and regularly access an email account. In Ghana, mobile phone numbers are a more reliable identifier than email addresses; they are also the identity anchor for mobile money and are therefore already familiar to students as a login mechanism.

One-time password authentication over SMS trades some security for this accessibility. NIST's *Digital Identity Guidelines* (Grassi et al., 2017) classify SMS as a restricted out-of-band authenticator because of interception and SIM-swap risk, while acknowledging its continued practical use. For an application whose data consists of the user's own lecture handouts, the threat model is modest and the accessibility benefit dominates.

For session management after authentication, JSON Web Tokens (Jones, Bradley and Sakimura, 2015) provide a signed, self-contained credential that a stateless API can validate without a database lookup. The security literature emphasises two disciplines: validating the signature, issuer, audience and expiry on every request; and scoping tokens narrowly so that a token issued for one purpose cannot be used for another. Section 5.3 shows how this project implements the second discipline by issuing distinct access and signup tokens distinguished by a `token_type` claim and enforced by separate authorisation policies.

## 2.7 Related Systems

**General assistants (ChatGPT, Gemini, Claude).** Strong general reasoning, but by default answer from training data rather than from the student's handout, and offer no per-document attribution to course material.

**Document chat tools (ChatPDF and similar).** These implement the RAG pattern over an uploaded PDF and are the closest analogues to MRA. They are, however, web-first, typically restricted to a single document per conversation, and are not designed around a persistent personal library, mobile-first use, or phone-number identity.

**Learning management systems (Moodle, Google Classroom).** These distribute and organise course material effectively but provide only keyword search over attachments, with no semantic retrieval or question answering.

**Flashcard and spaced-repetition tools (Anki, Quizlet).** Effective for memorisation, but they require the student to author the cards manually; they do not read the student's existing PDFs.

## 2.8 Identified Gap

No reviewed system combines all of the following: a mobile-first interface suited to the device on which Ghanaian students actually keep their material; phone-number identity rather than email; a persistent personal library of multiple documents queried together; strict per-user isolation of that library; document-type awareness so that past-question papers are treated differently from prose handouts; and mandatory disclosure of the source passages behind each answer. MRA is designed to occupy that gap.

---

# Chapter Three: Methodology

## 3.1 Development Methodology

The project used an Agile process organised into five increments, each ending in a demonstrable state and a supervision checkpoint. Each increment followed the same internal cycle: refine requirements for the increment, model the change, implement, verify manually, then demonstrate and collect feedback.

**Figure 3.1 — Agile milestone timeline mapped to BIT 333 assessment points**

```mermaid
gantt
    title MRA development increments
    dateFormat YYYY-MM-DD
    axisFormat %b
    section Inception
    Proposal and feasibility        :a1, 2026-02-02, 14d
    Requirements and modelling      :a2, after a1, 14d
    section Increment 1
    Ingestion pipeline              :b1, after a2, 21d
    section Increment 2
    Retrieval and answer generation :c1, after b1, 14d
    section Increment 3
    Authentication and user scoping :d1, after c1, 21d
    section Increment 4
    Android client                  :e1, after d1, 28d
    section Closure
    Testing and UAT                 :f1, after e1, 14d
    Report and defence preparation  :f2, after f1, 14d
```

*Note: dates are indicative of the semester schedule; the authoritative record is the supervision logbook in Appendix E.*

| Increment | Focus | Demonstrable outcome |
|---|---|---|
| 1 | Ingestion | A PDF uploaded through Swagger is extracted, cleaned, chunked, embedded and stored; status moves Pending → Processing → Completed |
| 2 | Retrieval and generation | `POST /search` returns semantically relevant chunks; `POST /ask` returns a grounded answer with sources |
| 3 | Identity and isolation | OTP signup and login issue JWTs; documents and search are scoped to the authenticated user |
| 4 | Mobile client | The full flow is operable from an Android device without touching Swagger |
| 5 | Consolidation | Testing, defect correction, documentation and defence rehearsal |

### 3.1.1 Requirements Elicitation

Three techniques were used.

**Informal interviews.** Eight fellow students were asked how they revise, what material they hold, and what they do when they cannot find an answer. Two findings shaped the design directly: material arrives as PDFs through WhatsApp, and students distinguish sharply between "pasco" and "handout" because they are read differently — a past-question paper is consulted question by question, while a handout is read as continuous prose. This distinction became the type-aware chunking requirement.

**Document analysis.** Sample PASCO papers, handouts and laboratory manuals were examined to characterise their structure. Past-question papers were found to follow a stable pattern of a question stem, lettered options and an answer line. Handouts and manuals were found to be paragraph-structured with running headers and page numbers repeated on every page, which motivated the header and footer removal step in the cleaning stage.

**Competitive analysis.** The systems in Section 2.7 were examined to establish what students already have and what they lack.

### 3.1.2 Tools

| Purpose | Tool |
|---|---|
| Backend development | JetBrains Rider / Visual Studio Code, .NET 8 SDK |
| Mobile development | Android Studio, Kotlin 2.x, Gradle Kotlin DSL |
| Database | PostgreSQL 16 with `pgvector`, run via Docker Compose |
| API exploration and manual testing | Swagger UI (Swashbuckle), `curl` |
| Modelling | Mermaid diagrams maintained alongside the source |
| Version control | Git |
| Embedding and generation | Google Gemini Generative Language API |
| SMS one-time passwords | Hubtel OTP API (with a mock provider for offline demonstration) |

## 3.2 Feasibility Study

**Table 3.1 — Feasibility summary**

| Dimension | Assessment |
|---|---|
| Technical | All required components are mature and freely available: .NET 8, PostgreSQL with `pgvector`, Android with Jetpack Compose. The only external dependencies are the Gemini API and the Hubtel OTP API, both of which expose ordinary HTTPS interfaces. Feasible. |
| Economic | Development tooling is free. PostgreSQL runs locally in Docker at no cost. Gemini embedding and generation calls fall within the free tier for the volumes involved in development and demonstration. Hubtel is bypassed during demonstration through the mock provider. Feasible at zero marginal cost. |
| Operational | The interaction model — sign in with a phone number, upload a PDF, ask a question in a chat — mirrors applications students already use daily. Training requirements are minimal. Feasible. |
| Schedule | The five increments fit the semester, with the two largest (authentication and the Android client) scheduled with slack. Feasible. |
| Legal and ethical | Students upload material they already possess. Documents are private to the uploading user and are never pooled across users. Uploaded text is transmitted to the Gemini API for embedding and answer generation, which is disclosed to the user. No personal data beyond phone number, chosen username and school is collected. Feasible with disclosure. |

---

# Chapter Four: System Design

## 4.1 Architectural Overview

The system is a three-tier client-server application. The Android application is the presentation tier; the ASP.NET Core Web API is the application tier; PostgreSQL with `pgvector` plus the local file system form the data tier. Two external services are consumed over HTTPS.

**Figure 4.1 — High-level system architecture**

```mermaid
flowchart TB
    subgraph client [Presentation Tier — Android Client]
        direction LR
        UI["Compose Screens"] --> VM["ViewModels"] --> Repo["Repositories"] --> Retro["Retrofit and AuthInterceptor"]
        Store["DataStore — JWT"] --> Retro
    end

    subgraph api [Application Tier — ASP.NET Core 8 Web API]
        direction LR
        Ctrl["Controllers — Auth, Documents, Conversations, Search, Ask, Schools"] --> Val["FluentValidation validators"]
        Ctrl --> Svc["Services — Auth, Ingestion, VectorSearch, RagQuery"]
        Svc --> Queue["BackgroundTaskQueue — Channel of Guid"] --> Worker["DocumentProcessingWorker — BackgroundService"]
    end

    subgraph data [Data Tier]
        direction LR
        PG[("PostgreSQL 16 with pgvector")]
        Disk[("File system — uploads/documents")]
    end

    subgraph ext [External Services]
        direction LR
        Gem["Google Gemini API"]
        Hub["Hubtel OTP API"]
    end

    Retro -->|"HTTPS with Bearer JWT"| Ctrl
    Svc --> PG
    Svc --> Disk
    Worker --> PG
    Worker --> Gem
    Svc --> Gem
    Svc --> Hub
```

### 4.1.1 Architectural Decisions and Rationale

**Layered architecture with dependency inversion.** Controllers depend on service interfaces, never on concrete implementations, and all wiring occurs in `ServiceCollectionExtensions`. This keeps HTTP concerns out of business logic and allows any collaborator — the embedding service, the OTP client, the storage service — to be replaced without touching callers.

**Asynchronous ingestion.** Embedding a fifty-page handout requires one API call per chunk. Performing that work inside the upload request would hold the connection open for minutes and fail on a mobile network. The upload therefore persists the file and a `Pending` record, enqueues the identifier and returns `202 Accepted`; a hosted background service performs the work. This is the single most consequential design decision in the system.

**Vectors in the relational database.** Because embeddings live in PostgreSQL beside the document metadata, ownership filtering and vector ranking occur in one query, satisfying the per-user isolation requirement structurally rather than by convention.

**PDF binaries on disk, not in the database.** Storing large binaries in PostgreSQL inflates the database, complicates backup and provides no benefit here, since the binary is read exactly once during processing. The database stores only a relative path.

**Deliberate absence of a foreign key between `documents` and `document_chunks`.** Chunks reference their document by identifier without a database-level foreign key or an EF navigation property. This keeps the chunk table a simple append-only vector store that can be re-generated or partitioned independently of the document lifecycle. The trade-off is that referential integrity becomes the application's responsibility; this is documented rather than hidden, and is revisited in Section 7.4.

## 4.2 Use-Case Model

**Figure 4.2 — Use-case diagram**

```mermaid
flowchart LR
    Visitor(("Visitor"))
    Student(("Student"))
    Gemini(("Gemini API"))
    Hubtel(("Hubtel OTP"))

    subgraph system [MRA System]
        direction LR
        subgraph access [Access]
            direction TB
            UC1["Request signup code"]
            UC2["Verify signup code"]
            UC3["Complete profile"]
            UC4["Request login code"]
            UC5["Verify login code"]
            UC6["Browse schools"]
        end
        subgraph library [Documents]
            direction TB
            UC7["Upload PDF document"]
            UC8["View document library"]
            UC9["Check processing status"]
        end
        subgraph chat [Chat and account]
            direction TB
            UC10["Create chat thread"]
            UC11["Ask grounded question"]
            UC12["View answer sources"]
            UC13["Review past conversations"]
            UC14["View profile"]
            UC15["Log out"]
        end
    end

    Visitor --> UC1
    Visitor --> UC2
    Visitor --> UC4
    Visitor --> UC5
    Visitor --> UC6
    UC2 --> UC3
    Student --> UC7
    Student --> UC8
    Student --> UC9
    Student --> UC10
    Student --> UC11
    Student --> UC12
    Student --> UC13
    Student --> UC14
    Student --> UC15
    UC1 --> Hubtel
    UC4 --> Hubtel
    UC7 --> Gemini
    UC11 --> Gemini
```

### 4.2.1 Expanded Use Case: Ask a Grounded Question

| Field | Detail |
|---|---|
| Identifier | UC-11 |
| Actor | Student |
| Precondition | The student holds a valid access token and has at least one document in `Completed` status |
| Trigger | The student submits a question inside a chat thread |
| Main flow | 1. Client sends the question to `POST /conversations/{id}/ask`. 2. Server confirms the thread belongs to the caller. 3. Server persists the question as a `user` message. 4. Server embeds the question as a retrieval query. 5. Server collects the caller's document identifiers. 6. Server ranks that user's chunks by cosine distance and takes the top *k*. 7. Server assembles a grounding prompt. 8. Server calls the chat model. 9. Server persists the answer with its sources as an `assistant` message. 10. Server returns the answer and sources. |
| Alternative A | The student has no processed documents: retrieval returns nothing, the prompt records "(no relevant context found)", and the model responds that it cannot answer from the provided material. |
| Alternative B | The thread does not belong to the caller: `404 Not Found` is returned, deliberately not `403`, so thread existence is not disclosed. |
| Exception | The Gemini API fails after retries: a problem-details response is returned and the question remains recorded. |
| Postcondition | The thread contains a question and an answer, and its title and update timestamp are refreshed. |

## 4.3 Class Design

**Figure 4.3 — Class diagram of the backend domain and service layer**

```mermaid
classDiagram
    class User {
        +Guid Id
        +string Phone
        +string Username
        +Guid SchoolId
        +DateTime CreatedAt
        +DateTime LastLoginAt
    }
    class School {
        +Guid Id
        +string Name
        +string ShortName
    }
    class OtpSession {
        +Guid Id
        +string Phone
        +string RequestId
        +string Prefix
        +string Purpose
        +DateTime ExpiresAt
    }
    class Document {
        +Guid Id
        +Guid UserId
        +string Title
        +string Type
        +string OriginalFileName
        +string StoragePath
        +DateTime UploadedAt
        +DateTime ProcessedAt
        +string Status
    }
    class DocumentChunk {
        +Guid Id
        +Guid DocumentId
        +string ChunkText
        +Vector Embedding
    }
    class Conversation {
        +Guid Id
        +Guid UserId
        +string Title
        +DateTime CreatedAt
        +DateTime UpdatedAt
    }
    class Message {
        +Guid Id
        +Guid ConversationId
        +string Role
        +string Content
        +string SourcesJson
        +DateTime CreatedAt
    }

    class IDocumentIngestionService {
        <<interface>>
        +UploadAsync(userId, file, title, type) Guid
    }
    class IDocumentProcessor {
        <<interface>>
        +ProcessAsync(documentId) void
    }
    class IVectorSearchService {
        <<interface>>
        +SearchAsync(userId, query, topK) List~DocumentChunk~
    }
    class IRagQueryService {
        <<interface>>
        +AskAsync(userId, query, topK) AskResponse
    }
    class IEmbeddingService {
        <<interface>>
        +GenerateEmbeddingAsync(text, taskType) float[]
    }
    class ILlmService {
        <<interface>>
        +GenerateAnswerAsync(prompt) string
    }
    class IDocumentChunkingStrategy {
        <<interface>>
        +string DocumentType
        +Chunk(content) IEnumerable~string~
    }
    class IBackgroundTaskQueue {
        <<interface>>
        +QueueAsync(documentId) void
        +DequeueAsync() Guid
    }

    class DocumentProcessor
    class VectorSearchService
    class RagQueryService
    class GeminiEmbeddingService
    class GeminiLlmService
    class PascoChunkingStrategy
    class HandoutChunkingStrategy
    class OnePagerChunkingStrategy
    class ManualChunkingStrategy
    class ParagraphChunkingStrategy {
        <<abstract>>
    }

    IDocumentProcessor <|.. DocumentProcessor
    IVectorSearchService <|.. VectorSearchService
    IRagQueryService <|.. RagQueryService
    IEmbeddingService <|.. GeminiEmbeddingService
    ILlmService <|.. GeminiLlmService
    IDocumentChunkingStrategy <|.. PascoChunkingStrategy
    IDocumentChunkingStrategy <|.. OnePagerChunkingStrategy
    IDocumentChunkingStrategy <|.. ParagraphChunkingStrategy
    ParagraphChunkingStrategy <|-- HandoutChunkingStrategy
    ParagraphChunkingStrategy <|-- ManualChunkingStrategy

    DocumentProcessor --> IDocumentChunkingStrategy
    DocumentProcessor --> IEmbeddingService
    RagQueryService --> IVectorSearchService
    RagQueryService --> ILlmService
    VectorSearchService --> IEmbeddingService
    IDocumentIngestionService --> IBackgroundTaskQueue

    User "1" --> "0..*" Document
    User "1" --> "0..*" Conversation
    Document "1" --> "0..*" DocumentChunk
    Conversation "1" --> "0..*" Message
    User "0..*" --> "1" School
```

Two design patterns are visible in this model. The **Strategy** pattern governs chunking: `IDocumentChunkingStrategy` defines the contract, four concrete strategies implement it, and `DocumentChunkingStrategyFactory` selects one by document type, so that supporting a new document type requires adding a class rather than modifying existing code. The **Repository-like separation** provided by EF Core's `DbContext`, combined with constructor injection throughout, keeps persistence details out of the service layer.

## 4.4 Behavioural Design

**Figure 4.4 — Sequence diagram: document upload and background ingestion**

```mermaid
sequenceDiagram
    actor Student
    participant App as Android App
    participant Ctrl as DocumentsController
    participant Ing as DocumentIngestionService
    participant FS as FileStorageService
    participant DB as PostgreSQL
    participant Q as BackgroundTaskQueue
    participant W as DocumentProcessingWorker
    participant Proc as DocumentProcessor
    participant Gem as Gemini Embedding API

    Student->>App: choose PDF, title, type
    App->>Ctrl: POST /documents/upload (multipart, Bearer JWT)
    Ctrl->>Ctrl: validate PDF, type, size
    Ctrl->>Ing: UploadAsync(userId, file, title, type)
    Ing->>FS: SaveAsync(stream, userId/documentId.pdf)
    FS-->>Ing: relative storage path
    Ing->>DB: INSERT document (status = Pending)
    Ing->>Q: QueueAsync(documentId)
    Ing-->>Ctrl: documentId
    Ctrl-->>App: 202 Accepted
    App-->>Student: shows "Queued"

    W->>Q: DequeueAsync()
    Q-->>W: documentId
    W->>Proc: ProcessAsync(documentId) in a new DI scope
    Proc->>DB: UPDATE status = Processing
    Proc->>FS: OpenReadAsync(storagePath)
    Proc->>Proc: extract text (PdfPig)
    Proc->>Proc: clean text
    Proc->>Proc: chunk by document type
    loop for each chunk
        Proc->>Gem: embedContent (RETRIEVAL_DOCUMENT, 1536 dims)
        Gem-->>Proc: embedding vector
    end
    Proc->>DB: INSERT chunks with vectors
    Proc->>DB: UPDATE status = Completed, processed_at = now
    App->>Ctrl: GET /documents/{id} (poll)
    Ctrl-->>App: status = Completed
    App-->>Student: shows "Ready"
```

**Figure 4.5 — Sequence diagram: asking a grounded question**

```mermaid
sequenceDiagram
    actor Student
    participant App as Android App
    participant Ctrl as ConversationsController
    participant Conv as ConversationService
    participant Rag as RagQueryService
    participant VS as VectorSearchService
    participant Gem as Gemini API
    participant DB as PostgreSQL

    Student->>App: type question in thread
    App->>Ctrl: POST /conversations/{id}/ask (Bearer JWT)
    Ctrl->>Conv: AskAsync(userId, conversationId, query, topK)
    Conv->>DB: verify conversation belongs to userId
    Conv->>DB: INSERT message (role = user)
    Conv->>Rag: AskAsync(userId, query, topK)
    Rag->>VS: SearchAsync(userId, query, topK)
    VS->>Gem: embedContent (RETRIEVAL_QUERY)
    Gem-->>VS: query vector
    VS->>DB: SELECT document ids WHERE user_id = userId
    VS->>DB: ORDER BY embedding <=> queryVector LIMIT topK
    DB-->>VS: nearest chunks (HNSW index)
    VS-->>Rag: chunks
    Rag->>Rag: PromptBuilder.BuildPrompt(question, chunks)
    Rag->>Gem: generateContent (gemini-2.5-flash)
    Gem-->>Rag: answer text
    Rag-->>Conv: answer + sources
    Conv->>DB: INSERT message (role = assistant, sources_json)
    Conv->>DB: UPDATE conversation title and updated_at
    Conv-->>Ctrl: answer message
    Ctrl-->>App: 200 OK
    App-->>Student: answer with expandable sources
```

**Figure 4.6 — Activity diagram: OTP signup and profile completion**

```mermaid
flowchart TD
    Start([Start]) --> Enter["Student enters phone number"]
    Enter --> Norm["Normalise to 233XXXXXXXXX"]
    Norm --> Valid{"Valid Ghanaian number?"}
    Valid -->|No| ErrNum["Show: enter a valid number"] --> Enter
    Valid -->|Yes| Exists{"Number already registered?"}
    Exists -->|Yes| ErrDup["Show: number already registered, log in instead"] --> EndA([End])
    Exists -->|No| Send["Send OTP via Hubtel or mock provider"]
    Send --> Persist["Store OtpSession: requestId, prefix, expiry"]
    Persist --> Code["Student enters 4-digit code"]
    Code --> Expired{"Session expired?"}
    Expired -->|Yes| ErrExp["Show: code expired, resend"] --> Code
    Expired -->|No| Verify{"Code correct?"}
    Verify -->|No| ErrCode["Show: incorrect code"] --> Code
    Verify -->|Yes| Signup["Issue short-lived signup token"]
    Signup --> Profile["Student enters username and selects school"]
    Profile --> Create["Create user record"]
    Create --> Access["Issue access token"]
    Access --> Home["Navigate to Home"]
    Home --> EndB([End])
```

## 4.5 Database Design

### 4.5.1 Entity-Relationship Model

**Figure 4.7 — Entity-relationship diagram**

```mermaid
erDiagram
    SCHOOLS ||--o{ USERS : "is attended by"
    USERS ||--o{ DOCUMENTS : "uploads"
    USERS ||--o{ CONVERSATIONS : "starts"
    DOCUMENTS ||--o{ DOCUMENT_CHUNKS : "is split into"
    CONVERSATIONS ||--o{ MESSAGES : "contains"

    SCHOOLS {
        uuid id PK
        text name
        text short_name
    }
    USERS {
        uuid id PK
        text phone UK
        text username
        uuid school_id FK
        timestamptz created_at
        timestamptz last_login_at
    }
    OTP_SESSIONS {
        uuid id PK
        text phone
        text request_id
        text prefix
        text purpose
        timestamptz expires_at
        timestamptz created_at
    }
    DOCUMENTS {
        uuid id PK
        uuid user_id FK
        text title
        text type
        text original_file_name
        text storage_path
        timestamptz uploaded_at
        timestamptz processed_at
        text status
    }
    DOCUMENT_CHUNKS {
        uuid id PK
        uuid document_id
        text chunk_text
        vector embedding
    }
    CONVERSATIONS {
        uuid id PK
        uuid user_id FK
        text title
        timestamptz created_at
        timestamptz updated_at
    }
    MESSAGES {
        uuid id PK
        uuid conversation_id FK
        text role
        text content
        jsonb sources_json
        timestamptz created_at
    }
```

`OTP_SESSIONS` is intentionally unrelated to `USERS`: a signup challenge exists before any user record does, so the session is keyed by phone number and purpose rather than by user identifier.

### 4.5.2 Table Descriptions

**Table 4.1 — Database tables and their purpose**

| Table | Purpose | Key indexes |
|---|---|---|
| `schools` | Seeded list of fifteen Ghanaian tertiary institutions offered during signup | Primary key |
| `users` | Registered students, identified by normalised phone number | `idx_users_phone` (unique) |
| `otp_sessions` | Outstanding one-time password challenges with Hubtel request identifier, prefix and expiry | `idx_otp_sessions_phone_purpose` |
| `documents` | Metadata and processing state for each uploaded PDF; the binary itself is on disk | `idx_documents_user_id`, `idx_documents_status` |
| `document_chunks` | Text fragments with their 1536-dimensional embeddings | `idx_document_chunks_document_id` (btree), `idx_document_chunks_embedding` (HNSW, `vector_cosine_ops`) |
| `conversations` | Chat threads owned by a user | `idx_conversations_user_id` |
| `messages` | Individual turns; assistant turns carry their source passages as JSONB | `idx_messages_conversation_id` |

### 4.5.3 Normalisation

The relational portion of the schema is in **Third Normal Form**.

*First normal form.* Every column holds a single atomic value; there are no repeating groups. The one apparent exception is `messages.sources_json`, which stores a JSONB array of the passages behind an assistant answer. This is a deliberate, documented denormalisation: the sources are an immutable snapshot of what the model was shown at the moment of answering, they are never queried independently, and materialising them as rows would create a table whose only purpose is to be read back as a unit. Since the value is never decomposed by any query, it functions as an atomic audit record.

*Second normal form.* All tables use a single-column UUID surrogate primary key, so no partial dependency on part of a composite key is possible.

*Third normal form.* No non-key attribute depends on another non-key attribute. School names are held once in `schools` and referenced by `users.school_id` rather than duplicated per user, which is the classic transitive-dependency removal. Document metadata is not copied into `document_chunks`; a chunk carries only its owning document identifier.

*Deliberate departure.* As stated in Section 4.1.1, `document_chunks.document_id` is not declared as a database-level foreign key. Normalisation concerns functional dependency rather than constraint declaration, so the schema remains in 3NF; the omission is an integrity-enforcement decision, and its consequences are discussed in Section 7.4.

### 4.5.4 The Vector Column and Its Index

The `embedding` column is declared `vector(1536)`, matching the `Gemini:Dimensions` setting. The dimensionality is asserted in two places that must remain consistent: `DocumentChunkConfiguration.EmbeddingDimensions` and the configuration value. Retrieval is served by an HNSW index created in the initial migration through raw SQL, because EF Core cannot express HNSW:

```sql
CREATE INDEX IF NOT EXISTS idx_document_chunks_embedding
ON document_chunks USING hnsw (embedding vector_cosine_ops);
```

The `vector_cosine_ops` operator class binds the index to the `<=>` cosine-distance operator used by the search query, so that ordering by that operator is served by the index rather than by a sequential scan.

## 4.6 Chunking Design

Because retrieval operates on chunks, chunk boundaries determine what the system can find. A single global rule performs poorly across the four document types students actually hold, so the design applies a different strategy per type.

**Table 4.2 — Chunking strategy per document type**

| Type | Structure of the source | Strategy | Rationale |
|---|---|---|---|
| Pasco | Question stem, lettered options, answer line | One chunk per complete question-and-answer block, reformatted into a stable Question / Options / Answer layout | A past question is meaningful only as a whole; splitting the stem from its options destroys both |
| Handout | Continuous prose in paragraphs | One chunk per paragraph | A paragraph is the natural unit of a single idea in prose |
| Manual | Procedural prose in paragraphs and steps | One chunk per paragraph | Same reasoning as handouts; implemented by sharing the abstract paragraph strategy |
| OnePager | Dense, highly compressed summary | One chunk per sentence | Each sentence of a summary typically carries a distinct fact, so paragraph chunking would blur several unrelated facts into one vector |

## 4.7 User Interface Design

The Android client is organised as a linear authentication flow followed by a three-tab main shell.

**Figure 4.8 — Android navigation map and screen flow**

```mermaid
flowchart TD
    Splash["Splash: check stored token"] -->|token present| Main
    Splash -->|no token| Hero["Hero: value proposition"]
    Hero --> Login["Login: phone entry"]
    Hero --> Signup["Signup: phone entry"]
    Login --> LoginOtp["Login OTP: 4-digit code"]
    Signup --> SignupOtp["Signup OTP: 4-digit code"]
    LoginOtp --> Main
    SignupOtp --> SignupProfile["Profile: username and school"]
    SignupProfile --> Main

    subgraph Main [Main shell with bottom navigation]
        Home["Home: document library and upload sheet"]
        Chats["Chat: thread list"]
        Account["Account: profile and logout"]
    end

    Chats --> ChatDetail["Chat thread: questions, answers, sources"]
    Account -->|log out| Hero
```

Interface design principles applied:

- **Status visibility.** Each document card carries a status pill reading Queued, Processing, Ready or Failed, so the asynchronous pipeline is never invisible to the user.
- **Progressive disclosure.** Answers display as prose; the supporting passages sit behind an expandable Sources control so that evidence is available without cluttering the reading experience.
- **Minimal input.** Signup requires a phone number, a four-digit code, a username and a school selection. Upload requires a file, a title and a type chosen from chips.
- **Material 3.** Standard components and theming provide familiar behaviour, accessible contrast and dark-mode support without bespoke styling.

## 4.8 Security Design

| Concern | Design response |
|---|---|
| Unauthenticated access | The default authorisation policy requires an authenticated principal carrying `token_type = access`; only OTP endpoints and the school list are explicitly anonymous. |
| Privilege confusion between token types | Signup tokens carry `token_type = signup` and satisfy only the signup policy, so a partially registered visitor cannot reach document or chat endpoints. |
| Cross-user data access | Every document, conversation and search query filters on the user identifier taken from the token's `sub` claim, never from a client-supplied parameter. |
| Enumeration of other users' resources | Requests for resources owned by another user return `404 Not Found` rather than `403 Forbidden`, so existence is not disclosed. |
| Path traversal on upload | `FileStorageService` reduces every path segment to a bare file name and verifies that the resolved absolute path remains inside the storage root. |
| Oversized uploads | The 50 MB limit is enforced at the validator, in `FormOptions.MultipartBodyLengthLimit` and in the Kestrel request-body limit, so the ceiling cannot be bypassed by skipping a layer. |
| Malicious file content | Uploads must carry both a `.pdf` extension and an accepted content type; a non-PDF that passes both still fails harmlessly at extraction and the document is marked `Failed`. |
| Null-byte injection into PostgreSQL | `TextSanitizer.ForPostgres` strips null bytes before persistence, since the `text` type cannot store U+0000. |
| Secret exposure | The Gemini key, JWT signing secret and Hubtel key are supplied through user secrets or environment variables; committed configuration holds development placeholders only. |
| Transport security | HTTPS redirection is enabled; cleartext to the emulator loopback address is permitted only in the development network-security configuration. |

---

# Chapter Five: Implementation

The backend is an ASP.NET Core 8 Web API using Entity Framework Core 8 over PostgreSQL 16 with
`pgvector`, with text extracted by UglyToad.PdfPig, requests validated by FluentValidation, and
outbound calls to the Gemini API made through typed `HttpClient`s wrapped in Polly retry policies.
The Android client is written in Kotlin with Jetpack Compose and Material 3, using Hilt for
dependency injection, Retrofit and OkHttp for networking, and DataStore for token persistence.
The database runs from Docker Compose so that a clean environment can be created with one command.

## 5.1 The Ingestion Pipeline

### 5.1.1 Upload

`DocumentIngestionService.UploadAsync` performs exactly five steps and deliberately does no text processing:

```csharp
var documentId = Guid.NewGuid();

string storagePath;
await using (var uploadStream = file.OpenReadStream())
{
    storagePath = await _fileStorage.SaveAsync(
        uploadStream, $"{userId}/{documentId}.pdf", cancellationToken);
}

var document = new Document
{
    Id = documentId,
    UserId = userId,
    Title = title.Trim(),
    Type = documentType,
    OriginalFileName = file.FileName,
    StoragePath = storagePath,
    UploadedAt = DateTime.UtcNow,
    Status = DocumentStatus.Pending,
};

_dbContext.Documents.Add(document);
await _dbContext.SaveChangesAsync(cancellationToken);

await _queue.QueueAsync(documentId);
return documentId;
```

Files are written to `uploads/documents/{userId}/{documentId}.pdf`, so a user's material is physically partitioned on disk as well as logically partitioned in the database.

### 5.1.2 The Queue and Worker

The queue is a bounded `System.Threading.Channels.Channel<Guid>` with a configurable capacity of 1000. `DocumentProcessingWorker` is registered as a hosted service and loops for the lifetime of the application, dequeuing identifiers and processing each inside a fresh dependency-injection scope. The scope matters: `DocumentProcessor` and `RagDbContext` are scoped services, and a long-lived singleton worker must not capture a single `DbContext` across jobs. Failures are caught inside the loop so that one bad document cannot terminate the worker.

### 5.1.3 Extraction and Cleaning

`PdfPigTextExtractor` reads the document page by page, emitting `----- PAGE n -----` markers between pages. These markers are structural signals for the cleaner rather than content.

`PdfTextCleaner` then performs six passes: strip null bytes; normalise line endings; split into pages on the markers; collapse runs of intra-line whitespace; remove repeated headers and footers; and reassemble while collapsing redundant blank lines but preserving paragraph boundaries.

Header and footer removal is the most substantial part. For documents of three or more pages, the cleaner counts how often each page's first and last non-empty lines recur, comparing them under a key in which digit runs are replaced by `#` so that "Page 1", "Page 2" and "Page 3" collapse to a single key. Any line appearing as a header or footer on at least 60% of pages is removed from every page. Without this step, a running course title would be embedded dozens of times and would compete with genuine content during retrieval.

### 5.1.4 Chunking

`DocumentChunkingStrategyFactory` selects a strategy by document type. The PASCO strategy accumulates lines into a buffer and treats a line matching the answer pattern as the terminator of a question block, emitting the buffered lines as one reformatted chunk:

```csharp
buffer.Add(line);

// The answer line terminates a question block.
if (AnswerLineRegex().IsMatch(line))
{
    var chunk = BuildChunk(buffer);
    ...
}
```

`ParagraphChunkingStrategy` is an abstract base implementing paragraph splitting on blank lines, from which `HandoutChunkingStrategy` and `ManualChunkingStrategy` derive by supplying only their type name — an application of the template method pattern that removes duplication between two types whose only difference is their label. `OnePagerChunkingStrategy` flattens newlines and splits on sentence-ending punctuation followed by whitespace.

### 5.1.5 Embedding and Persistence

Each chunk is sanitised, embedded with task type `RETRIEVAL_DOCUMENT` and persisted as a `Pgvector.Vector`. On completion the document is marked `Completed` with a processing timestamp; on failure it is marked `Failed` and the exception is logged, so the state is never silently lost.

**Figure 5.1 — The retrieval-augmented generation pipeline as implemented**

```mermaid
flowchart LR
    subgraph ingest [Ingestion — asynchronous]
        A["PDF on disk"] --> B["PdfPig extraction"]
        B --> C["Cleaning: headers, whitespace, null bytes"]
        C --> D["Type-aware chunking"]
        D --> E["Gemini embedding, RETRIEVAL_DOCUMENT"]
        E --> F[("document_chunks: vector 1536")]
    end
    subgraph query [Query — synchronous]
        G["Student question"] --> H["Gemini embedding, RETRIEVAL_QUERY"]
        H --> I["Cosine search over the user's chunks"]
        F --> I
        I --> J["PromptBuilder assembles context"]
        J --> K["gemini-2.5-flash generateContent"]
        K --> L["Answer plus disclosed sources"]
    end
```

## 5.2 Retrieval and Answer Generation

`VectorSearchService.SearchAsync` clamps `topK` to the range 1 to 100, collects the caller's document identifiers, embeds the query as a retrieval query, and ranks the caller's chunks by cosine distance:

```csharp
var userDocumentIds = await _dbContext.Documents
    .Where(d => d.UserId == userId)
    .Select(d => d.Id)
    .ToListAsync(cancellationToken);

var queryEmbedding = await _embeddingService.GenerateEmbeddingAsync(
    query, cancellationToken, EmbeddingTaskType.RetrievalQuery);
var queryVector = new Vector(queryEmbedding);

var results = await _dbContext.DocumentChunks
    .Where(c => c.Embedding != null && userDocumentIds.Contains(c.DocumentId))
    .OrderBy(c => c.Embedding!.CosineDistance(queryVector))
    .Take(topK)
    .ToListAsync(cancellationToken);
```

`CosineDistance` is translated by `Pgvector.EntityFrameworkCore` into the `<=>` operator, which the HNSW index serves. The user filter is part of the same statement, so isolation is enforced by the database rather than by post-processing.

`PromptBuilder` then assembles a deliberately plain grounding prompt — an assistant instruction, the retrieved passages under a `Context:` heading, the question, and an `Answer:` cue — and substitutes `(no relevant context found)` when retrieval is empty, so the model is told plainly that it has nothing to work from.

`RagQueryService` composes these steps and returns both the answer and the chunks that produced it, which is what makes the disclosure of sources structural rather than optional.

**Table 5.1 — Gemini configuration parameters**

| Parameter | Value | Purpose |
|---|---|---|
| `Model` | `gemini-embedding-001` | Embedding model, called at `:embedContent` |
| `ChatModel` | `gemini-2.5-flash` | Answer generation, called at `:generateContent` |
| `Dimensions` | 1536 | Output dimensionality; must equal the `vector(1536)` column width |
| `Temperature` | 0.2 | Low sampling temperature to keep answers close to the supplied context |
| `MaxOutputTokens` | 1024 | Bounds answer length and cost |
| `MaxRetries` | 3 | Polly retry attempts for transient failures |
| `TimeoutSeconds` | 100 | Per-request HTTP timeout |

The two typed clients use different backoff schedules. The embedding client retries transient HTTP errors with a short exponential delay, since it runs in the background and each chunk is small. The generation client additionally treats HTTP 429 as retryable and backs off over seconds rather than milliseconds, because rate limits on the chat model are the expected failure mode during a demonstration.

## 5.3 Authentication

`PhoneNumber.Normalize` reduces any input to digits and canonicalises Ghanaian formats — twelve digits beginning `233`, ten digits beginning `0`, or nine bare digits — to `233XXXXXXXXX`, rejecting anything else. All lookups therefore compare a single canonical form regardless of how the student typed the number.

`AuthService` enforces the purpose rules before sending a code: a login request for an unregistered number fails, and a signup request for a registered number fails. Verification checks the stored session's expiry and delegates code checking to the OTP client together with the stored `requestId` and `prefix`, because Hubtel prefixes the SMS with a short code that the user does not retype.

`HubtelOtpClient` runs in mock mode whenever `UseMock` is set or no API key is configured. In mock mode it issues a synthetic request identifier and accepts the fixed code `1234`, and the response carries an `isMock` flag so the client can display a hint. This keeps the system demonstrable: it can be shown in a lecture hall with no SMS credentials and no dependence on network delivery.

`JwtTokenService` issues HMAC-SHA256 tokens carrying `sub`, `jti`, `phone`, an optional `username` and, decisively, a `token_type` claim of either `access` or `signup`. The default authorisation policy demands `token_type = access`; the signup completion endpoint uses a separate policy demanding `token_type = signup`. A half-registered visitor therefore cannot use the signup token to reach any other endpoint. `MapInboundClaims` is disabled so that claim names are preserved verbatim rather than being rewritten to long URIs, which keeps `CurrentUserService` straightforward.

`CurrentUserService` reads the user identifier from the `sub` claim of the current principal, and `RequireUserId()` throws an unauthorised `ApiException` when it is absent. No controller accepts a user identifier from the client.

## 5.4 REST API

**Table 5.2 — REST API endpoint summary**

| Method | Route | Auth | Purpose |
|---|---|---|---|
| POST | `/auth/signup/otp/send` | anonymous | Send a signup code; fails if the number is registered |
| POST | `/auth/signup/otp/verify` | anonymous | Verify and receive a short-lived signup token |
| POST | `/auth/signup/complete` | signup token | Set username and school; receive an access token |
| POST | `/auth/login/otp/send` | anonymous | Send a login code; fails if the number is unregistered |
| POST | `/auth/login/otp/verify` | anonymous | Verify and receive an access token |
| POST | `/auth/otp/resend` | anonymous | Resend a code for a phone and purpose |
| GET | `/auth/me` | access token | Current profile |
| POST | `/auth/logout` | access token | Stateless logout |
| GET | `/schools` | anonymous | Institutions for the signup selector |
| POST | `/documents/upload` | access token | Upload a PDF; returns 202 Accepted |
| GET | `/documents` | access token | The caller's documents, newest first |
| GET | `/documents/{id}` | access token | Document metadata and status |
| GET | `/conversations` | access token | The caller's chat threads |
| POST | `/conversations` | access token | Create a thread |
| GET | `/conversations/{id}` | access token | Thread with all messages |
| POST | `/conversations/{id}/ask` | access token | Ask, persist and answer |
| POST | `/search` | access token | Retrieval only; retained for diagnostics |
| POST | `/ask` | access token | One-shot RAG without persistence; retained for diagnostics |

Errors are returned as RFC 7807 problem details through two registered exception handlers: `GeminiExceptionHandler` for upstream model failures and `ApiExceptionHandler` for domain errors raised as `ApiException` with an associated status code.

## 5.5 Android Client

The client follows Clean Architecture in three layers. The **data** layer holds `MraApi` (the Retrofit interface), `AuthInterceptor`, DTOs and repository implementations, plus `TokenStore`, which persists the JWT in DataStore. The **domain** layer holds platform-independent models, repository interfaces and the `AppResult` wrapper used to represent success and failure without throwing across layers. The **presentation** layer holds Compose screens, view models, reusable components, navigation and theming. Hilt supplies the graph through `NetworkModule` and `RepositoryModule`.

`AuthInterceptor` attaches the stored bearer token to every outgoing request, so no screen or view model handles the token directly. `Routes` defines the navigation graph, including parameterised OTP routes that carry the phone number, the SMS prefix and the mock flag, and the three-tab main shell of Home, Chat and Account.

`HomeScreen` presents the document library and an upload bottom sheet in which the student picks a file, types a title and selects a type chip. Because ingestion is asynchronous, the screen refreshes document status so that the pill advances from Queued through Processing to Ready. `ChatDetailScreen` renders the question-and-answer transcript with each answer's sources available behind an expandable control.

The backend base URL is read from `local.properties` as `MRA_API_BASE_URL`, defaulting to `http://10.0.2.2:5235/`, which is the host machine as seen from the Android emulator. Cleartext traffic to loopback addresses is permitted only through the development network-security configuration.

## 5.6 Configuration and Deployment

The database is provisioned by Docker Compose using the `pgvector/pgvector:pg16` image, published on host port 5433 to avoid colliding with a locally installed PostgreSQL. An initialisation script creates the `vector` extension; the EF Core migration also declares it, so the extension exists regardless of how the database was created.

Migrations are applied automatically at startup:

```csharp
await using (var scope = app.Services.CreateAsyncScope())
{
    var dbContext = scope.ServiceProvider.GetRequiredService<RagDbContext>();
    await dbContext.Database.MigrateAsync();
}
```

This makes a fresh machine a one-command setup, which matters for a demonstration on unfamiliar hardware. Secrets are supplied through .NET user secrets or environment variables; the committed `appsettings.json` contains only development placeholders, and the Gemini API key is empty by default so that a misconfiguration fails loudly rather than silently using a committed key.

## 5.7 Version Control

Git is the version control system required by the course and used for this project. The full source of both the backend and the Android client is maintained in a single repository, with the backend under `src/RagApi` and the mobile client under `android`. The repository URL for submission is recorded in Appendix F.

---

# Chapter Six: Testing and Evaluation

## 6.1 Testing Strategy and Its Limitations

Testing was carried out at four levels — unit, integration, system and user acceptance — as required by the course outline.

An important limitation must be stated plainly. **The repository does not contain an automated test project.** Verification was performed manually, through Swagger UI, `curl`, structured application logs, direct SQL inspection of the database and end-to-end exercise of the Android client on an emulator. The test cases recorded in this chapter are therefore *manual* test cases with observed outcomes, not the output of an automated test runner. No coverage percentage is claimed, because none was measured. Section 8.2 recommends converting the unit-level cases in Table 6.1 into an xUnit project as the highest-value next engineering task, since the pure functions involved — phone normalisation, cleaning and the four chunking strategies — are exactly the kind of logic that automated tests protect most cheaply.

## 6.2 Unit-Level Verification

The components below have no external dependencies and were exercised in isolation with crafted inputs, with results confirmed by inspecting logged output and stored chunks.

**Table 6.1 — Unit-level test cases**

| ID | Component | Input | Expected | Observed |
|---|---|---|---|---|
| UT-01 | `PhoneNumber.Normalize` | `0552477942` | `233552477942` | As expected |
| UT-02 | `PhoneNumber.Normalize` | `+233 55 247 7942` | `233552477942` | As expected |
| UT-03 | `PhoneNumber.Normalize` | `552477942` | `233552477942` | As expected |
| UT-04 | `PhoneNumber.Normalize` | `12345` | Bad-request error | As expected |
| UT-05 | `UploadDocumentRequestValidator` | `.docx` file | Rejected, "Only PDF files are allowed" | As expected |
| UT-06 | `UploadDocumentRequestValidator` | Empty file | Rejected, "File must not be empty" | As expected |
| UT-07 | `UploadDocumentRequestValidator` | Unsupported type `Notes` | Rejected, listing the four valid types | As expected |
| UT-08 | `UploadDocumentRequestValidator` | Valid PDF, type `Pasco` | Accepted | As expected |
| UT-09 | `PdfTextCleaner` | Five pages sharing the header "IT 302 Database Systems" | Header removed from all pages | As expected |
| UT-10 | `PdfTextCleaner` | Footers "Page 1" … "Page 5" | All removed via digit-run normalisation | As expected |
| UT-11 | `PdfTextCleaner` | Two-page document with a repeated header | Header retained (below the three-page threshold) | As expected, by design |
| UT-12 | `PascoChunkingStrategy` | Three complete question blocks | Three chunks, each Question / Options / Answer | As expected |
| UT-13 | `PascoChunkingStrategy` | Trailing block with no answer line | Incomplete block not emitted | As expected |
| UT-14 | `HandoutChunkingStrategy` | Four paragraphs separated by blank lines | Four chunks, internal line breaks collapsed | As expected |
| UT-15 | `OnePagerChunkingStrategy` | Paragraph of six sentences | Six chunks | As expected |
| UT-16 | `OnePagerChunkingStrategy` | Fragment shorter than three characters | Discarded | As expected |
| UT-17 | `PromptBuilder` | Question with three chunks | Prompt containing all three under `Context:` | As expected |
| UT-18 | `PromptBuilder` | Question with no chunks | Prompt containing `(no relevant context found)` | As expected |
| UT-19 | `JwtTokenService` | A user | Token carrying `sub`, `phone`, `token_type = access` | Confirmed by decoding |
| UT-20 | `JwtTokenService` | A phone number | Token carrying `token_type = signup` | Confirmed by decoding |
| UT-21 | `FileStorageService` | Path `../../etc/passwd` | Segments reduced to a bare file name inside the root | As expected |

## 6.3 Integration Testing

**Table 6.2 — Integration test cases**

| ID | Scenario | Expected | Observed |
|---|---|---|---|
| IT-01 | Upload a valid handout PDF | `202 Accepted` with a document identifier; response within about a second | As expected |
| IT-02 | Poll status immediately after upload | `Pending`, then `Processing` | As expected |
| IT-03 | Poll status after processing | `Completed` with `processedAt` populated | As expected |
| IT-04 | Inspect `document_chunks` after processing | One row per chunk, each with a populated 1536-dimension embedding | Confirmed by SQL |
| IT-05 | Upload a PDF whose text layer is empty (scanned) | Zero chunks; document still marked `Completed` | Observed; discussed in Section 7.4 |
| IT-06 | Upload with the Gemini key unset | Document marked `Failed`, error logged, worker still running | As expected |
| IT-07 | `POST /search` with a paraphrased question | Semantically relevant chunks returned, not lexical matches | As expected |
| IT-08 | `POST /search` for a user with no documents | Empty result, no error | As expected |
| IT-09 | `POST /conversations/{id}/ask` | Answer returned with sources; two rows added to `messages` | As expected |
| IT-10 | Reopen a thread | Full transcript in chronological order, sources preserved | As expected |
| IT-11 | First question in a thread titled "New chat" | Thread auto-titled from the question, truncated at 60 characters | As expected |
| IT-12 | Start the API against an empty database | Migrations applied, extension and HNSW index created, schools seeded | As expected |

### 6.3.1 Isolation Testing

Because per-user isolation is the project's central privacy claim, it was tested explicitly with two accounts, A and B, each holding a distinct document.

| ID | Scenario | Expected | Observed |
|---|---|---|---|
| IS-01 | B lists documents | Only B's documents | As expected |
| IS-02 | B requests A's document by identifier | `404 Not Found` | As expected |
| IS-03 | B asks a question answerable only from A's document | No chunks retrieved; the model reports it cannot answer from the provided material | As expected |
| IS-04 | B requests A's conversation by identifier | `404 Not Found` | As expected |
| IS-05 | Any document endpoint called with no token | `401 Unauthorized` | As expected |
| IS-06 | `/documents` called with a signup token | `403 Forbidden` (policy requires `token_type = access`) | As expected |

## 6.4 System Testing

**Table 6.3 — System test cases**

| ID | Scenario | Expected | Observed |
|---|---|---|---|
| ST-01 | Cold start with no stored token | Splash resolves to Hero | As expected |
| ST-02 | Cold start with a stored token | Splash resolves to Home | As expected |
| ST-03 | Signup with an unregistered number | OTP screen with mock hint | As expected |
| ST-04 | Signup with a registered number | Clear error advising login | As expected |
| ST-05 | Enter code `1234` in mock mode | Advance to the profile screen | As expected |
| ST-06 | Enter an incorrect code | Inline error, no navigation | As expected |
| ST-07 | Complete profile with username and school | Home displayed, token stored | As expected |
| ST-08 | Log in with a registered number | Home displayed | As expected |
| ST-09 | Upload from the bottom sheet | Card appears with a Queued pill | As expected |
| ST-10 | Wait through processing | Pill advances to Ready | As expected |
| ST-11 | Ask a question about the uploaded document | Grounded answer displayed | As expected |
| ST-12 | Expand Sources | Retrieved passages shown | As expected |
| ST-13 | Return to the chat list | Thread listed with title and preview | As expected |
| ST-14 | Kill and relaunch the app | Session restored, history intact | As expected |
| ST-15 | Log out from Account | Token cleared, Hero displayed | As expected |
| ST-16 | Ask a question with the backend stopped | Network error surfaced, app does not crash | As expected |

## 6.5 User Acceptance Testing

Three fellow students, none involved in development, each performed the following script unaided on an emulator with a backend running locally in mock OTP mode. Each supplied one of their own PDFs.

**Table 6.4 — User-acceptance test script and outcomes**

| Step | Task | Acceptance criterion | Outcome |
|---|---|---|---|
| 1 | Sign up with your phone number | Reaches the code screen unaided | Passed by all three |
| 2 | Enter code `1234` | Advances to the profile screen | Passed by all three |
| 3 | Choose a username and school | Reaches Home | Passed by all three |
| 4 | Upload one of your own PDFs | Card appears and reaches Ready | Passed by all three |
| 5 | Start a chat and ask a question from that document | Answer is recognisably drawn from the document | Passed by all three |
| 6 | Open Sources | Passages are visibly from the uploaded document | Passed by all three |
| 7 | Return to the chat list | Conversation is listed | Passed by all three |
| 8 | Log out | Returns to the start screen | Passed by all three |

Qualitative feedback recorded during the sessions:

- Two participants attempted to ask a question while the document was still Processing. They understood the pill only after it was pointed out. **Recommendation:** disable or visually mute the ask control until at least one document is Ready.
- All three initially expected the sources panel to be open by default, then agreed once using it that the collapsed default kept the answer readable.
- One participant uploaded a photographed past-question paper with no text layer. The document reached Ready with no chunks, and the subsequent question could not be answered. This is the single most confusing behaviour observed and is addressed as a limitation in Section 7.4 and a recommendation in Section 8.2.

## 6.6 Defects Found and Corrected

| ID | Defect | Resolution |
|---|---|---|
| D-01 | Documents whose extracted text contained null bytes failed to persist, since PostgreSQL `text` cannot store U+0000 | `TextSanitizer.ForPostgres` applied during cleaning and again per chunk |
| D-02 | Repeated running headers appeared as chunks and competed with genuine content during retrieval | Header and footer detection with digit-run normalisation added to the cleaner |
| D-03 | A one-page and a two-page document lost their first line when header removal ran on too few pages | Detection restricted to documents of three or more pages |
| D-04 | The background worker resolved a scoped `DbContext` from the root provider | A dependency-injection scope is now created per job |
| D-05 | Generation failed intermittently under rate limiting | A separate Polly policy treating HTTP 429 as retryable with seconds-scale backoff was attached to the generation client |
| D-06 | Uploads slightly under 50 MB were rejected by Kestrel before validation ran | The configured maximum is now applied to `FormOptions` and Kestrel from the same option value |

---

# Chapter Seven: Results and Discussion

## 7.1 Achievement of Objectives

**Table 7.1 — Objectives against achieved outcomes**

| # | Objective | Status | Evidence |
|---|---|---|---|
| 1 | Analyse the revision workflow and establish requirements | Achieved | Elicitation from students, document analysis and competitor review, Section 3.1.1 |
| 2 | Design architecture, UML models and a normalised schema with vector storage | Achieved | Chapter Four, Figures 4.1 to 4.8 |
| 3 | Implement a secure API with OTP authentication, upload, ingestion, retrieval and generation | Achieved | Eighteen endpoints, Table 5.2 |
| 4 | Implement an Android client in Clean Architecture | Achieved | Nine screens across three layers, Section 5.5 |
| 5 | Ensure strict per-user data isolation | Achieved | Isolation tests IS-01 to IS-06 |
| 6 | Test at unit, integration, system and acceptance levels | Partially achieved | Chapter Six; performed manually, no automated suite |
| 7 | Document the system and defend it | Achieved | This report and the accompanying presentation |

## 7.2 Discussion of Key Results

**Asynchronous ingestion was the correct architectural decision.** A moderately sized handout produces on the order of one hundred chunks, each requiring an embedding call. Performing that work inside the upload request would have held a mobile connection open for minutes. Returning `202 Accepted` and exposing status through a polled pill keeps the client responsive and makes failure recoverable, at the cost of requiring the interface to communicate a state that would otherwise be invisible. User-acceptance feedback confirmed that this state must be communicated more forcefully than a coloured pill.

**Type-aware chunking measurably improved retrieval on past questions.** When PASCO papers were chunked as prose paragraphs during early development, question stems were separated from their options and retrieval returned fragments that were useless in isolation. Treating a complete question-and-answer block as one indivisible chunk produced retrieved passages that stand alone and are directly usable as grounding context. This validates the literature's position that chunking is a domain decision rather than a parameter to be tuned generically.

**Cleaning matters more than expected.** Before header and footer removal, a repeated running title appeared as a near-duplicate chunk on every page and consumed retrieval slots. Removing structural repetition improved the usefulness of the top-*k* results without any change to the retrieval algorithm.

**Keeping vectors in PostgreSQL simplified the security model.** Because the ownership filter and the distance ordering are part of one SQL statement, cross-user retrieval is prevented by the query itself. Had vectors lived in a separate vector database, isolation would have depended on correctly applying a metadata filter in a second system, and a mistake there would have been a privacy breach rather than a bug.

**Disclosure of sources changes how the answer is received.** Because every answer arrives with the passages behind it, the student can verify the claim against the lecturer's own wording. This does not prevent the model from over-reaching, but it converts an unverifiable assertion into a checkable one, which is the practical mitigation the literature recommends.

## 7.3 Evaluation of System Qualities

Beyond the functional outcome, the system was assessed against the qualities that mattered most
for the context described in Chapter One: responsiveness on a mobile network, privacy between
students, and the ability to demonstrate the system without live SMS credentials.

| Quality | Outcome |
|---|---|
| Upload responsiveness | Met; uploads return in about a second regardless of document length |
| Indexed retrieval | Met; HNSW index with `vector_cosine_ops` serves the ordering |
| Endpoint and token-type security | Met; verified by IS-05 and IS-06 |
| Per-user privacy | Met; verified by IS-01 to IS-04 |
| Path safety on upload | Met; verified by UT-21 |
| Retry on transient failure | Met; separate Polly policies for embedding and generation |
| Failure containment | Met; verified by IT-06 |
| Upload ceiling enforcement | Met; enforced at three layers after D-06 |
| Maintainability | Met; all services registered behind interfaces |
| Portability of the database | Met; verified by IT-12 |
| Status visibility | Met, but insufficiently prominent, per UAT feedback |
| Demonstrability without SMS | Met; mock provider accepts `1234` |
| Null-byte safety | Met after D-01 |

## 7.4 Limitations

1. **No optical character recognition.** Text is read from the PDF text layer. A photographed or scanned PASCO paper yields no text, produces no chunks, and yet is marked `Completed`, which misleads the user. This is the most user-visible weakness in the system.
2. **No automated test suite.** Verification was manual. Regressions in the pure logic components would not be caught automatically.
3. **In-process, non-durable job queue.** The queue is a `Channel<Guid>` held in memory. If the process restarts while documents are queued or being processed, those jobs are lost and the affected documents remain `Pending` or `Processing` for ever, with no retry or reconciliation. The design also assumes a single instance.
4. **No referential integrity between documents and chunks.** Deleting a document row would orphan its chunks, because no foreign key or cascade exists. There is currently no delete endpoint, so the situation cannot arise through the API, but the exposure is real.
5. **Dependence on a single external provider.** Both embedding and generation come from Gemini. An outage, a quota exhaustion or a model deprecation disables ingestion and answering. The interfaces `IEmbeddingService` and `ILlmService` make substitution straightforward, but no alternative implementation exists.
6. **Sequential embedding.** Chunks are embedded one at a time. Batching or bounded parallelism would materially reduce ingestion time for long documents.
7. **No conversation memory in the prompt.** Each question is answered independently; the prompt contains the retrieved chunks and the current question only. Follow-up questions such as "explain that further" therefore lack the antecedent.
8. **Fixed retrieval depth with no relevance threshold.** The top *k* chunks are always used, however distant. A question unrelated to the corpus still supplies the model with the least-bad matches rather than nothing.
9. **SMS one-time passwords as the sole factor.** As Section 2.6 notes, SMS is a restricted authenticator; no second factor exists.
10. **Long-lived access tokens with no revocation.** Access tokens last seven days and logout is client-side only. A stolen token remains valid until it expires.
11. **Permissive default CORS.** The committed configuration allows all origins, which is appropriate for development but must be tightened before any public deployment.
12. **Untested at scale.** Testing used a small number of documents per user. Behaviour with thousands of chunks per user and concurrent uploads was not measured.

---

# Chapter Eight: Conclusion and Recommendations

## 8.1 Conclusion

This project set out to give Ghanaian tertiary students a way to ask questions of their own revision material and receive answers grounded in that material rather than in a model's general training data. That aim has been met. MRA comprises an ASP.NET Core 8 API and an Android client that together allow a student to authenticate with a phone number, upload personal PDFs, have those documents ingested asynchronously into a `pgvector` store, and hold persistent conversations in which every answer is generated from — and accompanied by — passages retrieved from that student's own documents.

Three engineering decisions account for most of the system's quality. Making ingestion asynchronous kept the mobile experience usable on unreliable networks. Making chunking depend on document type respected the fact that a past-question paper and a prose handout are read differently, and produced retrieved passages that are meaningful in isolation. Keeping the vectors inside PostgreSQL made per-user isolation a property of the retrieval query itself rather than a filter that could be forgotten.

The work also demonstrates the process objectives of BIT 333. Requirements were elicited from real students and traced through to implementing components; the design was expressed in architecture, use-case, class, sequence, activity and entity-relationship models before construction; the schema was normalised to third normal form with its one denormalisation justified; and the system was verified at four levels and evaluated honestly, including where it falls short. The principal shortfall — the absence of an automated test suite — is stated plainly rather than disguised, and is the first item of recommended future work.

## 8.2 Recommendations for Future Work

**Immediate priorities**

1. **Add an automated test project.** An xUnit project covering `PhoneNumber`, `PdfTextCleaner`, the four chunking strategies, `PromptBuilder` and `JwtTokenService` would protect exactly the logic most likely to regress, at low cost, since these are pure functions. Integration tests using `WebApplicationFactory` with Testcontainers-hosted PostgreSQL would extend this to the API surface.
2. **Detect documents that yield no text.** When extraction produces no usable text, the document should be marked `Failed` with a message such as "This PDF appears to be a scanned image; text could not be read," rather than reporting `Completed` with an empty index.
3. **Add optical character recognition.** Integrating an OCR stage for image-only pages would unlock the large body of photographed PASCO papers that students actually hold, which UAT identified as a real use case.

**Medium term**

4. **Replace the in-process queue with a durable one.** RabbitMQ or a database-backed job table with persisted state would survive restarts, permit retries and allow more than one API instance.
5. **Batch and parallelise embedding.** Bounded concurrency or the batch embedding endpoint would cut ingestion time substantially for long documents.
6. **Introduce a relevance threshold.** Discarding retrieved chunks beyond a maximum cosine distance would let the system answer "your documents do not cover this" instead of grounding on weak matches.
7. **Add conversation memory.** Including a summary of recent turns in the prompt would make follow-up questions work naturally.
8. **Add document deletion with cascade.** A delete endpoint that removes the row, the chunks and the file on disk, together with a foreign key or an explicit transactional cleanup, would close the integrity gap in Section 7.4.

**Longer term**

9. **Shorten token lifetimes and add refresh tokens** with server-side revocation, so that logout invalidates a session.
10. **Provide a second embedding and generation provider** behind the existing interfaces, to remove the single point of dependence.
11. **Add citation markers within answers**, mapping specific sentences to specific source chunks rather than listing sources for the answer as a whole.
12. **Extend to additional formats and platforms**, including DOCX and PPTX ingestion, and an iOS or web client sharing the same API.
13. **Evaluate retrieval quality quantitatively** by constructing a labelled set of questions with known source passages and measuring recall at *k*, which would allow chunking and dimensionality choices to be compared with evidence rather than judgement.

---

## References

Grassi, P. A., Garcia, M. E. and Fenton, J. L. (2017) *NIST Special Publication 800-63-3: Digital Identity Guidelines*. Gaithersburg, MD: National Institute of Standards and Technology.

Ji, Z., Lee, N., Frieske, R., Yu, T., Su, D., Xu, Y., Ishii, E., Bang, Y., Madotto, A. and Fung, P. (2023) 'Survey of hallucination in natural language generation', *ACM Computing Surveys*, 55(12), pp. 1–38.

Jones, M., Bradley, J. and Sakimura, N. (2015) *RFC 7519: JSON Web Token (JWT)*. Internet Engineering Task Force.

Karpukhin, V., Oguz, B., Min, S., Lewis, P., Wu, L., Edunov, S., Chen, D. and Yih, W. (2020) 'Dense passage retrieval for open-domain question answering', in *Proceedings of the 2020 Conference on Empirical Methods in Natural Language Processing (EMNLP)*, pp. 6769–6781.

Kusupati, A., Bhatt, G., Rege, A., Wallingford, M., Sinha, A., Ramanujan, V., Howard-Snyder, W., Chen, K., Kakade, S., Jain, P. and Farhadi, A. (2022) 'Matryoshka representation learning', in *Advances in Neural Information Processing Systems 35*.

Lewis, P., Perez, E., Piktus, A., Petroni, F., Karpukhin, V., Goyal, N., Küttler, H., Lewis, M., Yih, W., Rocktäschel, T., Riedel, S. and Kiela, D. (2020) 'Retrieval-augmented generation for knowledge-intensive NLP tasks', in *Advances in Neural Information Processing Systems 33*, pp. 9459–9474.

Malkov, Y. A. and Yashunin, D. A. (2018) 'Efficient and robust approximate nearest neighbor search using hierarchical navigable small world graphs', *IEEE Transactions on Pattern Analysis and Machine Intelligence*, 42(4), pp. 824–836.

Pressman, R. S. and Maxim, B. R. (2019) *Software Engineering: A Practitioner's Approach*. 9th edn. New York: McGraw-Hill Education.

Reimers, N. and Gurevych, I. (2019) 'Sentence-BERT: sentence embeddings using Siamese BERT-networks', in *Proceedings of the 2019 Conference on Empirical Methods in Natural Language Processing (EMNLP-IJCNLP)*, pp. 3982–3992.

Sommerville, I. (2016) *Software Engineering*. 10th edn. Harlow: Pearson Education.

**Technical documentation consulted**

Git Documentation (no date). Available at: https://git-scm.com/doc (Accessed: [Access Date]).

Google (no date) *Gemini API: Embeddings and Text Generation*. Available at: https://ai.google.dev/gemini-api/docs (Accessed: [Access Date]).

Microsoft (no date) *ASP.NET Core Documentation* and *Entity Framework Core Documentation*. Available at: https://learn.microsoft.com/aspnet/core and https://learn.microsoft.com/ef/core (Accessed: [Access Date]).

pgvector contributors (no date) *pgvector: Open-source vector similarity search for Postgres*. Available at: https://github.com/pgvector/pgvector (Accessed: [Access Date]).

Google (no date) *Android Developers: Jetpack Compose*. Available at: https://developer.android.com/jetpack/compose (Accessed: [Access Date]).

---

# Appendices

## Appendix A: User Manual

### A.1 Getting Started

**Creating an account**

1. Open MRA. After the splash screen, the welcome screen appears.
2. Tap **Sign up**.
3. Enter your Ghanaian phone number. Any common format is accepted: `0552477942`, `+233 55 247 7942` or `552477942`.
4. Tap **Continue**. A four-digit code is sent by SMS. During a classroom demonstration the application runs in mock mode and the code is always **1234**; the screen displays a hint when this is the case.
5. Enter the code. If it does not arrive, tap **Resend**.
6. Choose a username and select your school from the list.
7. Tap **Finish**. You arrive at Home.

**Logging in later**

Tap **Log in**, enter your registered number, and enter the code you receive. If the number has no account, the application will tell you to sign up instead.

### A.2 Uploading a Document

1. On **Home**, tap **Upload**.
2. Tap **Choose file** and select a PDF from your device. Only PDF files are accepted, up to 50 MB.
3. Enter a title you will recognise later, for example "IT 302 Past Questions 2023".
4. Select the document type:
   - **Pasco** — past-question papers with questions, options and answers.
   - **Handout** — lecture notes written as prose.
   - **Manual** — laboratory or practical manuals.
   - **OnePager** — dense single-page summaries.
   Choosing correctly improves the quality of later answers, because the system splits each type differently.
5. Tap **Upload**. The document appears immediately with a **Queued** label.
6. The label changes to **Processing** and then to **Ready**. A long document takes longer. Wait for **Ready** before asking questions about it.

If the label becomes **Failed**, the file could not be read. The usual cause is a scanned or photographed PDF containing images rather than text.

### A.3 Asking Questions

1. Open the **Chat** tab.
2. Tap **New chat**.
3. Type your question in your own words. You do not need to match the wording of the document.
4. Send. The answer appears after a few seconds.
5. Tap **Sources** beneath the answer to see the exact passages from your documents that were used. Always check the answer against these passages.
6. Continue asking in the same thread. The conversation is saved and can be reopened from the Chat tab.

### A.4 Your Account

The **Account** tab shows your username, phone number and school. Tap **Log out** to end the session and return to the welcome screen; your documents and conversations remain and reappear when you log in again.

### A.5 Troubleshooting

| Problem | Likely cause | What to do |
|---|---|---|
| "No account is registered with this number" | You are logging in with a number you never registered | Sign up instead |
| "This number is already registered" | You are signing up with a registered number | Log in instead |
| The code never arrives | Network delay, or the demonstration is in mock mode | Tap Resend; in mock mode enter `1234` |
| The document stays at Processing | A long document, or the server lost connectivity to the embedding service | Wait; if it becomes Failed, re-upload |
| The status shows Ready but questions cannot be answered from it | The PDF is a scan with no readable text | Use a text-based PDF of the same material |
| "I cannot answer from the provided material" | Nothing relevant was found in your documents | Confirm the document is Ready and that it actually covers the topic |
| Answers are slow | The generation service is rate-limiting the request | Wait briefly and retry |

## Appendix B: Installation and Setup Guide

**Prerequisites**

- .NET 8 SDK
- Docker Desktop
- Android Studio with an emulator running API 26 or later
- A Google Gemini API key from https://aistudio.google.com/app/apikey

**Step 1 — Start the database**

```bash
docker compose up -d
```

This starts `pgvector/pgvector:pg16` on host port 5433 with database `ragdb`, user `raguser` and password `ragpassword`, and creates the `vector` extension.

**Step 2 — Configure secrets**

```bash
cd src/RagApi
dotnet user-secrets init
dotnet user-secrets set "Gemini:ApiKey" "YOUR_GEMINI_API_KEY"
```

For a demonstration, leave `HubtelOtp:UseMock` at its default of `true` so that the code `1234` is accepted for any number.

**Step 3 — Run the API**

```bash
cd src/RagApi
dotnet run
```

Migrations are applied automatically at startup. Swagger UI is available at `/swagger` in the Development environment.

**Step 4 — Run the Android client**

Set the backend address in `android/local.properties`:

```
MRA_API_BASE_URL=http://10.0.2.2:5235/
```

`10.0.2.2` is the host machine as seen from the Android emulator. Then:

```bash
cd android
./gradlew assembleDebug
```

or open `android/` in Android Studio and run the app.

## Appendix C: API Reference Summary

Base URL in development: `http://localhost:5235` (or `https://localhost:7000`). All protected endpoints require the header `Authorization: Bearer <accessToken>`.

**Upload a document**

```bash
curl -X POST http://localhost:5235/documents/upload \
  -H "Authorization: Bearer $TOKEN" \
  -F "title=Newtonian Mechanics" \
  -F "type=Handout" \
  -F "file=@mechanics.pdf;type=application/pdf"
```

```json
{ "documentId": "3f1d...", "status": "Pending" }
```

**Check status**

```bash
curl http://localhost:5235/documents/3f1d... -H "Authorization: Bearer $TOKEN"
```

```json
{
  "id": "3f1d...",
  "title": "Newtonian Mechanics",
  "type": "Handout",
  "originalFileName": "mechanics.pdf",
  "uploadedAt": "2026-06-05T04:50:00Z",
  "processedAt": "2026-06-05T04:51:12Z",
  "status": "Completed"
}
```

**Ask inside a conversation**

```bash
curl -X POST http://localhost:5235/conversations/{id}/ask \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{ "query": "What is Newton'\''s First Law?", "topK": 5 }'
```

```json
{
  "conversationId": "8ac2...",
  "message": {
    "role": "assistant",
    "content": "Newton's first law states that an object at rest stays at rest ...",
    "sources": [
      { "documentId": "3f1d...", "chunkText": "Newton's first law states that ..." }
    ]
  }
}
```

The complete, always-current specification is served by Swagger UI at `/swagger`.

## Appendix D: Oral Defence Demonstration Script

Total time: approximately eight minutes. Prepare beforehand by starting Docker and the API, launching the emulator, and having a text-based PASCO PDF ready on the emulator's storage.

| # | Action | Point to make to the panel |
|---|---|---|
| 1 | Show the running API and Swagger | The backend is a documented REST API, not a monolithic application |
| 2 | Sign up in the app with a Ghana number | Identity is a phone number, which suits the Ghanaian context |
| 3 | Enter `1234` | Mock OTP mode makes the demonstration independent of SMS delivery; the real integration is Hubtel |
| 4 | Choose a username and school | The school list is seeded from fifteen Ghanaian institutions |
| 5 | Upload a PASCO PDF | Note the immediate response: upload returns 202 and does not block |
| 6 | Point at the status pill advancing | A background worker is extracting, chunking and embedding off the request thread |
| 7 | While waiting, show the architecture slide | Explain the pipeline: extract, clean, chunk by type, embed, store as vectors |
| 8 | Once Ready, ask a question in your own words | Retrieval is semantic, so paraphrase works where keyword search fails |
| 9 | Expand Sources | Every answer discloses the passages behind it, so the student can verify against the lecturer's own words |
| 10 | Return to the chat list, reopen the thread | Conversations persist, with sources preserved |
| 11 | Log out and log in as a second account, then ask the same question | The second account cannot see the first account's material; isolation is enforced in the retrieval query |
| 12 | Close on limitations | State the OCR gap, the in-memory queue and the absence of an automated test suite before the panel raises them |

**Anticipated questions and prepared answers**

| Question | Answer |
|---|---|
| Why not just use ChatGPT? | It answers from general training data, not from the student's handout, and cannot cite the lecturer's material. MRA retrieves from the student's own documents and shows the passages used. |
| How do you know the answer really comes from my document? | The prompt contains only the retrieved chunks; those same chunks are returned to the interface and shown under Sources. |
| What stops me seeing another student's documents? | The retrieval query filters chunks to documents whose `user_id` matches the `sub` claim of the token, in the same SQL statement that ranks by distance. Requests for another user's resources return 404. |
| Why do you chunk past questions differently? | A question stem is meaningless without its options and answer. Splitting on paragraphs broke the block apart, so retrieval returned unusable fragments. |
| Why 1536 dimensions? | The embedding model supports configurable output dimensionality, so we trade a small amount of retrieval quality for smaller storage and faster distance computation. The database column width must match the configuration exactly. |
| What if Gemini is down? | Embedding and generation are behind `IEmbeddingService` and `ILlmService`, so a different provider can be substituted, but no alternative is currently implemented. Transient failures are retried with exponential backoff. |
| Why is there no foreign key on `document_chunks`? | It was a deliberate choice to keep the chunk store an independent append-only table that can be regenerated. The cost is that referential integrity is the application's responsibility, which is why a delete endpoint with cascade is on the recommendations list. |
| How did you test it? | Manually, at four levels: unit-level checks of the pure logic, integration tests through Swagger with SQL verification, system tests on the emulator, and an eight-step acceptance script run by three students. There is no automated suite yet; that is the first recommendation in Chapter Eight. |
| What would you do next? | Automated tests, then OCR for scanned papers, then a durable queue. |

## Appendix E: Supervision Log

| Meeting | Date | Milestone discussed | Supervisor feedback | Action taken |
|---|---|---|---|---|
| 1 | [Date] | Project proposal and scope | [Feedback] | [Action] |
| 2 | [Date] | Requirements and UML models | [Feedback] | [Action] |
| 3 | [Date] | Increment 1: ingestion pipeline | [Feedback] | [Action] |
| 4 | [Date] | Increment 2: retrieval and generation | [Feedback] | [Action] |
| 5 | [Date] | Increment 3: authentication and isolation | [Feedback] | [Action] |
| 6 | [Date] | Increment 4: Android client | [Feedback] | [Action] |
| 7 | [Date] | Testing and draft report | [Feedback] | [Action] |
| 8 | [Date] | Mock presentation | [Feedback] | [Action] |

*Complete this table from your logbook before submission.*

## Appendix F: Source Code Repository

| Item | Detail |
|---|---|
| Repository URL | [Repository URL] |
| Default branch | [Branch] |
| Backend path | `src/RagApi` |
| Android path | `android` |
| Access granted to | Augustine D. Yeboah ([Supervisor GitHub Handle]) |

The course requires that all code be submitted through a version control repository. Before submission, confirm that the repository has been created and pushed, that `appsettings.Development.json` contains no live API keys, that `uploads/`, `bin/`, `obj/` and Android `build/` directories are excluded by `.gitignore`, and that the supervisor has read access.

## Appendix G: Selected Source Listings

**G.1 The retrieval query with per-user isolation** — `src/RagApi/Services/VectorSearchService.cs`

```csharp
var userDocumentIds = await _dbContext.Documents
    .Where(d => d.UserId == userId)
    .Select(d => d.Id)
    .ToListAsync(cancellationToken);

if (userDocumentIds.Count == 0)
{
    return [];
}

var queryEmbedding = await _embeddingService.GenerateEmbeddingAsync(
    query, cancellationToken, EmbeddingTaskType.RetrievalQuery);
var queryVector = new Vector(queryEmbedding);

var results = await _dbContext.DocumentChunks
    .Where(c => c.Embedding != null && userDocumentIds.Contains(c.DocumentId))
    .OrderBy(c => c.Embedding!.CosineDistance(queryVector))
    .Take(topK)
    .ToListAsync(cancellationToken);
```

**G.2 Token-type authorisation policies** — `src/RagApi/Extensions/ServiceCollectionExtensions.cs`

```csharp
services.AddAuthorizationBuilder()
    .SetDefaultPolicy(new AuthorizationPolicyBuilder()
        .RequireAuthenticatedUser()
        .RequireClaim(TokenType.ClaimName, TokenType.Access)
        .Build())
    .AddPolicy(AuthPolicies.AccessToken, policy => policy
        .RequireAuthenticatedUser()
        .RequireClaim(TokenType.ClaimName, TokenType.Access))
    .AddPolicy(AuthPolicies.SignupToken, policy => policy
        .RequireAuthenticatedUser()
        .RequireClaim(TokenType.ClaimName, TokenType.Signup));
```

**G.3 The HNSW index** — `src/RagApi/Migrations/20260605045134_InitialCreate.cs`

```csharp
migrationBuilder.Sql(
    "CREATE INDEX IF NOT EXISTS idx_document_chunks_embedding " +
    "ON document_chunks USING hnsw (embedding vector_cosine_ops);");
```

**G.4 The background worker loop** — `src/RagApi/BackgroundJobs/DocumentProcessingWorker.cs`

```csharp
while (!stoppingToken.IsCancellationRequested)
{
    var documentId = await _queue.DequeueAsync(stoppingToken);

    try
    {
        using var scope = _scopeFactory.CreateScope();
        var processor = scope.ServiceProvider.GetRequiredService<IDocumentProcessor>();
        await processor.ProcessAsync(documentId, stoppingToken);
    }
    catch (Exception ex)
    {
        _logger.LogError(ex, "Unhandled error processing document {DocumentId}.", documentId);
    }
}
```

**G.5 Ghanaian phone-number normalisation** — `src/RagApi/Services/Auth/PhoneNumber.cs`

```csharp
var digits = new string((input ?? string.Empty).Where(char.IsDigit).ToArray());

return digits switch
{
    { Length: 12 } when digits.StartsWith(CountryCode) => digits,
    { Length: 10 } when digits.StartsWith('0') => CountryCode + digits[1..],
    { Length: 9 } => CountryCode + digits,
    _ => throw ApiException.BadRequest("Enter a valid Ghanaian phone number."),
};
```

---

*End of report.*
