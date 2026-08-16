import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { makeRibbon, updateRibbon } from '../lib/ribbon'
import { integrate } from '../lib/curve'
import { gradientMap } from '../lib/toon'
import { live, advance } from '../live'

export default function Strip({ yaw = 0 }) {
  const geometry = useMemo(() => makeRibbon(900), [])
  // 最暗档仍保留卷曲层次，但不再把白纸大面积压成灰色。
  const gradient = useMemo(() => gradientMap(0.9, 4), [])
  const group = useRef()
  const front = useRef()
  const curveCache = useRef({})

  useFrame((_, dt) => {
    advance(Math.min(0.05, dt))
    group.current.position.set(...live.scene.slotWorld)
    group.current.scale.setScalar(live.scene.scale)

    if (live.fed < 0.05 || !live.tex) {
      geometry.setDrawRange(0, 0)
      return
    }

    const curve = integrate(live.fed, 0, curveCache.current, live.scene.readWindow)
    curveCache.current = curve
    updateRibbon(geometry, curve, live.fed, live.paperLen)

    if (front.current.material.map !== live.tex) {
      front.current.material.map = live.tex
      front.current.material.needsUpdate = true
    }
  })

  return (
    <group ref={group} position={live.scene.slotWorld} rotation={[0, yaw, 0]}>
      <mesh ref={front} geometry={geometry} renderOrder={2}>
        <meshToonMaterial
          gradientMap={gradient}
          side={THREE.FrontSide}
          transparent
          depthWrite
          toneMapped={false}
        />
      </mesh>
      <mesh geometry={geometry} renderOrder={2}>
        <meshToonMaterial
          gradientMap={gradient}
          color="#ffffff"
          side={THREE.BackSide}
          transparent
          depthWrite
          toneMapped={false}
        />
      </mesh>
    </group>
  )
}
