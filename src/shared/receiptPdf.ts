import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from 'pdf-lib'
import type { HandReceiptData } from './receiptUtils'

const PAGE_WIDTH = 612
const PAGE_HEIGHT = 792
const MARGIN_X = 36
const FORM_WIDTH = PAGE_WIDTH - MARGIN_X * 2
const LINE = rgb(0, 0, 0)
const TEXT = rgb(0, 0, 0)

function drawLabel(page: PDFPage, font: PDFFont, text: string, x: number, y: number, size = 8): void {
  page.drawText(text, { x, y, size, font, color: TEXT })
}

function drawValue(
  page: PDFPage,
  font: PDFFont,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  size = 10
): void {
  if (!text) return
  let value = text
  while (value.length > 0 && font.widthOfTextAtSize(value, size) > maxWidth) {
    value = value.slice(0, -1)
  }
  if (value !== text && value.length > 1) {
    value = `${value.slice(0, -1)}…`
  }
  page.drawText(value, { x, y, size, font, color: TEXT })
}

function drawBox(
  page: PDFPage,
  x: number,
  y: number,
  width: number,
  height: number
): void {
  page.drawRectangle({
    x,
    y,
    width,
    height,
    borderColor: LINE,
    borderWidth: 0.8
  })
}

export async function generateHandReceiptPdf(data: HandReceiptData): Promise<Uint8Array> {
  const pdf = await PDFDocument.create()
  const page = pdf.addPage([PAGE_WIDTH, PAGE_HEIGHT])
  const font = await pdf.embedFont(StandardFonts.Helvetica)
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold)
  const italic = await pdf.embedFont(StandardFonts.HelveticaOblique)

  let top = PAGE_HEIGHT - 42

  drawLabel(page, font, 'Rank:', MARGIN_X + 135, top, 8)
  drawValue(page, font, data.rank, MARGIN_X + 168, top - 1, 70, 10)
  drawLabel(page, font, 'MI:', MARGIN_X + 242, top, 8)
  drawValue(page, font, data.mi, MARGIN_X + 262, top - 1, 24, 10)
  drawLabel(page, font, 'First Name:', MARGIN_X + 292, top, 8)
  drawValue(page, font, data.firstName, MARGIN_X + 350, top - 1, 70, 10)
  drawLabel(page, font, 'Last Name:', MARGIN_X + 424, top, 8)
  drawValue(page, font, data.lastName, MARGIN_X + 482, top - 1, 90, 10)

  top -= 18
  const ackHeight = 20
  const ackBottom = top - ackHeight
  drawBox(page, MARGIN_X, ackBottom, FORM_WIDTH, ackHeight)
  page.drawText(
    'I acknowledge receipt of responsibility IAW AFI 23-111 for the items described below and will return them by the return date indicated',
    {
      x: MARGIN_X + 6,
      y: ackBottom + 6,
      size: 7.5,
      font: italic,
      color: TEXT
    }
  )

  const row1Height = 42
  const row1Bottom = ackBottom - row1Height
  drawBox(page, MARGIN_X, row1Bottom, FORM_WIDTH, row1Height)
  const colPhone = MARGIN_X + 250
  const colIssuedBy = MARGIN_X + 390
  page.drawLine({
    start: { x: colPhone, y: row1Bottom },
    end: { x: colPhone, y: row1Bottom + row1Height },
    thickness: 0.8,
    color: LINE
  })
  page.drawLine({
    start: { x: colIssuedBy, y: row1Bottom },
    end: { x: colIssuedBy, y: row1Bottom + row1Height },
    thickness: 0.8,
    color: LINE
  })
  drawLabel(page, font, 'ISSUED TO: SIGNATURE', MARGIN_X + 6, row1Bottom + row1Height - 12)
  drawLabel(page, font, 'DUTY PHONE', colPhone + 6, row1Bottom + row1Height - 12)
  drawLabel(page, font, 'ISSUED BY', colIssuedBy + 6, row1Bottom + row1Height - 12)
  drawValue(page, font, data.dutyPhone, colPhone + 6, row1Bottom + 10, 128, 10)
  drawValue(page, bold, data.issuedBy, colIssuedBy + 6, row1Bottom + 10, 140, 10)

  const row2Height = 42
  const row2Bottom = row1Bottom - row2Height
  drawBox(page, MARGIN_X, row2Bottom, FORM_WIDTH, row2Height)
  const colAcct = MARGIN_X + 250
  const colIssueDate = MARGIN_X + 360
  const colReturnDate = MARGIN_X + 455
  for (const x of [colAcct, colIssueDate, colReturnDate]) {
    page.drawLine({
      start: { x, y: row2Bottom },
      end: { x, y: row2Bottom + row2Height },
      thickness: 0.8,
      color: LINE
    })
  }
  drawLabel(page, font, 'ISSUED TO NAME, GRADE, ORGN (Type or print)', MARGIN_X + 6, row2Bottom + row2Height - 12)
  drawLabel(page, font, 'ORGN ACCT NO.', colAcct + 6, row2Bottom + row2Height - 12)
  drawLabel(page, font, 'DATE OF ISSUE', colIssueDate + 6, row2Bottom + row2Height - 12)
  drawLabel(page, font, 'RETURN DATE', colReturnDate + 6, row2Bottom + row2Height - 12)
  drawValue(page, font, data.issuedToLine, MARGIN_X + 6, row2Bottom + 10, 236, 9)
  drawValue(page, font, data.orgAccountNumber, colAcct + 6, row2Bottom + 10, 98, 10)
  drawValue(page, font, data.dateOfIssue, colIssueDate + 6, row2Bottom + 10, 84, 10)
  drawValue(page, font, data.returnDate, colReturnDate + 6, row2Bottom + 10, 80, 10)

  const headerHeight = 18
  const headerBottom = row2Bottom - headerHeight
  drawBox(page, MARGIN_X, headerBottom, FORM_WIDTH, headerHeight)
  const colDesc = MARGIN_X + 145
  const colUi = MARGIN_X + 455
  const colQty = MARGIN_X + 500
  for (const x of [colDesc, colUi, colQty]) {
    page.drawLine({
      start: { x, y: headerBottom },
      end: { x, y: headerBottom + headerHeight },
      thickness: 0.8,
      color: LINE
    })
  }
  drawLabel(page, bold, 'KEY NUMBER', MARGIN_X + 40, headerBottom + 5, 8)
  drawLabel(page, bold, 'DESCRIPTION OF ITEM', colDesc + 70, headerBottom + 5, 8)
  drawLabel(page, bold, 'UI', colUi + 12, headerBottom + 5, 8)
  drawLabel(page, bold, 'QTY', colQty + 12, headerBottom + 5, 8)

  const itemHeight = 24
  const itemBottom = headerBottom - itemHeight
  drawBox(page, MARGIN_X, itemBottom, FORM_WIDTH, itemHeight)
  for (const x of [colDesc, colUi, colQty]) {
    page.drawLine({
      start: { x, y: itemBottom },
      end: { x, y: itemBottom + itemHeight },
      thickness: 0.8,
      color: LINE
    })
  }
  drawValue(page, bold, data.keyNumber, MARGIN_X + 8, itemBottom + 7, 130, 11)
  drawValue(page, font, data.description, colDesc + 8, itemBottom + 7, 294, 10)
  drawValue(page, font, data.unitOfIssue, colUi + 12, itemBottom + 7, 28, 10)
  drawValue(page, font, data.quantity, colQty + 14, itemBottom + 7, 28, 10)

  const lastHeight = 24
  const lastBottom = itemBottom - lastHeight
  drawBox(page, MARGIN_X, lastBottom, FORM_WIDTH, lastHeight)
  const lastLabel = '****************** LAST ITEM ******************'
  const lastWidth = bold.widthOfTextAtSize(lastLabel, 10)
  page.drawText(lastLabel, {
    x: MARGIN_X + (FORM_WIDTH - lastWidth) / 2,
    y: lastBottom + 7,
    size: 10,
    font: bold,
    color: TEXT
  })

  const emptyHeight = 24
  const emptyBottom = lastBottom - emptyHeight
  drawBox(page, MARGIN_X, emptyBottom, FORM_WIDTH, emptyHeight)
  for (const x of [colDesc, colUi, colQty]) {
    page.drawLine({
      start: { x, y: emptyBottom },
      end: { x, y: emptyBottom + emptyHeight },
      thickness: 0.8,
      color: LINE
    })
  }

  return pdf.save()
}
