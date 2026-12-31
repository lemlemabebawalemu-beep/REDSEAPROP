const stockImages = {
  default: {
    src: 'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1200&q=85',
    alt: 'Modern home exterior',
  },
  home: {
    src: 'https://images.unsplash.com/photo-1568605114967-8130f3a36994?auto=format&fit=crop&w=1200&q=85',
    alt: 'Modern family home',
  },
  apartment: {
    src: 'https://images.unsplash.com/photo-1494526585095-c41746248156?auto=format&fit=crop&w=1200&q=85',
    alt: 'Modern apartment building',
  },
  room: {
    src: 'https://images.unsplash.com/photo-1505693416388-ac5ce068fe85?auto=format&fit=crop&w=1200&q=85',
    alt: 'Comfortable bedroom suite',
  },
  fashion: {
    src: 'https://images.unsplash.com/photo-1445205170230-053b83016050?auto=format&fit=crop&w=1200&q=85',
    alt: 'Fashion clothing collection',
  },
  tshirt: {
    src: 'https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?auto=format&fit=crop&w=1200&q=85',
    alt: 'T-shirt product',
  },
  shoes: {
    src: 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=1200&q=85',
    alt: 'Sneaker product',
  },
  garden: {
    src: 'https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=1200&q=85',
    alt: 'Home and garden interior',
  },
  electronics: {
    src: 'https://images.unsplash.com/photo-1498049794561-7780e7231661?auto=format&fit=crop&w=1200&q=85',
    alt: 'Consumer electronics',
  },
  beauty: {
    src: 'https://images.unsplash.com/photo-1560066984-138dadb4c035?auto=format&fit=crop&w=1200&q=85',
    alt: 'Beauty salon',
  },
  car: {
    src: 'https://images.unsplash.com/photo-1492144534655-ae79c964c9d7?auto=format&fit=crop&w=1200&q=85',
    alt: 'Car available for rental',
  },
  bus: {
    src: 'https://images.unsplash.com/photo-1570125909232-eb263c188f7e?auto=format&fit=crop&w=1200&q=85',
    alt: 'Passenger bus',
  },
}

const stockImageSearchCache = new Map()

function getListingCategory(listingOrCategory) {
  const listing = typeof listingOrCategory === 'string'
    ? { category: listingOrCategory }
    : listingOrCategory || {}
  return String(listing.category || '').trim()
}

function findKnownStockImage(listingOrCategory) {
  const listing = typeof listingOrCategory === 'string'
    ? { category: listingOrCategory }
    : listingOrCategory || {}
  const category = getListingCategory(listing).toLowerCase()
  const details = `${listing.title || ''} ${listing.propertyType || ''}`.toLowerCase()

  if (['home buy', 'home rent'].includes(category)) {
    if (/condominium|condo|apartment/.test(details)) return stockImages.apartment
    return category === 'home rent' ? stockImages.apartment : stockImages.home
  }
  if (category === 'room book') return stockImages.room
  if (category === 'fashion') return stockImages.fashion
  if (category === 't-shirts') return stockImages.tshirt
  if (category === 'shoes') return stockImages.shoes
  if (category === 'home & garden') return stockImages.garden
  if (category === 'electronics') return stockImages.electronics
  if (category === 'beauty salon booking') return stockImages.beauty
  if (category === 'car rental booking') return stockImages.car
  if (category === 'bus ticket booking') return stockImages.bus
  return null
}

function metadataText(value) {
  if (!value) return ''
  return new DOMParser()
    .parseFromString(value, 'text/html')
    .body.textContent
    .replace(/\s+/g, ' ')
    .trim()
}

function isAllowedLicense(licenseName) {
  const normalized = String(licenseName || '').trim().toLowerCase()
  if (/\b(?:nc|nd)\b/.test(normalized)) return false
  return /^cc0(?:\s|$)/.test(normalized)
    || normalized.startsWith('public domain')
    || /^cc by(?:-sa)?(?:\s|$)/.test(normalized)
}

async function requestCommonsJson(params) {
  const url = `https://commons.wikimedia.org/w/api.php?${params}`
  let lastError
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      const response = await fetch(url, {
        headers: { Accept: 'application/json' },
        signal: AbortSignal.timeout(8000),
      })
      if (!response.ok) throw new Error(`Image lookup failed (${response.status}).`)
      const result = await response.json()
      if (result.error) throw new Error(result.error.info || 'Image lookup is unavailable.')
      return result
    } catch (error) {
      lastError = error
      if (attempt < 2) await new Promise(resolve => globalThis.setTimeout(resolve, 350 * (attempt + 1)))
    }
  }
  throw lastError
}

async function findCommonsImage(category) {
  const searchParams = new URLSearchParams({
    action: 'query',
    list: 'search',
    srnamespace: '6',
    srlimit: '8',
    srsearch: `filetype:bitmap ${category}`,
    format: 'json',
    origin: '*',
  })
  const searchResult = await requestCommonsJson(searchParams)

  const candidates = (searchResult.query?.search || []).filter(item => (
    !/\b(?:people|person|portrait|logo|icon|symbol)\b/i.test(`${item.title} ${item.snippet || ''}`)
  ))
  if (candidates.length === 0) return null

  const imageParams = new URLSearchParams({
    action: 'query',
    pageids: candidates.map(item => item.pageid).join('|'),
    prop: 'imageinfo',
    iiprop: 'url|extmetadata',
    iiurlwidth: '1200',
    format: 'json',
    origin: '*',
  })
  const imageResult = await requestCommonsJson(imageParams)

  for (const candidate of candidates) {
    const page = imageResult.query?.pages?.[candidate.pageid]
    const imageInfo = page?.imageinfo?.[0]
    const metadata = imageInfo?.extmetadata || {}
    const license = metadata.LicenseShortName?.value || ''
    const restrictions = metadata.Restrictions?.value || ''
    if (!imageInfo?.thumburl || !isAllowedLicense(license) || /personality/i.test(restrictions)) continue
    const credit = (metadataText(metadata.Artist?.value) || metadataText(metadata.Credit?.value))
      .replace(/\bunknown author\b/gi, '')
      .trim() || 'Wikimedia Commons contributor'
    if (/^cc by/i.test(license) && credit === 'Wikimedia Commons contributor') continue
    return {
      src: imageInfo.thumburl,
      alt: `${category} stock image`,
      credit,
      license,
      sourceUrl: imageInfo.descriptionurl,
    }
  }
  return null
}

export function getListingStockImage(listingOrCategory) {
  return findKnownStockImage(listingOrCategory) || stockImages.default
}

export function resolveListingStockImage(listingOrCategory) {
  const category = getListingCategory(listingOrCategory)
  const knownImage = findKnownStockImage(listingOrCategory)
  if (knownImage || !category) return Promise.resolve(knownImage || stockImages.default)
  const cacheKey = category.toLowerCase()
  if (!stockImageSearchCache.has(cacheKey)) {
    const search = findCommonsImage(category)
      .then(image => {
        if (!image) {
          console.warn(`No suitable openly licensed preview image found for "${category}"; using the default preview.`)
          return stockImages.default
        }
        return image
      })
      .catch(error => {
        console.error(`Could not find a preview image for "${category}":`, error)
        return stockImages.default
      })
    stockImageSearchCache.set(cacheKey, search)
  }
  return stockImageSearchCache.get(cacheKey)
}
