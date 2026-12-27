import type { WritingCorrectionCard } from '../types/api'

/** Convert backend Unicode-code-point offsets to JavaScript string indexes. */
export function unicodeOffsetToIndex(value: string, offset: number): number {
  if (offset <= 0) return 0
  let codePoints = 0
  let index = 0
  for (const character of value) {
    if (codePoints >= offset) break
    index += character.length
    codePoints += 1
  }
  return index
}

export function correctionKey(annotation: WritingCorrectionCard): string {
  return `${annotation.revision}:${annotation.start}:${annotation.end}:${annotation.original}:${annotation.suggestion}`
}
