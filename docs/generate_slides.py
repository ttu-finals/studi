"""Generates the BIT 333 oral defence deck.

Run with: python3 docs/generate_slides.py
Requires: pip install python-pptx
"""

import re
from pathlib import Path

from pptx import Presentation
from pptx.dml.color import RGBColor
from pptx.enum.text import PP_ALIGN
from pptx.util import Emu, Inches, Pt

OUTPUT = Path(__file__).with_name("BT_ITS_25_002_presentation.pptx")
REPORT = Path(__file__).with_name("BT_ITS_25_002_report.md")


def student_details():
    """Reads the presenter's name, index number and date from the report title block."""
    details = {"name": "[Student Name]", "index": "[Index Number]", "date": "[Date]"}
    if not REPORT.exists():
        return details

    head = REPORT.read_text().split("## Declaration")[0]
    date = re.search(r"\*\*Date of Submission:\*\*\s*(.+)", head)
    if date:
        details["date"] = date.group(1).strip().rstrip(".")

    block = re.search(r"\*\*Submitted by:\*\*\s*\n(.+?)(?=\n\s*\n|\n\*\*)", head, re.S)
    if block:
        entries = [
            re.sub(r"^\|?\s*|\s*\|?$", "", line).strip()
            for line in block.group(1).strip().split("\n")
            if line.strip() and not set(line.strip()) <= set("|-: ")
        ]
        entries = [e for e in entries if not e.lower().startswith(("field", "student name |"))]
        if entries:
            details["name"] = entries[0].split("|")[-1].strip() if "|" in entries[0] else entries[0]
        if len(entries) > 1:
            details["index"] = entries[1].split("|")[-1].strip() if "|" in entries[1] else entries[1]
    return details

NAVY = RGBColor(0x0F, 0x2A, 0x4A)
TEAL = RGBColor(0x0E, 0x7C, 0x86)
AMBER = RGBColor(0xE0, 0x8A, 0x1E)
INK = RGBColor(0x1C, 0x24, 0x33)
MUTED = RGBColor(0x5B, 0x66, 0x77)
PAPER = RGBColor(0xF7, 0xF9, 0xFB)
WHITE = RGBColor(0xFF, 0xFF, 0xFF)

SLIDE_W = Inches(13.333)
SLIDE_H = Inches(7.5)


def add_rect(slide, left, top, width, height, fill):
    shape = slide.shapes.add_shape(1, left, top, width, height)  # 1 = rectangle
    shape.fill.solid()
    shape.fill.fore_color.rgb = fill
    shape.line.fill.background()
    shape.shadow.inherit = False
    return shape


def add_text(slide, left, top, width, height, runs, align=PP_ALIGN.LEFT, spacing=Pt(10)):
    box = slide.shapes.add_textbox(left, top, width, height)
    frame = box.text_frame
    frame.word_wrap = True
    frame.margin_left = 0
    frame.margin_right = 0
    frame.margin_top = 0
    frame.margin_bottom = 0

    for index, spec in enumerate(runs):
        para = frame.paragraphs[0] if index == 0 else frame.add_paragraph()
        para.alignment = align
        para.space_after = spec.get("space_after", spacing)
        run = para.add_run()
        run.text = spec["text"]
        font = run.font
        font.name = "Calibri"
        font.size = spec.get("size", Pt(18))
        font.bold = spec.get("bold", False)
        font.italic = spec.get("italic", False)
        font.color.rgb = spec.get("color", INK)
    return box


def blank(prs):
    return prs.slides.add_slide(prs.slide_layouts[6])


def notes(slide, text):
    slide.notes_slide.notes_text_frame.text = text


def title_slide(prs, spec):
    slide = blank(prs)
    add_rect(slide, 0, 0, SLIDE_W, SLIDE_H, NAVY)
    add_rect(slide, 0, Inches(4.42), SLIDE_W, Inches(0.06), AMBER)

    add_text(
        slide,
        Inches(1.0),
        Inches(1.5),
        Inches(11.3),
        Inches(1.0),
        [{"text": spec["eyebrow"], "size": Pt(16), "bold": True, "color": AMBER}],
    )
    add_text(
        slide,
        Inches(1.0),
        Inches(2.05),
        Inches(11.3),
        Inches(2.2),
        [
            {"text": spec["title"], "size": Pt(44), "bold": True, "color": WHITE, "space_after": Pt(8)},
            {"text": spec["subtitle"], "size": Pt(22), "color": RGBColor(0xB9, 0xCD, 0xE0)},
        ],
    )
    add_text(
        slide,
        Inches(1.0),
        Inches(4.85),
        Inches(11.3),
        Inches(2.0),
        [{"text": line, "size": Pt(15), "color": RGBColor(0xD5, 0xE2, 0xEC), "space_after": Pt(6)} for line in spec["meta"]],
    )
    notes(slide, spec["notes"])
    return slide


def content_slide(prs, spec):
    slide = blank(prs)
    add_rect(slide, 0, 0, SLIDE_W, SLIDE_H, PAPER)
    add_rect(slide, 0, 0, SLIDE_W, Inches(1.28), NAVY)
    add_rect(slide, 0, Inches(1.28), SLIDE_W, Inches(0.05), AMBER)

    add_text(
        slide,
        Inches(0.75),
        Inches(0.30),
        Inches(11.9),
        Inches(0.95),
        [
            {"text": spec["kicker"], "size": Pt(12), "bold": True, "color": AMBER, "space_after": Pt(2)},
            {"text": spec["title"], "size": Pt(30), "bold": True, "color": WHITE},
        ],
    )
    return slide


def bullets_slide(prs, spec):
    slide = content_slide(prs, spec)
    size = spec.get("size", 19)
    space = spec.get("space", 14)
    runs = []
    for item in spec["bullets"]:
        if isinstance(item, tuple):
            head, body = item
            runs.append({"text": f"{head}", "size": Pt(size), "bold": True, "color": NAVY, "space_after": Pt(2)})
            runs.append({"text": body, "size": Pt(size - 3), "color": MUTED, "space_after": Pt(space)})
        else:
            runs.append({"text": f"•   {item}", "size": Pt(size), "color": INK, "space_after": Pt(space)})

    add_text(slide, Inches(0.95), Inches(1.85), Inches(11.5), Inches(5.1), runs)
    notes(slide, spec["notes"])
    return slide


def columns_slide(prs, spec):
    slide = content_slide(prs, spec)
    gap = Inches(0.4)
    count = len(spec["columns"])
    width = Emu(int((SLIDE_W - Inches(1.9) - gap * (count - 1)) / count))
    item_size = spec.get("item_size", 14)
    item_space = spec.get("item_space", 11)
    card_height = Inches(spec.get("card_height", 4.6))

    for index, column in enumerate(spec["columns"]):
        left = Emu(int(Inches(0.95) + index * (width + gap)))
        card = add_rect(slide, left, Inches(1.9), width, card_height, WHITE)
        card.line.color.rgb = RGBColor(0xDD, 0xE4, 0xEB)
        card.line.width = Pt(1)

        add_rect(slide, left, Inches(1.9), width, Inches(0.55), column.get("accent", TEAL))
        add_text(
            slide,
            Emu(int(left + Inches(0.25))),
            Inches(2.02),
            Emu(int(width - Inches(0.5))),
            Inches(0.4),
            [{"text": column["heading"], "size": Pt(16), "bold": True, "color": WHITE}],
        )
        add_text(
            slide,
            Emu(int(left + Inches(0.25))),
            Inches(2.70),
            Emu(int(width - Inches(0.5))),
            Emu(int(card_height - Inches(0.95))),
            [
                {"text": f"•   {line}", "size": Pt(item_size), "color": INK, "space_after": Pt(item_space)}
                for line in column["items"]
            ],
        )

    if spec.get("footnote"):
        add_text(
            slide,
            Inches(0.95),
            Inches(6.65),
            Inches(11.5),
            Inches(0.5),
            [{"text": spec["footnote"], "size": Pt(13), "italic": True, "color": MUTED}],
        )
    notes(slide, spec["notes"])
    return slide


def flow_slide(prs, spec):
    slide = content_slide(prs, spec)
    steps = spec["steps"]
    gap = Inches(0.22)
    width = Emu(int((SLIDE_W - Inches(1.9) - gap * (len(steps) - 1)) / len(steps)))
    top = Inches(2.5)

    for index, step in enumerate(steps):
        left = Emu(int(Inches(0.95) + index * (width + gap)))
        colour = TEAL if index % 2 == 0 else NAVY
        add_rect(slide, left, top, width, Inches(1.75), colour)
        add_text(
            slide,
            Emu(int(left + Inches(0.14))),
            Emu(int(top + Inches(0.18))),
            Emu(int(width - Inches(0.28))),
            Inches(1.4),
            [
                {"text": f"{index + 1}", "size": Pt(13), "bold": True, "color": AMBER, "space_after": Pt(3)},
                {"text": step["title"], "size": Pt(14), "bold": True, "color": WHITE, "space_after": Pt(4)},
                {"text": step["detail"], "size": Pt(11), "color": RGBColor(0xCF, 0xDE, 0xE8)},
            ],
        )

    add_text(
        slide,
        Inches(0.95),
        Inches(4.75),
        Inches(11.5),
        Inches(1.6),
        [{"text": f"•   {line}", "size": Pt(17), "color": INK, "space_after": Pt(12)} for line in spec["points"]],
    )
    notes(slide, spec["notes"])
    return slide


def table_slide(prs, spec):
    slide = content_slide(prs, spec)
    rows = len(spec["rows"]) + 1
    cols = len(spec["headers"])
    shape = slide.shapes.add_table(rows, cols, Inches(0.95), Inches(1.95), Inches(11.45), Inches(0.55 * rows))
    table = shape.table

    for index, width in enumerate(spec["widths"]):
        table.columns[index].width = Inches(width)

    for index, header in enumerate(spec["headers"]):
        cell = table.cell(0, index)
        cell.text = header
        cell.fill.solid()
        cell.fill.fore_color.rgb = NAVY
        para = cell.text_frame.paragraphs[0]
        para.runs[0].font.size = Pt(15)
        para.runs[0].font.bold = True
        para.runs[0].font.color.rgb = WHITE
        para.runs[0].font.name = "Calibri"

    for r, row in enumerate(spec["rows"], start=1):
        for c, value in enumerate(row):
            cell = table.cell(r, c)
            cell.text = value
            cell.fill.solid()
            cell.fill.fore_color.rgb = WHITE if r % 2 else RGBColor(0xEE, 0xF3, 0xF7)
            para = cell.text_frame.paragraphs[0]
            para.runs[0].font.size = Pt(13)
            para.runs[0].font.color.rgb = INK
            para.runs[0].font.name = "Calibri"
            para.runs[0].font.bold = c == 0

    if spec.get("footnote"):
        add_text(
            slide,
            Inches(0.95),
            Inches(6.72),
            Inches(11.5),
            Inches(0.5),
            [{"text": spec["footnote"], "size": Pt(13), "italic": True, "color": MUTED}],
        )
    notes(slide, spec["notes"])
    return slide


def closing_slide(prs, spec):
    slide = blank(prs)
    add_rect(slide, 0, 0, SLIDE_W, SLIDE_H, NAVY)
    add_rect(slide, Inches(0.95), Inches(2.35), Inches(1.6), Inches(0.07), AMBER)
    add_text(
        slide,
        Inches(0.95),
        Inches(1.55),
        Inches(11.4),
        Inches(1.0),
        [{"text": spec["title"], "size": Pt(40), "bold": True, "color": WHITE}],
    )
    add_text(
        slide,
        Inches(0.95),
        Inches(2.85),
        Inches(11.4),
        Inches(3.4),
        [{"text": f"•   {line}", "size": Pt(17), "color": RGBColor(0xD5, 0xE2, 0xEC), "space_after": Pt(14)} for line in spec["lines"]],
    )
    add_text(
        slide,
        Inches(0.95),
        Inches(6.35),
        Inches(11.4),
        Inches(0.6),
        [{"text": spec["footer"], "size": Pt(17), "bold": True, "color": AMBER}],
    )
    notes(slide, spec["notes"])
    return slide


def build():
    prs = Presentation()
    prs.slide_width = SLIDE_W
    prs.slide_height = SLIDE_H
    student = student_details()

    title_slide(prs, {
        "eyebrow": "BIT 333 — MINI PROJECT IV — ORAL DEFENCE",
        "title": "MRA: A Retrieval-Augmented Mobile Revision Assistant",
        "subtitle": "Answering student questions from their own lecture PDFs",
        "meta": [
            f"Presented by: {student['name']}   |   Index Number: {student['index']}",
            "Supervisor: Augustine D. Yeboah",
            "Department of Computer Science, Faculty of Applied Arts and Technology",
            f"Takoradi Technical University   |   Second Semester, 2025/2026   |   {student['date']}",
        ],
        "notes": (
            f"Good morning. My name is {student['name']} and this is my BIT 333 Mini Project IV, "
            "supervised by Mr Augustine Danquah Yeboah.\n\n"
            "I built MRA, a Mobile Revision Assistant. In one sentence: a student uploads their own "
            "lecture PDFs and past questions, then asks questions in plain English and gets answers "
            "generated only from those documents, with the exact source passages shown.\n\n"
            "I will cover the problem, my objectives, the design, the implementation, how I tested it, "
            "a live demonstration, and the limitations. Please hold questions for the end."
        ),
    })

    bullets_slide(prs, {
        "kicker": "PROBLEM",
        "title": "Students hold the material but cannot query it",
        "bullets": [
            ("Revision material is a pile of PDFs.",
             "Handouts, PASCO papers, lab manuals and one-pagers arrive through WhatsApp and end up scattered across the phone."),
            ("Keyword search fails on paraphrase.",
             "A PDF reader matches literal strings. Ask about 'cache coherence' and you will miss the passage titled 'keeping copies consistent'."),
            ("Search covers one file at a time.",
             "A single revision question often spans a handout, a past paper and a summary."),
            ("General AI chatbots are not grounded in course material.",
             "They answer from training data, cannot cite your lecturer's handout, and may contradict the marking scheme."),
            ("Students will not pool private documents.",
             "Any acceptable solution must keep each student's library strictly private."),
        ],
        "notes": (
            "Start with the reality of revision in a Ghanaian university. Students are not short of material; "
            "they are short of a way to search it.\n\n"
            "Emphasise the paraphrase point, because it is the technical heart of the project. Literal search "
            "fails whenever the student's wording differs from the document's wording, which is almost always.\n\n"
            "The last two bullets are what rule out the obvious alternatives: a general chatbot is not grounded "
            "in the lecturer's material, and a shared corpus is not acceptable to students."
        ),
    })

    columns_slide(prs, {
        "kicker": "AIM AND OBJECTIVES",
        "title": "What the project set out to do",
        "columns": [
            {
                "heading": "Aim",
                "accent": AMBER,
                "items": [
                    "Let a student upload personal revision PDFs and receive natural-language answers "
                    "generated strictly from those documents, with the supporting passages disclosed "
                    "alongside every answer.",
                ],
            },
            {
                "heading": "Objectives 1 to 4",
                "items": [
                    "Analyse the revision workflow and derive requirements",
                    "Design the architecture, UML models and a normalised schema with vector storage",
                    "Implement a secure API: OTP auth, upload, ingestion, retrieval, generation",
                    "Implement an Android client using Clean Architecture",
                ],
            },
            {
                "heading": "Objectives 5 to 7",
                "items": [
                    "Enforce strict per-user data isolation",
                    "Test at unit, integration, system and acceptance levels",
                    "Document the system technically and for end users, and defend it",
                ],
            },
        ],
        "notes": (
            "Read the aim once, slowly. It contains the two claims the panel will test: answers come only "
            "from the student's documents, and the sources are always disclosed.\n\n"
            "The seven objectives map directly onto the chapters of the report, so if a panel member asks "
            "'where did you demonstrate objective five', point to the isolation tests in Chapter Six."
        ),
    })

    columns_slide(prs, {
        "kicker": "SCOPE",
        "title": "Deliberate boundaries",
        "columns": [
            {
                "heading": "In scope",
                "items": [
                    "Phone OTP signup and login, JWT sessions",
                    "PDF upload up to 50 MB, four document types",
                    "Asynchronous extraction, cleaning, chunking, embedding",
                    "Vector retrieval restricted to the caller's documents",
                    "Grounded answers with disclosed sources",
                    "Persistent chat threads",
                    "Android client covering the full flow",
                ],
            },
            {
                "heading": "Out of scope",
                "accent": MUTED,
                "items": [
                    "OCR for scanned, image-only PDFs",
                    "Formats other than PDF",
                    "Sharing documents between students",
                    "iOS and web clients",
                    "Automated grading or question generation",
                    "Offline operation",
                    "Payments or institutional billing",
                ],
            },
        ],
        "footnote": "Scope was fixed at the proposal stage and held for the whole semester; nothing on the right was attempted and abandoned.",
        "notes": (
            "Be explicit that the right-hand column was excluded by decision, not by failure. Panels reward "
            "a candidate who defended a boundary.\n\n"
            "OCR is the one the panel is most likely to probe. The honest answer: the text layer covers typed "
            "handouts and typed past papers, which is the majority of the corpus, and OCR is the first "
            "functional item on my future-work list."
        ),
    })

    flow_slide(prs, {
        "kicker": "METHODOLOGY",
        "title": "Agile, five demonstrable increments",
        "steps": [
            {"title": "Ingestion", "detail": "Upload, extract, clean, chunk, embed, store"},
            {"title": "Retrieval", "detail": "Semantic search and grounded answers"},
            {"title": "Identity", "detail": "OTP, JWT, per-user scoping"},
            {"title": "Mobile", "detail": "Android client, full flow"},
            {"title": "Closure", "detail": "Testing, UAT, documentation"},
        ],
        "points": [
            "Agile rather than Waterfall: chunking behaviour on real PASCO papers could only be learned by running real papers through the pipeline.",
            "Each increment ended in something demonstrable at a supervision meeting, matching the assessment structure of the course.",
            "Requirements were elicited from eight fellow students, from analysis of real handouts and past papers, and from competitor review.",
        ],
        "notes": (
            "Justify the process choice rather than just naming it. Two reasons carry the most weight.\n\n"
            "First, the requirements were genuinely unknown at the start: I revised the PASCO chunking "
            "strategy only after seeing what real past-question papers look like once extracted.\n\n"
            "Second, the course itself is iterative — progress reports and supervision meetings are 15 per cent "
            "of the mark — so a process that produces a demonstrable increment every few weeks fits.\n\n"
            "If asked why not Waterfall: with Waterfall I would have had nothing running until very late, and "
            "the chunking mistake would have been discovered too late to fix cheaply."
        ),
    })

    bullets_slide(prs, {
        "kicker": "ARCHITECTURE",
        "title": "Three tiers, two external services",
        "bullets": [
            ("Presentation — Android, Kotlin and Jetpack Compose.",
             "Clean Architecture with data, domain and presentation layers; Hilt for injection, Retrofit for HTTP, DataStore for the token."),
            ("Application — ASP.NET Core 8 Web API.",
             "Controllers depend on service interfaces only; FluentValidation guards input; a hosted BackgroundService runs ingestion off the request thread."),
            ("Data — PostgreSQL 16 with pgvector, plus the file system.",
             "Metadata and 1536-dimension embeddings in one database; PDF binaries on disk at uploads/documents/{userId}/{documentId}.pdf."),
            ("External — Google Gemini and Hubtel OTP.",
             "Both behind interfaces (IEmbeddingService, ILlmService, IHubtelOtpClient), so either can be substituted without touching callers."),
        ],
        "notes": (
            "Walk the tiers top to bottom, then make the one architectural point that matters most: every "
            "dependency crosses an interface, and all wiring happens in ServiceCollectionExtensions.\n\n"
            "That is what allowed the mock OTP provider to exist: the same AuthService talks to either the real "
            "Hubtel client or the mock, and knows the difference only through configuration.\n\n"
            "If asked why PDFs are on disk and not in the database: the binary is read exactly once during "
            "processing, so storing it in PostgreSQL would bloat backups for no benefit."
        ),
    })

    flow_slide(prs, {
        "kicker": "PIPELINE, PART ONE",
        "title": "Ingestion runs in the background",
        "steps": [
            {"title": "Upload", "detail": "Validate, save to disk, insert Pending row"},
            {"title": "Queue", "detail": "Channel of Guid; 202 Accepted returned"},
            {"title": "Extract", "detail": "PdfPig, page by page"},
            {"title": "Clean", "detail": "Strip headers, footers, null bytes"},
            {"title": "Chunk", "detail": "Strategy chosen by document type"},
            {"title": "Embed", "detail": "Gemini, 1536 dims, store vectors"},
        ],
        "points": [
            "The upload endpoint never waits for embedding: a 50-page handout is around 100 embedding calls, which would time out on mobile data.",
            "The worker processes each job in its own dependency-injection scope, and a failure marks that document Failed without stopping the worker.",
            "Status moves Pending → Processing → Completed, and the mobile UI shows it as Queued → Processing → Ready.",
        ],
        "notes": (
            "This is the most important architectural decision in the project, so give it time.\n\n"
            "Explain the arithmetic: a moderately sized handout produces roughly a hundred chunks and each "
            "chunk needs one call to the embedding API. If that ran inside the HTTP request the student would "
            "sit on a spinner for minutes and the connection would drop on Ghanaian mobile data.\n\n"
            "So upload does five cheap things — validate, save the file, insert a Pending row, enqueue the id, "
            "return 202 — and a hosted BackgroundService does the expensive work.\n\n"
            "The cost of this decision is that the interface must show state that would otherwise be invisible, "
            "which is why every document card carries a status pill."
        ),
    })

    flow_slide(prs, {
        "kicker": "PIPELINE, PART TWO",
        "title": "Answering a question is retrieval, then generation",
        "steps": [
            {"title": "Question", "detail": "Student asks in their own words"},
            {"title": "Embed query", "detail": "Same model, RETRIEVAL_QUERY task type"},
            {"title": "Filter", "detail": "Only this user's document ids"},
            {"title": "Rank", "detail": "Cosine distance, HNSW index, top k"},
            {"title": "Ground", "detail": "PromptBuilder assembles the context"},
            {"title": "Generate", "detail": "gemini-2.5-flash returns the answer"},
        ],
        "points": [
            "Retrieval is semantic, not lexical: the query and the passages are compared as vectors, so paraphrase works.",
            "The prompt contains only the retrieved passages and the question; if nothing is retrieved it says '(no relevant context found)'.",
            "The same passages that grounded the answer are returned to the app and shown under Sources, so the student can verify the answer.",
        ],
        "notes": (
            "This is Retrieval-Augmented Generation as described by Lewis and colleagues in 2020: retrieve "
            "from a trusted corpus first, then generate conditioned on what was retrieved.\n\n"
            "Two details worth stating. First, task typing: the same model is told whether it is embedding a "
            "document or a query, which handles the asymmetry between a question and a declarative passage.\n\n"
            "Second, disclosure is structural, not cosmetic. RagQueryService returns the chunks alongside the "
            "answer, so the app cannot show an answer without also having its sources."
        ),
    })

    table_slide(prs, {
        "kicker": "KEY DESIGN DECISION",
        "title": "Chunking depends on the document type",
        "headers": ["Type", "Structure of the source", "Strategy", "Why"],
        "widths": [1.7, 3.6, 2.6, 3.55],
        "rows": [
            ["Pasco", "Question stem, lettered options, answer line", "One chunk per whole question block", "A stem without its options is unusable"],
            ["Handout", "Continuous prose in paragraphs", "One chunk per paragraph", "A paragraph is one idea"],
            ["Manual", "Procedural prose and steps", "One chunk per paragraph", "Same shape as a handout"],
            ["OnePager", "Dense, compressed summary", "One chunk per sentence", "Each sentence is a separate fact"],
        ],
        "footnote": "Strategy pattern: four IDocumentChunkingStrategy implementations selected at runtime by DocumentChunkingStrategyFactory.",
        "notes": (
            "This slide is where the panel sees domain thinking rather than tutorial-following.\n\n"
            "Tell the story: early on I chunked everything by paragraph. On PASCO papers that split the question "
            "stem away from its options, so retrieval returned fragments that were meaningless on their own and "
            "the answers were poor.\n\n"
            "Fixing it meant recognising that a past-question paper has a structure — a stem, options, and an "
            "answer line that terminates the block. The PASCO strategy buffers lines and emits one chunk when it "
            "sees the answer line.\n\n"
            "Adding a fifth document type means adding one class, not editing existing code. That is the Strategy "
            "pattern doing its job."
        ),
    })

    bullets_slide(prs, {
        "kicker": "DATABASE",
        "title": "Vectors live inside PostgreSQL, and that is deliberate",
        "bullets": [
            ("Seven tables, third normal form.",
             "schools, users, otp_sessions, documents, document_chunks, conversations, messages. School names are stored once and referenced, not duplicated per user."),
            ("The embedding column is vector(1536), indexed with HNSW.",
             "CREATE INDEX ... USING hnsw (embedding vector_cosine_ops) — created by raw SQL in the migration, because EF Core cannot model HNSW."),
            ("Cosine distance, the <=> operator.",
             "Cosine compares orientation rather than magnitude, which is the right measure for text embeddings; Pgvector.EntityFrameworkCore translates CosineDistance into <=>."),
            ("One database means isolation is enforced by the query itself.",
             "The ownership filter and the distance ranking are in the same SQL statement. With a separate vector database, privacy would depend on remembering to apply a metadata filter in a second system."),
        ],
        "notes": (
            "Lead with the normalisation answer because it is a likely question: the schema is in third normal "
            "form, with one documented denormalisation — messages.sources_json holds the source passages as a "
            "JSONB snapshot, because they are an immutable record of what the model was shown and are never "
            "queried independently.\n\n"
            "Then make the architectural point. Choosing pgvector over Pinecone or Milvus was partly operational "
            "simplicity, but mainly security: because the vectors are in the same database as the metadata, the "
            "user filter is part of the ranking query. A privacy breach would require the SQL itself to be wrong.\n\n"
            "If asked why 1536 dimensions: the model supports configurable output dimensionality, so I traded a "
            "little retrieval quality for smaller storage and faster comparison. The column width and the "
            "configuration value must match exactly."
        ),
    })

    columns_slide(prs, {
        "kicker": "SECURITY",
        "title": "Identity, tokens and strict isolation",
        "columns": [
            {
                "heading": "Phone-first identity",
                "items": [
                    "Ghanaian numbers normalised to 233XXXXXXXXX",
                    "OTP delivered by Hubtel; mock provider accepts 1234 offline",
                    "Login fails for unregistered numbers; signup fails for registered ones",
                ],
            },
            {
                "heading": "Two kinds of token",
                "accent": AMBER,
                "items": [
                    "Signed JWTs carrying a token_type claim",
                    "Access token for the application; short-lived signup token only for profile completion",
                    "Separate authorisation policies, so a signup token cannot reach any other endpoint",
                ],
            },
            {
                "heading": "Isolation, proven",
                "items": [
                    "User id always taken from the token, never from the client",
                    "Retrieval filters chunks to the caller's documents",
                    "Another user's resource returns 404, not 403, so existence is not disclosed",
                    "Path traversal blocked at the storage layer",
                ],
            },
        ],
        "notes": (
            "Phone numbers rather than email because in Ghana a phone number is the more reliable identifier "
            "and is already the identity anchor students use for mobile money.\n\n"
            "The token_type claim is the detail worth dwelling on. After verifying a signup code the user has "
            "proven they own the number but has no account yet, so they receive a signup token that satisfies "
            "only the signup policy. They cannot use it to upload documents.\n\n"
            "On the 404 rather than 403 decision: returning 403 would confirm that the resource exists and "
            "belongs to someone else. Returning 404 tells an attacker nothing.\n\n"
            "Be ready to concede that SMS OTP is a restricted authenticator by NIST's classification, and that "
            "this is an accepted trade for accessibility given the data is the student's own handouts."
        ),
    })

    bullets_slide(prs, {
        "kicker": "MOBILE CLIENT",
        "title": "Android in Clean Architecture",
        "bullets": [
            ("Data layer.",
             "Retrofit MraApi, AuthInterceptor that attaches the bearer token to every request, DTOs, repository implementations, and TokenStore backed by DataStore."),
            ("Domain layer.",
             "Platform-independent models, repository interfaces, and an AppResult wrapper so failures cross layers as values rather than exceptions."),
            ("Presentation layer.",
             "Compose screens and view models: Splash, Hero, Login, Signup, OTP, Profile, and a three-tab shell of Home, Chat and Account."),
            ("Interface decisions that follow from the architecture.",
             "A status pill on every document card because ingestion is asynchronous; sources collapsed behind an expander so the answer stays readable but the evidence stays available."),
        ],
        "notes": (
            "Keep this brief; the panel will see the app running in two slides' time.\n\n"
            "The point to make is that no screen and no view model ever handles the token directly. "
            "AuthInterceptor attaches it, so authentication is a cross-cutting concern rather than something "
            "each screen re-implements.\n\n"
            "If asked about the emulator address: 10.0.2.2 is how the emulator reaches the host machine, and "
            "cleartext to that address is permitted only through the development network-security configuration."
        ),
    })

    table_slide(prs, {
        "kicker": "TESTING",
        "title": "Four levels, verified manually",
        "headers": ["Level", "How it was done", "Coverage", "Outcome"],
        "widths": [2.2, 4.5, 2.4, 2.35],
        "rows": [
            ["Unit", "Crafted inputs through the pure logic components", "21 cases: phone normalisation, validators, cleaner, four chunkers, prompt, tokens", "All as expected"],
            ["Integration", "Swagger and curl, verified against SQL and logs", "12 cases plus 6 isolation cases", "All as expected"],
            ["System", "Android emulator against a local backend", "16 end-to-end cases", "All as expected"],
            ["Acceptance", "8-step script run unaided by 3 students", "Signup to logout with their own PDFs", "All passed, 3 findings"],
        ],
        "footnote": "Stated plainly: there is no automated test project in the repository. All verification was manual, and no coverage percentage is claimed.",
        "notes": (
            "Do not hide the footnote — say it out loud before the panel finds it. There is no xUnit project; "
            "everything in this table was verified by hand through Swagger, SQL inspection, logs and the emulator.\n\n"
            "Then show that I know why that matters and what it costs: the components in the unit row are pure "
            "functions, which are exactly the cheapest things to automate, so converting them into an xUnit "
            "project is the first recommendation in Chapter Eight.\n\n"
            "The isolation row is the one to emphasise if time is short: two accounts, and account B could not "
            "list, fetch, or get an answer from account A's document.\n\n"
            "Six defects were found and fixed during testing, including null bytes breaking PostgreSQL inserts "
            "and the background worker resolving a scoped DbContext from the root provider."
        ),
    })

    bullets_slide(prs, {
        "kicker": "DEMONSTRATION",
        "title": "Live walkthrough",
        "size": 17,
        "space": 11,
        "bullets": [
            "Sign up with a Ghana number and enter the code 1234 — mock OTP mode, so the demo does not depend on SMS delivery.",
            "Choose a username and a school from the seeded list of fifteen Ghanaian institutions.",
            "Upload a past-question PDF and note that the response is immediate: the pill reads Queued.",
            "Watch the pill advance to Processing and then to Ready as the background worker extracts, chunks and embeds.",
            "Ask a question in my own words, not the paper's words, and read the grounded answer.",
            "Expand Sources to show the exact passages from my document that produced that answer.",
            "Log in as a second account and ask the same question: nothing is found, because isolation is enforced in the retrieval query.",
        ],
        "notes": (
            "Before the session: docker compose up -d, dotnet run, emulator launched, a text-based PDF already "
            "on the emulator's storage, and a second account already registered so the isolation step is quick.\n\n"
            "While the document is processing, do not stand in silence — that is the moment to explain the "
            "pipeline slide again.\n\n"
            "Choose the question carefully: it must be answerable from the document but phrased differently from "
            "the document, so the panel sees semantic retrieval rather than keyword matching.\n\n"
            "Finish on the isolation demonstration. It is the most convincing thirty seconds in the whole demo.\n\n"
            "If the network fails, fall back to the screenshots in the appendix and narrate the same sequence."
        ),
    })

    table_slide(prs, {
        "kicker": "RESULTS",
        "title": "Objectives against outcomes",
        "headers": ["Objective", "Status", "Evidence"],
        "widths": [5.6, 2.2, 3.65],
        "rows": [
            ["1. Analyse workflow, establish requirements", "Achieved", "Student interviews and document analysis"],
            ["2. Design architecture, UML, normalised schema", "Achieved", "8 design figures, 3NF schema"],
            ["3. Implement a secure API", "Achieved", "18 endpoints"],
            ["4. Implement an Android client", "Achieved", "9 screens, 3 layers"],
            ["5. Enforce per-user isolation", "Achieved", "6 isolation test cases"],
            ["6. Test at four levels", "Partially achieved", "Manual only, no automated suite"],
            ["7. Document and defend", "Achieved", "This report and defence"],
        ],
        "notes": (
            "Six of seven objectives fully achieved, one partially. Say that plainly.\n\n"
            "Objective six is marked partially achieved because all four levels of testing were carried out but "
            "none of it is automated. Claiming full achievement there would be dishonest and the panel would "
            "find the gap by opening the repository.\n\n"
            "Three results are worth naming as engineering wins: asynchronous ingestion kept uploads responsive "
            "at around a second regardless of document length; type-aware chunking visibly improved retrieval on "
            "past papers; and header removal stopped a repeated running title from consuming retrieval slots."
        ),
    })

    columns_slide(prs, {
        "kicker": "HONEST ASSESSMENT",
        "title": "Limitations and what I would do next",
        "item_size": 13,
        "item_space": 9,
        "card_height": 4.9,
        "columns": [
            {
                "heading": "Limitations",
                "accent": MUTED,
                "items": [
                    "No OCR: a scanned paper yields no text yet still reports Ready",
                    "No automated test suite",
                    "In-memory queue: jobs are lost on restart, single instance only",
                    "No foreign key between documents and chunks",
                    "Single provider for both embedding and generation",
                    "No conversation memory; no relevance threshold on retrieval",
                    "7-day tokens with no server-side revocation",
                ],
            },
            {
                "heading": "Next steps, in priority order",
                "accent": TEAL,
                "items": [
                    "Add an xUnit project over the pure logic, then integration tests",
                    "Mark text-less PDFs as Failed with a clear message",
                    "Add OCR for photographed past papers",
                    "Replace the channel with a durable queue and retries",
                    "Batch the embedding calls to cut ingestion time",
                    "Add a distance threshold so the system can say 'not covered'",
                    "Add refresh tokens and shorter access-token lifetimes",
                ],
            },
        ],
        "notes": (
            "Raise the limitations before the panel does. It converts a weakness into evidence of judgement.\n\n"
            "The scanned-PDF issue is the one a user actually hit during acceptance testing: the document reached "
            "Ready with zero chunks and the student could not understand why their question went unanswered. "
            "The fix is small — detect empty extraction and mark it Failed with a clear message — and it is "
            "second on the priority list precisely because it is cheap and user-visible.\n\n"
            "On the in-memory queue: it is a Channel of Guid, so if the process restarts mid-job that document "
            "is stranded. Fine for a single-instance project, not acceptable for production, and the fix is a "
            "durable queue.\n\n"
            "Note that the priority order is not the order of technical interest — it is the order of value."
        ),
    })

    closing_slide(prs, {
        "title": "Conclusion",
        "lines": [
            "MRA answers a student's questions from their own revision PDFs, and shows the source passages every time.",
            "Three decisions carried the project: asynchronous ingestion, type-aware chunking, and keeping the vectors inside PostgreSQL so isolation is a property of the query.",
            "The full engineering cycle was applied: requirements traced to components, design modelled before construction, a 3NF schema, and four levels of testing.",
            "The main shortfall — no automated test suite — is stated openly and is the first item of future work.",
        ],
        "footer": "Thank you. I welcome your questions.",
        "notes": (
            "Close on the three engineering decisions rather than on a feature list, because those are what "
            "distinguish this from a tutorial project.\n\n"
            "End by inviting questions and stay standing near the laptop so any request to see something again "
            "can be answered live.\n\n"
            "Most likely questions and short answers:\n"
            "• Why not just use ChatGPT? It is not grounded in the lecturer's handout and cannot cite it.\n"
            "• How do I know the answer came from my document? The prompt contains only the retrieved chunks, "
            "and those same chunks are shown under Sources.\n"
            "• What stops me seeing another student's files? The retrieval query filters on the user id taken "
            "from the token, in the same statement that ranks by distance.\n"
            "• Why chunk past questions differently? A stem without its options is unusable when retrieved alone.\n"
            "• What if Gemini goes down? Both calls sit behind interfaces so a provider can be swapped, but no "
            "alternative is implemented yet; transient failures are retried with exponential backoff.\n"
            "• How did you test it? Manually, at four levels; the automated suite is the first recommendation."
        ),
    })

    prs.save(OUTPUT)
    print(f"Wrote {OUTPUT} with {len(prs.slides.__iter__.__self__._sldIdLst)} slides")


if __name__ == "__main__":
    build()
