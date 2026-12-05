/**
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-12-03 08:40:24
 * @LastEditors: ChenYu ycyplus@gmail.com
 * @LastEditTime: 2026-12-03 08:40:24
 * @FilePath: \\Robot_Admin\\src\\config\\vite\\demoOfficeFiles.ts
 * @Description: 根据演示数据生成少量 Word 和 Excel 样例
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
 */
import { useJSZip } from '@robot-admin/file-utils/zip'

const office = 'http://schemas.openxmlformats.org'
const relationship = `${office}/officeDocument/2006/relationships`
const spreadsheet = `${office}/spreadsheetml/2006/main`
const word = `${office}/wordprocessingml/2006/main`
const excelPart = 'application/vnd.openxmlformats-officedocument.spreadsheetml.'
const wordPart =
  'application/vnd.openxmlformats-officedocument.wordprocessingml.'
export const XLSX_TYPE = excelPart + 'sheet'
export const DOCX_TYPE = wordPart + 'document'

const escapeXml = (value: string) =>
  value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('"', '&quot;')

const types = (parts: Record<string, string>) =>
  `<Types xmlns="${office}/package/2006/content-types">
    <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
    ${Object.entries(parts)
      .map(
        ([name, type]) =>
          `<Override PartName="/${name}" ContentType="${type}"/>`
      )
      .join('')}
  </Types>`

const relationships = (parts: Record<string, string>) =>
  `<Relationships xmlns="${office}/package/2006/relationships">
    ${Object.entries(parts)
      .map(
        ([target, type], index) =>
          `<Relationship Id="rId${index + 1}" Type="${relationship}/${type}" Target="${target}"/>`
      )
      .join('')}
  </Relationships>`

type SampleCell = string | number | null
interface SampleSheet {
  name: string
  rows: readonly (readonly SampleCell[])[]
  numberStyles?: Record<string, 1 | 2>
  mergedRange?: string
}

// 样例最多六列，保留文本编号、金额、百分比及跨页合并的验收场景。
const worksheet = ({ rows, numberStyles, mergedRange }: SampleSheet) =>
  `<worksheet xmlns="${spreadsheet}"><sheetData>${rows
    .map((row, rowIndex) => {
      const rowNumber = rowIndex + 1
      const cells = row.map((value, columnIndex) => {
        const address = `${String.fromCharCode(65 + columnIndex)}${rowNumber}`
        if (value === null) return ''
        if (typeof value === 'string') {
          return `<c r="${address}" t="inlineStr"><is><t xml:space="preserve">${escapeXml(value)}</t></is></c>`
        }
        return `<c r="${address}" s="${numberStyles?.[address] ?? 0}"><v>${value}</v></c>`
      })
      return `<row r="${rowNumber}">${cells.join('')}</row>`
    })
    .join('')}</sheetData>
  ${mergedRange ? `<mergeCells count="1"><mergeCell ref="${mergedRange}"/></mergeCells>` : ''}
  </worksheet>`

const workbookStyles = `<styleSheet xmlns="${spreadsheet}">
  <numFmts count="1"><numFmt numFmtId="164" formatCode="0.0%"/></numFmts>
  <fonts count="1"><font><sz val="11"/><name val="Calibri"/></font></fonts>
  <fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills>
  <borders count="1"><border/></borders>
  <cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
  <cellXfs count="3">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
    <xf numFmtId="4" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>
    <xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>
  </cellXfs>
  <cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
</styleSheet>`

/** 按声明顺序生成工作表，并保留样例使用的数字格式和合并区域。 */
export function createSampleWorkbook(sheets: readonly SampleSheet[]) {
  const zip = useJSZip().createZip()
  const sheetPaths = sheets.map(
    (_, index) => `worksheets/sheet${index + 1}.xml`
  )
  zip.file(
    '[Content_Types].xml',
    types({
      'xl/workbook.xml': excelPart + 'sheet.main+xml',
      'xl/styles.xml': excelPart + 'styles+xml',
      ...Object.fromEntries(
        sheetPaths.map(path => [`xl/${path}`, excelPart + 'worksheet+xml'])
      ),
    })
  )
  zip.file(
    '_rels/.rels',
    relationships({ 'xl/workbook.xml': 'officeDocument' })
  )
  zip.file(
    'xl/_rels/workbook.xml.rels',
    relationships({
      ...Object.fromEntries(sheetPaths.map(path => [path, 'worksheet'])),
      'styles.xml': 'styles',
    })
  )
  zip.file(
    'xl/workbook.xml',
    `<workbook xmlns="${spreadsheet}" xmlns:r="${relationship}"><sheets>
    ${sheets.map(({ name }, index) => `<sheet name="${escapeXml(name)}" sheetId="${index + 1}" r:id="rId${index + 1}"/>`).join('')}
  </sheets></workbook>`
  )
  zip.file('xl/styles.xml', workbookStyles)
  sheets.forEach((sheet, index) =>
    zip.file(`xl/${sheetPaths[index]}`, worksheet(sheet))
  )
  return zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' })
}

/** 生成带标题层级的 Word 样例，供预览和目录测试使用。 */
export function createSampleDocument(
  title: string,
  sections: readonly (readonly [heading: string, body: string])[]
) {
  const zip = useJSZip().createZip()
  const paragraph = (value: string, style?: string) =>
    `<w:p>${style ? `<w:pPr><w:pStyle w:val="${style}"/></w:pPr>` : ''}<w:r><w:t>${escapeXml(value)}</w:t></w:r></w:p>`
  zip.file(
    '[Content_Types].xml',
    types({
      'word/document.xml': wordPart + 'document.main+xml',
      'word/styles.xml': wordPart + 'styles+xml',
    })
  )
  zip.file(
    '_rels/.rels',
    relationships({ 'word/document.xml': 'officeDocument' })
  )
  zip.file(
    'word/_rels/document.xml.rels',
    relationships({ 'styles.xml': 'styles' })
  )
  zip.file(
    'word/styles.xml',
    `<w:styles xmlns:w="${word}">
    <w:style w:type="paragraph" w:styleId="Title"><w:name w:val="Title"/></w:style>
    <w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/></w:style>
  </w:styles>`
  )
  zip.file(
    'word/document.xml',
    `<w:document xmlns:w="${word}"><w:body>
    ${paragraph(title, 'Title')}
    ${sections.map(([heading, body]) => paragraph(heading, 'Heading1') + paragraph(body)).join('')}
  </w:body></w:document>`
  )
  return zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' })
}
