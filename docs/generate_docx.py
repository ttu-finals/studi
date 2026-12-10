"""Converts the BIT 333 report from Markdown into a submission-ready Word document.

Run with: python3 docs/generate_docx.py
Requires: pip install python-docx

Diagrams: if docs/figures/figure-NN.png exists (produced by render_mermaid.py) it is
embedded as the figure. Otherwise the diagram source is inserted in a monospace block
so nothing is silently lost.
"""

import re
from pathlib import Path

from docx import Document
from docx.enum.section import WD_SECTION
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH, WD_BREAK
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Inches, Pt, RGBColor

DOCS = Path(__file__).parent
SOURCE = DOCS / "BT_ITS_25_002_report.md"
OUTPUT = DOCS / "BT_ITS_25_002_report.docx"
FIGURES = DOCS / "figures"

BODY_FONT = "Times New Roman"
CODE_FONT = "Consolas"
BODY_SIZE = Pt(12)
NAVY = RGBColor(0x0F, 0x2A, 0x4A)
INK = RGBColor(0x00, 0x00, 0x00)
MUTED = RGBColor(0x44, 0x4A, 0x54)

PAGE_WIDTH_IN = 6.0  # printable width with the margins set below

# Sections that should begin on a fresh page.
PAGE_BREAK_BEFORE = {
    "Declaration",
    "Abstract",
    "Acknowledgements",
    "Table of Contents",
    "List of Figures",
    "List of Abbreviations",
    "References",
}


# --------------------------------------------------------------------------- helpers


def set_run_font(run, name=BODY_FONT, size=BODY_SIZE, bold=False, italic=False, color=INK):
    run.font.name = name
    run.font.size = size
    run.font.bold = bold
    run.font.italic = italic
    run.font.color.rgb = color
    rpr = run._element.get_or_add_rPr()
    rfonts = rpr.find(qn("w:rFonts"))
    if rfonts is None:
        rfonts = OxmlElement("w:rFonts")
        rpr.append(rfonts)
    for attr in ("w:ascii", "w:hAnsi", "w:cs", "w:eastAsia"):
        rfonts.set(qn(attr), name)


def shade(element, hex_fill):
    shd = OxmlElement("w:shd")
    shd.set(qn("w:val"), "clear")
    shd.set(qn("w:color"), "auto")
    shd.set(qn("w:fill"), hex_fill)
    element.append(shd)


def add_field(paragraph, instruction, placeholder=""):
    run = paragraph.add_run()
    begin = OxmlElement("w:fldChar")
    begin.set(qn("w:fldCharType"), "begin")
    run._element.append(begin)

    run = paragraph.add_run()
    instr = OxmlElement("w:instrText")
    instr.set(qn("xml:space"), "preserve")
    instr.text = instruction
    run._element.append(instr)

    run = paragraph.add_run()
    sep = OxmlElement("w:fldChar")
    sep.set(qn("w:fldCharType"), "separate")
    run._element.append(sep)

    if placeholder:
        run = paragraph.add_run(placeholder)
        set_run_font(run, size=Pt(11), italic=True, color=MUTED)

    run = paragraph.add_run()
    end = OxmlElement("w:fldChar")
    end.set(qn("w:fldCharType"), "end")
    run._element.append(end)


INLINE = re.compile(r"(\*\*.+?\*\*|(?<![\*\w])\*[^*\n]+?\*(?!\*)|`[^`]+?`|\[[^\]]+?\]\([^)]+?\))")


def add_inline(paragraph, text, size=BODY_SIZE, color=INK, base_bold=False, base_italic=False):
    """Renders bold, italic, inline code and links inside a paragraph."""
    for piece in INLINE.split(text):
        if not piece:
            continue
        if piece.startswith("**") and piece.endswith("**"):
            run = paragraph.add_run(piece[2:-2])
            set_run_font(run, size=size, bold=True, italic=base_italic, color=color)
        elif piece.startswith("`") and piece.endswith("`"):
            run = paragraph.add_run(piece[1:-1])
            set_run_font(run, name=CODE_FONT, size=Pt(size.pt - 1.5), color=color)
        elif piece.startswith("[") and "](" in piece:
            label = piece[1 : piece.index("](")]
            run = paragraph.add_run(label)
            set_run_font(run, size=size, bold=base_bold, italic=base_italic, color=color)
        elif piece.startswith("*") and piece.endswith("*") and len(piece) > 2:
            run = paragraph.add_run(piece[1:-1])
            set_run_font(run, size=size, bold=base_bold, italic=True, color=color)
        else:
            run = paragraph.add_run(piece)
            set_run_font(run, size=size, bold=base_bold, italic=base_italic, color=color)


def strip_markup(text):
    text = re.sub(r"\[([^\]]+)\]\([^)]+\)", r"\1", text)
    return text.replace("**", "").replace("`", "").strip()


# --------------------------------------------------------------------------- document setup


def build_document():
    doc = Document()

    normal = doc.styles["Normal"]
    normal.font.name = BODY_FONT
    normal.font.size = BODY_SIZE
    normal.element.rPr.rFonts.set(qn("w:eastAsia"), BODY_FONT)
    normal.paragraph_format.line_spacing = 1.5
    normal.paragraph_format.space_after = Pt(6)

    for level, size in ((1, 18), (2, 15), (3, 13), (4, 12)):
        style = doc.styles[f"Heading {level}"]
        style.font.name = BODY_FONT
        style.font.size = Pt(size)
        style.font.bold = True
        style.font.color.rgb = NAVY if level <= 2 else INK
        style.paragraph_format.space_before = Pt(16 if level <= 2 else 12)
        style.paragraph_format.space_after = Pt(8)
        style.paragraph_format.line_spacing = 1.2
        style.paragraph_format.keep_with_next = True

    for name in ("List Bullet", "List Number"):
        style = doc.styles[name]
        style.font.name = BODY_FONT
        style.font.size = BODY_SIZE
        style.paragraph_format.line_spacing = 1.3
        style.paragraph_format.space_after = Pt(4)

    section = doc.sections[0]
    section.page_width = Inches(8.27)   # A4
    section.page_height = Inches(11.69)
    section.left_margin = Inches(1.25)  # binding edge
    section.right_margin = Inches(1.0)
    section.top_margin = Inches(1.0)
    section.bottom_margin = Inches(1.0)

    return doc


def add_page_numbers(doc):
    footer = doc.sections[-1].footer
    paragraph = footer.paragraphs[0]
    paragraph.alignment = WD_ALIGN_PARAGRAPH.CENTER
    add_field(paragraph, " PAGE ")
    for run in paragraph.runs:
        set_run_font(run, size=Pt(10), color=MUTED)


# --------------------------------------------------------------------------- block writers


def add_code_block(doc, lines, caption=None):
    text = "\n".join(lines).rstrip()
    paragraph = doc.add_paragraph()
    fmt = paragraph.paragraph_format
    fmt.left_indent = Inches(0.25)
    fmt.right_indent = Inches(0.1)
    fmt.space_before = Pt(6)
    fmt.space_after = Pt(10)
    fmt.line_spacing = 1.0

    shade(paragraph._p.get_or_add_pPr(), "F2F4F7")

    for index, line in enumerate(text.split("\n")):
        run = paragraph.add_run(line)
        set_run_font(run, name=CODE_FONT, size=Pt(9.5), color=INK)
        if index < len(text.split("\n")) - 1:
            run.add_break()

    if caption:
        note = doc.add_paragraph()
        note.paragraph_format.space_after = Pt(12)
        add_inline(note, caption, size=Pt(10), color=MUTED, base_italic=True)


def add_figure(doc, index, source_lines):
    png = FIGURES / f"figure-{index:02d}.png"
    if png.exists():
        paragraph = doc.add_paragraph()
        paragraph.alignment = WD_ALIGN_PARAGRAPH.CENTER
        paragraph.paragraph_format.space_before = Pt(6)
        paragraph.paragraph_format.space_after = Pt(12)
        run = paragraph.add_run()

        from PIL import Image  # available alongside python-docx in this environment

        with Image.open(png) as image:
            width_px, height_px = image.size
        width_in = min(PAGE_WIDTH_IN, 6.0)
        height_in = width_in * height_px / width_px
        if height_in > 7.8:  # keep tall diagrams on one page
            height_in = 7.8
            width_in = height_in * width_px / height_px
        run.add_picture(str(png), width=Inches(width_in))
        return True

    add_code_block(
        doc,
        source_lines,
        caption="Diagram source (Mermaid). Run docs/render_mermaid.py to embed this as an image.",
    )
    return False


def add_table(doc, rows):
    header, body = rows[0], rows[1:]
    table = doc.add_table(rows=len(body) + 1, cols=len(header))
    table.style = "Table Grid"
    table.alignment = WD_TABLE_ALIGNMENT.CENTER
    table.autofit = True

    for index, cell_text in enumerate(header):
        cell = table.cell(0, index)
        cell.text = ""
        paragraph = cell.paragraphs[0]
        paragraph.paragraph_format.space_after = Pt(2)
        paragraph.paragraph_format.line_spacing = 1.0
        run = paragraph.add_run(strip_markup(cell_text))
        set_run_font(run, size=Pt(10.5), bold=True)
        shade(cell._tc.get_or_add_tcPr(), "DCE3EB")

    for r, row in enumerate(body, start=1):
        for c in range(len(header)):
            value = row[c] if c < len(row) else ""
            cell = table.cell(r, c)
            cell.text = ""
            paragraph = cell.paragraphs[0]
            paragraph.paragraph_format.space_after = Pt(2)
            paragraph.paragraph_format.line_spacing = 1.0
            add_inline(paragraph, value, size=Pt(10.5))

    spacer = doc.add_paragraph()
    spacer.paragraph_format.space_after = Pt(10)
    spacer.paragraph_format.line_spacing = 1.0


def parse_table_row(line):
    return [cell.strip() for cell in line.strip().strip("|").split("|")]


# --------------------------------------------------------------------------- title page


def parse_front_matter(lines):
    """Reads the Markdown title block so edits to names and dates flow into the DOCX."""
    fields = {}
    institution = []
    submitted_by = []
    capturing = False

    for raw in lines:
        line = raw.strip()
        if not line or line in {"---", "***"}:
            continue

        if line.startswith("# "):
            fields["report_title"] = strip_markup(line[2:])
            continue

        match = re.match(r"^\*\*(.+?):?\*\*\s*(.*)$", line)
        if match:
            key, value = match.group(1).strip().rstrip(":"), strip_markup(match.group(2))
            capturing = key.lower() == "submitted by"
            if value:
                fields[key.lower()] = value
            continue

        if line.startswith("|"):
            cells = [c.strip() for c in line.strip("|").split("|")]
            if capturing and len(cells) == 2 and cells[0].lower() not in {"field", ""} and set(cells[1]) - set("-: "):
                submitted_by.append(f"{strip_markup(cells[0])}: {strip_markup(cells[1])}")
            continue

        if capturing:
            submitted_by.append(strip_markup(line))
        elif line.isupper():
            institution.append(line)

    fields["institution"] = institution
    fields["submitted_by"] = submitted_by
    return fields


def write_title_page(doc, lines):
    front = parse_front_matter(lines)

    def centered(text, size, bold=False, space=10, color=INK):
        paragraph = doc.add_paragraph()
        paragraph.alignment = WD_ALIGN_PARAGRAPH.CENTER
        paragraph.paragraph_format.space_after = Pt(space)
        paragraph.paragraph_format.line_spacing = 1.2
        run = paragraph.add_run(text)
        set_run_font(run, size=Pt(size), bold=bold, color=color)

    institution = front["institution"] or [
        "TAKORADI TECHNICAL UNIVERSITY",
        "FACULTY OF APPLIED ARTS AND TECHNOLOGY",
        "DEPARTMENT OF COMPUTER SCIENCE",
    ]
    centered(institution[0], 16, bold=True, space=4, color=NAVY)
    for line in institution[1:]:
        centered(line, 12, bold=True, space=4)
    doc.paragraphs[-1].paragraph_format.space_after = Pt(30)

    title = front.get("project title") or front.get("report_title", "")
    head, _, tail = title.partition(" for ")
    centered(head.upper(), 17, bold=True, space=4, color=NAVY)
    if tail:
        centered(f"FOR {tail.upper()}", 17, bold=True, space=4, color=NAVY)
    doc.paragraphs[-1].paragraph_format.space_after = Pt(26)

    centered("FINAL PROJECT REPORT", 13, bold=True, space=6)
    course = front.get("course code and title", "BIT 333 — Mini Project IV")
    weight = front.get("course weight", "")
    centered(f"{course}  |  {weight}" if weight else course, 12, space=4)
    if front.get("programme"):
        centered(front["programme"], 12, space=4)
    if front.get("academic year"):
        centered(front["academic year"], 12, space=28)

    if front["submitted_by"]:
        centered("SUBMITTED BY", 12, bold=True, space=6)
        centered(front["submitted_by"][0], 13, bold=True, space=4)
        for line in front["submitted_by"][1:]:
            centered(line, 12, space=4)
        doc.paragraphs[-1].paragraph_format.space_after = Pt(26)

    if front.get("supervisor"):
        centered("SUPERVISOR", 12, bold=True, space=6)
        name, _, affiliation = front["supervisor"].partition(",")
        centered(name.strip(), 13, bold=True, space=4)
        if affiliation.strip():
            centered(affiliation.strip(), 12, space=4)
        doc.paragraphs[-1].paragraph_format.space_after = Pt(28)

    if front.get("date of submission"):
        centered(front["date of submission"], 12, space=0)

    doc.add_paragraph().add_run().add_break(WD_BREAK.PAGE)


# --------------------------------------------------------------------------- main conversion


def convert():
    lines = SOURCE.read_text().split("\n")
    doc = build_document()
    add_page_numbers(doc)

    # The Markdown title block is replaced by a formatted title page.
    start = next(i for i, line in enumerate(lines) if line.startswith("## Declaration"))
    write_title_page(doc, lines[:start])

    index = start
    figure_index = 0
    skip_until_heading = False
    first_h1_seen = False
    rendered_figures = 0

    while index < len(lines):
        line = lines[index]
        stripped = line.strip()

        if stripped.startswith("#"):
            skip_until_heading = False
        elif skip_until_heading:
            index += 1
            continue

        # ----- headings
        if stripped.startswith("#### "):
            doc.add_heading(strip_markup(stripped[5:]), level=4)
            index += 1
            continue

        if stripped.startswith("### "):
            doc.add_heading(strip_markup(stripped[4:]), level=3)
            index += 1
            continue

        if stripped.startswith("## "):
            title = strip_markup(stripped[3:])
            if any(title.startswith(name) for name in PAGE_BREAK_BEFORE):
                doc.add_paragraph().add_run().add_break(WD_BREAK.PAGE)
            doc.add_heading(title, level=2)

            if title == "Table of Contents":
                paragraph = doc.add_paragraph()
                paragraph.paragraph_format.space_before = Pt(6)
                add_field(
                    paragraph,
                    ' TOC \\o "1-3" \\h \\z \\u ',
                    "Right-click here and choose Update Field to build the table of contents.",
                )
                skip_until_heading = True
            index += 1
            continue

        if stripped.startswith("# "):
            title = strip_markup(stripped[2:])
            if first_h1_seen:
                doc.add_paragraph().add_run().add_break(WD_BREAK.PAGE)
            first_h1_seen = True
            doc.add_heading(title, level=1)
            index += 1
            continue

        # ----- fenced blocks
        if stripped.startswith("```"):
            language = stripped[3:].strip()
            block = []
            index += 1
            while index < len(lines) and not lines[index].strip().startswith("```"):
                block.append(lines[index])
                index += 1
            index += 1

            if language == "mermaid":
                figure_index += 1
                if add_figure(doc, figure_index, block):
                    rendered_figures += 1
            else:
                add_code_block(doc, block)
            continue

        # ----- tables
        if stripped.startswith("|") and index + 1 < len(lines) and set(lines[index + 1].strip()) <= set("|-: "):
            rows = [parse_table_row(stripped)]
            index += 2
            while index < len(lines) and lines[index].strip().startswith("|"):
                rows.append(parse_table_row(lines[index].strip()))
                index += 1
            add_table(doc, rows)
            continue

        # ----- rules and blanks
        if stripped in {"---", "***", ""}:
            index += 1
            continue

        # ----- lists
        bullet = re.match(r"^[-*]\s+(.*)$", stripped)
        numbered = re.match(r"^(\d+)\.\s+(.*)$", stripped)
        if bullet or numbered:
            style = "List Bullet" if bullet else "List Number"
            content = bullet.group(1) if bullet else numbered.group(2)
            paragraph = doc.add_paragraph(style=style)
            add_inline(paragraph, content)
            index += 1
            continue

        # ----- block quote
        if stripped.startswith("> "):
            paragraph = doc.add_paragraph()
            paragraph.paragraph_format.left_indent = Inches(0.35)
            add_inline(paragraph, stripped[2:], size=Pt(11), color=MUTED, base_italic=True)
            index += 1
            continue

        # ----- ordinary paragraph (join soft-wrapped lines)
        buffer = [stripped]
        index += 1
        while index < len(lines):
            nxt = lines[index].strip()
            if not nxt or nxt.startswith(("#", "|", "```", "- ", "> ")) or re.match(r"^\d+\.\s", nxt):
                break
            buffer.append(nxt)
            index += 1

        text = " ".join(buffer)
        paragraph = doc.add_paragraph()
        paragraph.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY

        # Standalone bold lines act as figure/table captions.
        if text.startswith("**") and text.endswith("**") and text.count("**") == 2:
            paragraph.alignment = WD_ALIGN_PARAGRAPH.CENTER
            paragraph.paragraph_format.space_before = Pt(8)
            paragraph.paragraph_format.space_after = Pt(4)
            run = paragraph.add_run(text[2:-2])
            set_run_font(run, size=Pt(11), bold=True, color=NAVY)
        else:
            add_inline(paragraph, text)

    doc.save(OUTPUT)

    total_figures = figure_index
    print(f"Wrote {OUTPUT}")
    print(f"  figures embedded as images: {rendered_figures} of {total_figures}")
    if rendered_figures < total_figures:
        print("  (run docs/render_mermaid.py to replace the remaining diagram sources with images)")


if __name__ == "__main__":
    convert()
