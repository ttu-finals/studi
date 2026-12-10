from docx import Document
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.shared import Pt

VITALS = [
    ("Blood Pressure", "125/76", "mmHg"),
    ("Temperature", "36.4", "\u00b0C"),
    ("Height", "184", "cm"),
    ("Weight", "82", "kg"),
    ("Pulse", "74", "bpm"),
    ("BMI", "24.2", "kg/m\u00b2"),
]

document = Document()

title = document.add_heading("Nagel Hospital", level=0)
title.alignment = WD_ALIGN_PARAGRAPH.CENTER

subtitle = document.add_paragraph("Patient Vital Signs Record")
subtitle.alignment = WD_ALIGN_PARAGRAPH.CENTER
subtitle_run = subtitle.runs[0]
subtitle_run.bold = True
subtitle_run.font.size = Pt(13)

table = document.add_table(rows=1, cols=3)
table.style = "Light Grid Accent 1"
table.alignment = WD_TABLE_ALIGNMENT.CENTER

header = table.rows[0].cells
for cell, text in zip(header, ("Measurement", "Value", "Unit")):
    cell.text = text
    for run in cell.paragraphs[0].runs:
        run.bold = True

for name, value, unit in VITALS:
    row = table.add_row().cells
    row[0].text = name
    row[1].text = value
    row[2].text = unit

document.save("Nagel Hospital.docx")
