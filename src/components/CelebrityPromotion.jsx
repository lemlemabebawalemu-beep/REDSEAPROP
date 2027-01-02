import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useAccount } from '../contexts/AccountContext'
import { useLocation } from 'react-router-dom'
import './CelebrityPromotion.css'

const acceptedMedia = 'image/png,image/jpeg,image/webp,image/gif,video/mp4,video/webm,video/ogg'
const acceptedAudio = 'audio/mpeg,audio/wav,audio/x-wav,audio/ogg,audio/mp4,audio/aac,audio/webm'
const maximumAssetBytes = 3 * 1024 * 1024
const maximumSlides = 6

function createSlide() {
  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
    mediaType: 'image',
    media: '',
    audio: '',
    useVideoAudio: false,
    volume: 0.7,
    loop: false,
    fadeOutSeconds: 1,
    text: '',
    textSize: 'medium',
    customTextScale: 1,
    textPosition: 'center',
    textColor: '#ffffff',
    textStyle: '3d',
  }
}

function createBroadcast() {
  return {
    name: '',
    enabled: false,
    triggerMode: 'page_open',
    intervalValue: 1,
    intervalUnit: 'hours',
    cooldownMinutes: 60,
    durationValue: 20,
    durationUnit: 'seconds',
    startsAt: '',
    endsAt: '',
    tintColor: '#9a5b08',
    tintOpacity: 0,
    fireworks: false,
    transition: 'crossfade',
    slides: [createSlide()],
  }
}

function inputDateTimeValue(value) {
  if (!value) return ''
  const date = new Date(value)
  if (!Number.isFinite(date.getTime())) return ''
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16)
}

function readMediaFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(new Error('Could not read the selected media file.'))
    reader.readAsDataURL(file)
  })
}

async function promotionRequest(url, options = {}) {
  const response = await fetch(url, {
    ...options,
    headers: {
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...options.headers,
    },
  })
  const result = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(result.error || `Request failed (${response.status}).`)
  return result
}

function updateSlide(draft, slideId, changes) {
  return {
    ...draft,
    slides: draft.slides.map(slide => slide.id === slideId ? { ...slide, ...changes } : slide),
  }
}

export function CelebrityPromotionOverlay({ previewBroadcast = null, previewMobile = false }) {
  const { user, isLoading } = useAccount()
  const location = useLocation()
  const [broadcasts, setBroadcasts] = useState([])
  const [activeBroadcast, setActiveBroadcast] = useState(null)
  const [previewDismissed, setPreviewDismissed] = useState(false)
  const [clock, setClock] = useState(0)
  const inMemoryShown = useRef(new Map())
  const previousUserId = useRef(null)
  const requestingBroadcastId = useRef(null)
  const mounted = useRef(true)
  const currentLocation = useRef(location)
  const currentUser = useRef(user)
  currentLocation.current = location
  currentUser.current = user

  const refreshBroadcasts = useCallback(async () => {
    try {
      const result = await fetch('/api/celebrity-promotions', { cache: 'no-store' })
      const payload = await result.json()
      if (!result.ok) throw new Error(payload.error || 'Could not load active celebration broadcasts.')
      setBroadcasts(Array.isArray(payload.broadcasts) ? payload.broadcasts : [])
    } catch (error) {
      console.error('Could not load celebrity promotions:', error)
    }
  }, [])

  useEffect(() => {
    if (previewBroadcast) return undefined
    refreshBroadcasts()
    const refreshInterval = window.setInterval(refreshBroadcasts, 30000)
    const refreshOnFocus = () => {
      if (document.visibilityState === 'visible') refreshBroadcasts()
    }
    window.addEventListener('focus', refreshBroadcasts)
    document.addEventListener('visibilitychange', refreshOnFocus)
    return () => {
      window.clearInterval(refreshInterval)
      window.removeEventListener('focus', refreshBroadcasts)
      document.removeEventListener('visibilitychange', refreshOnFocus)
    }
  }, [previewBroadcast, refreshBroadcasts])

  useEffect(() => {
    if (previewBroadcast) setPreviewDismissed(false)
  }, [previewBroadcast])

  useEffect(() => {
    if (previewBroadcast || isLoading) return
    if (user?.id) {
      previousUserId.current = String(user.id)
      return
    }
    if (!previousUserId.current) return
    const suffix = `:login:${previousUserId.current}`
    for (const key of inMemoryShown.current.keys()) {
      if (key.endsWith(suffix)) inMemoryShown.current.delete(key)
    }
    try {
      for (let index = window.sessionStorage.length - 1; index >= 0; index -= 1) {
        const key = window.sessionStorage.key(index)
        if (key?.startsWith('redsea-celebrity:') && key.endsWith(suffix)) {
          window.sessionStorage.removeItem(key)
        }
      }
    } catch (error) {
      console.warn('Could not clear celebrity login frequency state:', error)
    }
    previousUserId.current = null
  }, [isLoading, previewBroadcast, user?.id])

  useEffect(() => {
    mounted.current = true
    return () => { mounted.current = false }
  }, [])

  useEffect(() => {
    if (previewBroadcast) {
      if (!previewDismissed) setActiveBroadcast(previewBroadcast)
      return
    }
    if (activeBroadcast) return
    if (isLoading || location.pathname.startsWith('/root')) return
    const now = Date.now()
    const eligible = broadcasts.find(broadcast => {
      const config = broadcast.config || broadcast
      const trigger = config.triggerMode
      if (trigger === 'login' && !user) return false
      if (!['login', 'page_open', 'recurring'].includes(trigger)) return false

      const key = `redsea-celebrity:${broadcast.id}:${trigger}`
      const memoryKey = trigger === 'login' ? `${key}:${user?.id}` : key
      const memoryLastShown = Number(inMemoryShown.current.get(memoryKey) || 0)
      try {
        if (trigger === 'login') {
          const loginKey = `${key}:${user.id}`
          if (window.sessionStorage.getItem(loginKey) || memoryLastShown) return false
        } else {
          const lastShown = Number(window.localStorage.getItem(key) || 0)
          const effectiveLastShown = Math.max(lastShown, memoryLastShown)
          const intervalMinutes = trigger === 'recurring'
            ? Number(config.intervalValue || 1) * (config.intervalUnit === 'hours' ? 60 : 1)
            : Number(config.cooldownMinutes || 60)
          if (effectiveLastShown && now - effectiveLastShown < intervalMinutes * 60000) return false
        }
      } catch (error) {
        console.warn('Could not read celebrity promotion frequency storage:', error)
      }
      return true
    })
    if (!eligible) return
    if (requestingBroadcastId.current === eligible.id) return

    const config = eligible.config || eligible
    const key = `redsea-celebrity:${eligible.id}:${config.triggerMode}`
    const requestingUserId = user?.id ? String(user.id) : ''
    requestingBroadcastId.current = eligible.id
    fetch(`/api/celebrity-promotions/${encodeURIComponent(eligible.id)}`, { cache: 'no-store' })
      .then(async response => {
        const result = await response.json()
        if (!response.ok) throw new Error(result.error || 'Could not load broadcast media.')
        if (!mounted.current || currentLocation.current.pathname.startsWith('/root')
          || config.triggerMode === 'login' && String(currentUser.current?.id || '') !== requestingUserId) return
        const shownAt = Date.now()
        const memoryKey = config.triggerMode === 'login' ? `${key}:${requestingUserId}` : key
        inMemoryShown.current.set(memoryKey, shownAt)
        try {
          if (config.triggerMode === 'login') {
            window.sessionStorage.setItem(memoryKey, '1')
          } else {
            window.localStorage.setItem(key, String(shownAt))
          }
        } catch (error) {
          console.warn('Could not save celebrity promotion frequency state:', error)
        }
        setActiveBroadcast(result.broadcast)
      })
      .catch(error => {
        if (mounted.current) console.error('Could not load celebrity promotion media:', error)
      })
      .finally(() => {
        if (requestingBroadcastId.current === eligible.id) requestingBroadcastId.current = null
      })
  }, [activeBroadcast, broadcasts, clock, isLoading, location.key, location.pathname, previewBroadcast, previewDismissed, user])

  useEffect(() => {
    if (previewBroadcast) return undefined
    const timer = window.setInterval(() => setClock(value => value + 1), 15000)
    return () => window.clearInterval(timer)
  }, [previewBroadcast])

  const closeOverlay = useCallback(() => {
    if (previewBroadcast) {
      setPreviewDismissed(true)
      setActiveBroadcast(null)
      return
    }
    setActiveBroadcast(null)
  }, [previewBroadcast])

  if (!activeBroadcast) return null
  return (
    <CelebrationStage
      key={`${activeBroadcast.id}-${previewMobile ? 'mobile' : 'desktop'}`}
      broadcast={activeBroadcast.config || activeBroadcast}
      onDismiss={closeOverlay}
      preview={Boolean(previewBroadcast)}
      mobilePreview={previewMobile}
    />
  )
}

function CelebrationStage({ broadcast, onDismiss, preview, mobilePreview }) {
  const slides = Array.isArray(broadcast.slides) && broadcast.slides.length
    ? broadcast.slides
    : [createSlide()]
  const [slideIndex, setSlideIndex] = useState(0)
  const [soundEnabled, setSoundEnabled] = useState(true)
  const [needsSoundGesture, setNeedsSoundGesture] = useState(false)
  const [closing, setClosing] = useState(false)
  const audioRef = useRef(null)
  const videoRef = useRef(null)
  const canvasRef = useRef(null)
  const closeActionRef = useRef(null)
  const closeTimers = useRef([])
  const currentSlide = slides[slideIndex % slides.length]
  const durationSeconds = Math.max(1, Number(broadcast.durationValue || broadcast.durationSeconds || 20)
    * ((broadcast.durationUnit === 'minutes') ? 60 : 1))
  const transitionMs = 4500
  const showSoundControls = Boolean(currentSlide.audio || (currentSlide.mediaType === 'video' && currentSlide.useVideoAudio))
  const tint = broadcast.tintColor || '#9a5b08'
  const tintRgb = tint.match(/^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i)
  const style = useMemo(() => ({
    '--broadcast-tint': tintRgb
      ? `rgba(${parseInt(tintRgb[1], 16)}, ${parseInt(tintRgb[2], 16)}, ${parseInt(tintRgb[3], 16)}, ${Math.max(0, Math.min(0.85, Number(broadcast.tintOpacity || 0)))})`
      : 'rgba(154, 91, 8, 0)',
    '--broadcast-text-color': currentSlide.textColor || '#ffffff',
    '--broadcast-text-scale': currentSlide.textSize === 'custom'
      ? Math.min(2.5, Math.max(0.5, Number(currentSlide.customTextScale || 1)))
      : currentSlide.textSize === 'large' ? 1.35 : currentSlide.textSize === 'small' ? 0.78 : 1,
  }), [broadcast.tintColor, broadcast.tintOpacity, currentSlide.customTextScale, currentSlide.textColor, currentSlide.textSize])

  useEffect(() => {
    if (slides.length < 2 || closing) return undefined
    const timer = window.setInterval(() => {
      setSlideIndex(index => (index + 1) % slides.length)
    }, transitionMs)
    return () => window.clearInterval(timer)
  }, [closing, slides.length])

  useEffect(() => {
    if (preview) return undefined
    const timer = window.setTimeout(() => closeActionRef.current?.(), durationSeconds * 1000)
    return () => window.clearTimeout(timer)
  }, [durationSeconds, preview])

  useEffect(() => {
    setNeedsSoundGesture(false)
    const audio = audioRef.current
    const video = videoRef.current
    if (audio) {
      audio.volume = soundEnabled ? Math.max(0, Math.min(1, Number(currentSlide.volume ?? 0.7))) : 0
      audio.loop = Boolean(currentSlide.loop)
      audio.currentTime = 0
    }
    if (video) {
      video.muted = !soundEnabled || !currentSlide.useVideoAudio || Boolean(currentSlide.audio)
      video.volume = soundEnabled ? Math.max(0, Math.min(1, Number(currentSlide.volume ?? 0.7))) : 0
      video.currentTime = 0
    }
    const playbackTarget = currentSlide.audio ? audio : currentSlide.useVideoAudio ? video : null
    const attemptPlayback = playbackTarget?.play()
    if (attemptPlayback?.catch) {
      attemptPlayback.catch(async () => {
        setNeedsSoundGesture(true)
        if (video) {
          video.muted = true
          try {
            await video.play()
          } catch (error) {
            console.warn('Could not start broadcast video playback:', error)
          }
        }
      })
    }
  }, [currentSlide.audio, currentSlide.id, currentSlide.loop, currentSlide.media, currentSlide.useVideoAudio, currentSlide.volume, soundEnabled])

  useEffect(() => {
    if (!broadcast.fireworks || !canvasRef.current) return undefined
    const canvas = canvasRef.current
    const context = canvas.getContext('2d')
    if (!context) return undefined
    let frame = 0
    let width = 0
    let height = 0
    const particlesList = Array.from({ length: 48 }, () => ({
      x: Math.random(),
      y: Math.random(),
      radius: Math.random() * 2.5 + 1,
      speed: Math.random() * 0.0015 + 0.0004,
      phase: Math.random() * Math.PI * 2,
    }))
    const resize = () => {
      const ratio = Math.min(window.devicePixelRatio || 1, 2)
      width = canvas.clientWidth
      height = canvas.clientHeight
      canvas.width = width * ratio
      canvas.height = height * ratio
      context.setTransform(ratio, 0, 0, ratio, 0, 0)
    }
    const draw = () => {
      context.clearRect(0, 0, width, height)
      particlesList.forEach(particle => {
        particle.y -= particle.speed
        if (particle.y < -0.02) particle.y = 1.02
        particle.phase += 0.025
        context.beginPath()
        context.fillStyle = `rgba(255, ${Math.round(190 + 55 * Math.sin(particle.phase))}, 104, ${0.25 + Math.abs(Math.sin(particle.phase)) * 0.65})`
        context.arc(particle.x * width + Math.sin(particle.phase) * 9, particle.y * height, particle.radius, 0, Math.PI * 2)
        context.fill()
      })
      frame = window.requestAnimationFrame(draw)
    }
    resize()
    draw()
    window.addEventListener('resize', resize)
    return () => {
      window.cancelAnimationFrame(frame)
      window.removeEventListener('resize', resize)
    }
  }, [broadcast.fireworks])

  useEffect(() => () => {
    closeTimers.current.forEach(timer => window.clearInterval(timer))
    if (audioRef.current) {
      audioRef.current.pause()
      audioRef.current.removeAttribute('src')
      audioRef.current.load()
    }
    if (videoRef.current) {
      videoRef.current.pause()
      videoRef.current.removeAttribute('src')
      videoRef.current.load()
    }
  }, [])

  function beginClose(immediate = false) {
    if (closing) return
    setClosing(true)
    const fadeSeconds = immediate ? 0 : Math.max(0, Math.min(10, Number(currentSlide.fadeOutSeconds || 0)))
    if (fadeSeconds > 0) {
      const audio = audioRef.current
      const video = videoRef.current
      const initialAudioVolume = audio?.volume || 0
      const initialVideoVolume = video?.volume || 0
      const startedAt = Date.now()
      const fadeTimer = window.setInterval(() => {
        const progress = Math.min(1, (Date.now() - startedAt) / (fadeSeconds * 1000))
        if (audio) audio.volume = initialAudioVolume * (1 - progress)
        if (video) video.volume = initialVideoVolume * (1 - progress)
        if (progress >= 1) {
          window.clearInterval(fadeTimer)
          if (audio) audio.pause()
          if (video) video.pause()
          onDismiss()
        }
      }, 80)
      closeTimers.current.push(fadeTimer)
      return
    }
    if (audioRef.current) audioRef.current.pause()
    if (videoRef.current) videoRef.current.pause()
    onDismiss()
  }

  closeActionRef.current = beginClose

  useEffect(() => {
    const handleKeyDown = event => {
      if (event.key === 'Escape') closeActionRef.current?.(true)
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [])

  function toggleSound() {
    const nextValue = !soundEnabled
    setSoundEnabled(nextValue)
    if (!nextValue) return
    const target = currentSlide.audio ? audioRef.current : videoRef.current
    if (target?.play) {
      target.play().then(() => setNeedsSoundGesture(false)).catch(error => {
        setNeedsSoundGesture(true)
        console.warn('Could not start broadcast sound:', error)
      })
    }
  }

  function enableSound() {
    setSoundEnabled(true)
    const target = currentSlide.audio ? audioRef.current : videoRef.current
    if (!target) return
    target.volume = Math.max(0, Math.min(1, Number(currentSlide.volume ?? 0.7)))
    if ('muted' in target) target.muted = false
    target.play().then(() => setNeedsSoundGesture(false)).catch(error => {
      setNeedsSoundGesture(true)
      console.warn('Could not start broadcast sound:', error)
    })
  }

  const mediaIsVideo = currentSlide.mediaType === 'video'
  const stageClass = `celebrity-broadcast-stage${preview ? ' is-preview' : ''}${mobilePreview ? ' mobile-preview' : ''}${closing ? ' is-closing' : ''}${currentSlide.media ? ' has-media' : ''}`
  return (
    <div className={stageClass} style={style} role={preview ? 'region' : 'dialog'} aria-modal={preview ? undefined : 'true'} aria-label={broadcast.name || 'Celebration broadcast'} tabIndex={preview ? undefined : -1}>
      <div className="celebrity-broadcast-backdrop" />
      {currentSlide.media && (
        <div className="celebrity-broadcast-media" key={currentSlide.id || slideIndex}>
          {mediaIsVideo
            ? <video ref={videoRef} src={currentSlide.media} autoPlay playsInline loop={Boolean(currentSlide.loop)} muted={!soundEnabled || !currentSlide.useVideoAudio || Boolean(currentSlide.audio)} />
            : <img src={currentSlide.media} alt="" />}
        </div>
      )}
      <div className="celebrity-broadcast-shade" />
      {broadcast.fireworks && <canvas className="celebrity-broadcast-particles" ref={canvasRef} aria-hidden="true" />}
      <div className={`celebrity-broadcast-copy text-${currentSlide.textPosition || 'center'} style-${currentSlide.textStyle || '3d'}`}>
        {currentSlide.text && <p key={`${currentSlide.id}-${currentSlide.text}`}>{currentSlide.text}</p>}
      </div>
      {slides.length > 1 && (
        <div className="celebrity-broadcast-slide-count" aria-live="polite">
          {slideIndex + 1} / {slides.length}
        </div>
      )}
      <div className="celebrity-broadcast-controls">
        {needsSoundGesture && (
          <button type="button" className="celebrity-broadcast-sound-prompt" onClick={enableSound}>
            Tap to unmute / play sound
          </button>
        )}
        {showSoundControls && (
          <button type="button" onClick={toggleSound} aria-label={soundEnabled ? 'Mute broadcast sound' : 'Unmute broadcast sound'}>
            {soundEnabled ? 'Mute sound' : 'Unmute sound'}
          </button>
        )}
        <button type="button" className="celebrity-broadcast-dismiss" onClick={() => beginClose(true)}>
          {preview ? 'Close preview' : 'Skip'}
        </button>
      </div>
      {currentSlide.audio && (
        <audio
          ref={audioRef}
          src={currentSlide.audio}
          loop={Boolean(currentSlide.loop)}
          preload="auto"
        />
      )}
    </div>
  )
}

export function CelebrityPromotionTab() {
  const [broadcasts, setBroadcasts] = useState([])
  const [draft, setDraft] = useState(null)
  const [editingId, setEditingId] = useState(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [previewMode, setPreviewMode] = useState('desktop')

  const loadBroadcasts = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const result = await promotionRequest('/api/root/celebrity-promotions')
      setBroadcasts(result.broadcasts || [])
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { loadBroadcasts() }, [loadBroadcasts])

  async function startEditing(broadcast) {
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const result = await promotionRequest(`/api/root/celebrity-promotions/${broadcast.id}`)
      const fullBroadcast = result.broadcast
      const config = fullBroadcast.config
      setEditingId(fullBroadcast.id)
      setDraft({
        ...createBroadcast(),
        ...config,
        enabled: Boolean(fullBroadcast.enabled),
        startsAt: inputDateTimeValue(config.startsAt),
        endsAt: inputDateTimeValue(config.endsAt),
        slides: (config.slides || []).map(slide => ({ ...createSlide(), ...slide })),
      })
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  function updateDraft(event) {
    const { name, value, checked, type } = event.target
    setDraft(current => ({ ...current, [name]: type === 'checkbox' ? checked : value }))
  }

  async function updateAsset(slideId, field, file) {
    if (!file) return
    if (file.size > maximumAssetBytes) {
      setError('Each uploaded image, video, or audio asset must be 3 MB or smaller.')
      return
    }
    try {
      const data = await readMediaFile(file)
      const changes = { [field]: data }
      if (field === 'media') changes.mediaType = file.type.startsWith('video/') ? 'video' : file.type === 'image/gif' ? 'gif' : 'image'
      setDraft(current => updateSlide(current, slideId, changes))
      setError('')
    } catch (requestError) {
      setError(requestError.message)
    }
  }

  function updateOneSlide(slideId, changes) {
    setDraft(current => updateSlide(current, slideId, changes))
  }

  async function saveBroadcast(event) {
    event.preventDefault()
    if (!draft) return
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const payload = {
        ...draft,
        startsAt: draft.startsAt ? new Date(draft.startsAt).toISOString() : '',
        endsAt: draft.endsAt ? new Date(draft.endsAt).toISOString() : '',
        intervalValue: Number(draft.intervalValue),
        cooldownMinutes: Number(draft.cooldownMinutes),
        durationValue: Number(draft.durationValue),
        tintOpacity: Number(draft.tintOpacity),
        slides: draft.slides.map(slide => ({
          ...slide,
          volume: Number(slide.volume),
          fadeOutSeconds: Number(slide.fadeOutSeconds),
          customTextScale: Number(slide.customTextScale),
        })),
      }
      const url = editingId
        ? `/api/root/celebrity-promotions/${editingId}`
        : '/api/root/celebrity-promotions'
      const result = await promotionRequest(url, {
        method: editingId ? 'PUT' : 'POST',
        body: JSON.stringify(payload),
      })
      setBroadcasts(current => editingId
        ? current.map(item => item.id === editingId ? result.broadcast : item)
        : [result.broadcast, ...current])
      setDraft(null)
      setEditingId(null)
      setNotice('Celebrity promotion saved.')
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  async function toggleBroadcast(broadcast) {
    setError('')
    setNotice('')
    try {
      const result = await promotionRequest(`/api/root/celebrity-promotions/${broadcast.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ enabled: !broadcast.enabled }),
      })
      setBroadcasts(current => current.map(item => item.id === broadcast.id ? result.broadcast : item))
      setNotice(result.broadcast.enabled ? 'Broadcast enabled.' : 'Broadcast disabled.')
    } catch (requestError) {
      setError(requestError.message)
    }
  }

  async function deleteBroadcast(broadcast) {
    if (!window.confirm(`Delete "${broadcast.name}"? This also deletes its broadcast media from the database.`)) return
    setError('')
    setNotice('')
    try {
      await promotionRequest(`/api/root/celebrity-promotions/${broadcast.id}`, { method: 'DELETE' })
      setBroadcasts(current => current.filter(item => item.id !== broadcast.id))
      if (editingId === broadcast.id) {
        setDraft(null)
        setEditingId(null)
      }
      setNotice('Broadcast deleted.')
    } catch (requestError) {
      setError(requestError.message)
    }
  }

  const preview = draft ? { id: editingId || 'draft-preview', name: draft.name, config: draft } : null
  return (
    <section className="root-section celebrity-promotion-admin">
      <div className="root-section-heading">
        <div>
          <h2>Celebrity promotion</h2>
          <p>Create scheduled celebration, holiday, and celebrity broadcasts for desktop and mobile visitors.</p>
        </div>
        {!draft && <button className="root-primary-button" type="button" onClick={() => { setDraft(createBroadcast()); setEditingId(null); setError(''); setNotice('') }}>Create broadcast</button>}
      </div>
      {error && <p className="root-alert root-alert-error" role="alert">{error}</p>}
      {notice && <p className="root-inline-notice" role="status">{notice}</p>}
      {draft && (
        <form className="root-panel celebrity-promotion-form" onSubmit={saveBroadcast}>
          <div className="celebrity-promotion-form-heading">
            <h3>{editingId ? 'Edit broadcast' : 'New broadcast'}</h3>
            <button type="button" className="root-secondary-button" onClick={() => { setDraft(null); setEditingId(null) }}>Cancel</button>
          </div>
          <label className="root-field">
            <span>Broadcast name</span>
            <input name="name" value={draft.name} maxLength="100" onChange={updateDraft} required />
          </label>
          <label className="celebrity-admin-toggle">
            <input name="enabled" type="checkbox" checked={Boolean(draft.enabled)} onChange={updateDraft} />
            <span><strong>Enable broadcast</strong><small>Only enabled broadcasts in their schedule window can play on the public site.</small></span>
          </label>
          <div className="root-settings-grid">
            <label className="root-field">
              <span>Trigger mode</span>
              <select name="triggerMode" value={draft.triggerMode} onChange={updateDraft}>
                <option value="login">After user login</option>
                <option value="page_open">On page open / refresh</option>
                <option value="recurring">Recurring interval</option>
              </select>
            </label>
            {draft.triggerMode === 'recurring' ? (
              <div className="celebrity-admin-inline">
                <label className="root-field">
                  <span>Repeat every</span>
                  <input name="intervalValue" type="number" min="1" max={draft.intervalUnit === 'hours' ? '168' : '10080'} value={draft.intervalValue} onChange={updateDraft} required />
                </label>
                <label className="root-field">
                  <span>Interval unit</span>
                  <select name="intervalUnit" value={draft.intervalUnit} onChange={updateDraft}>
                    <option value="minutes">Minutes</option><option value="hours">Hours</option>
                  </select>
                </label>
              </div>
            ) : draft.triggerMode === 'page_open' ? (
              <label className="root-field">
                <span>Page-open cooldown (minutes)</span>
                <input name="cooldownMinutes" type="number" min="1" max="10080" value={draft.cooldownMinutes} onChange={updateDraft} required />
              </label>
            ) : <p className="root-muted celebrity-admin-hint">Login broadcasts appear once per signed-in account in a browser session.</p>}
            <div className="celebrity-admin-inline">
              <label className="root-field">
                <span>Auto-dismiss after</span>
                <input name="durationValue" type="number" min="1" max={draft.durationUnit === 'minutes' ? '60' : '3600'} value={draft.durationValue} onChange={updateDraft} required />
              </label>
              <label className="root-field">
                <span>Duration unit</span>
                <select name="durationUnit" value={draft.durationUnit} onChange={updateDraft}>
                  <option value="seconds">Seconds</option><option value="minutes">Minutes</option>
                </select>
              </label>
            </div>
            <label className="root-field">
              <span>Start date & time (optional)</span>
              <input name="startsAt" type="datetime-local" value={draft.startsAt} onChange={updateDraft} />
            </label>
            <label className="root-field">
              <span>End date & time (optional)</span>
              <input name="endsAt" type="datetime-local" value={draft.endsAt} onChange={updateDraft} />
            </label>
            <label className="root-field">
              <span>Background tint</span>
              <span className="celebrity-tint-controls">
                <input name="tintColor" type="color" value={draft.tintColor} onChange={updateDraft} />
                <input name="tintOpacity" type="range" min="0" max="0.85" step="0.05" value={draft.tintOpacity} onChange={updateDraft} />
                <output>{Math.round(Number(draft.tintOpacity) * 100)}%</output>
              </span>
            </label>
          </div>
          <label className="celebrity-admin-toggle">
            <input name="fireworks" type="checkbox" checked={Boolean(draft.fireworks)} onChange={updateDraft} />
            <span><strong>Fireworks / sparkle particles</strong><small>Add a lightweight decorative particle layer.</small></span>
          </label>
          <div className="celebrity-slides-heading">
            <div><h3>Slides and media</h3><p>Smooth crossfade between slides every 4.5 seconds.</p></div>
            <button type="button" className="root-secondary-button" disabled={draft.slides.length >= maximumSlides} onClick={() => setDraft(current => ({ ...current, slides: [...current.slides, createSlide()] }))}>Add slide</button>
          </div>
          {draft.slides.map((slide, index) => (
            <fieldset className="celebrity-slide-editor" key={slide.id}>
              <legend>Slide {index + 1}</legend>
              <div className="root-settings-grid">
                <label className="root-field">
                  <span>Image, video, or GIF</span>
                  <input type="file" accept={acceptedMedia} onChange={event => { const file = event.target.files?.[0]; event.target.value = ''; if (file) updateAsset(slide.id, 'media', file) }} />
                </label>
                <label className="root-field">
                  <span>Or media HTTPS URL</span>
                  <input type="url" value={slide.media.startsWith('data:') ? '' : slide.media} placeholder="https://…" onChange={event => updateOneSlide(slide.id, { media: event.target.value, mediaType: /\.(mp4|webm|og[gv])(?:\?|$)/i.test(event.target.value) ? 'video' : 'image' })} />
                </label>
                {slide.media && <button type="button" className="celebrity-clear-asset" onClick={() => updateOneSlide(slide.id, { media: '' })}>Remove media</button>}
                <label className="root-field">
                  <span>Audio track (MP3, WAV, OGG)</span>
                  <input type="file" accept={acceptedAudio} onChange={event => { const file = event.target.files?.[0]; event.target.value = ''; if (file) updateAsset(slide.id, 'audio', file) }} />
                </label>
                <label className="root-field">
                  <span>Or audio HTTPS URL</span>
                  <input type="url" value={slide.audio.startsWith('data:') ? '' : slide.audio} placeholder="https://…" onChange={event => updateOneSlide(slide.id, { audio: event.target.value })} />
                </label>
                {slide.audio && <button type="button" className="celebrity-clear-asset" onClick={() => updateOneSlide(slide.id, { audio: '' })}>Remove audio</button>}
                <label className="root-field celebrity-range-field">
                  <span>Volume: {Math.round(slide.volume * 100)}%</span>
                  <input type="range" min="0" max="1" step="0.05" value={slide.volume} onChange={event => updateOneSlide(slide.id, { volume: Number(event.target.value) })} />
                </label>
                <label className="root-field">
                  <span>Fade-out (seconds)</span>
                  <input type="number" min="0" max="10" step="0.5" value={slide.fadeOutSeconds} onChange={event => updateOneSlide(slide.id, { fadeOutSeconds: Number(event.target.value) })} />
                </label>
                <label className="celebrity-admin-toggle">
                  <input type="checkbox" checked={Boolean(slide.loop)} onChange={event => updateOneSlide(slide.id, { loop: event.target.checked })} />
                  <span><strong>Loop audio / video</strong></span>
                </label>
                <label className="celebrity-admin-toggle">
                  <input type="checkbox" checked={Boolean(slide.useVideoAudio)} disabled={slide.mediaType !== 'video'} onChange={event => updateOneSlide(slide.id, { useVideoAudio: event.target.checked })} />
                  <span><strong>Use video audio</strong></span>
                </label>
                <label className="root-field">
                  <span>Headline / message</span>
                  <textarea rows="2" maxLength="300" value={slide.text} onChange={event => updateOneSlide(slide.id, { text: event.target.value })} />
                </label>
                <div className="root-settings-grid">
                  <label className="root-field">
                    <span>Text size</span>
                    <select value={slide.textSize} onChange={event => updateOneSlide(slide.id, { textSize: event.target.value })}>
                      <option value="small">Small</option><option value="medium">Medium</option><option value="large">Large</option><option value="custom">Custom scale</option>
                    </select>
                  </label>
                  {slide.textSize === 'custom' && <label className="root-field">
                    <span>Custom scale: {Number(slide.customTextScale).toFixed(1)}×</span>
                    <input type="range" min="0.5" max="2.5" step="0.1" value={slide.customTextScale} onChange={event => updateOneSlide(slide.id, { customTextScale: Number(event.target.value) })} />
                  </label>}
                  <label className="root-field">
                    <span>Text position</span>
                    <select value={slide.textPosition} onChange={event => updateOneSlide(slide.id, { textPosition: event.target.value })}>
                      <option value="top">Top</option><option value="center">Center</option><option value="bottom">Bottom</option>
                    </select>
                  </label>
                  <label className="root-field">
                    <span>Text color</span>
                    <input type="color" value={slide.textColor} onChange={event => updateOneSlide(slide.id, { textColor: event.target.value })} />
                  </label>
                  <label className="root-field">
                    <span>Text animation</span>
                    <select value={slide.textStyle} onChange={event => updateOneSlide(slide.id, { textStyle: event.target.value })}>
                      <option value="3d">3D celebration</option><option value="glow">Animated glow</option><option value="plain">Plain</option>
                    </select>
                  </label>
                </div>
              </div>
              {draft.slides.length > 1 && <button type="button" className="celebrity-clear-asset" onClick={() => setDraft(current => ({ ...current, slides: current.slides.filter(item => item.id !== slide.id) }))}>Delete slide</button>}
            </fieldset>
          ))}
          <div className="celebrity-live-preview">
            <div className="celebrity-slides-heading">
              <div><h3>Live Desktop & Mobile Preview</h3><p>Preview includes media, text, effects, and browser-safe sound controls.</p></div>
              <div className="celebrity-preview-switch">
                <button type="button" aria-pressed={previewMode === 'desktop'} onClick={() => setPreviewMode('desktop')}>Desktop</button>
                <button type="button" aria-pressed={previewMode === 'mobile'} onClick={() => setPreviewMode('mobile')}>Mobile</button>
              </div>
            </div>
            <div className={`celebrity-preview-frame ${previewMode}`}>
              {preview && <CelebrityPromotionOverlay key={`${previewMode}-preview`} previewBroadcast={preview} previewMobile={previewMode === 'mobile'} />}
            </div>
          </div>
          <div className="celebrity-form-actions">
            <button className="root-primary-button" type="submit" disabled={busy}>{busy ? 'Saving…' : editingId ? 'Save changes' : 'Create broadcast'}</button>
            <button type="button" className="root-secondary-button" onClick={() => { setDraft(null); setEditingId(null) }}>Cancel</button>
          </div>
        </form>
      )}
      <div className="celebrity-broadcast-list">
        {loading ? <p className="root-muted" role="status">Loading broadcasts…</p> : broadcasts.length === 0 && !draft ? (
          <div className="root-empty">No celebration broadcasts yet. Create one to schedule a full-screen promotion.</div>
        ) : broadcasts.map(broadcast => (
          <article className="celebrity-broadcast-card" key={broadcast.id}>
            <div>
              <span className={`celebrity-broadcast-status${broadcast.enabled ? ' enabled' : ''}`}>{broadcast.enabled ? 'Enabled' : 'Disabled'}</span>
              <h3>{broadcast.name}</h3>
              <p>{broadcast.triggerMode.replace('_', ' ')} · {broadcast.config?.slides?.length || 0} slide(s)</p>
              {broadcast.startsAt && <small>Starts {new Date(broadcast.startsAt).toLocaleString()}</small>}
              {broadcast.endsAt && <small> · Ends {new Date(broadcast.endsAt).toLocaleString()}</small>}
            </div>
            <div className="celebrity-broadcast-actions">
              <button type="button" className="root-secondary-button" onClick={() => startEditing(broadcast)} disabled={busy}>Edit</button>
              <button type="button" className="root-secondary-button" onClick={() => toggleBroadcast(broadcast)}>{broadcast.enabled ? 'Disable' : 'Enable'}</button>
              <button type="button" className="celebrity-delete-button" onClick={() => deleteBroadcast(broadcast)}>Delete</button>
            </div>
          </article>
        ))}
      </div>
    </section>
  )
}
