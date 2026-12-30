import {
  BorderStyle,
  Document,
  HeadingLevel,
  Packer,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from 'docx';

export async function generateReviewDocxBuffer(session, findings) {
  const tableRows = [
    new TableRow({
      tableHeader: true,
      children: [
        headerCell('STT'),
        headerCell('Tiêu đề & Điều khoản'),
        headerCell('Mức độ'),
        headerCell('Phân tích rủi ro'),
      ],
    }),
    ...findings.map(
      (f, idx) =>
        new TableRow({
          children: [
            bodyCell(String(idx + 1)),
            bodyCell(`${f.tieu_de}\n(${f.bo_phan || 'Chung'})`),
            bodyCell(f.muc_do),
            bodyCell(f.noi_dung_phan_tich || ''),
          ],
        })
    ),
  ];

  const redlineParagraphs = [];
  for (const [idx, f] of findings.entries()) {
    redlineParagraphs.push(
      new Paragraph({
        heading: HeadingLevel.HEADING_3,
        spacing: { before: 240, after: 100 },
        children: [
          new TextRun({
            text: `${idx + 1}. [${f.muc_do}] ${f.tieu_de} — ${f.bo_phan || ''}`,
            bold: true,
          }),
        ],
      })
    );

    const edits = Array.isArray(f.de_xuat_sua) ? f.de_xuat_sua : [];
    if (edits.length === 0) {
      redlineParagraphs.push(
        new Paragraph({
          children: [new TextRun({ text: f.noi_dung_phan_tich || '' })],
        })
      );
      continue;
    }

    for (const edit of edits) {
      if (edit.van_ban_goc) {
        redlineParagraphs.push(
          new Paragraph({
            spacing: { before: 80, after: 40 },
            children: [
              new TextRun({ text: 'Bản gốc: ', bold: true }),
              new TextRun({
                text: edit.van_ban_goc,
                strike: true,
                color: 'DC2626',
              }),
            ],
          })
        );
      }
      if (edit.van_ban_moi) {
        redlineParagraphs.push(
          new Paragraph({
            spacing: { before: 40, after: 40 },
            children: [
              new TextRun({ text: 'Đề xuất sửa: ', bold: true }),
              new TextRun({
                text: edit.van_ban_moi,
                color: '15803D',
                bold: true,
              }),
            ],
          })
        );
      }
      if (edit.ly_do) {
        redlineParagraphs.push(
          new Paragraph({
            spacing: { before: 20, after: 120 },
            children: [
              new TextRun({ text: `Lý do: ${edit.ly_do}`, italics: true, color: '4B5563' }),
            ],
          })
        );
      }
    }
  }

  const doc = new Document({
    sections: [
      {
        children: [
          new Paragraph({
            heading: HeadingLevel.TITLE,
            children: [new TextRun({ text: `BÁO CÁO RÀ SOÁT HỢP ĐỒNG: ${session.title}`, bold: true })],
          }),
          new Paragraph({
            spacing: { after: 200 },
            children: [
              new TextRun({
                text: `Tệp gốc: ${session.original_filename} | Chế độ: ${session.quality}`,
                italics: true,
                color: '6B7280',
              }),
            ],
          }),
          new Paragraph({
            heading: HeadingLevel.HEADING_1,
            spacing: { before: 200, after: 100 },
            children: [new TextRun({ text: '1. Tóm tắt tổng quan', bold: true })],
          }),
          new Paragraph({
            spacing: { after: 200 },
            children: [new TextRun({ text: session.summary || 'Chưa có tóm tắt.' })],
          }),
          new Paragraph({
            heading: HeadingLevel.HEADING_1,
            spacing: { before: 200, after: 120 },
            children: [new TextRun({ text: '2. Bảng tổng hợp rủi ro', bold: true })],
          }),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: tableRows,
          }),
          new Paragraph({
            heading: HeadingLevel.HEADING_1,
            spacing: { before: 300, after: 120 },
            children: [new TextRun({ text: '3. Chi tiết đề xuất chỉnh sửa (Redline)', bold: true })],
          }),
          ...redlineParagraphs,
        ],
      },
    ],
  });

  return Packer.toBuffer(doc);
}

function headerCell(text) {
  return new TableCell({
    borders: {
      top: { style: BorderStyle.SINGLE, size: 1, color: 'D1D5DB' },
      bottom: { style: BorderStyle.SINGLE, size: 1, color: 'D1D5DB' },
      left: { style: BorderStyle.SINGLE, size: 1, color: 'D1D5DB' },
      right: { style: BorderStyle.SINGLE, size: 1, color: 'D1D5DB' },
    },
    children: [new Paragraph({ children: [new TextRun({ text, bold: true })] })],
  });
}

function bodyCell(text) {
  return new TableCell({
    borders: {
      top: { style: BorderStyle.SINGLE, size: 1, color: 'E5E7EB' },
      bottom: { style: BorderStyle.SINGLE, size: 1, color: 'E5E7EB' },
      left: { style: BorderStyle.SINGLE, size: 1, color: 'E5E7EB' },
      right: { style: BorderStyle.SINGLE, size: 1, color: 'E5E7EB' },
    },
    children: [new Paragraph({ children: [new TextRun({ text })] })],
  });
}
