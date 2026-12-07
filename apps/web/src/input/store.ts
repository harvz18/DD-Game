import { create } from 'zustand';
import { DEFAULT_HUD_SETTINGS, applyHudLayoutPreset, loadHudSettings, normalizeHudSettings, saveHudSettings, type HudLayoutPreset, type HudSettings } from '../hud/settings.js';

export interface JoystickValue {
  readonly x: number;
  readonly y: number;
}
export type CameraPreset = 'elevated' | 'overhead' | 'low';

export interface PracticeDiagnosticsReadout {
  readonly tick: number;
  readonly selectedPerformerId: number;
  readonly selectedFacingRadians: number;
  readonly selectedMovementMode: string;
  readonly selectedActualSpeedMetersPerSecond: number;
  readonly selectedStickDirectionLocal: JoystickValue & { readonly z: number };
  readonly measuredFabricLengthMeters: number;
  readonly targetFabricLengthMeters: number;
  readonly maxPoleLengthErrorMeters: number;
  readonly maxFabricEdgeErrorMeters: number;
  readonly maxFabricSpanErrorMeters: number;
  readonly maxAnchorConstraintCorrectionMeters: number;
  readonly passivePoleResponseCount: number;
}

interface ControlState {
  readonly selectedPerformerId: number;
  readonly leftPointer: JoystickValue | null;
  readonly rightPointer: JoystickValue | null;
  readonly leftKeyboard: JoystickValue | null;
  readonly rightKeyboard: JoystickValue | null;
  readonly runPointerHeld: boolean;
  readonly crouchPointerHeld: boolean;
  readonly runKeyboardHeld: boolean;
  readonly crouchKeyboardHeld: boolean;
  readonly resetGeneration: number;
  readonly jumpRequested: boolean;
  readonly simulationPaused: boolean;
  readonly singleStepRequested: boolean;
  readonly cameraPreset: CameraPreset;
  readonly hudSettings: HudSettings;
  readonly hudSettingsOpen: boolean;
  readonly hudEditMode: boolean;
  readonly practiceDiagnostics: PracticeDiagnosticsReadout | null;
  setSelectedPerformerId(id: number): void;
  setLeftPointer(value: JoystickValue | null): void;
  setRightPointer(value: JoystickValue | null): void;
  setLeftKeyboard(value: JoystickValue | null): void;
  setRightKeyboard(value: JoystickValue | null): void;
  setRunPointerHeld(value: boolean): void;
  setCrouchPointerHeld(value: boolean): void;
  setRunKeyboardHeld(value: boolean): void;
  setCrouchKeyboardHeld(value: boolean): void;
  resetFormation(): void;
  clearPointerInputs(): void;
  setHudSettings(settings: Partial<HudSettings>): void;
  applyHudLayoutPreset(layoutPreset: Exclude<HudLayoutPreset, 'custom'>): void;
  setHudSettingsOpen(open: boolean): void;
  restoreHudDefaults(): void;
  setHudEditMode(editing: boolean): void;
  requestJump(): void;
  consumeJump(): boolean;
  setSimulationPaused(paused: boolean): void;
  requestSingleStep(): void;
  consumeSingleStep(): boolean;
  setCameraPreset(preset: CameraPreset): void;
  setPracticeDiagnostics(readout: PracticeDiagnosticsReadout): void;
}

const initialHudSettings = typeof window === 'undefined' ? DEFAULT_HUD_SETTINGS : loadHudSettings(window.localStorage);

export const useControlStore = create<ControlState>((set, get) => ({
  selectedPerformerId: 1,
  leftPointer: null,
  rightPointer: null,
  leftKeyboard: null,
  rightKeyboard: null,
  runPointerHeld: false,
  crouchPointerHeld: false,
  runKeyboardHeld: false,
  crouchKeyboardHeld: false,
  resetGeneration: 0,
  jumpRequested: false,
  simulationPaused: false,
  singleStepRequested: false,
  cameraPreset: 'elevated',
  hudSettings: initialHudSettings,
  hudSettingsOpen: false,
  hudEditMode: false,
  practiceDiagnostics: null,
  setSelectedPerformerId: (selectedPerformerId) => set({ selectedPerformerId }),
  setLeftPointer: (leftPointer) => set({ leftPointer }),
  setRightPointer: (rightPointer) => set({ rightPointer }),
  setLeftKeyboard: (leftKeyboard) => set({ leftKeyboard }),
  setRightKeyboard: (rightKeyboard) => set({ rightKeyboard }),
  setRunPointerHeld: (runPointerHeld) => set({ runPointerHeld }),
  setCrouchPointerHeld: (crouchPointerHeld) => set({ crouchPointerHeld }),
  setRunKeyboardHeld: (runKeyboardHeld) => set({ runKeyboardHeld }),
  setCrouchKeyboardHeld: (crouchKeyboardHeld) => set({ crouchKeyboardHeld }),
  resetFormation: () => set((state) => ({ resetGeneration: state.resetGeneration + 1 })),
  clearPointerInputs: () => set({ leftPointer: null, rightPointer: null, runPointerHeld: false, crouchPointerHeld: false }),
  setHudSettings: (settings) => set((state) => {
    const hudSettings = normalizeHudSettings({ ...state.hudSettings, ...settings, layoutPreset: settings.positions === undefined ? settings.layoutPreset ?? state.hudSettings.layoutPreset : 'custom' });
    saveHudSettings(hudSettings, typeof window === 'undefined' ? undefined : window.localStorage);
    return { hudSettings };
  }),
  applyHudLayoutPreset: (layoutPreset) => set((state) => {
    const hudSettings = applyHudLayoutPreset(state.hudSettings, layoutPreset);
    saveHudSettings(hudSettings, typeof window === 'undefined' ? undefined : window.localStorage);
    return { hudSettings };
  }),
  setHudSettingsOpen: (hudSettingsOpen) => set({ hudSettingsOpen }),
  setHudEditMode: (hudEditMode) => set({ hudEditMode }),
  restoreHudDefaults: () => set(() => {
    saveHudSettings(DEFAULT_HUD_SETTINGS, typeof window === 'undefined' ? undefined : window.localStorage);
    return { hudSettings: DEFAULT_HUD_SETTINGS };
  }),
  requestJump: () => set({ jumpRequested: true }),
  consumeJump: (): boolean => {
    const requested = get().jumpRequested;
    if (requested) set({ jumpRequested: false });
    return requested;
  },
  setSimulationPaused: (simulationPaused) => set({ simulationPaused }),
  requestSingleStep: () => set({ singleStepRequested: true }),
  consumeSingleStep: (): boolean => {
    const requested = get().singleStepRequested;
    if (requested) set({ singleStepRequested: false });
    return requested;
  },
  setCameraPreset: (cameraPreset) => set({ cameraPreset }),
  setPracticeDiagnostics: (practiceDiagnostics) => set({ practiceDiagnostics })
}));
