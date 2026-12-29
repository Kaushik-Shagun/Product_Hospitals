import { ChangeDetectionStrategy, Component, computed, inject, input, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { messageOf } from '@kaushik-shagun/hms-core';
import { Popup } from '../../../../Shared/popup';
import { problem } from '../../../../Shared/problem';
import { MedicineSlot } from './medicine-slot';
import {
  Admission, Direction, EntryKind, FLUID_KINDS, fieldErrors, FluidDay, FluidKind, Note, NursingApi, PatientRound, Struck, timeText, today, Vitals,
  VitalsInput, WardOrder, whenText,
} from './nursing-api';

type Panel = 'vitals' | 'fluid' | 'note' | 'strike' | null;
type Tab = 'vitals' | 'medicines' | 'fluids' | 'notes' | 'orders';

@Component({
  selector: 'hms-nursing-patient',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, RouterLink, MedicineSlot, Popup],
  template: `
    <div class="page-head">
      <h1>{{ a()?.patientName ?? 'Patient' }}</h1>
      <a routerLink="/" class="muted">← Nurse's station</a>
    </div>
    @if (error() && !panel()) { <p class="alert error" role="alert">{{ error() }}</p> }

    @if (a(); as a) {
      <section class="card head">
        <div class="num">{{ a.bedCode }} · {{ a.wardName }} <span class="tag" [class.off]="a.status !== 'Admitted'">{{ a.status === 'Admitted' ? 'Day ' + a.days : a.status }}</span></div>
        <div class="muted">{{ a.patientUhid }} · {{ a.patientGender }}@if (a.patientAge !== null) {, {{ a.patientAge }} y} · {{ a.number }} · {{ a.treatingDoctorName }}</div>
        <div>{{ a.provisionalDiagnosis ?? a.reason }}@if (a.kinName) { <span class="muted"> · Kin: {{ a.kinName }}@if (a.kinPhone) { {{ a.kinPhone }}}</span>}</div>
      </section>

      <nav class="tabs" role="tablist">
        @for (t of tabs; track t.value) {
          <button type="button" role="tab" [attr.aria-selected]="tab() === t.value" [class.on]="tab() === t.value" (click)="tab.set(t.value)">{{ t.label }}</button>
        }
      </nav>

      @if (tab() === 'vitals') {
        <section class="card">
          <div class="bar"><h2>Vitals</h2>
            @if (canWrite(a)) { <button type="button" class="btn" (click)="open('vitals')">Chart vitals</button> }
          </div>
          <table class="list">
            <thead><tr><th>Time</th><th>Temp</th><th>Pulse</th><th>Resp</th><th>BP</th><th>SpO2</th><th>Pain</th><th>Sugar</th><th>By</th><th></th></tr></thead>
            <tbody>
              @for (x of vitals(); track x.id) {
                <tr [class.struck]="x.struck">
                  <td>{{ when(x.at) }}</td>
                  <td>{{ x.temperature ?? '' }}</td><td>{{ x.pulse ?? '' }}</td><td>{{ x.respiration ?? '' }}</td>
                  <td>@if (x.systolic) { {{ x.systolic }}/{{ x.diastolic }} }</td>
                  <td>{{ x.spO2 ?? '' }}</td><td>{{ x.pain ?? '' }}</td><td>{{ x.sugar ?? '' }}</td>
                  <td>{{ x.byName }}@for (f of x.flags; track f) { <span class="flag">{{ f }}</span> }@if (x.note) {<br /><small class="muted">{{ x.note }}</small>}
                    @if (x.struck; as s) {<br /><small>{{ struckText(s) }}</small>}</td>
                  <td>@if (x.canStrike) { <button type="button" class="link" (click)="askStrike('vitals', x.id)">Strike out</button> }</td>
                </tr>
              } @empty {
                <tr><td colspan="10" class="muted">No vitals charted yet.</td></tr>
              }
            </tbody>
          </table>
        </section>
      }

      @if (tab() === 'medicines') {
        <section class="card">
          <div class="bar">
            <h2>Medicines</h2>
            <input type="date" [ngModel]="day()" (ngModelChange)="setDay($event)" name="mday" aria-label="Date" />
          </div>
          @for (s of round()?.slots ?? []; track $index) {
            <hms-medicine-slot [slot]="s" [canChart]="canWrite(a) && isToday()" (charted)="loadRound()" (strikeAsked)="askStrike('doses', $event)" />
          } @empty {
            <p class="muted">No medicine orders for this day.</p>
          }
        </section>
      }

      @if (tab() === 'fluids') {
        <section class="card">
          <div class="bar">
            @if (fluids(); as f) {
              <strong>In {{ f.intake }} ml · Out {{ f.output }} ml · Balance {{ f.balance > 0 ? '+' : '' }}{{ f.balance }} ml</strong>
            }
            <span class="act">
              <input type="date" [ngModel]="day()" (ngModelChange)="setDay($event)" name="fday" aria-label="Date" />
              @if (canWrite(a)) { <button type="button" class="btn" (click)="open('fluid')">Add intake or output</button> }
            </span>
          </div>
          <table class="list">
            <tbody>
              @for (f of fluids()?.entries ?? []; track f.id) {
                <tr [class.struck]="f.struck">
                  <td>{{ time(f.at) }}</td><td>{{ f.direction }}</td><td>{{ f.kind }}</td><td class="num">{{ f.ml }} ml</td>
                  <td>{{ f.note ?? '' }} <small class="muted">{{ f.byName }}</small>@if (f.struck; as s) {<br /><small>{{ struckText(s) }}</small>}</td>
                  <td>@if (f.canStrike) { <button type="button" class="link" (click)="askStrike('fluids', f.id)">Strike out</button> }</td>
                </tr>
              } @empty {
                <tr><td class="muted">Nothing charted for this day.</td></tr>
              }
            </tbody>
          </table>
        </section>
      }

      @if (tab() === 'notes') {
        <section class="card">
          <div class="bar"><h2>Nursing notes</h2>
            @if (canWrite(a)) { <button type="button" class="btn" (click)="open('note')">Write a note</button> }
          </div>
          @for (n of notes(); track n.id) {
            <article class="note" [class.struck]="n.struck">
              <div class="muted">{{ when(n.at) }} · {{ n.byName }}
                @if (n.canStrike) { <button type="button" class="link" (click)="askStrike('notes', n.id)">Strike out</button> }</div>
              <p>{{ n.text }}</p>
              @if (n.struck; as s) { <small>{{ struckText(s) }}</small> }
            </article>
          } @empty {
            <p class="muted">No nursing notes yet.</p>
          }
        </section>
      }

      @if (tab() === 'orders') {
        <section class="card">
          <h2>Doctor's orders</h2>
          <ul class="plain">
            @for (o of activeOrders(); track o.id) {
              <li><span class="tag">{{ o.kind }}</span> <strong>{{ o.text }}</strong>
                @if (o.kind === 'Medicine') { {{ o.dose }} · {{ o.route }} · {{ o.times.join(', ') }}@if (o.asNeeded) { · SOS} }
                @if (o.note) { <span class="muted"> · {{ o.note }}</span> } <small class="muted">({{ o.orderedByName }})</small></li>
            } @empty {
              <li class="muted">No active orders.</li>
            }
          </ul>
        </section>
      }

      @if (panel() === 'vitals') {
        <hms-popup size="wide" mark="+" heading="Chart vitals" [about]="a.patientName + ' · ' + a.bedCode" action="Save vitals"
                   [error]="error()" [busy]="busy()" (done)="saveVitals(a)" (closed)="shut()">
          <p class="muted">Fill in only what you measured.</p>
          <div class="vitals">
            <label class="field">Temp °C
              <input type="number" step="0.1" name="t" [(ngModel)]="v.temperature" />
              @if (errs()['temperature']) { <small class="field-error">{{ errs()['temperature'] }}</small> }
            </label>
            <label class="field">Pulse /min
              <input type="number" name="p" [(ngModel)]="v.pulse" />
              @if (errs()['pulse']) { <small class="field-error">{{ errs()['pulse'] }}</small> }
            </label>
            <label class="field">Resp /min
              <input type="number" name="r" [(ngModel)]="v.respiration" />
              @if (errs()['respiration']) { <small class="field-error">{{ errs()['respiration'] }}</small> }
            </label>
            <label class="field">SpO2 %
              <input type="number" name="o2" [(ngModel)]="v.spO2" />
              @if (errs()['spO2']) { <small class="field-error">{{ errs()['spO2'] }}</small> }
            </label>
            <label class="field">BP upper
              <input type="number" name="sys" [(ngModel)]="v.systolic" />
              @if (errs()['systolic']) { <small class="field-error">{{ errs()['systolic'] }}</small> }
            </label>
            <label class="field">BP lower
              <input type="number" name="dia" [(ngModel)]="v.diastolic" />
              @if (errs()['diastolic']) { <small class="field-error">{{ errs()['diastolic'] }}</small> }
            </label>
            <label class="field">Pain 0-10
              <input type="number" name="pain" [(ngModel)]="v.pain" />
              @if (errs()['pain']) { <small class="field-error">{{ errs()['pain'] }}</small> }
            </label>
            <label class="field">Sugar mg/dL
              <input type="number" name="sugar" [(ngModel)]="v.sugar" />
              @if (errs()['sugar']) { <small class="field-error">{{ errs()['sugar'] }}</small> }
            </label>
          </div>
          <label class="field">Note
            <input name="vnote" [(ngModel)]="v.note" maxlength="300" placeholder="optional" autocomplete="off" />
            @if (errs()['note']) { <small class="field-error">{{ errs()['note'] }}</small> }
          </label>
        </hms-popup>
      }

      @if (panel() === 'fluid') {
        <hms-popup mark="+" heading="Intake or output" [about]="a.patientName + ' · ' + a.bedCode" action="Add"
                   [error]="error()" [busy]="busy()" (done)="saveFluid(a)" (closed)="shut()">
          <div class="pills" role="radiogroup" aria-label="Intake or output">
            <label class="pill"><input type="radio" name="dir" value="Intake" [ngModel]="dir()" (ngModelChange)="pickDir($event)" /> Intake</label>
            <label class="pill"><input type="radio" name="dir" value="Output" [ngModel]="dir()" (ngModelChange)="pickDir($event)" /> Output</label>
          </div>
          <div class="form">
            <label class="field">What
              <select name="kind" [(ngModel)]="fluidKind">
                @for (k of fluidKinds(); track k.value) { <option [value]="k.value">{{ k.label }}</option> }
              </select>
              @if (errs()['kind']) { <small class="field-error">{{ errs()['kind'] }}</small> }
            </label>
            <label class="field">Amount ml
              <input type="number" name="ml" [(ngModel)]="ml" />
              @if (errs()['ml']) { <small class="field-error">{{ errs()['ml'] }}</small> }
            </label>
            <label class="field full">Note
              <input name="fnote" [(ngModel)]="fluidNote" maxlength="200" placeholder="optional" autocomplete="off" />
              @if (errs()['note']) { <small class="field-error">{{ errs()['note'] }}</small> }
            </label>
          </div>
        </hms-popup>
      }

      @if (panel() === 'note') {
        <hms-popup size="wide" mark="✎" heading="Nursing note" [about]="a.patientName + ' · ' + a.bedCode" action="Add note"
                   [error]="error()" [busy]="busy()" (done)="saveNote(a)" (closed)="shut()">
          <label class="field">Note
            <textarea name="ntext" [(ngModel)]="noteText" rows="6" maxlength="4000" placeholder="Care given, how the patient is, anything the doctor should know"></textarea>
            @if (errs()['text']) { <small class="field-error">{{ errs()['text'] }}</small> }
          </label>
        </hms-popup>
      }

      @if (panel() === 'strike') {
        <hms-popup mark="!" heading="Strike out this entry" about="It stays in the chart, crossed out, with your reason." action="Strike out" back="Keep it" [danger]="true"
                   [error]="error()" [busy]="busy()" (done)="doStrike()" (closed)="shut()">
          <label class="field">Why?
            <input name="sreason" [(ngModel)]="strikeReason" maxlength="200" placeholder="e.g. charted for the wrong patient" autocomplete="off" />
            @if (errs()['reason']) { <small class="field-error">{{ errs()['reason'] }}</small> }
          </label>
        </hms-popup>
      }
    } @else if (!error()) {
      <p class="muted">Loading…</p>
    }
  `,
  styles: `
    .card { margin-bottom: 1rem; }
    h2 { font-size: 1.05rem; margin: 0; }
    .head { display: grid; gap: .3rem; }
    .num { font-weight: 600; font-size: 1.05rem; }
    .tag.off { background: #f3f4f6; color: #4b5563; }
    .tabs { display: flex; gap: .3rem; flex-wrap: wrap; margin-bottom: .75rem; }
    .tabs button { border: 1px solid var(--hms-border, #e5e7eb); background: #fff; border-radius: 999px; padding: .3rem .9rem; font: inherit; cursor: pointer; }
    .tabs button.on { background: var(--hms-primary, #0f766e); border-color: var(--hms-primary, #0f766e); color: #fff; }
    .vitals { display: grid; grid-template-columns: repeat(4, 1fr); gap: 1rem; align-items: start; }
    @media (max-width: 720px) { .vitals { grid-template-columns: 1fr 1fr; } }
    .act { display: flex; flex-wrap: wrap; align-items: center; justify-content: flex-end; gap: .5rem; }
    .bar { display: flex; justify-content: space-between; align-items: center; gap: .5rem; flex-wrap: wrap; margin-bottom: .5rem; }
    .bar input { width: auto; }
    .flag { display: inline-block; margin-left: .3rem; padding: 0 .4rem; border-radius: 999px; background: #fee2e2; color: #991b1b; font-size: .75rem; }
    .struck { text-decoration: line-through; color: var(--hms-muted, #6b7280); }
    .struck small { text-decoration: none; display: inline-block; }
    .note { border-top: 1px solid var(--hms-border, #e5e7eb); padding: .5rem 0; }
    .note p { margin: .25rem 0; white-space: pre-line; }
    .link { background: none; border: 0; color: var(--hms-primary, #0f766e); cursor: pointer; font: inherit; padding: 0 .3rem; }
    .num { text-align: right; }
    .plain { margin: 0; padding-left: 1.1rem; display: grid; gap: .3rem; }
  `,
})
export class NursingPatient implements OnInit {
  private readonly api = inject(NursingApi);

  readonly id = input.required<string>();

  protected readonly tabs: { value: Tab; label: string }[] = [
    { value: 'vitals', label: 'Vitals' },
    { value: 'medicines', label: 'Medicines' },
    { value: 'fluids', label: 'Intake and output' },
    { value: 'notes', label: 'Notes' },
    { value: 'orders', label: "Doctor's orders" },
  ];
  protected readonly tab = signal<Tab>('vitals');
  protected readonly a = signal<Admission | null>(null);
  protected readonly vitals = signal<Vitals[]>([]);
  protected readonly notes = signal<Note[]>([]);
  protected readonly fluids = signal<FluidDay | null>(null);
  protected readonly round = signal<PatientRound | null>(null);
  protected readonly orders = signal<WardOrder[]>([]);
  protected readonly activeOrders = computed(() => this.orders().filter((o) => o.status === 'Active'));
  protected readonly day = signal(today());
  protected readonly isToday = computed(() => this.day() === today());
  protected readonly dir = signal<Direction>('Intake');
  protected readonly fluidKinds = computed(() => FLUID_KINDS[this.dir()]);
  protected readonly panel = signal<Panel>(null);
  protected readonly strike = signal<{ kind: EntryKind; id: string } | null>(null);
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly errs = signal<Record<string, string>>({});
  protected v: VitalsInput = {};
  protected fluidKind: FluidKind = 'Oral';
  protected ml: number | null = null;
  protected fluidNote = '';
  protected noteText = '';
  protected strikeReason = '';

  async ngOnInit(): Promise<void> {
    try {
      const id = this.id();
      const [a, vitals, notes, orders] = await Promise.all([this.api.admission(id), this.api.vitals(id), this.api.notes(id), this.api.orders(id)]);
      this.a.set(a);
      this.vitals.set(vitals);
      this.notes.set(notes);
      this.orders.set(orders);
      await this.loadDay();
    } catch (e) {
      this.error.set(messageOf(e));
    }
  }

  protected open(panel: Exclude<Panel, null>): void {
    this.v = {};
    this.ml = null;
    this.fluidNote = '';
    this.noteText = '';
    this.strikeReason = '';
    this.error.set('');
    this.errs.set({});
    this.panel.set(panel);
  }

  protected shut(): void {
    this.error.set('');
    this.panel.set(null);
  }

  protected canWrite(a: Admission): boolean {
    return this.api.isNurse() && a.status === 'Admitted';
  }

  protected when(iso: string): string {
    return whenText(iso);
  }

  protected time(iso: string): string {
    return timeText(iso);
  }

  protected struckText(s: Struck): string {
    return `Struck out by ${s.byName}, ${whenText(s.at)}: ${s.reason}`;
  }

  protected async setDay(d: string): Promise<void> {
    this.day.set(d || today());
    await this.loadDay();
  }

  protected pickDir(d: Direction): void {
    this.dir.set(d);
    this.fluidKind = FLUID_KINDS[d][0].value;
  }

  protected async loadRound(): Promise<void> {
    try {
      this.round.set(await this.api.patientRound(this.id(), this.day()));
    } catch (e) {
      this.error.set(messageOf(e));
    }
  }

  protected async saveVitals(a: Admission): Promise<void> {
    const input: VitalsInput = { ...this.v };
    for (const k of Object.keys(input) as (keyof VitalsInput)[]) {
      if (input[k] === null || (input[k] as unknown) === '') {
        delete input[k];
      }
    }
    if (await this.run(async () => this.vitals.set([await this.api.addVitals(a.id, input), ...this.vitals()]))) {
      this.panel.set(null);
    }
  }

  protected async saveFluid(a: Admission): Promise<void> {
    if (await this.run(async () => {
      await this.api.addFluid(a.id, this.dir(), this.fluidKind, this.ml, this.fluidNote.trim() || null);
      this.day.set(today());
      this.fluids.set(await this.api.fluids(a.id, this.day()));
    })) {
      this.panel.set(null);
    }
  }

  protected async saveNote(a: Admission): Promise<void> {
    if (await this.run(async () => this.notes.set([await this.api.addNote(a.id, this.noteText.trim()), ...this.notes()]))) {
      this.panel.set(null);
    }
  }

  protected askStrike(kind: EntryKind, id: string): void {
    this.strike.set({ kind, id });
    this.open('strike');
  }

  protected async doStrike(): Promise<void> {
    const target = this.strike();
    if (!target) {
      return;
    }
    if (await this.run(async () => {
      await this.api.strike(target.kind, target.id, this.strikeReason.trim());
      const id = this.id();
      if (target.kind === 'vitals') {
        this.vitals.set(await this.api.vitals(id));
      } else if (target.kind === 'notes') {
        this.notes.set(await this.api.notes(id));
      } else {
        await this.loadDay();
      }
    })) {
      this.panel.set(null);
    }
  }

  private async loadDay(): Promise<void> {
    const [fluids, round] = await Promise.all([this.api.fluids(this.id(), this.day()), this.api.patientRound(this.id(), this.day())]);
    this.fluids.set(fluids);
    this.round.set(round);
  }

  private async run(work: () => Promise<void>): Promise<boolean> {
    this.busy.set(true);
    this.error.set('');
    this.errs.set({});
    try {
      await work();
      return true;
    } catch (e) {
      const fields = fieldErrors(e);
      if (fields) {
        this.errs.set(fields);
        this.error.set(problem(fields));
      } else {
        this.error.set(messageOf(e));
      }
      return false;
    } finally {
      this.busy.set(false);
    }
  }
}
