import { useCallback, useEffect, useRef, useState } from 'react'
import Stage from './components/Stage'
import { preparePrint, preloadPrintAssets, printedLengthFor, setPrintTarget } from './live'

const AUDIO_URL = '/831.m4a'
const LYRICS_URL = '/lyrics.json'

function isSafari() {
  const ua = navigator.userAgent
  return /Safari/i.test(ua)
    && !/(Chrome|CriOS|Chromium|Edg|EdgiOS|OPR|FxiOS|Android)/i.test(ua)
}

function prepareLyrics(entries) {
  const groups = []
  for (const entry of entries) {
    if (!Number.isFinite(entry?.start) || typeof entry?.value !== 'string') continue
    const last = groups.at(-1)
    if (last?.start === entry.start) last.lines.push(entry.value)
    else groups.push({ start: entry.start, lines: [entry.value] })
  }

  let renderedText = ''
  for (const group of groups) {
    // 同一时间点的双语歌词紧邻；不同时间点之间空一行。
    renderedText += `${renderedText ? '\n\n' : ''}${group.lines.join('\n')}`
    group.renderedText = renderedText
  }

  return { groups, renderedText }
}

export default function App() {
  const [showPlaybackHint, setShowPlaybackHint] = useState(true)
  const audioRef = useRef(null)
  const groupsRef = useRef([])
  const nextGroupRef = useRef(0)
  const frameRef = useRef(0)
  const playbackRef = useRef('loading')

  const handlePrinterClick = useCallback(async () => {
    const audio = audioRef.current
    if (!audio) return

    if (playbackRef.current === 'ended') {
      nextGroupRef.current = 0
      setPrintTarget(0, true)
      audio.currentTime = 0
    } else if (playbackRef.current !== 'waiting') {
      return
    }

    try {
      await audio.play()
    } catch {
      playbackRef.current = 'waiting'
      setShowPlaybackHint(true)
    }
  }, [])

  useEffect(() => {
    let cancelled = false

    const printThrough = (timeMs) => {
      const groups = groupsRef.current
      let target = null
      while (nextGroupRef.current < groups.length
        && groups[nextGroupRef.current].start <= timeMs + 30) {
        target = groups[nextGroupRef.current].target
        nextGroupRef.current += 1
      }
      if (target !== null) setPrintTarget(target)
    }

    const seekTo = (timeMs) => {
      const groups = groupsRef.current
      let index = 0
      while (index < groups.length && groups[index].start <= timeMs + 30) index += 1
      nextGroupRef.current = index
      setPrintTarget(index ? groups[index - 1].target : 0, true)
    }

    const tick = () => {
      const audio = audioRef.current
      if (!audio || audio.paused || audio.ended) return
      printThrough(audio.currentTime * 1000)
      frameRef.current = requestAnimationFrame(tick)
    }

    const startClock = () => {
      playbackRef.current = 'playing'
      setShowPlaybackHint(false)
      cancelAnimationFrame(frameRef.current)
      seekTo(audioRef.current?.currentTime * 1000 || 0)
      tick()
    }

    const stopClock = () => {
      cancelAnimationFrame(frameRef.current)
      const audio = audioRef.current
      if (audio && !audio.ended && playbackRef.current !== 'loading') {
        playbackRef.current = 'waiting'
        setShowPlaybackHint(true)
      }
    }
    const handleEnded = () => {
      stopClock()
      playbackRef.current = 'ended'
      setShowPlaybackHint(false)
    }
    const handleSeeking = () => seekTo(audioRef.current?.currentTime * 1000 || 0)

    const prepare = async () => {
      try {
        const response = await fetch(LYRICS_URL)
        if (!response.ok) throw new Error(`歌词加载失败：${response.status}`)
        const entries = await response.json()
        if (cancelled) return

        const { groups, renderedText } = prepareLyrics(entries)
        await preloadPrintAssets(renderedText)
        if (cancelled) return
        for (const group of groups) group.target = printedLengthFor(group.renderedText)
        // 中间段少送出一点纸尾留白，确保下一段即使已在贴图中也完全藏在出纸口内。
        for (const group of groups.slice(0, -1)) group.target = Math.max(0, group.target - 0.3)
        groupsRef.current = groups
        preparePrint(renderedText)
        if (audioRef.current?.paused === false) seekTo(audioRef.current.currentTime * 1000)

        if (isSafari()) {
          playbackRef.current = 'waiting'
          setShowPlaybackHint(true)
        } else {
          try {
            await audioRef.current?.play()
          } catch {
            if (!cancelled) {
              playbackRef.current = 'waiting'
              setShowPlaybackHint(true)
            }
          }
        }
      } catch (error) {
        console.error(error)
        playbackRef.current = 'error'
      }
    }

    const audio = audioRef.current
    audio?.addEventListener('playing', startClock)
    audio?.addEventListener('pause', stopClock)
    audio?.addEventListener('ended', handleEnded)
    audio?.addEventListener('seeking', handleSeeking)
    prepare()

    return () => {
      cancelled = true
      cancelAnimationFrame(frameRef.current)
      audio?.removeEventListener('playing', startClock)
      audio?.removeEventListener('pause', stopClock)
      audio?.removeEventListener('ended', handleEnded)
      audio?.removeEventListener('seeking', handleSeeking)
    }
  }, [])

  return (
    <main className="app">
      <Stage onPrinterClick={handlePrinterClick} />
      <footer className="site-info">
        {showPlaybackHint && (
          <>
            <span>Click the printer if autoplay is not working.</span><br />
          </>
        )}
        <a href="https://www.bilibili.com/video/BV1nx411K7Gu/" target="_blank" rel="noreferrer">Source</a>
        &nbsp;|&nbsp;
        <a href="/legacy/" target="_blank" rel="noreferrer">Legacy</a>
        <span>. Site by </span>
        <a href="https://www.bilibiili.com/" target="_blank" rel="noreferrer">cgluWxh</a>
        <span>. </span>
        <a href="https://icp.gov.moe/?keyword=20253039" target="_blank" rel="noreferrer">萌ICP备20253039号</a>
      </footer>
      <audio
        ref={audioRef}
        className="audio-player"
        src={AUDIO_URL}
        preload="auto"
        aria-label="播放《8月31日》"
      />
    </main>
  )
}
