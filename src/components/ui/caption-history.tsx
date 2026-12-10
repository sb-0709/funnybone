'use client'

import { useState } from 'react'
import { History } from 'lucide-react'
import { updateCaptionPublicAction } from '@/app/actions/captions'
import { useToast } from '@/hooks/use-toast'
import { ToastAction } from '@/components/ui/toast'
import { useRouter } from 'next/navigation'
import { formatBatchTime, type CaptionBatch } from '@/utils/caption-batches'

type CaptionHistoryProps = {
  batches: CaptionBatch[]
  userId: string | null
  onPublicChange?: (captionId: string, isPublic: boolean) => void
  /** "dark" inside the dark popup; "auto" follows the site theme. */
  tone?: 'dark' | 'auto'
}

/** Every set of captions the user generated for one photo, newest first. */
export function CaptionHistory({
  batches,
  userId,
  onPublicChange,
  tone = 'auto',
}: CaptionHistoryProps) {
  const { toast } = useToast()
  const router = useRouter()
  const [busyId, setBusyId] = useState<string | null>(null)
  const dark = tone === 'dark'

  const text = dark ? 'text-white' : 'text-foreground'
  const muted = dark ? 'text-white/60' : 'text-muted-foreground'
  const card = dark ? 'border-white/15 bg-white/5' : 'border-border bg-card'
  const divider = dark ? 'divide-white/10' : 'divide-border'

  const togglePosted = async (captionId: string, isPublic: boolean) => {
    setBusyId(captionId)
    try {
      await updateCaptionPublicAction(captionId, !isPublic)
      onPublicChange?.(captionId, !isPublic)
      toast({
        title: isPublic ? 'Caption Unposted' : 'Caption Posted!',
        description: isPublic
          ? 'It is private again and no longer shows in the Top 100.'
          : 'It now appears in the Top 100, where people can vote on it.',
        action: isPublic ? undefined : (
          <ToastAction altText="See it in Top 100" onClick={() => router.push('/#top-captions')}>
            See it in Top 100
          </ToastAction>
        ),
      })
    } catch (error) {
      console.error('Error updating caption from history:', error)
      toast({ title: 'Error', description: 'Could not update this caption. Please try again.' })
    } finally {
      setBusyId(null)
    }
  }

  return (
    <div className={`w-full max-w-2xl mx-auto px-4 text-left ${text}`}>
      <div className="flex items-center gap-2">
        <History className="h-5 w-5 text-primary" />
        <h3 className="text-lg font-bold">Your caption history</h3>
      </div>
      <p className={`mt-1 text-sm ${muted}`}>
        Every set of captions you generated for this photo, newest first.
      </p>

      <div className="mt-4 flex flex-col gap-4">
        {batches.map((batch, batchIndex) => {
          const postedCount = batch.captions.filter((caption) => caption.is_public).length
          return (
            <section key={batch.key} className={`rounded-xl border ${card}`}>
              <header className="flex flex-wrap items-center justify-between gap-2 px-4 pt-3">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold">{formatBatchTime(batch.createdAt)}</span>
                  {batchIndex === 0 && (
                    <span
                      className="rounded-full bg-primary/15 px-2 py-0.5 text-xs font-semibold
                        text-primary"
                    >
                      Latest
                    </span>
                  )}
                </div>
                <span className={`text-xs ${muted}`}>
                  {batch.captions.length} captions · {postedCount} posted
                </span>
              </header>

              <ul className={`mt-2 divide-y ${divider}`}>
                {batch.captions.map((caption) => {
                  const isOwner = caption.profile_id === userId
                  const busy = busyId === caption.id
                  return (
                    <li key={caption.id} className="flex items-center gap-3 px-4 py-2.5">
                      <p className="flex-1 text-sm leading-snug">{caption.content}</p>
                      <div className="flex shrink-0 items-center gap-2">
                        {caption.is_public ? (
                          <span
                            className="rounded-full bg-green-500/15 px-2 py-0.5 text-xs
                              font-semibold text-green-500 whitespace-nowrap"
                          >
                            ✓ Posted · {caption.like_count ?? 0}{' '}
                            {Math.abs(caption.like_count ?? 0) === 1 ? 'vote' : 'votes'}
                          </span>
                        ) : (
                          <span className={`text-xs whitespace-nowrap ${muted}`}>Not posted</span>
                        )}
                        {isOwner && (
                          <button
                            onClick={() => togglePosted(caption.id, caption.is_public)}
                            disabled={busy}
                            className={`rounded-lg px-3 py-1 text-xs font-semibold
                              transition-colors disabled:opacity-50 ${
                                caption.is_public
                                  ? `underline ${muted} hover:opacity-100`
                                  : 'bg-primary text-primary-foreground hover:bg-primary/90'
                              }`}
                          >
                            {busy ? '…' : caption.is_public ? 'Unpost' : 'Post'}
                          </button>
                        )}
                      </div>
                    </li>
                  )
                })}
              </ul>
            </section>
          )
        })}
      </div>
    </div>
  )
}
