// Ghi bảng ra Excel bằng thư viện xuất Excel của code cũ (public/index.js nạp SpreadJS + FileSaver,
// giống window.EzsExportExcel). Không tìm thấy thư viện -> tải file .xls dạng HTML (Excel mở được).
//
// saveSheet({ fileName, title, table, numberCols, numberFormat, wrapCols })
//   table: [header[], ...rows[]] ; numberCols: chỉ số cột số ; wrapCols: cột cho xuống dòng

const esc = s =>
  String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')

// '#,##0.##' -> mso-number-format tương ứng
const msoFormat = f => f.replace(/([#,.0])/g, '\\$1')

/** Dự phòng khi không có SpreadJS: bảng HTML mở được bằng Excel (.xls) */
export const sheetToHtml = (
  title,
  table,
  { numberCols = [], numberFormat = '#,##0' } = {}
) => {
  const head = table[0] || []
  const rows = table.slice(1)
  const th = head
    .map(
      h =>
        `<th style="background:#E7E9EB;border:1px solid #000;font:12pt Arial">${esc(
          h
        )}</th>`
    )
    .join('')
  const tr = rows
    .map(
      r =>
        `<tr>${r
          .map((v, i) =>
            numberCols.includes(i) && v !== ''
              ? `<td style="border:1px solid #000;mso-number-format:'${msoFormat(
                  numberFormat
                )}'">${v}</td>`
              : `<td style="border:1px solid #000;vertical-align:top;mso-number-format:'\\@'">${esc(
                  v
                ).replace(
                  /\n/g,
                  '<br style="mso-data-placement:same-cell"/>'
                )}</td>`
          )
          .join('')}</tr>`
    )
    .join('')
  return `<html xmlns:x="urn:schemas-microsoft-com:office:excel"><head><meta charset="utf-8"></head><body><div style="font:18pt Arial">${esc(
    title
  )}</div><br/><table><tr>${th}</tr>${tr}</table></body></html>`
}

// Thư viện của code cũ: tìm ở trang này, không có thì ở trang cha (admin)
const oldExcelLib = () => {
  const wins = [window]
  try {
    if (window.top && window.top !== window) wins.push(window.top)
  } catch (e) {}
  for (const w of wins) {
    try {
      if (w.GC?.Spread?.Excel?.IO && w.GC?.Spread?.Sheets?.Workbook && w.saveAs)
        return { GC: w.GC, saveAs: w.saveAs, doc: w.document }
    } catch (e) {}
  }
  return null
}

export const saveSheet = ({
  fileName,
  title,
  table,
  numberCols = [],
  numberFormat = '#,##0',
  wrapCols = []
}) =>
  new Promise(resolve => {
    const lib = oldExcelLib()
    if (lib) {
      const { GC, doc } = lib
      try {
        const host = doc.createElement('div')
        host.style.cssText =
          'position:fixed;left:0;bottom:0;width:1px;height:1px;overflow:hidden;visibility:hidden'
        doc.body.appendChild(host)
        const wb = new GC.Spread.Sheets.Workbook(host)
        const sheet = wb.getActiveSheet()
        wb.suspendPaint()
        const cols = table[0].length
        const bodyRows = Math.max(table.length - 1, 1)
        sheet.setRowCount(table.length + 5)
        sheet.setColumnCount(cols)
        sheet.getCell(0, 0).value(title).font('18pt Arial')
        sheet.setArray(2, 0, table)
        sheet.getRange(2, 0, 1, cols).font('12pt Arial').backColor('#E7E9EB')
        const border = new GC.Spread.Sheets.LineBorder(
          '#000',
          GC.Spread.Sheets.LineStyle.thin
        )
        const all = sheet.getRange(2, 0, table.length, cols)
        all.borderLeft(border)
        all.borderRight(border)
        all.borderTop(border)
        all.borderBottom(border)
        all.setBorder(border, { inside: true })
        sheet.rowFilter(
          new GC.Spread.Sheets.Filter.HideRowFilter(
            sheet.getRange(2, 0, table.length, cols)
          )
        )
        numberCols.forEach(c =>
          sheet.getRange(3, c, bodyRows, 1).formatter(numberFormat)
        )
        sheet
          .getRange(2, 0, table.length, 1)
          .hAlign(GC.Spread.Sheets.HorizontalAlign.center)
        for (let c = 0; c < cols; c++) sheet.autoFitColumn(c)
        if (wrapCols.length) {
          wrapCols.forEach(c =>
            sheet.getRange(3, c, bodyRows, 1).wordWrap(true)
          )
          sheet
            .getRange(3, 0, bodyRows, cols)
            .vAlign(GC.Spread.Sheets.VerticalAlign.top)
          for (let r = 3; r < table.length + 2; r++) sheet.autoFitRow(r)
        }
        wb.resumePaint()
        new GC.Spread.Excel.IO().save(
          JSON.stringify(wb.toJSON()),
          blob => {
            lib.saveAs(blob, `${fileName}.xlsx`)
            host.remove()
            resolve(true)
          },
          () => {
            host.remove()
            resolve(false)
          }
        )
        return
      } catch (e) {
        console.log(e)
      }
    }
    const blob = new Blob(
      ['﻿', sheetToHtml(title, table, { numberCols, numberFormat })],
      {
        type: 'application/vnd.ms-excel;charset=utf-8'
      }
    )
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `${fileName}.xls`
    document.body.appendChild(a)
    a.click()
    setTimeout(() => {
      URL.revokeObjectURL(a.href)
      a.remove()
    }, 0)
    resolve(true)
  })
