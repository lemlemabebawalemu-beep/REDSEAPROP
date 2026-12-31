import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { languages, translateText } from '../utils/translations'

const LanguageContext = createContext(null)
const originalTexts = new WeakMap()
const translatedTexts = new WeakMap()
const translatedNodes = new Set()
const originalAttributes = new WeakMap()
const translatedAttributes = new WeakMap()
const translatedElements = new Set()
const translatableAttributes = ['placeholder', 'title', 'aria-label']

function isSupportedLanguage(language) {
  return languages.some(item => item.value === language)
}

function restoreOriginalText() {
  translatedNodes.forEach(node => {
    if (node.isConnected && originalTexts.has(node) && node.textContent === translatedTexts.get(node)) {
      node.textContent = originalTexts.get(node)
    }
    originalTexts.delete(node)
    translatedTexts.delete(node)
  })
  translatedNodes.clear()

  translatedElements.forEach(element => {
    const originals = originalAttributes.get(element)
    const translated = translatedAttributes.get(element)
    if (element.isConnected && originals && translated) {
      originals.forEach((value, name) => {
        if (element.getAttribute(name) === translated.get(name)) element.setAttribute(name, value)
      })
    }
    originalAttributes.delete(element)
    translatedAttributes.delete(element)
  })
  translatedElements.clear()
}

function translateNode(node, language) {
  if (!node?.isConnected) return
  const currentText = node.textContent
  if (originalTexts.has(node) && currentText === translatedTexts.get(node)) return
  originalTexts.set(node, currentText)
  translatedNodes.add(node)
  const translatedText = translateText(currentText, language)
  translatedTexts.set(node, translatedText)
  if (translatedText !== currentText) node.textContent = translatedText
}

function translateElementAttributes(element, language) {
  if (element.closest('[data-no-translate]')) return
  translatableAttributes.forEach(name => {
    const currentValue = element.getAttribute(name)
    if (!currentValue) return
    let originals = originalAttributes.get(element)
    let translated = translatedAttributes.get(element)
    if (!originals) {
      originals = new Map()
      originalAttributes.set(element, originals)
    }
    if (!translated) {
      translated = new Map()
      translatedAttributes.set(element, translated)
    }
    if (originals.has(name) && currentValue === translated.get(name)) return
    originals.set(name, currentValue)
    const translatedValue = translateText(currentValue, language)
    translated.set(name, translatedValue)
    translatedElements.add(element)
    if (translatedValue !== currentValue) element.setAttribute(name, translatedValue)
  })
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
  document.body.querySelectorAll('*').forEach(element => translateElementAttributes(element, language))
}

export function LanguageProvider({ children }) {
  const [language, setLanguage] = useState(() => {
    const savedLanguage = localStorage.getItem('redsea-language')
    return isSupportedLanguage(savedLanguage) ? savedLanguage : 'English'
  })
  const [hasPersistedLanguage] = useState(() => isSupportedLanguage(localStorage.getItem('redsea-language')))
  const [hasManualLanguage, setHasManualLanguage] = useState(hasPersistedLanguage)
  const selectLanguage = useCallback(nextLanguage => {
    if (!isSupportedLanguage(nextLanguage)) throw new Error(`Unsupported language: ${nextLanguage}`)
    setHasManualLanguage(true)
    setLanguage(nextLanguage)
  }, [])

  useEffect(() => {
    if (hasManualLanguage) localStorage.setItem('redsea-language', language)
    document.documentElement.lang = {
      English: 'en',
      Amharic: 'am',
      'Afaan Oromoo': 'om',
      'Af Soomaali': 'so',
      Afar: 'aa',
      Tigrigna: 'ti',
    }[language]
    translateDocument(language)

    const observer = new MutationObserver(mutations => {
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
      let node
      while ((node = walker.nextNode())) {
        if (!node.textContent.trim()) continue
        if (node.parentElement?.closest('script, style, textarea, input, [data-no-translate]')) continue
        translateNode(node, language)
      }
      mutations.forEach(mutation => {
        if (mutation.type === 'attributes' && translatableAttributes.includes(mutation.attributeName)) {
          translateElementAttributes(mutation.target, language)
        } else if (mutation.type === 'childList') {
          mutation.addedNodes.forEach(addedNode => {
            if (addedNode.nodeType !== Node.ELEMENT_NODE) return
            translateElementAttributes(addedNode, language)
            addedNode.querySelectorAll('*').forEach(element => translateElementAttributes(element, language))
          })
        }
      })
    })
    observer.observe(document.body, {
      childList: true,
      characterData: true,
      attributes: true,
      attributeFilter: translatableAttributes,
      subtree: true,
    })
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
