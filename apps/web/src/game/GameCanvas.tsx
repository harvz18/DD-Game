import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import type { JSX } from 'react';
import * as THREE from 'three';
import { createWorld, diagnostics, FIXED_TIME_STEP_SECONDS, step, type SimulationWorld } from '@dragon-dance/simulation';
import { useControlStore } from '../input/store.js';

const MAX_CATCH_UP_STEPS = 12;
const forwardAxis = new THREE.Vector3(0, 0, 1);

function FixedCamera(): null {
  const camera = useThree((state) => state.camera);
  const cameraPreset = useControlStore((state) => state.cameraPreset);
  useEffect(() => {
    const position: [number, number, number] = cameraPreset === 'overhead' ? [0, 28, 22] : cameraPreset === 'low' ? [0, 5, 24] : [0, 12, 22];
    camera.position.set(...position);
    camera.lookAt(0, 0, 7.8);
  }, [camera, cameraPreset]);
  return null;
}

function Performer({ id, selected, groupRef, stickRef }: {
  readonly id: number;
  readonly selected: boolean;
  readonly groupRef: (instance: THREE.Group | null) => void;
  readonly stickRef: (instance: THREE.Group | null) => void;
}): JSX.Element {
  return (
    <group ref={groupRef} position={[0, 0, (id - 1) * 1.95]} rotation={[0, Math.PI, 0]}>
      <mesh position={[0, 0.72, 0]} castShadow>
        <capsuleGeometry args={[0.22, 0.78, 4, 8]} />
        <meshStandardMaterial color={selected ? '#f5c453' : '#c33d4a'} />
      </mesh>
      <mesh position={[0, 1.34, 0]} castShadow>
        <sphereGeometry args={[0.2, 16, 12]} />
        <meshStandardMaterial color="#f0c7a5" />
      </mesh>
      <group ref={stickRef} position={[0, 1, 0]}>
        <mesh position={[0, 0, 0.5]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.035, 0.035, 1.64, 8]} />
          <meshStandardMaterial color="#7de0e5" emissive="#164f53" />
        </mesh>
        <mesh position={[0, 0, 1.32]} rotation={[Math.PI / 2, 0, 0]}>
          <coneGeometry args={[0.09, 0.18, 8]} />
          <meshStandardMaterial color="#7de0e5" emissive="#164f53" />
        </mesh>
      </group>
      <mesh position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[selected ? 0.48 : 0.32, 24]} />
        <meshBasicMaterial color={selected ? '#f5c453' : '#5f9ea0'} transparent opacity={selected ? 0.85 : 0.35} />
      </mesh>
      <mesh position={[0, 1.8, 0]}>
        <planeGeometry args={[0.45, 0.2]} />
        <meshBasicMaterial color="#10191c" />
      </mesh>
    </group>
  );
}

function Runtime(): JSX.Element {
  const selectedPerformerId = useControlStore((state) => state.selectedPerformerId);
  const resetGeneration = useControlStore((state) => state.resetGeneration);
  const worldRef = useRef<SimulationWorld>(createWorld());
  const accumulator = useRef(0);
  const sequence = useRef(0);
  const handledResetGeneration = useRef(resetGeneration);
  const lastDiagnosticsTick = useRef(-1);
  const performerGroups = useRef<Array<THREE.Group | null>>([]);
  const stickGroups = useRef<Array<THREE.Group | null>>([]);
  const localDirection = useMemo(() => new THREE.Vector3(), []);
  const fabricPositions = useMemo(() => new Float32Array(129 * 3), []);
  const fabricAttribute = useMemo(() => new THREE.BufferAttribute(fabricPositions, 3), [fabricPositions]);
  const armPositions = useMemo(() => new Float32Array(9 * 2 * 2 * 2 * 3), []);
  const armAttribute = useMemo(() => new THREE.BufferAttribute(armPositions, 3), [armPositions]);

  useFrame((_state, rawDelta) => {
    if (handledResetGeneration.current !== resetGeneration) {
      worldRef.current = createWorld();
      handledResetGeneration.current = resetGeneration;
      accumulator.current = 0;
    }
    const controlsAtFrameStart = useControlStore.getState();
    const shouldSingleStep = controlsAtFrameStart.simulationPaused && controlsAtFrameStart.consumeSingleStep();
    accumulator.current += controlsAtFrameStart.simulationPaused ? 0 : Math.min(rawDelta, 0.1);
    let steps = 0;
    while ((shouldSingleStep || accumulator.current >= FIXED_TIME_STEP_SECONDS) && steps < MAX_CATCH_UP_STEPS) {
      const controls = useControlStore.getState();
      const leftStick = controls.leftPointer ?? controls.leftKeyboard;
      const rightStick = controls.rightPointer ?? controls.rightKeyboard;
      const jump = controls.consumeJump();
      const inputs = leftStick === null && rightStick === null && !jump
        ? []
        : [{
            performerId: controls.selectedPerformerId,
            sequence: sequence.current++,
            tick: worldRef.current.tick,
            ...(leftStick === null ? {} : { leftStick }),
            ...(rightStick === null ? {} : { rightStick }),
            run: controls.runPointerHeld || controls.runKeyboardHeld,
            crouch: controls.crouchPointerHeld || controls.crouchKeyboardHeld
            ,jump
          }];
      step(worldRef.current, inputs);
      if (!shouldSingleStep) accumulator.current -= FIXED_TIME_STEP_SECONDS;
      steps += 1;
      if (shouldSingleStep) break;
    }
    if (steps === MAX_CATCH_UP_STEPS) accumulator.current = 0;

    if (worldRef.current.tick !== lastDiagnosticsTick.current && worldRef.current.tick % 30 === 0) {
      const current = diagnostics(worldRef.current);
      const selected = worldRef.current.performers[useControlStore.getState().selectedPerformerId - 1];
      const measuredFabricLengthMeters = worldRef.current.fabric.particles.reduce((total, particle, index, particles) => {
        if (index === 0) return total;
        const previous = particles[index - 1];
        return previous === undefined ? total : total + Math.hypot(
          particle.position.x - previous.position.x,
          particle.position.y - previous.position.y,
          particle.position.z - previous.position.z
        );
      }, 0);
      if (selected === undefined) throw new Error('Selected performer must exist in the nine-performer practice world.');
      useControlStore.getState().setPracticeDiagnostics({
        tick: current.tick,
        selectedPerformerId: selected.id,
        selectedFacingRadians: selected.facingRadians,
        selectedMovementMode: selected.movementMode,
        selectedActualSpeedMetersPerSecond: selected.actualSpeedMetersPerSecond,
        selectedStickDirectionLocal: { ...selected.stickDirectionLocal },
        measuredFabricLengthMeters,
        targetFabricLengthMeters: worldRef.current.config.dragonBodyLengthMeters,
        maxPoleLengthErrorMeters: current.maxPoleLengthErrorMeters,
        maxFabricEdgeErrorMeters: current.maxFabricEdgeErrorMeters,
        maxFabricSpanErrorMeters: current.maxFabricSpanErrorMeters,
        maxAnchorConstraintCorrectionMeters: current.maxAnchorConstraintCorrectionMeters,
        passivePoleResponseCount: current.passivePoleResponseCount
      });
      lastDiagnosticsTick.current = worldRef.current.tick;
    }

    worldRef.current.performers.forEach((performer, index) => {
      const group = performerGroups.current[index];
      const stick = stickGroups.current[index];
      group?.position.set(performer.rootPosition.x, performer.rootPosition.y, performer.rootPosition.z);
      if (group !== null && group !== undefined) group.rotation.y = performer.facingRadians;
      if (stick !== null && stick !== undefined) {
        localDirection.set(performer.stickDirectionLocal.x, performer.stickDirectionLocal.y, performer.stickDirectionLocal.z);
        stick.quaternion.setFromUnitVectors(forwardAxis, localDirection);
      }
      const armOffset = index * 24;
      const contacts = [
        performer.grip.leftShoulderPosition, performer.grip.leftElbowPosition, performer.grip.leftElbowPosition, performer.grip.leftHandPosition,
        performer.grip.rightShoulderPosition, performer.grip.rightElbowPosition, performer.grip.rightElbowPosition, performer.grip.rightHandPosition
      ];
      contacts.forEach((contact, contactIndex) => {
        armPositions[armOffset + contactIndex * 3] = contact.x;
        armPositions[armOffset + contactIndex * 3 + 1] = contact.y;
        armPositions[armOffset + contactIndex * 3 + 2] = contact.z;
      });
    });
    worldRef.current.fabric.particles.forEach((particle, index) => {
      fabricPositions[index * 3] = particle.position.x;
      fabricPositions[index * 3 + 1] = particle.position.y;
      fabricPositions[index * 3 + 2] = particle.position.z;
    });
    fabricAttribute.needsUpdate = true;
    armAttribute.needsUpdate = true;
  });

  return (
    <>
      <FixedCamera />
      <ambientLight intensity={1.1} />
      <directionalLight position={[-8, 15, 10]} intensity={1.4} castShadow />
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[30, 42]} />
        <meshStandardMaterial color="#173d3f" roughness={0.95} />
      </mesh>
      <gridHelper args={[30, 30, '#4c7774', '#295451']} position={[0, 0.01, 7.8]} />
      <line>
        <bufferGeometry>
          <primitive attach="attributes-position" object={fabricAttribute} />
        </bufferGeometry>
        <lineBasicMaterial color="#f5c453" linewidth={2} />
      </line>
      <lineSegments>
        <bufferGeometry>
          <primitive attach="attributes-position" object={armAttribute} />
        </bufferGeometry>
        <lineBasicMaterial color="#f0c7a5" />
      </lineSegments>
      {Array.from({ length: 9 }, (_, index) => (
        <Performer
          key={index + 1}
          id={index + 1}
          selected={selectedPerformerId === index + 1}
          groupRef={(instance) => { performerGroups.current[index] = instance; }}
          stickRef={(instance) => { stickGroups.current[index] = instance; }}
        />
      ))}
    </>
  );
}

export function GameCanvas(): JSX.Element {
  return (
    <Canvas className="game-canvas" shadows dpr={[1, 1.5]} gl={{ antialias: true, powerPreference: 'high-performance' }}>
      <Runtime />
    </Canvas>
  );
}
