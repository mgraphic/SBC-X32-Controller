import { Component, signal } from '@angular/core';
import { io, type Socket } from 'socket.io-client';
import type {
    ClientToServerEvents,
    Command,
    CatalogEntry,
    Fader,
    FaderState,
    ServerToClientEvents,
} from '../../../shared/models.js';
import { AdminComponent } from './admin.component';
import { db, fromDb } from '../levels';
import { appName } from '../branding';

@Component({
    selector: 'app-controller',
    imports: [AdminComponent],
    templateUrl: './controller.component.html',
    styleUrl: './controller.component.css',
})
export class ControllerComponent {
    public readonly appName = appName;

    public socket: Socket<ServerToClientEvents, ClientToServerEvents> = io();

    public online = signal(false);

    public faders = signal<Fader[]>([]);

    public catalog = signal<CatalogEntry[]>([]);

    public state = signal<Record<string, FaderState>>({});

    public meters = signal<Record<string, number | null>>({});

    public softUnitySnap = true;

    public readonly meterSegments = Array.from({ length: 20 }, (_, i) => i);

    public readonly faderMarks = [
        { label: '10', position: fromDb(10) * 100 },
        { label: '5', position: fromDb(5) * 100 },
        { label: '0', position: fromDb(0) * 100 },
        { label: '−5', position: fromDb(-5) * 100 },
        { label: '−10', position: fromDb(-10) * 100 },
        { label: '−20', position: fromDb(-20) * 100 },
        { label: '−30', position: fromDb(-30) * 100 },
        { label: '−40', position: fromDb(-40) * 100 },
        { label: '−50', position: fromDb(-50) * 100 },
        { label: '−60', position: fromDb(-60) * 100 },
        { label: '−∞', position: 0 },
    ];

    public notice = signal('');

    public noticeClass = signal('');

    public admin = false;

    public last = 0;

    public noticeTimeout: ReturnType<typeof setTimeout> | null = null;

    private readonly scrolling = new Map<
        HTMLInputElement,
        { value: number; timeout: ReturnType<typeof setTimeout> }
    >();

    constructor() {
        this.socket.on('snapshot', (s) => {
            this.online.set(s.connected);
            this.faders.set(s.config);
            this.state.set(s.states);
            this.softUnitySnap = s.softUnitySnap;

            if (!s.connected) {
                this.meters.set({});
            }
        });
        this.socket.on('state', (s) => this.state.update((old) => ({ ...old, [s.id]: s })));
        this.socket.on('catalog', (catalog) => this.catalog.set(catalog));
        this.socket.on('meters', (levels) => {
            if (this.online()) {
                this.meters.update((old) => ({ ...old, ...levels }));
            }
        });
        this.socket.on('disconnect', () => {
            this.online.set(false);
            this.state.set({});
            this.meters.set({});
        });
    }

    public meterPercent(id: string): number {
        const value = this.meters()[id];

        if (value == null || value <= 0) {
            return 0;
        }

        return Math.max(0, Math.min(100, ((20 * Math.log10(value) + 60) / 60) * 100));
    }

    public level(id: string) {
        const v = this.state()[id]?.value;

        return v === undefined ? '—' : v === 0 ? '−∞ dB' : db(v).toFixed(1) + ' dB';
    }

    public command(p: Command) {
        if (this.online() && this.socket.connected)
            this.socket.volatile.emit('command', p, (ok: boolean) => {
                if (!ok) {
                    if (this.noticeTimeout) {
                        clearTimeout(this.noticeTimeout);
                    }

                    this.notice.set('Command rejected');
                    this.noticeClass.set('');
                    this.noticeTimeout = setTimeout(() => {
                        this.noticeClass.set('fade-out');
                        setTimeout(() => {
                            this.notice.set('');
                            this.noticeClass.set('');
                        }, 1000);
                    }, 10000);
                }
            });
    }

    public drag(f: Fader, e: Event, final: boolean) {
        const el = e.target as HTMLInputElement;
        this.stopScrolling(el);
        this.updateFader(f, el, final);
    }

    public scroll(f: Fader, e: WheelEvent) {
        const el = e.currentTarget as HTMLInputElement;

        if (el.disabled || e.ctrlKey || e.deltaY === 0) {
            return;
        }

        e.preventDefault();
        const previous = this.scrolling.get(el);

        if (previous) {
            clearTimeout(previous.timeout);
        }

        const pixels =
            e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? el.clientHeight : 1);
        let start = previous?.value ?? Number(el.value);

        if (!previous && this.softUnitySnap && start === 0.75) {
            // Let a new scroll gesture escape the snap zone.
            start -= Math.sign(pixels) * 0.012;
        }

        const value = Math.max(0, Math.min(f.max, start - pixels * 0.0002));
        el.value = String(value);
        this.updateFader(f, el, false);

        const timeout = setTimeout(() => {
            this.scrolling.delete(el);

            if (el.isConnected && !el.disabled) {
                el.value = String(value);
                this.updateFader(f, el, true);
            }
        }, 80);
        this.scrolling.set(el, { value, timeout });
    }

    public ngOnDestroy() {
        for (const { timeout } of this.scrolling.values()) clearTimeout(timeout);
        this.scrolling.clear();
    }

    private stopScrolling(el: HTMLInputElement) {
        const scrolling = this.scrolling.get(el);

        if (scrolling) {
            clearTimeout(scrolling.timeout);
            this.scrolling.delete(el);
        }
    }

    private updateFader(f: Fader, el: HTMLInputElement, final: boolean) {
        let v = Number(el.value);
        if (this.softUnitySnap && Math.abs(v - 0.75) < 0.012) v = 0.75;
        v = Math.min(v, f.max);
        el.value = String(v);
        el.style.setProperty('--fader-position', String(v));

        if (final || Date.now() - this.last > 35) {
            this.last = Date.now();
            this.command({ id: f.controlId, kind: 'fader', value: v });
        }
    }

    public mute(f: Fader) {
        if (
            f.controlId.startsWith('main') &&
            !this.state()[f.controlId]?.muted &&
            !confirm('Mute main output?')
        )
            return;
        this.command({
            id: f.controlId,
            kind: 'mute',
            value: !this.state()[f.controlId]?.muted,
        });
    }
}
