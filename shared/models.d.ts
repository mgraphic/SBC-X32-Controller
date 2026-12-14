export interface Fader {
    controlId: string;
    displayName: string;
    max: number;
    locked: boolean;
}

export interface Config {
    host: string;
    port: number;
    faders: Fader[];
    softUnitySnap: boolean;
}

export interface CatalogEntry {
    id: string;
    address: string;
    label: string;
}

export interface FaderState {
    value?: number;
    muted?: boolean;
}

export interface Snapshot {
    config: Fader[];
    states: Record<string, FaderState>;
    connected: boolean;
    softUnitySnap: boolean;
}

export type Command =
    | { id: string; kind: 'fader'; value: number }
    | { id: string; kind: 'mute'; value: boolean };

export interface ServerToClientEvents {
    snapshot: (snapshot: Snapshot) => void;
    state: (state: FaderState & { id: string }) => void;
    meters: (levels: Record<string, number | null>) => void;
    catalog: (catalog: CatalogEntry[]) => void;
}

export interface ClientToServerEvents {
    command: (command: Command, ack: (accepted: boolean) => void) => void;
}

export interface LoginRequest {
    password: string;
}

export interface LoginResponse {
    token: string;
}

export interface AdminConfigResponse {
    config: Config;
    catalog: CatalogEntry[];
}

export interface SaveConfigResponse {
    ok: boolean;
}
