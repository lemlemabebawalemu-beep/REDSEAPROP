const celebrityMediaMimeTypes = new Set([
  'image/png', 'image/jpeg', 'image/webp', 'image/gif',
  'video/mp4', 'video/webm', 'video/ogg',
  'audio/mpeg', 'audio/wav', 'audio/x-wav', 'audio/ogg',
  'audio/mp4', 'audio/aac', 'audio/webm',
])

function validateCelebrityAsset(value, label, assetKind) {
  if (value === undefined || value === null || value === '') return ''
  if (typeof value !== 'string' || value.length > 4 * 1024 * 1024 + 2000) {
    throw new Error(`${label} is too large or invalid.`)
  }
  if (value.startsWith('data:')) {
    const match = value.match(/^data:([a-z0-9.+-]+\/[a-z0-9.+-]+);base64,([A-Za-z0-9+/]+={0,2})$/i)
    const mimeType = match?.[1].toLowerCase()
    const allowedType = assetKind === 'audio'
      ? mimeType?.startsWith('audio/')
      : mimeType?.startsWith('image/') || mimeType?.startsWith('video/')
    if (!match || !celebrityMediaMimeTypes.has(mimeType) || !allowedType) {
      throw new Error(`${label} must use a supported ${assetKind === 'audio' ? 'audio' : 'image, GIF, or video'} format.`)
    }
    const decoded = Buffer.from(match[2], 'base64')
    if (decoded.length > 3 * 1024 * 1024 || decoded.toString('base64') !== match[2]) {
      throw new Error(`${label} upload must be 3 MB or smaller and use valid base64 data.`)
    }
    return value
  }
  let url
  try {
    url = new URL(value)
  } catch {
    throw new Error(`${label} must be an HTTPS URL or a supported uploaded file.`)
  }
  if (url.protocol !== 'https:') throw new Error(`${label} URL must use HTTPS.`)
  return value
}

function validCelebrityColor(value, fallback) {
  return typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value) ? value : fallback
}

export function normalizeCelebrityPromotion(payload) {
  const name = typeof payload.name === 'string' ? payload.name.trim() : ''
  if (!name || name.length > 100) throw new Error('Enter a broadcast name up to 100 characters.')
  if (typeof payload.enabled !== 'boolean') throw new Error('Broadcast enabled must be true or false.')
  const triggerModes = new Set(['login', 'page_open', 'recurring'])
  if (!triggerModes.has(payload.triggerMode)) throw new Error('Choose a supported broadcast trigger mode.')
  const intervalUnit = payload.intervalUnit ?? 'hours'
  if (!['minutes', 'hours'].includes(intervalUnit)) throw new Error('Choose minutes or hours for the recurring interval.')
  const intervalValue = Number(payload.intervalValue ?? 1)
  if (!Number.isInteger(intervalValue) || intervalValue < 1
    || intervalValue > (intervalUnit === 'hours' ? 168 : 10080)) {
    throw new Error('Recurring interval must be between 1 minute and 168 hours.')
  }
  const cooldownMinutes = Number(payload.cooldownMinutes ?? 60)
  if (!Number.isInteger(cooldownMinutes) || cooldownMinutes < 1 || cooldownMinutes > 10080) {
    throw new Error('Page-open cooldown must be between 1 and 10,080 minutes.')
  }
  const durationUnit = payload.durationUnit ?? 'seconds'
  if (!['seconds', 'minutes'].includes(durationUnit)) throw new Error('Choose seconds or minutes for the broadcast duration.')
  const durationValue = Number(payload.durationValue ?? 20)
  if (!Number.isInteger(durationValue) || durationValue < 1
    || durationValue > (durationUnit === 'minutes' ? 60 : 3600)) {
    throw new Error('Broadcast duration must be between 1 second and 60 minutes.')
  }
  const normalizeDate = (value, label) => {
    if (!value) return null
    const date = new Date(value)
    if (!Number.isFinite(date.getTime())) throw new Error(`${label} must be a valid date and time.`)
    return date.toISOString()
  }
  const startsAt = normalizeDate(payload.startsAt, 'Start time')
  const endsAt = normalizeDate(payload.endsAt, 'End time')
  if (startsAt && endsAt && new Date(startsAt) >= new Date(endsAt)) {
    throw new Error('End time must be later than the start time.')
  }
  if (!Array.isArray(payload.slides) || payload.slides.length < 1 || payload.slides.length > 6) {
    throw new Error('A broadcast must contain between 1 and 6 slides.')
  }
  let uploadedBytes = 0
  const slides = payload.slides.map((slide, index) => {
    if (!slide || typeof slide !== 'object' || Array.isArray(slide)) {
      throw new Error(`Slide ${index + 1} is invalid.`)
    }
    const mediaType = slide.mediaType ?? 'image'
    if (!['image', 'video', 'gif'].includes(mediaType)) throw new Error(`Slide ${index + 1} media type is invalid.`)
    if (slide.useVideoAudio !== undefined && typeof slide.useVideoAudio !== 'boolean'
      || slide.loop !== undefined && typeof slide.loop !== 'boolean') {
      throw new Error(`Slide ${index + 1} audio and loop settings must be true or false.`)
    }
    const media = validateCelebrityAsset(slide.media, `Slide ${index + 1} media`, 'media')
    const audio = validateCelebrityAsset(slide.audio, `Slide ${index + 1} audio`, 'audio')
    const mediaMimeType = media.match(/^data:([^;]+)/i)?.[1].toLowerCase()
    if (mediaMimeType
      && (mediaType === 'video' && !mediaMimeType.startsWith('video/')
        || mediaType === 'gif' && mediaMimeType !== 'image/gif'
        || mediaType === 'image' && !mediaMimeType.startsWith('image/'))) {
      throw new Error(`Slide ${index + 1} media type does not match its uploaded file.`)
    }
    for (const asset of [media, audio]) {
      if (asset.startsWith('data:')) {
        uploadedBytes += Buffer.from(asset.slice(asset.indexOf(',') + 1), 'base64').length
      }
    }
    if (uploadedBytes > 30 * 1024 * 1024) {
      throw new Error('All uploaded broadcast media combined must be 30 MB or smaller.')
    }
    const volume = Number(slide.volume ?? 0.7)
    const fadeOutSeconds = Number(slide.fadeOutSeconds ?? 1)
    const customTextScale = Number(slide.customTextScale ?? 1)
    if (!Number.isFinite(volume) || volume < 0 || volume > 1
      || !Number.isFinite(fadeOutSeconds) || fadeOutSeconds < 0 || fadeOutSeconds > 10
      || !Number.isFinite(customTextScale) || customTextScale < 0.5 || customTextScale > 2.5) {
      throw new Error(`Slide ${index + 1} audio volume, fade, or text scale is out of range.`)
    }
    if (slide.text !== undefined && typeof slide.text !== 'string') {
      throw new Error(`Slide ${index + 1} message must be text.`)
    }
    const text = typeof slide.text === 'string' ? slide.text.trim() : ''
    if (text.length > 300) throw new Error(`Slide ${index + 1} message must be 300 characters or fewer.`)
    const textSize = slide.textSize ?? 'medium'
    const textPosition = slide.textPosition ?? 'center'
    const textStyle = slide.textStyle ?? '3d'
    if (!['small', 'medium', 'large', 'custom'].includes(textSize)
      || !['top', 'center', 'bottom'].includes(textPosition)
      || !['3d', 'glow', 'plain'].includes(textStyle)) {
      throw new Error(`Slide ${index + 1} text display settings are invalid.`)
    }
    if (slide.textColor !== undefined && !/^#[0-9a-f]{6}$/i.test(slide.textColor)) {
      throw new Error(`Slide ${index + 1} text color must be a six-digit hex color.`)
    }
    return {
      id: typeof slide.id === 'string' && slide.id.length <= 80 ? slide.id : `slide-${index + 1}`,
      mediaType,
      media,
      audio,
      useVideoAudio: slide.useVideoAudio === true,
      volume,
      loop: slide.loop === true,
      fadeOutSeconds,
      text,
      textSize,
      customTextScale,
      textPosition,
      textColor: validCelebrityColor(slide.textColor, '#ffffff'),
      textStyle,
    }
  })
  if (payload.fireworks !== undefined && typeof payload.fireworks !== 'boolean') {
    throw new Error('Fireworks must be enabled or disabled.')
  }
  if (payload.transition !== undefined && payload.transition !== 'crossfade') {
    throw new Error('Choose the supported crossfade transition.')
  }
  const config = {
    triggerMode: payload.triggerMode,
    intervalValue,
    intervalUnit,
    cooldownMinutes,
    durationValue,
    durationUnit,
    durationSeconds: durationValue * (durationUnit === 'minutes' ? 60 : 1),
    startsAt,
    endsAt,
    tintColor: validCelebrityColor(payload.tintColor, '#9a5b08'),
    tintOpacity: Number(payload.tintOpacity ?? 0),
    fireworks: payload.fireworks === true,
    transition: 'crossfade',
    slides,
  }
  if (!Number.isFinite(config.tintOpacity) || config.tintOpacity < 0 || config.tintOpacity > 0.85) {
    throw new Error('Background tint opacity must be between 0% and 85%.')
  }
  if (payload.tintColor !== undefined && !/^#[0-9a-f]{6}$/i.test(payload.tintColor)) {
    throw new Error('Background tint must be a six-digit hex color.')
  }
  return { name, enabled: payload.enabled, startsAt, endsAt, config }
}
