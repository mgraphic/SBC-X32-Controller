import { ChangeDetectorRef, Component, computed, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import type {
    AdminConfigResponse,
    CatalogEntry,
    Config,
    LoginRequest,
    LoginResponse,
    SaveConfigResponse,
} from '../../../shared/models.js';
import { db, fromDb } from '../levels';

@Component({
    selector: 'app-admin',
    imports: [FormsModule],
    templateUrl: './admin.component.html',
    styleUrl: './admin.component.css',
})
export class AdminComponent {
    private readonly changeDetector = inject(ChangeDetectorRef);

    public token = '';

    public password = '';

    public draft: Config | null = null;

    public catalogUpdate = input<CatalogEntry[]>([]);

    private readonly loadedCatalog = signal<CatalogEntry[]>([]);

    public catalog = computed(() =>
        this.catalogUpdate().length ? this.catalogUpdate() : this.loadedCatalog(),
    );

    public selected = '';

    public message = '';

    public db = db;

    public fromDb = fromDb;

    public request(path: 'auth/login', method: 'POST', body: LoginRequest): Promise<LoginResponse>;
    public request(path: 'admin/config', method?: 'GET'): Promise<AdminConfigResponse>;
    public request(path: 'admin/config', method: 'PUT', body: Config): Promise<SaveConfigResponse>;

    public async request(
        path: string,
        method = 'GET',
        body?: LoginRequest | Config,
    ): Promise<LoginResponse | AdminConfigResponse | SaveConfigResponse> {
        const r = await fetch('/api/' + path, {
            method,
            headers: {
                'Content-Type': 'application/json',
                Authorization: 'Bearer ' + this.token,
            },
            body: body === undefined ? undefined : JSON.stringify(body),
        });

        if (!r.ok) throw Error('Request failed: ' + r.status);

        return r.json() as Promise<LoginResponse | AdminConfigResponse | SaveConfigResponse>;
    }

    public async login() {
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
        } finally {
            this.changeDetector.markForCheck();
        }
    }

    public async load() {
        try {
            const r = await this.request('admin/config');
            this.draft = r.config;
            this.loadedCatalog.set(r.catalog);
            this.message = '';
        } catch (e) {
            this.message = String(e);
        } finally {
            this.changeDetector.markForCheck();
        }
    }

    public label(id: string) {
        return this.catalog().find((c) => c.id === id)?.label || id;
    }

    public add() {
        if (
            this.draft &&
            this.selected &&
            !this.draft.faders.some((f) => f.controlId === this.selected)
        )
            this.draft.faders.push({
                controlId: this.selected,
                displayName: '',
                max: 1,
                locked: false,
            });
    }

    public move(i: number, d: number) {
        if (!this.draft) return;
        const a = this.draft.faders;
        if (i + d >= 0 && i + d < a.length) [a[i], a[i + d]] = [a[i + d], a[i]];
    }

    public async save() {
        try {
            if (!this.draft) throw new Error('No configuration to save');
            await this.request('admin/config', 'PUT', this.draft);
            this.message = 'Saved';
        } catch (e) {
            this.message = String(e);
        } finally {
            this.changeDetector.markForCheck();
        }
    }
}
