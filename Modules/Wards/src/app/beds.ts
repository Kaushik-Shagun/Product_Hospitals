import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { messageOf } from '@kaushik-shagun/hms-core';
import { Popup } from '../../../../Shared/popup';
import { problem } from '../../../../Shared/problem';
import { Bed, bedCodes, BedInput, BedType, fieldErrors, IpdApi, STATE_LABELS, Ward } from './ipd-api';
import { Tabs } from './tabs';

@Component({
  selector: 'hms-beds',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, Popup, Tabs],
  template: `
    <div class="page-head">
      <h1>Beds</h1>
      <button type="button" class="btn" (click)="startAdd()" [disabled]="wards().length === 0 || types().length === 0">Add beds</button>
    </div>
    <hms-tabs />
    @if (!loading() && (wards().length === 0 || types().length === 0)) {
      <p class="alert warn">Add at least one ward and one bed type before adding beds.</p>
    }
    @if (error() && !adding() && !editing()) { <p class="alert error" role="alert">{{ error() }}</p> }

    @if (adding()) {
      <hms-popup size="wide" mark="+" heading="Add beds" about="Add one bed, or many at once." [action]="addButton()"
                 [error]="error()" [busy]="busy()" [blocked]="preview().length === 0" (done)="add()" (closed)="shut()">
        <div class="form">
          <label class="field full">Bed numbers
            <input name="codes" [ngModel]="codesText()" (ngModelChange)="codesText.set($event)" placeholder="e.g. GW-01-12, or 101A, 101B" autocomplete="off" />
            @if (errs()['codes']) { <small class="field-error">{{ errs()['codes'] }}</small> }
          </label>
          @if (preview().length > 0) {
            <p class="muted full">{{ preview().length }} bed{{ preview().length === 1 ? '' : 's' }}: {{ preview().slice(0, 12).join(', ') }}{{ preview().length > 12 ? ' …' : '' }}</p>
          }
          <label class="field">Ward
            <select name="ward" [(ngModel)]="n.wardId" (ngModelChange)="n.roomId = null">
              @for (w of activeWards(); track w.id) { <option [ngValue]="w.id">{{ w.name }}</option> }
            </select>
            @if (errs()['wardId']) { <small class="field-error">{{ errs()['wardId'] }}</small> }
          </label>
          <label class="field">Room
            <select name="room" [(ngModel)]="n.roomId">
              <option [ngValue]="null">No room</option>
              @for (r of roomsOf(n.wardId); track r.id) { <option [ngValue]="r.id">{{ r.name }}</option> }
            </select>
            @if (errs()['roomId']) { <small class="field-error">{{ errs()['roomId'] }}</small> }
          </label>
          <label class="field">Bed type
            <select name="type" [(ngModel)]="n.bedTypeId">
              @for (t of activeTypes(); track t.id) { <option [ngValue]="t.id">{{ t.name }}</option> }
            </select>
            @if (errs()['bedTypeId']) { <small class="field-error">{{ errs()['bedTypeId'] }}</small> }
          </label>
        </div>
      </hms-popup>
    }

    @if (editing(); as bed) {
      <hms-popup size="wide" mark="✎" [heading]="'Bed ' + bed.code" [about]="wardName(bed.wardId) + ' · ' + bed.bedType" action="Save bed"
                 [error]="error()" [busy]="busy()" (done)="save(bed)" (closed)="shut()">
        <div class="form">
          <label class="field">Bed number
            <input name="code" [(ngModel)]="e.code" maxlength="12" autocomplete="off" />
            @if (errs()['code']) { <small class="field-error">{{ errs()['code'] }}</small> }
          </label>
          <label class="field">Ward
            <select name="ward" [(ngModel)]="e.wardId" (ngModelChange)="e.roomId = null">
              @for (w of wards(); track w.id) { <option [ngValue]="w.id">{{ w.name }}</option> }
            </select>
            @if (errs()['wardId']) { <small class="field-error">{{ errs()['wardId'] }}</small> }
          </label>
          <label class="field">Room
            <select name="room" [(ngModel)]="e.roomId">
              <option [ngValue]="null">No room</option>
              @for (r of roomsOf(e.wardId, true); track r.id) { <option [ngValue]="r.id">{{ r.name }}</option> }
            </select>
            @if (errs()['roomId']) { <small class="field-error">{{ errs()['roomId'] }}</small> }
          </label>
          <label class="field">Bed type
            <select name="type" [(ngModel)]="e.bedTypeId">
              @for (t of types(); track t.id) { <option [ngValue]="t.id">{{ t.name }}</option> }
            </select>
            @if (errs()['bedTypeId']) { <small class="field-error">{{ errs()['bedTypeId'] }}</small> }
          </label>
          <label class="tick full"><input type="checkbox" name="active" [(ngModel)]="e.isActive" /> In use</label>
        </div>
      </hms-popup>
    }

    <table class="list">
      <thead><tr><th>Bed</th><th>Ward</th><th>Room</th><th>Type</th><th>State</th></tr></thead>
      <tbody>
        @for (b of items(); track b.id) {
          <tr [class.inactive]="!b.isActive" (click)="startEdit(b)" tabindex="0" (keydown.enter)="startEdit(b)">
            <td>{{ b.code }}@if (!b.isActive) { <span class="tag">not in use</span> }</td>
            <td>{{ wardName(b.wardId) }}</td>
            <td>{{ b.room ?? '—' }}</td>
            <td>{{ b.bedType }}</td>
            <td>{{ label(b) }}</td>
          </tr>
        } @empty {
          <tr><td colspan="5" class="muted">{{ loading() ? 'Loading…' : 'No beds yet.' }}</td></tr>
        }
      </tbody>
    </table>
  `,
})
export class Beds implements OnInit {
  private readonly api = inject(IpdApi);

  protected readonly items = signal<Bed[]>([]);
  protected readonly wards = signal<Ward[]>([]);
  protected readonly types = signal<BedType[]>([]);
  protected readonly loading = signal(true);
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly errs = signal<Record<string, string>>({});
  protected readonly adding = signal(false);
  protected readonly editing = signal<Bed | null>(null);
  protected readonly codesText = signal('');
  protected readonly activeWards = computed(() => this.wards().filter((w) => w.isActive));
  protected readonly activeTypes = computed(() => this.types().filter((t) => t.isActive));
  protected readonly preview = computed(() => bedCodes(this.codesText()));
  protected readonly addButton = computed(() => {
    const count = this.preview().length;
    return count > 1 ? `Add ${count} beds` : count ? 'Add 1 bed' : 'Add beds';
  });
  protected n = { wardId: '', roomId: null as string | null, bedTypeId: '' };
  protected e: BedInput = { code: '', wardId: '', roomId: null, bedTypeId: '', isActive: true };

  async ngOnInit(): Promise<void> {
    try {
      const [beds, wards, types] = await Promise.all([this.api.beds(true), this.api.wards(true), this.api.bedTypes(true)]);
      this.items.set(this.sorted(beds, wards));
      this.wards.set(wards);
      this.types.set(types);
    } catch (e) {
      this.error.set(messageOf(e));
    } finally {
      this.loading.set(false);
    }
  }

  protected roomsOf(wardId: string, all = false) {
    return (this.wards().find((w) => w.id === wardId)?.rooms ?? []).filter((r) => all || r.isActive);
  }

  protected wardName(id: string): string {
    return this.wards().find((w) => w.id === id)?.name ?? '';
  }

  protected label(b: Bed): string {
    return STATE_LABELS[b.state];
  }

  protected startAdd(): void {
    this.n = { wardId: this.activeWards()[0]?.id ?? '', roomId: null, bedTypeId: this.activeTypes()[0]?.id ?? '' };
    this.codesText.set('');
    this.error.set('');
    this.errs.set({});
    this.editing.set(null);
    this.adding.set(true);
  }

  protected startEdit(b: Bed): void {
    this.e = { code: b.code, wardId: b.wardId, roomId: b.roomId, bedTypeId: b.bedTypeId, isActive: b.isActive };
    this.error.set('');
    this.errs.set({});
    this.adding.set(false);
    this.editing.set(b);
  }

  protected shut(): void {
    this.error.set('');
    this.adding.set(false);
    this.editing.set(null);
  }

  protected async add(): Promise<void> {
    await this.run(async () => {
      const added = await this.api.addBeds(this.n.wardId, this.n.roomId, this.n.bedTypeId, this.preview());
      this.items.update((list) => this.sorted([...list, ...added], this.wards()));
      this.adding.set(false);
    });
  }

  protected async save(bed: Bed): Promise<void> {
    await this.run(async () => {
      const saved = await this.api.saveBed(bed.id, { ...this.e, code: this.e.code.trim() });
      this.items.update((list) => this.sorted(list.map((b) => (b.id === bed.id ? saved : b)), this.wards()));
      this.editing.set(null);
    });
  }

  private sorted(beds: Bed[], wards: Ward[]): Bed[] {
    const order = new Map(wards.map((w) => [w.id, w.code]));
    return [...beds].sort(
      (a, b) => (order.get(a.wardId) ?? '').localeCompare(order.get(b.wardId) ?? '') || a.code.localeCompare(b.code, undefined, { numeric: true }),
    );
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
}
