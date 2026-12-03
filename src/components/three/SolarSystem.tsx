import { Suspense } from 'react'
import { Canvas } from '@react-three/fiber'
import { Sun } from './Sun'
import { Planet } from './Planet'
import { OrbitPath } from './OrbitPath'
import { StarField } from './StarField'
import { DistanceFog } from './DistanceFog'
import { CameraController } from './CameraController'
import { Moon } from './Moon'
import { Asteroid } from './Asteroid'
import { PLANETS, PROJECTS, SKILLS } from '../../data/portfolio'
import { CAMERA, FOG } from '../../config/animation'
import { useViewport } from '../../hooks/useViewport'
import { useAppStore } from '../../store'
import { DemandRenderer } from './DemandRenderer'
import { LabelDeclutter } from './LabelDeclutter'
import { Galaxy, SolarSystemScale } from './Galaxy'
import { AdaptiveResolution } from './AdaptiveResolution'

function Scene() {
  return (
    <>
      <Galaxy />

      {/* Shrinks toward a point of light as the camera pulls back to galaxy scale */}
      <SolarSystemScale>
        <Sun />

        {PLANETS.map((planet) => (
          <group key={planet.id}>
            <OrbitPath
              radius={planet.distance}
              inclination={planet.inclination}
              ascendingNode={planet.ascendingNode}
            />
            <Planet planet={planet}>
              {planet.id === 'projects' &&
                PROJECTS.map((project, index) => (
                  <Moon key={project.id} project={project} index={index} total={PROJECTS.length} />
                ))}
              {planet.id === 'skills' &&
                SKILLS.map((skill, index) => (
                  <Asteroid key={skill.name} skill={skill} index={index} total={SKILLS.length} />
                ))}
            </Planet>
          </group>
        ))}
      </SolarSystemScale>

      <StarField />
      <DistanceFog />
      <CameraController />
      <DemandRenderer />
      <LabelDeclutter />
    </>
  )
}

function Loader() {
  return (
    <mesh>
      <sphereGeometry args={[0.5, 16, 16]} />
      <meshBasicMaterial color="#e9b04f" wireframe />
    </mesh>
  )
}

export function SolarSystem() {
  const { isMobile } = useViewport()
  // Orbits running → continuous frames. Paused → render only when something changes (camera
  // flights, damping, hover, texture loads…), so a still scene costs ~nothing (battery, heat, fans).
  const isPaused = useAppStore((state) => state.isPaused)
  // Fully covered by the alien viewer (which has its own small canvas): don't draw at all
  const isHidden = useAppStore((state) => state.alienViewOpen)
  const maxDpr = isMobile ? 1.5 : 2

  return (
    <div className="absolute inset-0 w-full h-full">
      <Canvas
        camera={{
          position: [...CAMERA.OVERVIEW_POSITION],
          fov: CAMERA.FOV,
          near: CAMERA.NEAR,
          far: CAMERA.FAR,
        }}
        frameloop={isHidden ? 'never' : isPaused ? 'demand' : 'always'}
        dpr={[1, maxDpr]}
        gl={{ antialias: true }}
      >
        <color attach="background" args={['#07080a']} />
        <fog attach="fog" args={['#07080a', FOG.DENSE_NEAR, FOG.DENSE_FAR]} />
        <AdaptiveResolution maxDpr={maxDpr} />
        <Suspense fallback={<Loader />}>
          <Scene />
        </Suspense>
      </Canvas>
    </div>
  )
}
