declare module 'osc' {
    import type { RemoteInfo } from 'node:dgram';

    export type OscArgument = {
        type: string;
        value: unknown;
    } | OscArgument[];

    export interface OscMessage {
        address: string;
        args?: OscArgument[];
    }

    class UDPPort {
        constructor(options: {
            localAddress: string;
            localPort: number;
            metadata: true;
        });
        on(event: 'ready', listener: () => void): this;
        on(event: 'error', listener: (error: unknown) => void): this;
        on(
            event: 'message',
            listener: (message: OscMessage, timeTag: unknown, info: RemoteInfo) => void,
        ): this;
        once(event: 'ready', listener: () => void): this;
        open(): void;
        close(): void;
        send(message: OscMessage, address: string, port: number): void;
    }

    const osc: { UDPPort: typeof UDPPort };
    export default osc;
}
