import type { Caption } from '@/utils/types'

/** One "Crack" of a photo: the captions written together in a single generation. */
export type CaptionBatch = {
  key: string
  createdAt: string | null
  captions: Caption[]
}

// Captions written in one generation are saved together, within seconds of each other.
const SAME_BATCH_GAP_MS = 20 * 1000

const timeOf = (caption: Caption) => {
  const parsed = caption.created_datetime_utc ? Date.parse(caption.created_datetime_utc) : NaN
  // No timestamp (should not happen once selects include it): treat as just written.
  return Number.isNaN(parsed) ? Number.MAX_SAFE_INTEGER : parsed
}

/**
 * Groups a photo's captions into generation batches, newest batch first.
 * A different caption_request_id, or a gap of more than 20 seconds, starts a new set.
 */
export function groupCaptionBatches(captions: Caption[]): CaptionBatch[] {
  const sorted = [...captions].sort((a, b) => timeOf(b) - timeOf(a))
  const batches: CaptionBatch[] = []
  let lastTime = 0
  let lastRequestId: number | null | undefined

  for (const caption of sorted) {
    const time = timeOf(caption)
    const requestId = caption.caption_request_id
    const current = batches[batches.length - 1]
    const differentRequest = (requestId ?? null) !== (lastRequestId ?? null)
    const farApart = Math.abs(lastTime - time) > SAME_BATCH_GAP_MS

    if (!current || differentRequest || farApart) {
      batches.push({
        key: requestId != null ? `request-${requestId}` : `time-${time}-${caption.id}`,
        createdAt: caption.created_datetime_utc ?? null,
        captions: [caption],
      })
    } else {
      current.captions.push(caption)
    }
    lastTime = time
    lastRequestId = requestId
  }

  return batches
}

/** "Dec 9, 2026 · 4:27 PM" in the viewer's own time zone. */
export function formatBatchTime(createdAt: string | null) {
  if (!createdAt) return 'Just now'
  const date = new Date(createdAt)
  if (Number.isNaN(date.getTime())) return 'Just now'
  const day = date.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
  const time = date.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })
  return `${day} · ${time}`
}
