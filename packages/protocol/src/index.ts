export const PROTOCOL_VERSION = 1 as const;

export interface InputIntentEnvelope {
  readonly protocolVersion: typeof PROTOCOL_VERSION;
  readonly performerId: number;
  readonly sequence: number;
  readonly tick: number;
  readonly intent: Readonly<Record<string, unknown>>;
}

export interface RoomSnapshotEnvelope {
  readonly protocolVersion: typeof PROTOCOL_VERSION;
  readonly tick: number;
  readonly payload: Readonly<Record<string, unknown>>;
}

