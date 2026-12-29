import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { messageOf } from '@kaushik-shagun/hms-core';
import { Popup } from '../../../../Shared/popup';
import { problem } from '../../../../Shared/problem';
import { fieldErrors, GENDERS, IpdApi, Room, Ward, WardInput } from './ipd-api';
import { Tabs } from './tabs';

@Component({
  selector: 'hms-wards',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, Popup, Tabs],
  template: `
    <div class="page-head">
      <h1>Wards and rooms</h1>
      <button type="button" class="btn" (click)="start(null)">Add ward</button>
    </div>
    <hms-tabs />
    <p class="muted">A ward holds beds. Private and semi-private wards can have rooms; open beds in a general ward need no room.</p>
    @if (error() && editing() === null && !roomWard()) { <p class="alert error" role="alert">{{ error() }}</p> }

    @if (editing() !== null) {
      <hms-popup [mark]="editing() ? '✎' : '+'" [heading]="editing() ? 'Change ward' : 'Add ward'" about="A ward holds beds, and can have rooms." action="Save ward"
                 [error]="error()" [busy]="busy()" (done)="save()" (closed)="shut()">
        <div class="form">
          <label class="field">Code
            <input name="code" [(ngModel)]="d.code" maxlength="8" placeholder="e.g. GW" autocomplete="off" />
            @if (errs()['code']) { <small class="field-error">{{ errs()['code'] }}</small> }
          </label>
          <label class="field">Name
            <input name="name" [(ngModel)]="d.name" maxlength="100" placeholder="e.g. General ward" autocomplete="off" />
            @if (errs()['name']) { <small class="field-error">{{ errs()['name'] }}</small> }
          </label>
          <label class="field">Floor
            <input name="floor" [(ngModel)]="d.floor" maxlength="40" placeholder="optional" autocomplete="off" />
            @if (errs()['floor']) { <small class="field-error">{{ errs()['floor'] }}</small> }
          </label>
          <label class="field">Patients
            <select name="gender" [(ngModel)]="d.gender">
              @for (g of genders; track g.value) { <option [ngValue]="g.value">{{ g.label }}</option> }
            </select>
            @if (errs()['gender']) { <small class="field-error">{{ errs()['gender'] }}</small> }
          </label>
          @if (editing()) { <label class="tick full"><input type="checkbox" name="active" [(ngModel)]="d.isActive" /> In use</label> }
        </div>
      </hms-popup>
    }

    @if (roomOf(); as w) {
      <hms-popup [mark]="roomId() ? '✎' : '+'" [heading]="roomId() ? 'Change room' : 'Add room'" [about]="w.name" action="Save room"
                 [error]="error()" [busy]="busy()" (done)="saveRoom(w)" (closed)="shut()">
        <label class="field">Room name or number
          <input name="roomName" [(ngModel)]="roomName" maxlength="40" placeholder="e.g. 101" autocomplete="off" />
          @if (errs()['name']) { <small class="field-error">{{ errs()['name'] }}</small> }
        </label>
        @if (roomId()) { <label class="tick"><input type="checkbox" name="roomActive" [(ngModel)]="roomActive" /> In use</label> }
      </hms-popup>
    }

    @for (w of items(); track w.id) {
      <section class="card ward" [class.inactive]="!w.isActive">
        <header>
          <div>
            <h2>{{ w.name }} <span class="muted">{{ w.code }}@if (w.floor) { · {{ w.floor }} } · {{ genderLabel(w.gender) }}</span></h2>
            @if (!w.isActive) { <span class="tag">not in use</span> }
          </div>
          <button type="button" class="btn ghost small" (click)="start(w)">Edit ward</button>
        </header>
        <div class="rooms">
          <span class="muted">Rooms:</span>
          @for (r of w.rooms; track r.id) {
            <button type="button" class="room" [class.off]="!r.isActive" (click)="startRoom(w, r)">{{ r.name }}</button>
          } @empty {
            <span class="muted">none</span>
          }
          <button type="button" class="btn ghost small" (click)="startRoom(w, null)">Add room</button>
        </div>
      </section>
    } @empty {
      <p class="empty">{{ loading() ? 'Loading…' : 'No wards yet.' }}</p>
    }
  `,
  styles: `
    .ward { display: grid; gap: .6rem; margin-bottom: .75rem; }
    .ward.inactive { opacity: .65; }
    .ward header { display: flex; justify-content: space-between; align-items: start; gap: 1rem; }
    .ward h2 { margin: 0; font-size: 1.05rem; }
    .ward h2 .muted { font-weight: 400; font-size: .9rem; }
    .rooms { display: flex; flex-wrap: wrap; gap: .4rem; align-items: center; }
    .room { border: 1px solid var(--hms-border, #e5e7eb); background: #fff; border-radius: 6px; padding: .2rem .6rem; font: inherit; cursor: pointer; }
    .room.off { text-decoration: line-through; color: var(--hms-muted, #6b7280); }
  `,
})
export class Wards implements OnInit {
  private readonly api = inject(IpdApi);

  protected readonly genders = GENDERS;
  protected readonly items = signal<Ward[]>([]);
  protected readonly loading = signal(true);
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly errs = signal<Record<string, string>>({});
  protected readonly editing = signal<string | null | ''>(null);
  protected readonly roomWard = signal<string | null>(null);
  protected readonly roomId = signal<string | null>(null);
  protected readonly roomOf = computed(() => this.items().find((w) => w.id === this.roomWard()) ?? null);
  protected d: WardInput = this.blank();
  protected roomName = '';
  protected roomActive = true;

  async ngOnInit(): Promise<void> {
    try {
      this.items.set(await this.api.wards(true));
    } catch (e) {
      this.error.set(messageOf(e));
    } finally {
      this.loading.set(false);
    }
  }

  protected genderLabel(g: string): string {
    return GENDERS.find((x) => x.value === g)?.label.toLowerCase() ?? g;
  }

  protected start(w: Ward | null): void {
    this.d = w ? { code: w.code, name: w.name, floor: w.floor, gender: w.gender, isActive: w.isActive } : this.blank();
    this.error.set('');
    this.errs.set({});
    this.roomWard.set(null);
    this.editing.set(w ? w.id : '');
  }

  protected startRoom(w: Ward, r: Room | null): void {
    this.editing.set(null);
    this.error.set('');
    this.errs.set({});
    this.roomName = r?.name ?? '';
    this.roomActive = r?.isActive ?? true;
    this.roomId.set(r?.id ?? null);
    this.roomWard.set(w.id);
  }

  protected shut(): void {
    this.error.set('');
    this.editing.set(null);
    this.roomWard.set(null);
  }

  protected async save(): Promise<void> {
    await this.run(async () => {
      const id = this.editing() || undefined;
      const saved = await this.api.saveWard({ ...this.d, code: this.d.code.trim(), name: this.d.name.trim(), floor: this.d.floor?.trim() || null }, id);
      this.items.update((list) => (id ? list.map((w) => (w.id === id ? saved : w)) : [...list, saved]).sort((a, b) => a.code.localeCompare(b.code)));
      this.editing.set(null);
    });
  }

  protected async saveRoom(w: Ward): Promise<void> {
    await this.run(async () => {
      const id = this.roomId() ?? undefined;
      const room = await this.api.saveRoom(w.id, this.roomName.trim(), this.roomActive, id);
      this.items.update((list) =>
        list.map((x) =>
          x.id === w.id
            ? { ...x, rooms: (id ? x.rooms.map((r) => (r.id === id ? room : r)) : [...x.rooms, room]).sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true })) }
            : x,
        ),
      );
      this.roomWard.set(null);
    });
  }

  private async run(work: () => Promise<void>): Promise<void> {
    this.busy.set(true);
    this.error.set('');
    this.errs.set({});
    try {
      await work();
    } catch (e) {
      const fields = fieldErrors(e);
      if (fields) {
        this.errs.set(fields);
        this.error.set(problem(fields));
      } else {
        this.error.set(messageOf(e));
      }
    } finally {
      this.busy.set(false);
    }
  }

  private blank(): WardInput {
    return { code: '', name: '', floor: null, gender: 'Any', isActive: true };
  }
}
