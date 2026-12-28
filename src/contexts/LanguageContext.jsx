import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { translateText } from '../utils/translations'

const LanguageContext = createContext(null)
const originalTexts = new WeakMap()
const translatedNodes = new Set()

function restoreOriginalText() {
  translatedNodes.forEach(node => {
    if (node.isConnected && originalTexts.has(node)) {
      node.textContent = originalTexts.get(node)
    }
    originalTexts.delete(node)
  })
  translatedNodes.clear()
}

function translateNode(node, language) {
  if (!node?.isConnected || originalTexts.has(node)) return
  originalTexts.set(node, node.textContent)
  translatedNodes.add(node)
  node.textContent = translateText(node.textContent, language)
}

function translateDocument(language) {
  restoreOriginalText()
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
  let node
  while ((node = walker.nextNode())) {
    if (!node.textContent.trim()) continue
    if (node.parentElement?.closest('script, style, textarea, input, [data-no-translate]')) continue
    translateNode(node, language)
  }
}

export function LanguageProvider({ children }) {
  const [language, setLanguage] = useState(() => localStorage.getItem('redsea-language') || 'English')
  const [hasPersistedLanguage] = useState(() => Boolean(localStorage.getItem('redsea-language')))
  const [hasManualLanguage, setHasManualLanguage] = useState(hasPersistedLanguage)
  const selectLanguage = useCallback(nextLanguage => {
    setHasManualLanguage(true)
    setLanguage(nextLanguage)
  }, [])

  useEffect(() => {
    if (hasManualLanguage) localStorage.setItem('redsea-language', language)
    document.documentElement.lang = language === 'English' ? 'en' : language
    translateDocument(language)

    const observer = new MutationObserver(() => {
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
      let node
      while ((node = walker.nextNode())) {
        if (!node.textContent.trim()) continue
        if (node.parentElement?.closest('script, style, textarea, input, [data-no-translate]')) continue
        translateNode(node, language)
      }
    })
    observer.observe(document.body, { childList: true, characterData: true, subtree: true })
    return () => observer.disconnect()
  }, [hasManualLanguage, language])

  const value = useMemo(() => ({
    language,
    setLanguage: selectLanguage,
    hasManualLanguage,
    t: text => translateText(text, language),
  }), [hasManualLanguage, language, selectLanguage])

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>
}

export function useLanguage() {
  const context = useContext(LanguageContext)
  if (!context) throw new Error('useLanguage must be used within LanguageProvider.')
  return context
}
