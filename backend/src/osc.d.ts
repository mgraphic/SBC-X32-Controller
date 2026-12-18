declare module 'osc' {
    import type { RemoteInfo } from 'node:dgram';

    export type OscArgument =
        | {
              type: string;
              value: unknown;
          }
        | OscArgument[];

    export interface OscMessage {
        address: string;
        args?: OscArgument[];
    }

    // The ambient constructor is referenced through typeof below.
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    class UDPPort {
        constructor(options: { localAddress: string; localPort: number; metadata: true });
        public on(event: 'ready', listener: () => void): this;
        public on(event: 'error', listener: (error: unknown) => void): this;
        public on(
            event: 'message',
            listener: (message: OscMessage, timeTag: unknown, info: RemoteInfo) => void,
        ): this;
        public once(event: 'ready', listener: () => void): this;
        public open(): void;
        public close(): void;
        public send(message: OscMessage, address: string, port: number): void;
    }

    const osc: { UDPPort: typeof UDPPort };
    export default osc;
}
