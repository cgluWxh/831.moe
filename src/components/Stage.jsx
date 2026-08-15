import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { useRef } from 'react'
import * as THREE from 'three'
import Printer from './Printer'
import Strip from './Strip'
import { FRAME_H, FRAME_W, LOOK_AT, PRINTER_IMAGE_SIZE, SLOT_OFFSET } from '../lib/config'
import { live } from '../live'

const PRINTER_WIDTH_RATIO = 0.84 * 1.2
const MAX_PRINTER_WIDTH_PX = 560 * 1.2
const BOTTOM_PADDING_PX = 58
const PAPER_TOP_PADDING_PX = 18
const CURL_APEX_RISE = 3.142
const CURL_APEX_DEPTH = -1.778
const CAMERA_YAW = THREE.MathUtils.degToRad(3)

const projectionPoint = new THREE.Vector3()

function Rig() {
  const { camera, size } = useThree()
  const lastSize = useRef('')

  useFrame(() => {
    const aspect = size.width / Math.max(1, size.height)
    const tan = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))
    const distance = Math.max(FRAME_W / 2 / (tan * aspect), FRAME_H / 2 / tan)
    const sinYaw = Math.sin(CAMERA_YAW)
    const cosYaw = Math.cos(CAMERA_YAW)

    camera.position.set(
      LOOK_AT[0] + sinYaw * distance,
      LOOK_AT[1],
      LOOK_AT[2] + cosYaw * distance,
    )
    camera.lookAt(...LOOK_AT)
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()

    const key = `${size.width}:${size.height}:${distance.toFixed(4)}`
    if (key === lastSize.current) return
    lastSize.current = key

    const wantedWidthPx = Math.min(size.width * PRINTER_WIDTH_RATIO, MAX_PRINTER_WIDTH_PX)
    const projectedPrinterWidth = (scale) => {
      const halfWidth = PRINTER_IMAGE_SIZE[0] / 2
      const halfHeight = PRINTER_IMAGE_SIZE[1] / 2
      const samples = [
        [-halfWidth, -halfHeight], [halfWidth, -halfHeight],
        [-halfWidth, halfHeight], [halfWidth, halfHeight],
      ]
      let minX = Infinity
      let maxX = -Infinity
      for (const [x, z] of samples) {
        projectionPoint.set(x * scale, LOOK_AT[1], 6 + z * scale).project(camera)
        const screenX = (projectionPoint.x * 0.5 + 0.5) * size.width
        minX = Math.min(minX, screenX)
        maxX = Math.max(maxX, screenX)
      }
      return maxX - minX
    }

    // 透视情况下用投影后的真实包围宽度反解缩放，避免近侧机身突破 max-width。
    let low = 0.1
    let high = 5
    for (let i = 0; i < 18; i += 1) {
      const middle = (low + high) / 2
      if (projectedPrinterWidth(middle) < wantedWidthPx) low = middle
      else high = middle
    }
    const scale = (low + high) / 2

    // 用图片底边校准真实的底部间距。
    const bottomNdc = -1 + BOTTOM_PADDING_PX * 2 / Math.max(1, size.height)
    const bottomDepth = distance
      - sinYaw * PRINTER_IMAGE_SIZE[0] / 2 * scale
      - cosYaw * (6 - LOOK_AT[2])
    const printerBottomY = LOOK_AT[1] + bottomNdc * tan * bottomDepth

    live.scene.scale = scale
    live.scene.printerPos[0] = LOOK_AT[0]
    live.scene.printerPos[1] = printerBottomY + PRINTER_IMAGE_SIZE[1] / 2 * scale
    live.scene.printerPos[2] = 6
    live.scene.slotWorld[0] = live.scene.printerPos[0] + SLOT_OFFSET[0] * scale
    live.scene.slotWorld[1] = live.scene.printerPos[1] + SLOT_OFFSET[1] * scale
    live.scene.slotWorld[2] = live.scene.printerPos[2] + SLOT_OFFSET[2] * scale

    // 纸卷最高点同时向相机后方移动；按该点的透视深度反解顶部 25px 的世界坐标。
    const apexZ = live.scene.slotWorld[2] + CURL_APEX_DEPTH * scale
    const apexDepth = distance - cosYaw * (apexZ - LOOK_AT[2])
    const topNdc = 1 - PAPER_TOP_PADDING_PX * 2 / Math.max(1, size.height)
    const apexY = LOOK_AT[1] + topNdc * tan * apexDepth
    const straightDistance = (apexY - live.scene.slotWorld[1]) / Math.max(0.001, scale)
    live.scene.readWindow = Math.max(1, straightDistance - CURL_APEX_RISE)
  })

  return null
}

export default function Stage({ onPrinterClick }) {
  return (
    <Canvas
      dpr={[1, 2]}
      camera={{ fov: 30, near: 1, far: 300, position: [0, 0, 50] }}
      gl={{ antialias: true }}
    >
      <color attach="background" args={['#edfafa']} />
      <Rig />

      <hemisphereLight args={['#f4ffff', '#919191', 0.85]} />
      <directionalLight position={[-16, 26, 34]} intensity={1.5} />
      <directionalLight position={[22, 6, 20]} intensity={0.35} color="#66D6FF" />

      <Printer onClick={onPrinterClick} />
      <Strip />
    </Canvas>
  )
}
