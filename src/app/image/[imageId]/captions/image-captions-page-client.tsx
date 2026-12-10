'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { History, X } from 'lucide-react'
import LoadingScreen from '@/components/LoadingScreen'
import { CaptionViewV2 } from '@/components/ui/caption-view-v2'
import { CaptionHistory } from '@/components/ui/caption-history'
import { groupCaptionBatches } from '@/utils/caption-batches'
import { useToast } from '@/hooks/use-toast'
import { toggleCaptionSave } from '@/utils/toggle-caption-save'
import { loadSavedCaptionIds } from '@/utils/saved-caption-ids'
import { checkAuthStatusAction } from '@/app/actions/auth/check-auth-status'
import { fetchMyCaptionsByImageIdAction, generateCaptions } from '@/app/actions/captions'
import type { Caption } from '@/utils/types'
import { buildCaptionShareUrl } from '@/utils/site-url'
import { useCaptionGeneration } from '@/hooks/useCaptionGeneration'

type ImageCaptionsPageClientProps = {
  imageId: string
  imageUrl: string
  /** Banger (shared library) photo: closing goes to the Community Photos tab. */
  isCommonUse?: boolean
  maxCaptions?: number
  initialCaptions?: Caption[]
}

type PopularCaptionRow = {
  id: string
  image_id: string
  content: string
  is_public: boolean
  profile_id: string
  humor_flavor_id?: number | null
  like_count?: number | null
  caption_request_id?: number | null
  created_datetime_utc?: string
}

const normalizeCaption = (caption: PopularCaptionRow): Caption => ({
  id: caption.id,
  image_id: caption.image_id,
  content: caption.content,
  is_public: caption.is_public,
  profile_id: caption.profile_id,
  humor_flavor_id: caption.humor_flavor_id ?? undefined,
  like_count: caption.like_count ?? 0,
  caption_request_id: caption.caption_request_id ?? null,
  created_datetime_utc: caption.created_datetime_utc,
})

export function ImageCaptionsPageClient({
  imageId,
  imageUrl,
  isCommonUse = false,
  maxCaptions = 10,
  initialCaptions,
}: ImageCaptionsPageClientProps) {
  // All of this user's captions for the photo; the viewer shows only the newest set.
  const [roasts, setRoasts] = useState<Caption[]>(initialCaptions ?? [])
  const [showHistory, setShowHistory] = useState(false)
  const { isLoading, progress, begin, cancel, continueBrowsing } = useCaptionGeneration()
  const [currentCaptionIndex, setCurrentCaptionIndex] = useState(0)
  const batches = groupCaptionBatches(roasts)
  const latest = batches[0]?.captions ?? []
  const current = latest[Math.min(currentCaptionIndex, Math.max(latest.length - 1, 0))]
  const [bookmarkedCaptions, setBookmarkedCaptions] = useState<string[]>([])
  const [userId, setUserId] = useState<string | null>(null)
  const { toast } = useToast()
  const router = useRouter()

  const handleRoastAgain = async () => {
    const operation = begin(imageUrl)
    try {
      // Always write a fresh batch for this user, for shared and uploaded photos alike.
      const captions = (
        await generateCaptions(imageId, {
          ...operation,
          onPartialFailure: () =>
            operation.isCurrent() &&
            toast({
              title: 'Some captions are ready',
              description: 'Some humor flavors could not finish. Showing successful captions.',
            }),
        })
      ).slice(0, maxCaptions)

      operation.complete(captions)
      if (!operation.isCurrent()) return
      // The new set becomes "latest"; earlier sets move to the history.
      const newIds = new Set(captions.map((caption) => caption.id))
      setRoasts((prev) => [...captions, ...prev.filter((caption) => !newIds.has(caption.id))])
      setCurrentCaptionIndex(0)
    } catch (error) {
      operation.fail(error)
      if (!operation.isCurrent()) return
      console.error('Error generating more captions:', error)
      toast({
        title: 'Error',
        description: error instanceof Error ? error.message : 'Failed to generate captions.',
      })
    } finally {
      operation.finish()
    }
  }

  const handlePublicChange = (captionId: string, isPublic: boolean) =>
    setRoasts((prev) =>
      prev.map((caption) =>
        caption.id === captionId ? { ...caption, is_public: isPublic } : caption
      )
    )

  const handleSlideBookmark = (captionId: string) =>
    toggleCaptionSave({
      captionId,
      savedCaptions: bookmarkedCaptions,
      setSavedCaptions: setBookmarkedCaptions,
      toast,
    })

  useEffect(() => {
    const loadUserInfo = async () => {
      try {
        const { userId: currentUserId } = await checkAuthStatusAction()
        setUserId(currentUserId)
      } catch (error) {
        console.error('Error loading user info:', error)
        setUserId(null)
      }
    }

    const loadBookmarkedCaptions = async () => {
      const bookmarkedIds = await loadSavedCaptionIds()
      setBookmarkedCaptions(bookmarkedIds)
    }

    loadUserInfo()
    loadBookmarkedCaptions()
  }, [])

  useEffect(() => {
    // Opened from a finished job: show that set, and load older sets for the history.
    if (initialCaptions === undefined) return
    let active = true
    fetchMyCaptionsByImageIdAction(imageId)
      .then((rows) => {
        if (!active) return
        const shownIds = new Set(initialCaptions.map((caption) => caption.id))
        const older = (rows ?? [])
          .map(normalizeCaption)
          .filter((caption) => !shownIds.has(caption.id))
        // The job's captions are the newest set; keep their timestamps if loaded.
        const fresh = initialCaptions.map(
          (caption) =>
            (rows ?? []).map(normalizeCaption).find((row) => row.id === caption.id) ?? caption
        )
        setRoasts([...fresh, ...older])
      })
      .catch((error) => console.error('Error loading caption history:', error))
    return () => {
      active = false
    }
  }, [imageId, initialCaptions])

  useEffect(() => {
    // A notification opens saved job results; only a fresh image starts generation.
    if (initialCaptions !== undefined) return

    const loadCaptions = async () => {
      const operation = begin(imageUrl)
      setRoasts([])
      setCurrentCaptionIndex(0)

      try {
        // Same flow for "Start with a banger" photos and your own uploads: show only
        // YOUR captions for this photo (posted first). If you have none yet, write a
        // fresh batch for you. Other people's captions are never shown here.
        const mine = ((await fetchMyCaptionsByImageIdAction(imageId)) ?? []).map(normalizeCaption)
        operation.signal.throwIfAborted()

        let captions: Caption[] = mine
        if (mine.length === 0) {
          captions = (
            await generateCaptions(imageId, {
              ...operation,
              onPartialFailure: () =>
                operation.isCurrent() &&
                toast({
                  title: 'Some captions are ready',
                  description: 'Some humor flavors could not finish. Showing successful captions.',
                }),
            })
          ).slice(0, maxCaptions)
        }

        operation.complete(captions)
        if (!operation.isCurrent()) return
        setRoasts(captions)
      } catch (error) {
        operation.fail(error)
        if (!operation.isCurrent()) return
        console.error('Error loading captions:', error)
        toast({
          title: 'Error',
          description: error instanceof Error ? error.message : 'Failed to load captions.',
        })
      } finally {
        operation.finish()
      }
    }

    void loadCaptions()
    return cancel
  }, [imageId, imageUrl, maxCaptions, initialCaptions, toast, begin, cancel])

  return (
    <div className="w-full">
      {isLoading && <LoadingScreen onContinueBrowsing={continueBrowsing} job={progress} />}

      {!isLoading && roasts.length === 0 && (
        <div className="w-full max-w-[650px] mx-auto px-4 text-center text-muted-foreground">
          <p>No captions to show yet.</p>
          <button onClick={handleRoastAgain} className="mt-4 text-primary underline">
            Get captions
          </button>
        </div>
      )}

      {current && !isLoading && (
        <div className="relative w-full max-w-[650px] mx-auto px-4">
          <button
            onClick={() => router.push(isCommonUse ? '/my-images?tab=community' : '/my-images')}
            className="absolute right-2 top-0 z-10 flex h-11 w-11 items-center justify-center
              rounded-full text-foreground/70 transition-colors hover:bg-foreground/10
              hover:text-foreground"
            aria-label={
              isCommonUse ? 'Close and go to community photos' : 'Close and go to your images'
            }
            title="Close"
          >
            <X className="h-7 w-7" />
          </button>
          <CaptionViewV2
            key={current.id}
            id={current.id}
            imageUrl={imageUrl}
            content={current.content}
            saved={bookmarkedCaptions.includes(current.id)}
            onSave={handleSlideBookmark}
            shareUrl={buildCaptionShareUrl(current.id)}
            isPublic={current.is_public}
            isOwner={current.profile_id === userId}
            onPrevious={() => setCurrentCaptionIndex(Math.max(0, currentCaptionIndex - 1))}
            onNext={() =>
              setCurrentCaptionIndex(Math.min(latest.length - 1, currentCaptionIndex + 1))
            }
            hasPrevious={currentCaptionIndex > 0}
            hasNext={currentCaptionIndex < latest.length - 1}
            currentIndex={currentCaptionIndex}
            totalCount={latest.length}
            postedStates={latest.map((caption) => caption.is_public)}
            onPublicChange={handlePublicChange}
          />

          <div
            className="flex flex-row gap-2 sm:gap-4 justify-center items-center 
              w-full max-w-[650px] mx-auto flex-wrap"
          >
            <button
              onClick={handleRoastAgain}
              className="bg-primary/20 text-primary px-5 py-2.5 sm:px-6 sm:py-3 rounded-xl 
                font-semibold hover:bg-primary/30 transition-colors duration-200 
                flex items-center gap-1.5 sm:gap-2 border border-primary text-sm sm:text-base 
                whitespace-nowrap"
            >
              <svg
                className="w-4 h-4 sm:w-5 sm:h-5 flex-shrink-0"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 
                    8.003 0 01-15.357-2m15.357 2H15"
                />
              </svg>
              <span>Crack Again</span>
            </button>

            <button
              onClick={() => router.push('/new')}
              className="bg-primary/20 text-primary px-5 py-2.5 sm:px-6 sm:py-3 rounded-xl 
                font-semibold hover:bg-primary/30 transition-colors duration-200 
                flex items-center gap-1.5 sm:gap-2 border border-primary text-sm sm:text-base 
                whitespace-nowrap"
            >
              <svg
                className="w-4 h-4 sm:w-5 sm:h-5 flex-shrink-0"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M12 4v16m8-8H4"
                />
              </svg>
              <span>Crack New Image</span>
            </button>
          </div>

          {/* Every caption set this user generated for the photo, with its state. */}
          <div className="mt-8 flex flex-col items-center gap-4 pb-10">
            <button
              onClick={() => setShowHistory((open) => !open)}
              className="flex items-center gap-2 rounded-full border border-border px-4 py-1.5
                text-sm font-semibold hover:bg-foreground/5 transition-colors"
              aria-expanded={showHistory}
            >
              <History className="h-4 w-4 text-primary" />
              {showHistory
                ? 'Hide caption history'
                : `Caption history · ${batches.length} ${batches.length === 1 ? 'set' : 'sets'}`}
            </button>
            {showHistory && (
              <CaptionHistory
                batches={batches}
                userId={userId}
                onPublicChange={handlePublicChange}
              />
            )}
          </div>
        </div>
      )}
    </div>
  )
}
