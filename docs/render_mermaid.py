"""Extracts the Mermaid diagrams from the report and renders them to PNG.

Run with: python3 docs/render_mermaid.py
Requires: npx and @mermaid-js/mermaid-cli (downloaded on first run).

Figures land in docs/figures/figure-NN.png and are picked up automatically by
generate_docx.py. If rendering fails, the DOCX falls back to showing the
diagram source, so this step is optional.
"""

import re
import subprocess
import sys
from pathlib import Path

DOCS = Path(__file__).parent
REPORT = DOCS / "BT_ITS_25_002_report.md"
FIGURES = DOCS / "figures"

CONFIG = """{
  "theme": "neutral",
  "themeVariables": { "fontFamily": "Helvetica, Arial, sans-serif", "fontSize": "15px" },
  "flowchart": { "useMaxWidth": false, "htmlLabels": true },
  "sequence": { "useMaxWidth": false },
  "er": { "useMaxWidth": false },
  "class": { "useMaxWidth": false },
  "gantt": { "useMaxWidth": false }
}
"""


def main():
    blocks = re.findall(r"```mermaid\n(.*?)```", REPORT.read_text(), re.S)
    if not blocks:
        print("No mermaid blocks found.")
        return 1

    FIGURES.mkdir(exist_ok=True)
    config_path = FIGURES / "mermaid-config.json"
    config_path.write_text(CONFIG)

    failures = 0
    for index, source in enumerate(blocks, start=1):
        mmd = FIGURES / f"figure-{index:02d}.mmd"
        png = FIGURES / f"figure-{index:02d}.png"
        mmd.write_text(source)

        command = [
            "npx", "-y", "@mermaid-js/mermaid-cli@11",
            "-i", str(mmd),
            "-o", str(png),
            "-c", str(config_path),
            "-b", "white",
            "-s", "3",
        ]
        result = subprocess.run(command, capture_output=True, text=True)

        if result.returncode == 0 and png.exists():
            print(f"rendered {png.name}")
        else:
            failures += 1
            print(f"FAILED {png.name}: {result.stderr.strip().splitlines()[-1:] or result.stdout[-200:]}")

    print(f"\n{len(blocks) - failures} of {len(blocks)} diagrams rendered into {FIGURES}")
    return 1 if failures else 0


if __name__ == "__main__":
    sys.exit(main())
