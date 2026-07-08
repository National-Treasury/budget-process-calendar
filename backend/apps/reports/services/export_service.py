from __future__ import annotations

import csv
from io import BytesIO, StringIO
from xml.sax.saxutils import escape
from zipfile import ZIP_DEFLATED, ZipFile


class ExportService:
    @staticmethod
    def to_csv(*, headers: list[str], rows: list[list[str]]) -> str:
        buffer = StringIO()
        writer = csv.writer(buffer)
        writer.writerow(headers)
        for row in rows:
            writer.writerow(row)
        return buffer.getvalue()

    @staticmethod
    def _pdf_escape(value: str) -> str:
        return str(value).replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")

    @classmethod
    def to_pdf(cls, *, title: str, headers: list[str], rows: list[list[str]]) -> bytes:
        return cls.to_pdf_sections(
            title=title,
            headers=headers,
            sections=[{"title": "", "rows": rows}],
        )

    @classmethod
    def to_pdf_sections(cls, *, title: str, headers: list[str], sections: list[dict[str, object]]) -> bytes:
        page_width = 842
        page_height = 595
        margin = 36
        table_width = page_width - (margin * 2)
        column_widths = [206, 90, 85, 110, 143, 101]
        row_limit_note = ""
        total_rows = sum(len(section.get("rows", [])) for section in sections)
        remaining_rows = 500
        visible_sections: list[dict[str, object]] = []
        for section in sections:
            section_rows = list(section.get("rows", []))
            if not section_rows or remaining_rows <= 0:
                continue
            visible_rows = section_rows[:remaining_rows]
            visible_sections.append({"title": section.get("title", ""), "rows": visible_rows})
            remaining_rows -= len(visible_rows)
        if total_rows > 500:
            row_limit_note = f"Showing first 500 of {total_rows} processes."

        def text(value: str, x: float, y: float, *, size: int = 9, font: str = "F1", color: str = "0 0 0") -> str:
            return f"{color} rg BT /{font} {size} Tf {x:.2f} {y:.2f} Td ({cls._pdf_escape(value)}) Tj ET"

        def rect(x: float, y: float, width: float, height: float, color: str) -> str:
            return f"{color} rg {x:.2f} {y:.2f} {width:.2f} {height:.2f} re f"

        def line(x1: float, y1: float, x2: float, y2: float, color: str = "0.88 0.90 0.86", width: float = 0.5) -> str:
            return f"{color} RG {width:.2f} w {x1:.2f} {y1:.2f} m {x2:.2f} {y2:.2f} l S"

        def wrap(value: str, max_chars: int, max_lines: int = 3) -> list[str]:
            words = str(value or "-").split()
            lines: list[str] = []
            current = ""
            for word in words:
                candidate = f"{current} {word}".strip()
                if len(candidate) <= max_chars:
                    current = candidate
                    continue
                if current:
                    lines.append(current)
                current = word[:max_chars]
                if len(lines) == max_lines:
                    break
            if current and len(lines) < max_lines:
                lines.append(current)
            if not lines:
                lines = ["-"]
            if len(lines) == max_lines and len(" ".join(words)) > len(" ".join(lines)):
                lines[-1] = f"{lines[-1][: max_chars - 3]}..."
            return lines

        def add_report_header(commands: list[str], page_number: int, total_pages_hint: str = "") -> float:
            y = page_height - margin
            commands.append(rect(0, page_height - 16, page_width, 16, "0.03 0.09 0.05"))
            commands.append(text("National Treasury", margin, y, size=8, font="F2", color="0.55 0.43 0.12"))
            commands.append(text(title, margin, y - 24, size=18, font="F2", color="0.05 0.09 0.16"))
            if row_limit_note:
                commands.append(text(row_limit_note, margin, y - 43, size=8, color="0.55 0.11 0.05"))
            footer = f"Page {page_number}{total_pages_hint}"
            commands.append(text(footer, page_width - margin - 60, 24, size=8, color="0.45 0.50 0.56"))
            return y - 70

        def add_table_header(commands: list[str], y: float) -> float:
            commands.append(rect(margin, y - 22, table_width, 24, "0.05 0.16 0.09"))
            x = margin + 10
            for header, width in zip(headers, column_widths):
                commands.append(text(header, x, y - 14, size=8, font="F2", color="1 1 1"))
                x += width
            return y - 28

        pages: list[str] = []
        commands: list[str] = []
        page_number = 1
        y = add_report_header(commands, page_number)

        if not visible_sections:
            y = add_table_header(commands, y)
            commands.append(rect(margin, y - 42, table_width, 42, "0.98 0.98 0.97"))
            commands.append(text("No processes matched the selected filters.", margin + 14, y - 24, size=10, color="0.34 0.38 0.45"))

        for section in visible_sections:
            rows = list(section.get("rows", []))

            if y < 120:
                pages.append("\n".join(commands))
                page_number += 1
                commands = []
                y = add_report_header(commands, page_number)

            y = add_table_header(commands, y)

            for row in rows:
                wrapped_cells = [
                    wrap(str(row[0] or ""), 34, 3),
                    wrap(str(row[1] or ""), 14, 2),
                    wrap(str(row[2] or ""), 15, 2),
                    wrap(str(row[3] or ""), 18, 2),
                    wrap(str(row[4] or ""), 22, 2),
                    wrap(str(row[5] or ""), 14, 2),
                ]
                row_height = max(34, 15 + max(len(cell) for cell in wrapped_cells) * 11)
                if y - row_height < 46:
                    pages.append("\n".join(commands))
                    page_number += 1
                    commands = []
                    y = add_report_header(commands, page_number)
                    y = add_table_header(commands, y)

                commands.append(rect(margin, y - row_height + 4, table_width, row_height, "0.99 0.99 0.98"))
                commands.append(line(margin, y - row_height + 4, margin + table_width, y - row_height + 4))
                x = margin + 10
                for cell_lines, width in zip(wrapped_cells, column_widths):
                    line_y = y - 12
                    for cell_line in cell_lines:
                        commands.append(text(cell_line, x, line_y, size=8, color="0.10 0.14 0.20"))
                        line_y -= 11
                    x += width
                y -= row_height

        pages.append("\n".join(commands))

        objects: list[bytes] = [
            b"<< /Type /Catalog /Pages 2 0 R >>",
            f"<< /Type /Pages /Kids [{' '.join(f'{3 + index * 2} 0 R' for index in range(len(pages)))}] /Count {len(pages)} >>".encode("latin-1"),
        ]
        for index, page_content in enumerate(pages):
            page_object_id = 3 + index * 2
            content_object_id = page_object_id + 1
            objects.append(
                (
                    f"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 {page_width} {page_height}] "
                    f"/Resources << /Font << /F1 {3 + len(pages) * 2} 0 R /F2 {4 + len(pages) * 2} 0 R >> >> "
                    f"/Contents {content_object_id} 0 R >>"
                ).encode("latin-1")
            )
            content_bytes = page_content.encode("latin-1", errors="replace")
            objects.append(b"<< /Length " + str(len(content_bytes)).encode("latin-1") + b" >>\nstream\n" + content_bytes + b"\nendstream")
        objects.append(b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>")
        objects.append(b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>")

        output = BytesIO()
        output.write(b"%PDF-1.4\n")
        offsets: list[int] = []
        for object_id, object_body in enumerate(objects, start=1):
            offsets.append(output.tell())
            output.write(f"{object_id} 0 obj\n".encode("latin-1"))
            output.write(object_body)
            output.write(b"\nendobj\n")
        xref_offset = output.tell()
        output.write(f"xref\n0 {len(objects) + 1}\n".encode("latin-1"))
        output.write(b"0000000000 65535 f \n")
        for offset in offsets:
            output.write(f"{offset:010d} 00000 n \n".encode("latin-1"))
        output.write(f"trailer\n<< /Size {len(objects) + 1} /Root 1 0 R >>\nstartxref\n{xref_offset}\n%%EOF".encode("latin-1"))
        return output.getvalue()

    @staticmethod
    def _column_label(index: int) -> str:
        # Converts 1-based index to Excel column label (A, B, ..., AA, AB, ...).
        label = ""
        current = index
        while current > 0:
            current, remainder = divmod(current - 1, 26)
            label = chr(65 + remainder) + label
        return label

    @classmethod
    def _build_sheet_xml(cls, *, headers: list[str], rows: list[list[str]]) -> str:
        xml_rows: list[str] = []
        all_rows = [headers, *rows]

        for row_index, row_values in enumerate(all_rows, start=1):
            cells: list[str] = []
            for col_index, value in enumerate(row_values, start=1):
                cell_ref = f"{cls._column_label(col_index)}{row_index}"
                text = "" if value is None else str(value)
                cells.append(
                    f'<c r="{cell_ref}" t="inlineStr"><is><t>{escape(text)}</t></is></c>'
                )
            xml_rows.append(f"<row r=\"{row_index}\">{''.join(cells)}</row>")

        return (
            '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
            '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
            f"<sheetData>{''.join(xml_rows)}</sheetData>"
            "</worksheet>"
        )

    @classmethod
    def to_xlsx(cls, *, headers: list[str], rows: list[list[str]], sheet_name: str = "Export") -> bytes:
        workbook_xml = (
            '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
            '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" '
            'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">'
            f'<sheets><sheet name="{escape(sheet_name)}" sheetId="1" r:id="rId1"/></sheets>'
            "</workbook>"
        )
        workbook_rels_xml = (
            '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
            '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
            '<Relationship Id="rId1" '
            'Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" '
            'Target="worksheets/sheet1.xml"/>'
            "</Relationships>"
        )
        root_rels_xml = (
            '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
            '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
            '<Relationship Id="rId1" '
            'Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" '
            'Target="xl/workbook.xml"/>'
            "</Relationships>"
        )
        content_types_xml = (
            '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
            '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
            '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
            '<Default Extension="xml" ContentType="application/xml"/>'
            '<Override PartName="/xl/workbook.xml" '
            'ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>'
            '<Override PartName="/xl/worksheets/sheet1.xml" '
            'ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>'
            "</Types>"
        )
        sheet_xml = cls._build_sheet_xml(headers=headers, rows=rows)

        output = BytesIO()
        with ZipFile(output, "w", ZIP_DEFLATED) as archive:
            archive.writestr("[Content_Types].xml", content_types_xml)
            archive.writestr("_rels/.rels", root_rels_xml)
            archive.writestr("xl/workbook.xml", workbook_xml)
            archive.writestr("xl/_rels/workbook.xml.rels", workbook_rels_xml)
            archive.writestr("xl/worksheets/sheet1.xml", sheet_xml)
        return output.getvalue()


ExportServiceInstance = ExportService()
