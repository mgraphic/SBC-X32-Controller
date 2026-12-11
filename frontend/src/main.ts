import { Component, signal } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import { FormsModule } from '@angular/forms';
import { provideServiceWorker } from '@angular/service-worker';
import { io } from 'socket.io-client';
@Component({
    selector: 'app-root',
    imports: [FormsModule],
    styles: `
        @keyframes fadeOut {
            0% {
                opacity: 1;
            }
            100% {
                opacity: 0;
            }
        }
        footer.fade-out {
            animation: fadeOut 1s ease-out forwards;
        }
    `,
    template: `<header>
            <strong>SBC MIXER</strong
            ><span [class.online]="online()">{{
                online() ? '● Connected' : '● Disconnected'
            }}</span
            ><button (click)="admin = !admin">⚙ Settings</button>
        </header>
        @if (admin) {
            <section>
                <h2>Settings</h2>
                @if (!token) {
                    <input
                        type="password"
                        [(ngModel)]="password"
                        placeholder="Admin password"
                    /><button (click)="login()">Login</button>
                } @else if (draft) {
                    <label>Mixer IPv4 <input [(ngModel)]="draft.host" /></label
                    ><label
                        >Port
                        <input type="number" [(ngModel)]="draft.port" /></label
                    ><button (click)="load()">
                        Refresh labels / reload saved settings</button
                    ><select [(ngModel)]="selected">
                        <option value="">Select control</option>
                        @for (c of catalog; track c.id) {
                            <option [value]="c.id">
                                {{ c.id }} — {{ c.label }}
                            </option>
                        }</select
                    ><button (click)="add()">Add</button>
                    @for (
                        f of draft.faders;
                        track f.controlId;
                        let i = $index
                    ) {
                        <article>
                            <b>{{ f.controlId }} · {{ label(f.controlId) }}</b
                            ><input
                                [(ngModel)]="f.displayName"
                                placeholder="Display name"
                            /><label
                                >Maximum dB
                                <input
                                    type="number"
                                    min="-90"
                                    max="10"
                                    [ngModel]="db(f.max)"
                                    (ngModelChange)="
                                        f.max = fromDb($event)
                                    " /></label
                            ><label
                                ><input
                                    type="checkbox"
                                    [(ngModel)]="f.locked"
                                />
                                Locked</label
                            ><button (click)="move(i, -1)">↑</button
                            ><button (click)="move(i, 1)">↓</button
                            ><button (click)="draft.faders.splice(i, 1)">
                                Remove
                            </button>
                        </article>
                    }
                    <button (click)="save()">Save configuration</button
                    ><button (click)="token = ''; draft = null">Logout</button>
                }
                <p>{{ message }}</p>
            </section>
        }
        <main>
            @for (f of faders(); track f.controlId) {
                <article class="strip">
                    <h3>{{ f.displayName }}</h3>
                    <small>{{ f.controlId }}</small
                    ><output>{{ level(f.controlId) }}</output>
                    <div class="track">
                        <div class="ticks">
                            <span>+10</span><span>+5</span><span>0</span
                            ><span>−5</span><span>−10</span><span>−20</span
                            ><span>−30</span><span>−50</span><span>−∞</span>
                        </div>
                        <input
                            class="fader"
                            type="range"
                            min="0"
                            max="1"
                            step="0.001"
                            [attr.aria-label]="f.displayName + ' fader'"
                            [value]="state()[f.controlId]?.value ?? 0"
                            [disabled]="
                                !online() ||
                                f.locked ||
                                state()[f.controlId]?.value === undefined
                            "
                            (input)="drag(f, $event, false)"
                            (change)="drag(f, $event, true)"
                        />
                    </div>
                    <button
                        class="mute"
                        [class.muted]="state()[f.controlId]?.muted"
                        [disabled]="
                            !online() ||
                            f.locked ||
                            state()[f.controlId]?.muted === undefined
                        "
                        (click)="mute(f)"
                    >
                        {{ state()[f.controlId]?.muted ? 'MUTED' : 'MUTE' }}
                    </button>
                </article>
            } @empty {
                <p>
                    No assigned controls. Open Settings to configure the mixer.
                </p>
            }
        </main>
        <footer [class.fade-out]="noticeClass()">{{ notice() }}</footer>`,
})
class App {
    socket = io();
    online = signal(false);
    faders = signal<any[]>([]);
    state = signal<Record<string, any>>({});
    notice = signal('');
    noticeClass = signal('');
    admin = false;
    token = '';
    password = '';
    draft: any = null;
    catalog: any[] = [];
    selected = '';
    message = '';
    last = 0;
    noticeTimeout: any = null;
    constructor() {
        this.socket.on('snapshot', (s) => {
            this.online.set(s.connected);
            this.faders.set(s.config);
            this.state.set(s.states);
        });
        this.socket.on('state', (s) =>
            this.state.update((old) => ({ ...old, [s.id]: s })),
        );
        this.socket.on('disconnect', () => {
            this.online.set(false);
            this.state.set({});
        });
    }
    db(v: number) {
        return v >= 0.5
            ? 40 * v - 30
            : v >= 0.25
              ? 80 * v - 50
              : v >= 0.0625
                ? 160 * v - 70
                : 480 * v - 90;
    }
    fromDb(d: number) {
        return Math.max(
            0,
            Math.min(
                1,
                d >= -10
                    ? (d + 30) / 40
                    : d >= -30
                      ? (d + 50) / 80
                      : d >= -60
                        ? (d + 70) / 160
                        : (d + 90) / 480,
            ),
        );
    }
    level(id: string) {
        const v = this.state()[id]?.value;
        return v === undefined
            ? '—'
            : v === 0
              ? '−∞ dB'
              : this.db(v).toFixed(1) + ' dB';
    }
    command(p: any) {
        if (this.online() && this.socket.connected)
            this.socket.volatile.emit('command', p, (ok: boolean) => {
                if (!ok) {
                    // Clear any existing timeout
                    if (this.noticeTimeout) {
                        clearTimeout(this.noticeTimeout);
                    }
                    // Set the message and reset fade-out class
                    this.notice.set('Command rejected');
                    this.noticeClass.set('');

                    // Start fade-out after 10 seconds
                    this.noticeTimeout = setTimeout(() => {
                        this.noticeClass.set('fade-out');
                        // Clear after animation completes (1 second)
                        setTimeout(() => {
                            this.notice.set('');
                            this.noticeClass.set('');
                        }, 1000);
                    }, 10000);
                }
            });
    }
    drag(f: any, e: Event, final: boolean) {
        const el = e.target as HTMLInputElement;
        let v = Number(el.value);
        if (Math.abs(v - 0.75) < 0.012) v = 0.75;
        v = Math.min(v, f.max);
        el.value = String(v);
        if (final || Date.now() - this.last > 35) {
            this.last = Date.now();
            this.command({ id: f.controlId, kind: 'fader', value: v });
        }
    }
    mute(f: any) {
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
    async request(path: string, method = 'GET', body?: any) {
        const r = await fetch('/api/' + path, {
            method,
            headers: {
                'Content-Type': 'application/json',
                Authorization: 'Bearer ' + this.token,
            },
            body: body === undefined ? undefined : JSON.stringify(body),
        });
        if (!r.ok) throw Error('Request failed: ' + r.status);
        return r.json();
    }
    async login() {
        try {
            this.token = (
                await this.request('auth/login', 'POST', {
                    password: this.password,
                })
            ).token;
            this.password = '';
            await this.load();
        } catch (e) {
            this.message = String(e);
        }
    }
    async load() {
        try {
            const r = await this.request('admin/config');
            this.draft = r.config;
            this.catalog = r.catalog;
            this.message = '';
        } catch (e) {
            this.message = String(e);
        }
    }
    label(id: string) {
        return this.catalog.find((c) => c.id === id)?.label || id;
    }
    add() {
        if (
            this.selected &&
            !this.draft.faders.some((f: any) => f.controlId === this.selected)
        )
            this.draft.faders.push({
                controlId: this.selected,
                displayName: '',
                max: 1,
                locked: false,
            });
    }
    move(i: number, d: number) {
        const a = this.draft.faders;
        if (i + d >= 0 && i + d < a.length) [a[i], a[i + d]] = [a[i + d], a[i]];
    }
    async save() {
        try {
            await this.request('admin/config', 'PUT', this.draft);
            this.message = 'Saved';
        } catch (e) {
            this.message = String(e);
        }
    }
}
bootstrapApplication(App, {
    providers: [
        provideServiceWorker('ngsw-worker.js', {
            enabled: location.protocol === 'https:',
        }),
    ],
}).catch(console.error);
