import { ChangeDetectionStrategy, Component, computed, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { appLink, inr, messageOf } from '@kaushik-shagun/hms-core';
import { Bed, BedState, Board as BoardData, fieldErrors, IpdApi, STATE_LABELS } from './ipd-api';
import { Tabs } from './tabs';

type Filter = BedState | 'All';

@Component({
  selector: 'hms-board',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, Tabs],
  template: `
    <div class="page-head">
      <h1>Bed board</h1>
      <button type="button" class="btn secondary" (click)="load()" [disabled]="loading()">Refresh</button>
    </div>
    <hms-tabs />
    @if (error()) { <p class="alert error" role="alert">{{ error() }}</p> }

    @if (board(); as b) {
      <div class="totals" role="group" aria-label="Show beds">
        @for (f of filters; track f.value) {
          <button type="button" [class]="'pill ' + f.value.toLowerCase()" [class.on]="filter() === f.value" (click)="filter.set(f.value)">
            <b>{{ count(f.value) }}</b> {{ f.label }}
          </button>
        }
      </div>

      @for (w of shown(); track w.id) {
        <section class="ward">
          <header>
            <h2>{{ w.name }} <span class="muted">{{ w.code }}@if (w.floor) { · {{ w.floor }} }@if (w.gender !== 'Any') { · {{ w.gender === 'Male' ? 'men' : 'women' }} only }</span></h2>
            <span class="muted">{{ w.counts.free }} free of {{ w.counts.total }}</span>
          </header>
          <div class="beds">
            @for (bed of w.beds; track bed.id) {
              <button type="button" [class]="'bed ' + bed.state.toLowerCase()" [class.picked]="picked()?.id === bed.id"
                (click)="pick(bed)" [attr.aria-label]="'Bed ' + bed.code + ', ' + label(bed.state)">
                <strong>{{ bed.code }}</strong>
                @if (bed.patient; as p) {
                  <span class="who">{{ p.name }}</span>
                } @else {
                  <span>{{ bed.room ? 'Room ' + bed.room + ' · ' : '' }}{{ bed.bedType }}</span>
                }
                <em>{{ label(bed.state) }}</em>
              </button>
            } @empty {
              <p class="muted">No beds in this ward yet.</p>
            }
          </div>
        </section>
      } @empty {
        <p class="empty">{{ b.wards.length === 0 ? 'No wards yet.' + (setUp ? ' Add wards, bed types and beds under the set-up tabs.' : ' Ask your manager to set up the wards.') : 'No beds match.' }}</p>
      }
    } @else if (loading()) {
      <p class="muted">Loading…</p>
    }

    @if (picked(); as bed) {
      <aside class="card panel" aria-label="Bed">
        <header>
          <h2>Bed {{ bed.code }}</h2>
          <button type="button" class="btn ghost small" (click)="picked.set(null)">Close</button>
        </header>
        <dl>
          <dt>Ward</dt><dd>{{ wardName(bed.wardId) }}@if (bed.room) { · room {{ bed.room }} }</dd>
          <dt>Bed type</dt><dd>{{ bed.bedType }} · {{ money(bed.dailyCharge) }} a day</dd>
          <dt>State</dt><dd>{{ label(bed.state) }}@if (bed.stateNote) { · {{ bed.stateNote }} }</dd>
          @if (bed.stateChangedAt) { <dt>Changed</dt><dd>{{ when(bed.stateChangedAt) }}@if (bed.stateChangedBy) { by {{ bed.stateChangedBy }} }</dd> }
        </dl>
        @if (bed.patient; as p) {
          <dl>
            <dt>Patient</dt><dd>{{ p.name }} · {{ p.uhid }} · {{ p.gender }}@if (p.age !== null) {, {{ p.age }} y}</dd>
            <dt>Admission</dt><dd>{{ p.number }} · {{ when(p.admittedAt) }}</dd>
            <dt>Doctor</dt><dd>{{ p.doctor }}</dd>
          </dl>
          <a class="btn secondary" [href]="admissionUrl(p.admissionId)">Open the admission</a>
        } @else if (bed.state === 'Occupied') {
          <p class="muted">A patient is in this bed.</p>
        } @else if (change) {
          <form (ngSubmit)="save(bed)">
            <fieldset class="states">
              <legend>Set the bed to</legend>
              @for (s of manual; track s) {
                <label class="check"><input type="radio" name="state" [value]="s" [(ngModel)]="next" /> {{ label(s) }}</label>
              }
            </fieldset>
            @if (next === 'Blocked') {
              <label class="field">Reason
                <input name="note" [(ngModel)]="note" maxlength="200" placeholder="e.g. under repair" />
                @if (errs()['note']) { <small>{{ errs()['note'] }}</small> }
              </label>
            }
            <button class="btn" [disabled]="busy() || next === bed.state">Save</button>
          </form>
        }
      </aside>
    }
  `,
  styles: `
    .totals { display: flex; flex-wrap: wrap; gap: .5rem; margin-bottom: 1rem; }
    .pill { border: 1px solid var(--hms-border, #e5e7eb); background: #fff; border-radius: 999px; padding: .35rem .8rem; font: inherit; cursor: pointer; }
    .pill.on { border-color: var(--hms-primary); box-shadow: inset 0 0 0 1px var(--hms-primary); }
    .pill b { margin-right: .2rem; }
    .ward { margin-bottom: 1.5rem; }
    .ward header { display: flex; justify-content: space-between; align-items: baseline; gap: 1rem; }
    .ward h2 { font-size: 1.05rem; margin: 0 0 .5rem; }
    .ward h2 .muted { font-weight: 400; font-size: .9rem; }
    .beds { display: grid; gap: .5rem; grid-template-columns: repeat(auto-fill, minmax(130px, 1fr)); }
    .bed { display: grid; gap: .1rem; text-align: left; padding: .55rem .7rem; border-radius: 8px; border: 1px solid; font: inherit; cursor: pointer; background: #fff; }
    .bed strong { font-size: 1rem; }
    .bed span { font-size: .78rem; color: var(--hms-muted, #6b7280); }
    .bed em { font-style: normal; font-size: .8rem; font-weight: 600; }
    .bed .who { color: inherit; font-weight: 600; }
    .bed.free { border-color: #86efac; background: #f0fdf4; }
    .bed.free em { color: #166534; }
    .bed.occupied { border-color: #93c5fd; background: #eff6ff; }
    .bed.occupied em { color: #1e40af; }
    .bed.cleaning { border-color: #fcd34d; background: #fffbeb; }
    .bed.cleaning em { color: #92400e; }
    .bed.blocked { border-color: #d1d5db; background: #f3f4f6; }
    .bed.blocked em { color: #4b5563; }
    .bed.picked { outline: 2px solid var(--hms-primary); outline-offset: 1px; }
    .panel { position: fixed; right: 1rem; bottom: 1rem; width: min(22rem, calc(100vw - 2rem)); display: grid; gap: .6rem; box-shadow: 0 8px 30px rgba(0,0,0,.15); z-index: 5; }
    .panel header { display: flex; justify-content: space-between; align-items: center; }
    .panel h2 { margin: 0; font-size: 1.1rem; }
    dl { display: grid; grid-template-columns: auto 1fr; gap: .25rem .75rem; margin: 0; }
    dt { color: var(--hms-muted, #6b7280); }
    dd { margin: 0; }
    form { display: grid; gap: .6rem; }
    .states { display: flex; gap: .4rem 1rem; flex-wrap: wrap; border: 1px solid var(--hms-border, #e5e7eb); border-radius: 6px; padding: .5rem .75rem; }
    .check { display: flex; gap: .4rem; align-items: center; }
    .check input { width: auto; }
  `,
})
export class Board implements OnInit {
  private readonly api = inject(IpdApi);

  protected readonly setUp = this.api.canSetUp();
  protected readonly change = this.api.canChangeBeds();
  protected readonly manual: BedState[] = ['Free', 'Cleaning', 'Blocked'];
  protected readonly filters: { value: Filter; label: string }[] = [
    { value: 'All', label: 'beds' },
    { value: 'Free', label: 'free' },
    { value: 'Occupied', label: 'occupied' },
    { value: 'Cleaning', label: 'cleaning' },
    { value: 'Blocked', label: 'blocked' },
  ];
  protected readonly board = signal<BoardData | null>(null);
  protected readonly filter = signal<Filter>('All');
  protected readonly picked = signal<Bed | null>(null);
  protected readonly loading = signal(true);
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly errs = signal<Record<string, string>>({});
  protected next: BedState = 'Free';
  protected note = '';

  protected readonly shown = computed(() => {
    const b = this.board();
    const f = this.filter();
    if (!b) {
      return [];
    }
    return f === 'All' ? b.wards : b.wards.map((w) => ({ ...w, beds: w.beds.filter((bed) => bed.state === f) })).filter((w) => w.beds.length > 0);
  });

  constructor() {
    const timer = setInterval(() => void this.load(true), 60_000);
    inject(DestroyRef).onDestroy(() => clearInterval(timer));
  }

  async ngOnInit(): Promise<void> {
    await this.load();
  }

  async load(quiet = false): Promise<void> {
    if (!quiet) {
      this.loading.set(true);
      this.error.set('');
    }
    try {
      const b = await this.api.board();
      this.board.set(b);
      const open = this.picked();
      if (open) {
        this.picked.set(b.wards.flatMap((w) => w.beds).find((x) => x.id === open.id) ?? null);
      }
    } catch (e) {
      if (!quiet) {
        this.error.set(messageOf(e));
      }
    } finally {
      this.loading.set(false);
    }
  }

  protected count(f: Filter): number {
    const c = this.board()?.counts;
    if (!c) {
      return 0;
    }
    return f === 'All' ? c.total : c[f.toLowerCase() as 'free' | 'occupied' | 'cleaning' | 'blocked'];
  }

  protected label(s: BedState): string {
    return STATE_LABELS[s];
  }

  protected admissionUrl(id: string): string {
    return appLink('admissions', 'hospital', id);
  }

  protected money(n: number): string {
    return inr(n);
  }

  protected when(at: string): string {
    return new Date(at).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
  }

  protected wardName(id: string): string {
    return this.board()?.wards.find((w) => w.id === id)?.name ?? '';
  }

  protected pick(bed: Bed): void {
    this.picked.set(bed);
    this.next = bed.state === 'Free' ? 'Cleaning' : 'Free';
    this.note = bed.state === 'Blocked' ? (bed.stateNote ?? '') : '';
    this.errs.set({});
  }

  protected async save(bed: Bed): Promise<void> {
    this.busy.set(true);
    this.error.set('');
    this.errs.set({});
    try {
      await this.api.setState(bed.id, this.next, this.next === 'Blocked' ? this.note.trim() || null : null);
      await this.load(true);
    } catch (e) {
      const fields = fieldErrors(e);
      if (fields) {
        this.errs.set(fields);
      } else {
        this.error.set(messageOf(e));
      }
    } finally {
      this.busy.set(false);
    }
  }
}
