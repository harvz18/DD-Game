import type { CSSProperties, JSX } from 'react';
import { GameCanvas } from './game/GameCanvas.js';
import { DraggableHud } from './hud/DraggableHud.js';
import { HoldButton } from './input/HoldButton.js';
import { Joystick } from './input/Joystick.js';
import { KeyboardInput } from './input/KeyboardInput.js';
import { useControlStore } from './input/store.js';
import { supportsWebGL2 } from './platform/webgl.js';

function UnsupportedDevice(): JSX.Element {
  return (
    <main className="status-screen" aria-labelledby="unsupported-title">
      <h1 id="unsupported-title">WebGL 2 is required</h1>
      <p>Dragon Dance Simulator requires a browser and device with WebGL 2 support.</p>
      <p>Try a current browser, enable hardware acceleration, or use another compatible device.</p>
    </main>
  );
}

function RotateDeviceNotice(): JSX.Element {
  return <aside className="orientation-notice" role="status" aria-live="polite"><strong>Rotate to landscape</strong><span>Dragon Dance Simulator uses a landscape play surface.</span></aside>;
}

function PracticeControls(): JSX.Element {
  const selectedPerformerId = useControlStore((state) => state.selectedPerformerId);
  const leftPointer = useControlStore((state) => state.leftPointer);
  const rightPointer = useControlStore((state) => state.rightPointer);
  const runPointerHeld = useControlStore((state) => state.runPointerHeld);
  const crouchPointerHeld = useControlStore((state) => state.crouchPointerHeld);
  const setSelectedPerformerId = useControlStore((state) => state.setSelectedPerformerId);
  const setLeftPointer = useControlStore((state) => state.setLeftPointer);
  const setRightPointer = useControlStore((state) => state.setRightPointer);
  const setRunPointerHeld = useControlStore((state) => state.setRunPointerHeld);
  const setCrouchPointerHeld = useControlStore((state) => state.setCrouchPointerHeld);
  const resetFormation = useControlStore((state) => state.resetFormation);
  const hudSettings = useControlStore((state) => state.hudSettings);
  const hudSettingsOpen = useControlStore((state) => state.hudSettingsOpen);
  const setHudSettings = useControlStore((state) => state.setHudSettings);
  const applyHudLayoutPreset = useControlStore((state) => state.applyHudLayoutPreset);
  const setHudSettingsOpen = useControlStore((state) => state.setHudSettingsOpen);
  const restoreHudDefaults = useControlStore((state) => state.restoreHudDefaults);
  const hudEditMode = useControlStore((state) => state.hudEditMode);
  const setHudEditMode = useControlStore((state) => state.setHudEditMode);
  const cameraPreset = useControlStore((state) => state.cameraPreset);
  const setCameraPreset = useControlStore((state) => state.setCameraPreset);
  const requestJump = useControlStore((state) => state.requestJump);
  const simulationPaused = useControlStore((state) => state.simulationPaused);
  const setSimulationPaused = useControlStore((state) => state.setSimulationPaused);
  const requestSingleStep = useControlStore((state) => state.requestSingleStep);
  const practiceDiagnostics = useControlStore((state) => state.practiceDiagnostics);
  const hudStyle = { '--hud-size': `${hudSettings.sizePercent / 100}`, '--hud-opacity': `${hudSettings.opacityPercent / 100}` } as CSSProperties;

  return (
    <>
      <KeyboardInput />
      <header className="game-header">
        <div>
          <p className="eyebrow">Local practice · Phase 2</p>
          <h1>Dragon Dance Simulator</h1>
        </div>
        <div className="header-actions">
          <button type="button" className="reset-button" onClick={() => setHudSettingsOpen(!hudSettingsOpen)}>HUD</button>
          <button type="button" className="reset-button" aria-pressed={simulationPaused} onClick={() => setSimulationPaused(!simulationPaused)}>{simulationPaused ? 'Resume' : 'Pause'}</button>
          <button type="button" className="reset-button" disabled={!simulationPaused} onClick={requestSingleStep}>Step</button>
          <button type="button" className="reset-button" onClick={resetFormation}>Reset formation</button>
        </div>
      </header>
      {hudSettingsOpen && (
        <section className="hud-settings" aria-label="HUD settings">
          <label>Size {hudSettings.sizePercent}%<input type="range" min="65" max="130" value={hudSettings.sizePercent} onChange={(event) => setHudSettings({ sizePercent: Number(event.target.value) })} /></label>
          <label>Opacity {hudSettings.opacityPercent}%<input type="range" min="25" max="100" value={hudSettings.opacityPercent} onChange={(event) => setHudSettings({ opacityPercent: Number(event.target.value) })} /></label>
          <div className="layout-presets" aria-label="Touch layout preset">
            {(['two-finger', 'three-finger', 'four-finger'] as const).map((preset) => <button type="button" key={preset} className={hudSettings.layoutPreset === preset ? 'performer-button performer-button--selected' : 'performer-button'} onClick={() => applyHudLayoutPreset(preset)}>{preset.replace('-', ' ')}</button>)}
          </div>
          <button type="button" className="reset-button" onClick={() => setHudEditMode(!hudEditMode)}>{hudEditMode ? 'Finish layout' : 'Move controls'}</button>
          <button type="button" className="reset-button" onClick={restoreHudDefaults}>Restore defaults</button>
        </section>
      )}
      <section className="performer-selector" aria-label="Selected performer">
        {Array.from({ length: 9 }, (_, index) => {
          const id = index + 1;
          return (
            <button
              type="button"
              key={id}
              className={id === selectedPerformerId ? 'performer-button performer-button--selected' : 'performer-button'}
              aria-pressed={id === selectedPerformerId}
              onClick={() => setSelectedPerformerId(id)}
            >
              {id}
            </button>
          );
        })}
      </section>
      <section className="camera-presets" aria-label="Fixed camera preset">
        {(['elevated', 'overhead', 'low'] as const).map((preset) => <button type="button" key={preset} className={cameraPreset === preset ? 'performer-button performer-button--selected' : 'performer-button'} onClick={() => setCameraPreset(preset)}>{preset}</button>)}
      </section>
      <aside className="phase-note" aria-label="Current phase limitation">
        <strong>Local mechanics:</strong> fabric, body clearance, geometry-gated assisted crossing, and walking-tension work are partial. Full pole/body contact and production directional self-crossing remain unimplemented.
      </aside>
      {practiceDiagnostics !== null && (
        <aside className="diagnostics-panel" aria-label="Simulation diagnostics" aria-live="polite">
          <strong>Simulation diagnostics</strong>
          <span>P{practiceDiagnostics.selectedPerformerId} {practiceDiagnostics.selectedMovementMode}; {practiceDiagnostics.selectedActualSpeedMetersPerSecond.toFixed(2)} m/s; facing {(practiceDiagnostics.selectedFacingRadians * 180 / Math.PI).toFixed(0)} degrees</span>
          <span>Stick local x {practiceDiagnostics.selectedStickDirectionLocal.x.toFixed(2)}; y {practiceDiagnostics.selectedStickDirectionLocal.y.toFixed(2)}; forward {practiceDiagnostics.selectedStickDirectionLocal.z.toFixed(2)}</span>
          <span>Fabric {practiceDiagnostics.measuredFabricLengthMeters.toFixed(3)} / {practiceDiagnostics.targetFabricLengthMeters.toFixed(3)} m</span>
          <span>Tension proxy (anchor correction) {practiceDiagnostics.maxAnchorConstraintCorrectionMeters.toFixed(4)} m</span>
          <span>Tick {practiceDiagnostics.tick} · passive responses {practiceDiagnostics.passivePoleResponseCount}</span>
          <span>Pole {practiceDiagnostics.maxPoleLengthErrorMeters.toExponential(2)} m · edge {practiceDiagnostics.maxFabricEdgeErrorMeters.toFixed(4)} m</span>
          <span>Span {practiceDiagnostics.maxFabricSpanErrorMeters.toFixed(4)} m · anchor {practiceDiagnostics.maxAnchorConstraintCorrectionMeters.toFixed(4)} m</span>
        </aside>
      )}
      <DraggableHud editing={hudEditMode} position={hudSettings.positions.left} onPositionChange={(position) => setHudSettings({ positions: { ...hudSettings.positions, left: position } })}>
      <div className="hud" style={hudStyle}>
        <p>Move / face</p>
        <Joystick ariaLabel="Move and facing joystick" value={leftPointer} onChange={setLeftPointer} verticalAxis="forward" />
      </div>
      </DraggableHud>
      <DraggableHud editing={hudEditMode} position={hudSettings.positions.right} onPositionChange={(position) => setHudSettings({ positions: { ...hudSettings.positions, right: position } })}>
      <div className="hud" style={hudStyle}>
        <p>Stick hemisphere</p>
        <Joystick ariaLabel="Stick hemisphere joystick" value={rightPointer} onChange={setRightPointer} verticalAxis="screen" />
      </div>
      </DraggableHud>
      <DraggableHud editing={hudEditMode} position={hudSettings.positions.actions} onPositionChange={(position) => setHudSettings({ positions: { ...hudSettings.positions, actions: position } })}>
      <div className="action-buttons" style={hudStyle} aria-label="Jump and movement speed modifiers">
        <button type="button" className="hold-button" onClick={requestJump}>Jump</button>
        <HoldButton held={runPointerHeld} onHeldChange={setRunPointerHeld}>Run</HoldButton>
        <HoldButton held={crouchPointerHeld} onHeldChange={setCrouchPointerHeld}>Crouch</HoldButton>
      </div>
      </DraggableHud>
      <p className="desktop-help">WASD walk · Alt + WASD turn · arrows/F manipulate stick · Shift run · C crouch</p>
    </>
  );
}

export function App(): JSX.Element {
  if (!supportsWebGL2()) return <UnsupportedDevice />;
  return (
    <main className="game-shell">
      <GameCanvas />
      <PracticeControls />
      <RotateDeviceNotice />
    </main>
  );
}
