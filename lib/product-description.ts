/**
 * Reads a product description into parts the page can lay out.
 *
 * Descriptions are typed into one admin field, in a loose but consistent
 * shape: an opening sentence, "Section:" lines, "• Feature" lines each followed
 * by a sentence, "Key: value" lines, and sometimes a size chart. Nothing is
 * rewritten here; lines are only sorted into where they are shown.
 *
 * Pure functions (no React, no Prisma).
 */

export type Feature = { title: string; body?: string }
export type DescriptionSection = { heading: string; text: string[]; features: Feature[]; major?: boolean }
export type SizeRow = { size: string; cells: Record<string, string> }

export type ParsedDescription = {
  /** Opening sentence, for the line under the price. Not repeated below. */
  lead: string
  intro: string[]
  sections: DescriptionSection[]
  specs: [key: string, value: string][]
  sizes: SizeRow[]
  sizeNote: string
}

const BULLET = /^[•·▪◦●○*]\s*/
const NUMBERED = /^\d+\s*[).]\s+(.+)$/
const HEADING = /^(.{2,60})[:：]$/
const PLAIN_HEADING = /^(key features|available sizes|notes|features|details)$/i
const RUN_IN_HEADING = /^(How to Choose Size|Care Instructions)[:：]?\s+(.+)$/i
const KEY_VALUE = /^([A-Z][A-Za-z &/]{2,24})[:：]\s*(.+)$/
const SIZE_NAME = /^(XXS|XS|S|M|L|XL|XXL)$/i
const SIZE_LINE = /^(XXS|XS|S|M|L|XL|XXL)(?:\s+Size)?[:：]\s*(.+)$/i
const SENTENCE_END = /[.!?]$/
const FIRST_SENTENCE = /^.+?[.!?](?=\s|$)/

/** The same closing paragraph on most products; it says nothing about the item. */
const BOILERPLATE = /^brand philosophy$/i
/** Shown elsewhere on the page, or true by definition. */
const SKIPPED_SPECS = /^(product type|material)$/i

const trim1 = (n: number) => String(Math.round(n * 10) / 10)
const NUMBER = String.raw`(\d+(?:\.\d+)?)`

/** "20–30 cm" → "7.9–11.8 in (20–30 cm)"; anything already in inches is left alone. */
export function withUsUnits(value: string): string {
  if (/\b(in|inch|inches|lbs?)\b/i.test(value)) return value
  const m = value.match(new RegExp(`^${NUMBER}(?:\\s*[–-]\\s*${NUMBER})?\\s*(cm|kg)$`, 'i'))
  if (!m) return value
  const kg = m[3].toLowerCase() === 'kg'
  const convert = (n: string) => (kg ? String(Math.round(Number(n) * 2.20462)) : trim1(Number(n) / 2.54))
  const range = m[2] ? `${convert(m[1])}–${convert(m[2])}` : convert(m[1])
  return `${range} ${kg ? 'lb' : 'in'} (${value})`
}

function cellsFromLine(rest: string): Record<string, string> {
  // "Neck 28–48 cm (11.02–18.90 in), Width 2.5 cm (0.98 in)"
  const cells: Record<string, string> = {}
  for (const part of rest.split(/,\s+(?=[A-Z])/)) {
    const m = part.match(/^([A-Z][a-z]+)\s+(.+)$/)
    if (!m) return { Measurements: (rest.split('=').pop() as string).trim() }
    cells[m[1]] = m[2].trim()
  }
  return cells
}

export function parseDescription(raw: string | null | undefined): ParsedDescription {
  const lines = (raw || '').replace(/\r/g, '').split('\n').map((l) => l.replace(/\s+/g, ' ').trim()).filter(Boolean)
  if (lines[0]) lines[0] = lines[0].replace(/^description\b\s*[:：-]?\s*/i, '')

  const intro: string[] = []
  const sections: DescriptionSection[] = []
  const specs = new Map<string, string[]>()
  const sizes: SizeRow[] = []
  let sizeNote = ''
  let section: DescriptionSection | null = null
  let mode: 'text' | 'specs' | 'sizes' | 'skip' = 'text'
  let specKey = ''

  const addSpec = (key: string, value: string) => {
    const values = specs.get(key) ?? []
    if (!values.includes(value)) specs.set(key, [...values, value])
  }

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]
    if (!line) continue
    const bullet = BULLET.test(line)
    const text = line.replace(BULLET, '').trim()

    const numbered = text.match(NUMBERED)
    if (numbered && !bullet) {
      section = { heading: numbered[1], text: [], features: [], major: true }
      sections.push(section)
      mode = 'text'
      continue
    }

    const runIn = text.match(RUN_IN_HEADING)
    if (runIn) {
      if (/size/i.test(runIn[1])) sizeNote = runIn[2]
      else sections.push({ heading: runIn[1], text: [runIn[2]], features: [] })
      section = null
      mode = 'text'
      continue
    }

    const nextIsBullet = i + 1 < lines.length && BULLET.test(lines[i + 1])
    // "Material & Build" with no colon is still a heading when bullets follow.
    const bareHeading = PLAIN_HEADING.test(text) || (mode === 'text' && nextIsBullet && text.length <= 40 && !SENTENCE_END.test(text))
    const heading = !bullet && (text.match(HEADING)?.[1] ?? (bareHeading ? text : undefined))
    if (heading) {
      if (mode === 'specs' && nextIsBullet && !/feature|use|design/i.test(heading)) { specKey = heading; continue }
      specKey = ''
      section = null
      if (BOILERPLATE.test(heading)) mode = 'skip'
      else if (/^product details$/i.test(heading)) mode = 'specs'
      else if (/^(size chart|available sizes|sizes?)$/i.test(heading)) mode = 'sizes'
      else {
        mode = 'text'
        section = { heading, text: [], features: [] }
        sections.push(section)
      }
      continue
    }

    if (mode === 'skip') continue

    if (mode === 'sizes') {
      const sizeLine = text.match(SIZE_LINE)
      if (sizeLine) { sizes.push({ size: sizeLine[1].toUpperCase(), cells: cellsFromLine(sizeLine[2]) }); continue }
      if (SIZE_NAME.test(text)) { sizes.push({ size: text.toUpperCase(), cells: {} }); continue }
      const cell = text.match(KEY_VALUE)
      const row = sizes[sizes.length - 1]
      if (cell && row) {
        // The weight of the item itself ("Weight: 10 g") does not help pick a size.
        if (!/^weight$/i.test(cell[1])) row.cells[cell[1].replace(/^recommended /i, 'Pet ').replace(/ W/, ' w')] = withUsUnits(cell[2])
        continue
      }
      mode = 'text'
    }

    if (mode === 'specs') {
      if (bullet && specKey) { addSpec(specKey, text); continue }
      const spec = text.match(KEY_VALUE)
      if (spec) { if (!SKIPPED_SPECS.test(spec[1])) addSpec(spec[1], spec[2]); continue }
      mode = 'text'
    }

    if (bullet) {
      if (!section) { section = { heading: '', text: [], features: [] }; sections.push(section) }
      section.features.push({ title: text })
      continue
    }

    // A sentence right after a bullet belongs to that bullet.
    if (section && i > 0 && BULLET.test(lines[i - 1]) && section.features.length > 0) {
      section.features[section.features.length - 1].body = text
    } else if (section) section.text.push(text)
    else if (sections.length === 0) intro.push(text)
    else { section = { heading: '', text: [text], features: [] }; sections.push(section) }
  }

  // The opening sentence moves up next to the price. A description that starts
  // with "1) …" covers several products, so its first sentence is only about one.
  let lead = ''
  const source = intro.length > 0 ? intro : sections[0] && !sections[0].major ? sections[0].text : []
  const at = source.findIndex((line) => SENTENCE_END.test(line))
  const first = at === -1 ? undefined : source[at].match(FIRST_SENTENCE)?.[0]
  if (first && first.split(' ').length >= 5) {
    lead = first
    const rest = source[at].slice(first.length).trim()
    if (rest) source[at] = rest
    else source.splice(at, 1)
  }

  return {
    lead,
    intro,
    sections: sections.filter((s) => s.major || s.text.length > 0 || s.features.length > 0),
    specs: [...specs].map(([key, values]) => [key, values.join(', ')]),
    sizes,
    sizeNote,
  }
}
