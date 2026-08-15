import { useRef } from 'react'
import { useTexture } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { PRINTER_IMAGE_SIZE } from '../lib/config'
import { live } from '../live'

const BACK_Z = -0.08
const FRONT_Z = 0.08

function PrinterLayer({ texture, z, renderOrder }) {
  const [width, height] = PRINTER_IMAGE_SIZE

  return (
    <mesh position={[0, 0, z]} renderOrder={renderOrder}>
      <planeGeometry args={[width, height]} />
      <meshBasicMaterial
        map={texture}
        transparent
        alphaTest={0.01}
        depthTest={false}
        depthWrite={false}
        toneMapped={false}
      />
    </mesh>
  )
}

export default function Printer({ onClick }) {
  const ref = useRef()
  const [front, back] = useTexture(['/front.png', '/back.png'])

  front.colorSpace = THREE.SRGBColorSpace
  back.colorSpace = THREE.SRGBColorSpace

  useFrame(() => {
    const t = performance.now() * 0.001
    const amp = live.printing ? 0.045 * live.scene.scale : 0
    ref.current.position.x = live.scene.printerPos[0] + Math.sin(t * 74) * amp
    ref.current.position.y = live.scene.printerPos[1] + Math.sin(t * 61) * amp * 0.7
    ref.current.position.z = live.scene.printerPos[2]
    ref.current.scale.setScalar(live.scene.scale)
  })

  return (
    <group
      ref={ref}
      position={live.scene.printerPos}
      onClick={(event) => {
        event.stopPropagation()
        onClick?.()
      }}
    >
      <PrinterLayer texture={back} z={BACK_Z} renderOrder={1} />
      <PrinterLayer texture={front} z={FRONT_Z} renderOrder={3} />
    </group>
  )
}
