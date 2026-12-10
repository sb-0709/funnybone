'use client'

import { useState, type ReactNode } from 'react'
import { History } from 'lucide-react'
import { CaptionViewV2 } from '@/components/ui/caption-view-v2'
import { buildCaptionShareUrl } from '@/utils/site-url'
import type { CaptionVote } from '@/components/ui/vote-control'
import { CaptionHistory } from '@/components/ui/caption-history'
import type { CaptionBatch } from '@/utils/caption-batches'

export type CaptionModalItem = {
  id: string
  content: string
  imageUrl: string
  isPublic?: boolean
  isOwner?: boolean
  likeCount?: number
  userVote?: CaptionVote
}

type CaptionModalProps = {
  items: CaptionModalItem[]
  currentIndex: number
  onClose: () => void
  onIndexChange: (index: number) => void
  savedCaptionIds: string[]
  onSave: (captionId: string) => void | Promise<void>
  actions?: ReactNode
  emptyState?: ReactNode
  wrapNavigation?: boolean
  onPublicChange?: (captionId: string, isPublic: boolean) => void
  /** When given, the viewer shows vote buttons (needs likeCount on the items). */
  onVote?: (captionId: string, value: 1 | -1) => void
  /** When given, a "History" button shows every caption set the user generated. */
  history?: CaptionBatch[]
  historyUserId?: string | null
}

export function CaptionModal({
  items,
  currentIndex,
  onClose,
  onIndexChange,
  savedCaptionIds,
  onSave,
  actions,
  emptyState,
  wrapNavigation = false,
  onPublicChange,
  onVote,
  history,
  historyUserId = null,
}: CaptionModalProps) {
  const [showHistory, setShowHistory] = useState(false)
  const hasHistory = (history?.length ?? 0) > 0
  const safeIndex = Math.max(0, Math.min(currentIndex, items.length - 1))
  const current = items[safeIndex]
  const hasMultiple = items.length > 1
  const hasPrevious = wrapNavigation ? hasMultiple : safeIndex > 0
  const hasNext = wrapNavigation ? hasMultiple : safeIndex < items.length - 1

  const handlePrevious = () => {
    if (!hasMultiple) return
    const nextIndex = wrapNavigation
      ? safeIndex === 0
        ? items.length - 1
        : safeIndex - 1
      : Math.max(0, safeIndex - 1)
    onIndexChange(nextIndex)
  }

  const handleNext = () => {
    if (!hasMultiple) return
    const nextIndex = wrapNavigation
      ? safeIndex === items.length - 1
        ? 0
        : safeIndex + 1
      : Math.min(items.length - 1, safeIndex + 1)
    onIndexChange(nextIndex)
  }

  return (
    <div
      className="fixed inset-0 z-50 flex justify-center items-center
      bg-black/80 backdrop-blur-sm cursor-pointer p-4 overflow-y-auto"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="relative w-full max-w-3xl max-h-[calc(100vh-2rem)] overflow-y-auto"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="relative flex flex-col items-center pt-4">
          {hasHistory && (
            <div className="w-full flex justify-start px-4 mb-3">
              <button
                onClick={() => setShowHistory((open) => !open)}
                className="flex items-center gap-2 rounded-full border border-white/25
                  px-4 py-1.5 text-sm font-semibold text-white hover:bg-white/10
                  transition-colors"
              >
                {showHistory ? (
                  '← Back to latest captions'
                ) : (
                  <>
                    <History className="h-4 w-4" />
                    History · {history!.length} {history!.length === 1 ? 'set' : 'sets'}
                  </>
                )}
              </button>
            </div>
          )}
          {showHistory && history ? (
            <div className="w-full pb-6">
              <CaptionHistory
                batches={history}
                userId={historyUserId}
                onPublicChange={onPublicChange}
                tone="dark"
              />
            </div>
          ) : current ? (
            <>
              <CaptionViewV2
                key={current.id}
                id={current.id}
                imageUrl={current.imageUrl}
                content={current.content}
                saved={savedCaptionIds.includes(current.id)}
                onSave={onSave}
                shareUrl={buildCaptionShareUrl(current.id)}
                isPublic={current.isPublic ?? false}
                isOwner={current.isOwner ?? false}
                imageClassName="h-[50vh] w-auto max-w-full object-contain"
                onPrevious={hasMultiple ? handlePrevious : undefined}
                onNext={hasMultiple ? handleNext : undefined}
                hasPrevious={hasPrevious}
                hasNext={hasNext}
                currentIndex={safeIndex}
                totalCount={items.length}
                postedStates={items.map((item) => item.isPublic ?? false)}
                onPublicChange={onPublicChange}
                voting={
                  onVote && current.likeCount !== undefined
                    ? {
                        vote: current.userVote ?? null,
                        count: current.likeCount,
                        onVote: (value) => onVote(current.id, value),
                      }
                    : undefined
                }
              />
              {actions}
            </>
          ) : (
            (emptyState ?? (
              <div className="text-center text-white">
                <p className="text-lg mb-4">No captions available.</p>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  )
}
