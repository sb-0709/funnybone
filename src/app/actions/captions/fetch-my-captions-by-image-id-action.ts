'use server'

import { createClient } from '@/utils/supabase/server'

/**
 * The logged-in user's own captions for one image (posted ones first, then newest).
 * Other people's captions are left out: a caption session is personal to the user.
 */
export const fetchMyCaptionsByImageIdAction = async (imageId: string) => {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    throw new Error('User not found.')
  }

  const { data, error } = await supabase
    .from('captions')
    .select(
      // eslint-disable-next-line max-len
      'id, image_id, content, is_public, profile_id, humor_flavor_id, like_count, caption_request_id, created_datetime_utc'
    )
    .eq('image_id', imageId)
    .eq('profile_id', user.id)
    .order('created_datetime_utc', { ascending: false })

  if (error) {
    console.error('Error fetching your captions for image:', error)
    throw new Error('Failed to load your captions for this photo.')
  }

  return data ?? []
}
