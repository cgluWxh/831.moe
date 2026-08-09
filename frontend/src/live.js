import { measureThermalLength, preloadThermalImages, renderThermal } from './lib/thermal'
import { STEP_MM, STEPS_PER_SEC } from './lib/config'

export const live = {
  fed: 0,
  target: 0,
  paperLen: 10,
  contentLen: 0,
  tex: null,
  printing: false,
  accumulator: 0,
  scene: {
    scale: 1,
    readWindow: 10,
    printerPos: [0, -8.5, 6],
    slotWorld: [0, -5, 8.5],
  },
}

/** 先一次性渲染整首歌词，之后走纸时不再修改纸面贴图。 */
export function preparePrint(text) {
  const rendered = renderThermal(text)
  live.tex = rendered.tex
  live.paperLen = rendered.paperLen
  live.contentLen = rendered.contentLen
  live.fed = 0
  live.target = 0
  live.accumulator = 0
  live.printing = false
}

export function printedLengthFor(text) {
  return measureThermalLength(text)
}

export function preloadPrintAssets(text) {
  return preloadThermalImages(text)
}

/** 时间点只改变送纸目标；回退时间轴时把尚未播放的纸收回机内。 */
export function setPrintTarget(target, reset = false) {
  live.target = Math.max(0, Math.min(target, live.contentLen))
  if (reset && live.fed > live.target) live.fed = live.target
  live.accumulator = 0
  live.printing = live.fed < live.target
}

export function advance(dt) {
  const remaining = live.target - live.fed
  if (remaining <= 0.008) {
    live.fed = live.target
    live.printing = false
    return
  }

  live.printing = true
  live.accumulator += dt * STEPS_PER_SEC
  const step = STEP_MM / 10
  while (live.accumulator >= 1 && live.fed < live.target) {
    live.accumulator -= 1
    live.fed = Math.min(live.target, live.fed + step)
  }
}
