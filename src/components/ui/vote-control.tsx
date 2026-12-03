'use client'

import type { MouseEvent } from 'react'
import { motion } from 'framer-motion'
import { ArrowBigDown, ArrowBigUp } from 'lucide-react'

export type CaptionVote = 1 | -1 | null

type VoteControlProps = {
  vote: CaptionVote
  count: number
  onVote: (value: 1 | -1) => void
  /** "card" = compact column for grid cards; "viewer" = large row for the full-screen viewer. */
  size?: 'card' | 'viewer'
  /** "dark" for the dark viewer overlay; "auto" follows the light/dark theme. */
  tone?: 'dark' | 'auto'
  className?: string
}

const STATUS_TEXT: Record<'up' | 'down' | 'none', string> = {
  up: 'You upvoted this',
  down: 'You downvoted this',
  none: 'Vote on this caption',
}

export function VoteControl({
  vote,
  count,
  onVote,
  size = 'card',
  tone = 'auto',
  className = '',
}: VoteControlProps) {
  const isViewer = size === 'viewer'
  const state = vote === 1 ? 'up' : vote === -1 ? 'down' : 'none'

  const neutral = (isUp: boolean) =>
    tone === 'dark'
      ? 'text-white/70 hover:text-white hover:bg-white/10'
      : `text-gray-500 dark:text-gray-400 ${
          isUp ? 'hover:text-sky-500 hover:bg-sky-500/10' : 'hover:text-primary hover:bg-primary/10'
        }`
  // Upvote = blue, downvote = red.
  const upActive = 'text-sky-500 bg-sky-500/15'
  const downActive = 'text-primary bg-primary/15'

  const pill =
    state === 'up'
      ? 'ring-2 ring-sky-500/60 bg-sky-500/10'
      : state === 'down'
        ? 'ring-2 ring-primary/60 bg-primary/10'
        : tone === 'dark'
          ? 'ring-1 ring-white/20'
          : 'ring-1 ring-gray-200 dark:ring-white/15'

  const countColor =
    state === 'up'
      ? 'text-sky-500'
      : state === 'down'
        ? 'text-primary'
        : tone === 'dark'
          ? 'text-white'
          : 'text-gray-900 dark:text-white'

  const buttonSize = isViewer ? 'h-12 w-12' : 'h-7 w-7'
  const iconSize = isViewer ? 'h-8 w-8' : 'h-[18px] w-[18px]'

  const handleClick = (value: 1 | -1) => (event: MouseEvent<HTMLButtonElement>) => {
    // Cards open the viewer on click; a vote should not.
    event.stopPropagation()
    onVote(value)
  }

  const renderButton = (value: 1 | -1) => {
    const isUp = value === 1
    const active = vote === value
    const Icon = isUp ? ArrowBigUp : ArrowBigDown
    const label = isUp
      ? active
        ? 'Remove upvote'
        : 'Upvote'
      : active
        ? 'Remove downvote'
        : 'Downvote'

    return (
      <motion.button
        type="button"
        whileTap={{ scale: 0.8 }}
        onClick={handleClick(value)}
        aria-label={label}
        aria-pressed={active}
        title={label}
        className={`${buttonSize} flex items-center justify-center rounded-full
          transition-colors duration-150 cursor-pointer ${
            active ? (isUp ? upActive : downActive) : neutral(isUp)
          }`}
      >
        <Icon className={iconSize} fill={active ? 'currentColor' : 'none'} strokeWidth={1.75} />
      </motion.button>
    )
  }

  return (
    <div
      className={`flex flex-col items-center ${isViewer ? 'gap-2' : ''} ${className}`}
      onClick={(event) => event.stopPropagation()}
    >
      <div
        className={`flex items-center rounded-full transition-colors duration-150 ${pill} ${
          isViewer ? 'flex-row gap-2 px-2 py-1' : 'flex-col px-0.5 py-0.5'
        }`}
      >
        {renderButton(1)}
        <motion.span
          key={count}
          initial={{ scale: 1.35 }}
          animate={{ scale: 1 }}
          transition={{ type: 'spring', stiffness: 500, damping: 20 }}
          className={`font-bold tabular-nums text-center ${countColor} ${
            isViewer ? 'min-w-[3ch] text-2xl' : 'min-w-[2.5ch] text-sm leading-tight'
          }`}
          aria-live="polite"
        >
          {count}
        </motion.span>
        {renderButton(-1)}
      </div>
      {isViewer && (
        <span
          className={`text-xs ${
            state === 'up'
              ? 'text-sky-500'
              : state === 'down'
                ? 'text-primary'
                : tone === 'dark'
                  ? 'text-white/60'
                  : 'text-muted-foreground'
          }`}
        >
          {STATUS_TEXT[state]}
        </span>
      )}
    </div>
  )
}
