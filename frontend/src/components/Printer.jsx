import { useMemo, useRef } from 'react'
import { RoundedBox } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { gradientMap } from '../lib/toon'
import { PAPER_W, PRINTER_SIZE, SLOT_OFFSET } from '../lib/config'
import { live } from '../live'

const BODY = '#39C5BB'
const LID = '#00D1CE'
const DARK = '#6B6B6B'
const EDGE = '#4A4A4A'
const SLOT = '#303030'
const METAL = '#919191'
const EYE = '#2F3D45'

export default function Printer({ onClick }) {
  const grad = useMemo(() => gradientMap(0.52, 4), [])
  const ref = useRef()

  useFrame(() => {
    const t = performance.now() * 0.001
    const amp = live.printing ? 0.045 * live.scene.scale : 0
    ref.current.position.x = live.scene.printerPos[0] + Math.sin(t * 74) * amp
    ref.current.position.y = live.scene.printerPos[1] + Math.sin(t * 61) * amp * 0.7
    ref.current.position.z = live.scene.printerPos[2]
    ref.current.scale.setScalar(live.scene.scale)
  })

  const [w, h, d] = PRINTER_SIZE
  return (
    <group
      ref={ref}
      position={live.scene.printerPos}
      onClick={(event) => {
        event.stopPropagation()
        onClick?.()
      }}
    >
      <RoundedBox args={[w, h, d]} radius={0.9} smoothness={4} scale={1.035}>
        <meshBasicMaterial color={EDGE} side={1} />
      </RoundedBox>
      <RoundedBox args={[w, h, d]} radius={0.9} smoothness={4}>
        <meshToonMaterial color={BODY} gradientMap={grad} />
      </RoundedBox>

      <RoundedBox args={[w + 0.5, 0.8, 5.4]} radius={0.3} smoothness={4}
        position={[0, 3.5, -2.0]}>
        <meshToonMaterial color={LID} gradientMap={grad} />
      </RoundedBox>

      <mesh position={[0, 3.42, 2.5]}>
        <boxGeometry args={[PAPER_W + 0.3, 0.5, 1.3]} />
        <meshBasicMaterial color={SLOT} />
      </mesh>
      {[-1, 1].map((side) => (
        <mesh key={side} position={[side * (PAPER_W / 2 + 0.55), 3.5, 2.5]}>
          <boxGeometry args={[0.7, 0.42, 1.6]} />
          <meshToonMaterial color={DARK} gradientMap={grad} />
        </mesh>
      ))}
      <mesh position={[0, 2.95, 2.5]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.5, 0.5, PAPER_W - 0.4, 16]} />
        <meshToonMaterial color={METAL} gradientMap={grad} />
      </mesh>

      {[-1.7, 1.7].map((x) => (
        <mesh key={x} position={[x, 1.0, 4.78]} scale={[1, 1.25, 0.5]}>
          <sphereGeometry args={[0.42, 18, 18]} />
          <meshBasicMaterial color={EYE} />
        </mesh>
      ))}

      <group name="PaperSlot" position={SLOT_OFFSET} />
    </group>
  )
}
