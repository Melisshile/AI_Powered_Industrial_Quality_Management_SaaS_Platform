import { useCallback, useEffect, useRef, useState } from 'react'

const FATAL_ERRORS = ['not-allowed', 'service-not-allowed', 'language-not-supported']
const RESTART_DELAY_MS = 300

/**
 * Web Speech API wrapper for live dictation (Chrome/Edge recommended).
 * Automatically restarts recognition when it stops due to silence or
 * transient network issues, as long as the user hasn't pressed "Stop".
 */
export function useVoiceRecognition({ lang = 'en-US', continuous = true } = {}) {
  const [supported, setSupported] = useState(false)
  const [listening, setListening] = useState(false)
  const [transcript, setTranscript] = useState('')
  const [interim, setInterim] = useState('')
  const [error, setError] = useState(null)
  const recognitionRef = useRef(null)
  const wantsListeningRef = useRef(false)

  useEffect(() => {
    const SR =
      typeof window !== 'undefined'
        ? window.SpeechRecognition || window.webkitSpeechRecognition
        : null
    setSupported(!!SR)
    if (!SR) return

    const rec = new SR()
    rec.lang = lang
    rec.continuous = continuous
    rec.interimResults = true

    rec.onresult = (event) => {
      let finalText = ''
      let interimText = ''
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const res = event.results[i]
        if (res.isFinal) finalText += res[0].transcript
        else interimText += res[0].transcript
      }
      if (finalText) {
        setTranscript((t) => `${t} ${finalText}`.trim())
        setInterim('')
      } else {
        setInterim(interimText)
      }
    }

    rec.onerror = (e) => {
      const code = e.error || 'recognition_error'
      if (FATAL_ERRORS.includes(code)) {
        wantsListeningRef.current = false
      }
      setError(code)
      setListening(false)
    }

    rec.onend = () => {
      setListening(false)
      setInterim('')
      if (wantsListeningRef.current) {
        setTimeout(() => {
          if (!wantsListeningRef.current) return
          try {
            rec.start()
            setListening(true)
          } catch {
            wantsListeningRef.current = false
          }
        }, RESTART_DELAY_MS)
      }
    }

    recognitionRef.current = rec
    return () => {
      wantsListeningRef.current = false
      try {
        rec.stop()
      } catch {
        /* noop */
      }
    }
  }, [lang, continuous])

  const start = useCallback(() => {
    setError(null)
    wantsListeningRef.current = true
    const rec = recognitionRef.current
    if (!rec) return
    try {
      rec.start()
      setListening(true)
    } catch {
      setListening(true)
    }
  }, [])

  const stop = useCallback(() => {
    wantsListeningRef.current = false
    const rec = recognitionRef.current
    if (!rec) return
    try {
      rec.stop()
    } catch {
      /* noop */
    }
    setListening(false)
    setInterim('')
  }, [])

  const clearTranscript = useCallback(() => {
    setTranscript('')
    setInterim('')
  }, [])

  return {
    supported,
    listening,
    transcript,
    interim,
    liveText: `${transcript} ${interim}`.trim(),
    error,
    start,
    stop,
    clearTranscript,
  }
}
