import { ChangeDetectionStrategy, Component, computed, inject, input, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { appLink, messageOf } from '@kaushik-shagun/hms-core';
import { Popup } from '../../../../Shared/popup';
import { problem } from '../../../../Shared/problem';
import {
  Admission, Dose, fieldErrors, FluidDay, KINDS, localInput, NewOrder, NursingNote, orderText, RoundApi, RoundNote, ROUTES, Vitals, WardOrder,
  whenText,
} from './round-api';
import { DischargeSummaryPanel } from './discharge';
import { WardRequests } from './requests';

@Component({
  selector: 'hms-round-patient',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, RouterLink, WardRequests, DischargeSummaryPanel, Popup],
  template: `
    <div class="page-head">
      <h1>{{ a()?.patientName ?? 'Patient' }}</h1>
      <a routerLink="/" class="muted">← Ward round</a>
    </div>
    @if (error() && !orderOpen() && !stopping() && !noteOpen()) { <p class="alert error" role="alert">{{ error() }}</p> }

    @if (a(); as a) {
      <section class="card head">
        <div>
          <div class="num">{{ a.bedCode }} · {{ a.wardName }} <span class="tag" [class.off]="a.status !== 'Admitted'">{{ a.status === 'Admitted' ? 'Day ' + a.days : a.status }}</span></div>
          <div class="muted">{{ a.patientUhid }} · {{ a.patientGender }}@if (a.patientAge !== null) {, {{ a.patientAge }} y} · {{ a.number }}</div>
        </div>
        <dl>
          <div><dt>Reason</dt><dd>{{ a.reason }}</dd></div>
          <div><dt>Provisional diagnosis</dt><dd>{{ a.provisionalDiagnosis ?? '—' }}</dd></div>
          <div><dt>Treating doctor</dt><dd>{{ a.treatingDoctorName }}</dd></div>
          <div><dt>Admitted</dt><dd>{{ when(a.admittedAt) }}</dd></div>
        </dl>
        <a [href]="admissionLink(a.id)" class="muted">Open the admission</a>
      </section>

      @if (readsNursing) {
        <section class="card">
          <h2>Nursing chart</h2>
          @if (nursingError()) { <p class="alert warn">{{ nursingError() }}</p> }
          @if (fluids(); as f) {
            <p class="muted">Today: intake {{ f.intake }} ml, output {{ f.output }} ml, balance {{ f.balance > 0 ? '+' : '' }}{{ f.balance }} ml</p>
          }
          <table class="list">
            <thead><tr><th>Time</th><th>Temp °C</th><th>Pulse</th><th>Resp</th><th>BP</th><th>SpO2</th><th>Pain</th><th>Sugar</th><th>By</th></tr></thead>
            <tbody>
              @for (v of vitals(); track v.id) {
                <tr [class.struck]="v.struck">
                  <td>{{ when(v.at) }}</td>
                  <td>{{ v.temperature ?? '' }}</td>
                  <td>{{ v.pulse ?? '' }}</td>
                  <td>{{ v.respiration ?? '' }}</td>
                  <td>@if (v.systolic) { {{ v.systolic }}/{{ v.diastolic }} }</td>
                  <td>{{ v.spO2 ?? '' }}</td>
                  <td>{{ v.pain ?? '' }}</td>
                  <td>{{ v.sugar ?? '' }}</td>
                  <td>{{ v.byName }}@for (f of v.flags; track f) { <span class="flag">{{ f }}</span> }</td>
                </tr>
              } @empty {
                <tr><td colspan="9" class="muted">No vitals charted yet.</td></tr>
              }
            </tbody>
          </table>
          @if (doses().length) {
            <h3>Medicines given</h3>
            <ul class="plain">
              @for (d of doses(); track d.id) {
                <li [class.struck]="d.struck">{{ when(d.at) }} · {{ d.medicine }} {{ d.dose ?? '' }} · <strong>{{ d.outcome }}</strong>@if (d.reason) { ({{ d.reason }})} · {{ d.byName }}</li>
              }
            </ul>
          }
          @if (nursingNotes().length) {
            <h3>Nursing notes</h3>
            <ul class="plain">
              @for (n of nursingNotes(); track n.id) {
                <li [class.struck]="n.struck">{{ when(n.at) }} · {{ n.text }} · <span class="muted">{{ n.byName }}</span></li>
              }
            </ul>
          }
        </section>
      }

      <section class="card">
        <div class="bar"><h2>Ward orders</h2>
          @if (canWrite(a)) { <button type="button" class="btn secondary" (click)="openOrder()">Add an order</button> }
        </div>
        @if (orderOpen()) {
          <hms-popup size="wide" mark="+" heading="Add an order" [about]="a.patientName + ' · ' + a.bedCode" action="Add order"
                     [error]="error()" [busy]="busy()" (done)="addOrder(a)" (closed)="shut()">
            <div class="field"><span>Kind</span>
              <div class="pills" role="radiogroup" aria-label="Kind">
                @for (k of kinds; track k.value) { <label class="pill"><input type="radio" name="kind" [value]="k.value" [(ngModel)]="o.kind" /> {{ k.label }}</label> }
              </div>
            </div>
            <div class="form">
              <label class="field full">{{ o.kind === 'Medicine' ? 'Medicine and strength' : 'Order' }}
                <input name="text" [(ngModel)]="o.text" maxlength="300" [placeholder]="hint()" autocomplete="off" />
                @if (errs()['text']) { <small class="field-error">{{ errs()['text'] }}</small> }
              </label>
              @if (o.kind === 'Medicine') {
                <label class="field">Dose
                  <input name="dose" [(ngModel)]="o.dose" maxlength="60" placeholder="e.g. 1 tablet" autocomplete="off" />
                  @if (errs()['dose']) { <small class="field-error">{{ errs()['dose'] }}</small> }
                </label>
                <label class="field">Given
                  <select name="route" [(ngModel)]="o.route">
                    @for (r of routes; track r.value) { <option [ngValue]="r.value">{{ r.label }}</option> }
                  </select>
                  @if (errs()['route']) { <small class="field-error">{{ errs()['route'] }}</small> }
                </label>
                <label class="field full">Times (24-hour)
                  <input name="times" [(ngModel)]="o.times" maxlength="100" placeholder="e.g. 08:00 14:00 20:00" autocomplete="off" />
                  @if (errs()['times']) { <small class="field-error">{{ errs()['times'] }}</small> }
                </label>
                <div class="quick full">
                  @for (q of quickTimes; track q.label) { <button type="button" class="chip" [attr.aria-pressed]="o.times === q.times" (click)="setTimes(q.times)">{{ q.label }}</button> }
                </div>
                <label class="tick full"><input type="checkbox" name="sos" [(ngModel)]="o.asNeeded" /> Also when needed (SOS)</label>
              }
              <label class="field full">Note for the nurses
                <input name="note" [(ngModel)]="o.note" maxlength="300" placeholder="e.g. after food, hold if BP below 100" autocomplete="off" />
                @if (errs()['note']) { <small class="field-error">{{ errs()['note'] }}</small> }
              </label>
              <label class="field">Starts
                <input type="datetime-local" name="start" [(ngModel)]="startAt" />
                @if (errs()['startAt']) { <small class="field-error">{{ errs()['startAt'] }}</small> }
              </label>
              <label class="field">Ends (optional)
                <input type="datetime-local" name="end" [(ngModel)]="endAt" />
                @if (errs()['endAt']) { <small class="field-error">{{ errs()['endAt'] }}</small> }
              </label>
            </div>
          </hms-popup>
        }
        @if (stopping(); as x) {
          <hms-popup mark="!" heading="Stop this order" [about]="describe(x)" action="Stop order" back="Keep it" [danger]="true"
                     [error]="error()" [busy]="busy()" (done)="stop(a, x)" (closed)="shut()">
            <label class="field">Reason (optional)
              <input name="stopWhy" [(ngModel)]="stopReason" maxlength="200" placeholder="e.g. changed to tablets" autocomplete="off" />
              @if (errs()['reason']) { <small class="field-error">{{ errs()['reason'] }}</small> }
            </label>
          </hms-popup>
        }
        <table class="list">
          <tbody>
            @for (x of active(); track x.id) {
              <tr>
                <td><span class="tag">{{ kindLabel(x) }}</span></td>
                <td><strong>{{ describe(x) }}</strong>@if (x.note) {<br /><small class="muted">{{ x.note }}</small>}</td>
                <td><small class="muted">{{ x.orderedByName }}, {{ when(x.orderedAt) }}@if (x.endAt) {<br />until {{ when(x.endAt) }}}</small></td>
                <td class="end">
                  @if (canWrite(a)) { <button type="button" class="btn ghost" (click)="askStop(x)">Stop</button> }
                </td>
              </tr>
            } @empty {
              <tr><td class="muted">No active orders.</td></tr>
            }
          </tbody>
        </table>
        @if (stopped().length) {
          <details>
            <summary>Stopped orders ({{ stopped().length }})</summary>
            <ul class="plain">
              @for (x of stopped(); track x.id) {
                <li class="struck-soft">{{ kindLabel(x) }}: {{ describe(x) }} · stopped {{ when(x.stoppedAt!) }} by {{ x.stoppedByName }}@if (x.stopReason) { ({{ x.stopReason }})}</li>
              }
            </ul>
          </details>
        }
      </section>

      <hms-ward-requests [admissionId]="a.id" [admitted]="a.status === 'Admitted'" [orders]="orders()" />

      @if (a.status !== 'Cancelled') {
        <hms-discharge-summary [admissionId]="a.id" [admitted]="a.status === 'Admitted'" [orders]="orders()" />
      }

      <section class="card">
        <div class="bar"><h2>Round notes</h2>
          @if (canWrite(a)) { <button type="button" class="btn secondary" (click)="startNote()">Add a round note</button> }
        </div>
        @if (noteOpen()) {
          <hms-popup size="wide" mark="✎" [heading]="editing() ? 'Change your note' : 'Round note'" [about]="a.patientName + ' · ' + a.bedCode" [action]="editing() ? 'Save note' : 'Add note'"
                     [error]="error()" [busy]="busy()" (done)="saveNote(a)" (closed)="shut()">
            <label class="field">Findings
              <textarea name="findings" [(ngModel)]="findings" rows="6" maxlength="4000" placeholder="How the patient is, examination, results seen"></textarea>
              @if (errs()['findings']) { <small class="field-error">{{ errs()['findings'] }}</small> }
            </label>
            <label class="field">Plan
              <textarea name="plan" [(ngModel)]="plan" rows="3" maxlength="2000" placeholder="What happens next"></textarea>
              @if (errs()['plan']) { <small class="field-error">{{ errs()['plan'] }}</small> }
            </label>
            @if (errs()['at']) { <small class="field-error">{{ errs()['at'] }}</small> }
          </hms-popup>
        }
        @for (n of notes(); track n.id) {
          <article class="note">
            <div class="muted">{{ when(n.at) }} · {{ n.doctorName }}@if (n.editedAt) { · changed }
              @if (n.canEdit) { <button type="button" class="link" (click)="edit(n)">Change</button> }
            </div>
            <p>{{ n.findings }}</p>
            @if (n.plan) { <p><strong>Plan:</strong> {{ n.plan }}</p> }
          </article>
        } @empty {
          <p class="muted">No round notes yet.</p>
        }
      </section>
    } @else if (!error()) {
      <p class="muted">Loading…</p>
    }
  `,
  styles: `
    .card { margin-bottom: 1rem; }
    h2 { font-size: 1.05rem; margin: 0 0 .5rem; }
    h3 { font-size: .95rem; margin: .75rem 0 .25rem; }
    .head { display: grid; gap: .75rem; }
    .num { font-weight: 600; font-size: 1.05rem; }
    .tag.off { background: #f3f4f6; color: #4b5563; }
    dl { display: flex; flex-wrap: wrap; gap: .5rem 2rem; margin: 0; }
    dt { font-size: .8rem; color: var(--hms-muted, #6b7280); }
    dd { margin: 0; }
    .bar { display: flex; justify-content: space-between; align-items: center; gap: .5rem; }
    .quick { display: flex; gap: .4rem; flex-wrap: wrap; align-items: center; }
    .chip { min-height: 44px; padding: .3rem .9rem; border: 1px solid var(--hms-border); border-radius: 999px; background: #fff; color: inherit; font: inherit; font-size: .9rem; cursor: pointer; }
    .chip[aria-pressed='true'] { border-color: var(--hms-primary); background: var(--hms-tint); }
    .end { text-align: right; white-space: nowrap; }
    .note { border-top: 1px solid var(--hms-border, #e5e7eb); padding: .5rem 0; }
    .note p { margin: .25rem 0; white-space: pre-line; }
    .link { background: none; border: 0; color: var(--hms-primary, #0f766e); cursor: pointer; font: inherit; padding: 0 .4rem; }
    .flag { display: inline-block; margin-left: .3rem; padding: 0 .4rem; border-radius: 999px; background: #fee2e2; color: #991b1b; font-size: .75rem; }
    .plain { margin: 0; padding-left: 1.1rem; }
    .struck { text-decoration: line-through; color: var(--hms-muted, #6b7280); }
    .struck-soft { color: var(--hms-muted, #6b7280); }
  `,
})
export class RoundPatient implements OnInit {
  private readonly api = inject(RoundApi);

  readonly id = input.required<string>();

  protected readonly kinds = KINDS;
  protected readonly routes = ROUTES;
  protected readonly quickTimes = [
    { label: 'Once a day', times: '08:00' },
    { label: 'Twice a day', times: '08:00 20:00' },
    { label: 'Three times', times: '08:00 14:00 20:00' },
    { label: 'Four times', times: '06:00 12:00 18:00 22:00' },
    { label: 'At night', times: '21:00' },
  ];
  protected readonly readsNursing = this.api.readsNursing();
  protected readonly a = signal<Admission | null>(null);
  protected readonly notes = signal<RoundNote[]>([]);
  protected readonly orders = signal<WardOrder[]>([]);
  protected readonly vitals = signal<Vitals[]>([]);
  protected readonly doses = signal<Dose[]>([]);
  protected readonly nursingNotes = signal<NursingNote[]>([]);
  protected readonly fluids = signal<FluidDay | null>(null);
  protected readonly active = computed(() => this.orders().filter((o) => o.status === 'Active'));
  protected readonly stopped = computed(() => this.orders().filter((o) => o.status === 'Stopped'));
  protected readonly orderOpen = signal(false);
  protected readonly stopping = signal<WardOrder | null>(null);
  protected readonly noteOpen = signal(false);
  protected readonly editing = signal('');
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly nursingError = signal('');
  protected readonly errs = signal<Record<string, string>>({});
  protected o: NewOrder = this.blankOrder();
  protected startAt = '';
  protected endAt = '';
  protected stopReason = '';
  protected findings = '';
  protected plan = '';

  async ngOnInit(): Promise<void> {
    try {
      const [a, notes, orders] = await Promise.all([this.api.admission(this.id()), this.api.notes(this.id()), this.api.orders(this.id())]);
      this.a.set(a);
      this.notes.set(notes);
      this.orders.set(orders);
    } catch (e) {
      this.error.set(messageOf(e));
      return;
    }
    if (this.readsNursing) {
      try {
        const [vitals, doses, notes, fluids] = await Promise.all([
          this.api.vitals(this.id()), this.api.doses(this.id()), this.api.nursingNotes(this.id()), this.api.fluids(this.id()),
        ]);
        this.vitals.set(vitals.slice(0, 12));
        this.doses.set(doses.slice(0, 20));
        this.nursingNotes.set(notes.slice(0, 10));
        this.fluids.set(fluids);
      } catch (e) {
        this.nursingError.set(messageOf(e));
      }
    }
  }

  protected canWrite(a: Admission): boolean {
    return this.api.isDoctor() && a.status === 'Admitted';
  }

  protected when(iso: string): string {
    return whenText(iso);
  }

  protected admissionLink(id: string): string {
    return appLink('admissions', 'hospital', id);
  }

  protected describe(o: WardOrder): string {
    return orderText(o);
  }

  protected kindLabel(o: WardOrder): string {
    return KINDS.find((k) => k.value === o.kind)?.label ?? o.kind;
  }

  protected hint(): string {
    return KINDS.find((k) => k.value === this.o.kind)?.hint ?? '';
  }

  protected openOrder(): void {
    this.o = this.blankOrder();
    this.startAt = localInput(null);
    this.endAt = '';
    this.error.set('');
    this.errs.set({});
    this.orderOpen.set(true);
  }

  protected setTimes(times: string): void {
    this.o.times = times;
  }

  protected askStop(o: WardOrder): void {
    this.stopReason = '';
    this.error.set('');
    this.errs.set({});
    this.stopping.set(o);
  }

  protected shut(): void {
    this.error.set('');
    this.orderOpen.set(false);
    this.stopping.set(null);
    this.noteOpen.set(false);
  }

  protected async addOrder(a: Admission): Promise<void> {
    const medicine = this.o.kind === 'Medicine';
    const order: NewOrder = {
      kind: this.o.kind,
      text: this.o.text.trim(),
      dose: medicine ? this.o.dose : null,
      route: medicine ? this.o.route : null,
      times: medicine ? this.o.times : null,
      asNeeded: medicine && this.o.asNeeded,
      note: this.o.note?.trim() || null,
      startAt: this.startAt ? new Date(this.startAt).toISOString() : null,
      endAt: this.endAt ? new Date(this.endAt).toISOString() : null,
    };
    if (await this.run(async () => {
      const added = await this.api.addOrder(a.id, order);
      this.orders.set([added, ...this.orders()]);
    })) {
      this.orderOpen.set(false);
    }
  }

  protected async stop(a: Admission, o: WardOrder): Promise<void> {
    await this.run(async () => {
      const done = await this.api.stopOrder(a.id, o.id, this.stopReason.trim() || null);
      this.orders.set(this.orders().map((x) => (x.id === done.id ? done : x)));
      this.stopping.set(null);
    });
  }

  protected startNote(): void {
    this.openNote('', '', '');
  }

  protected edit(n: RoundNote): void {
    this.openNote(n.id, n.findings, n.plan ?? '');
  }

  private openNote(id: string, findings: string, plan: string): void {
    this.editing.set(id);
    this.findings = findings;
    this.plan = plan;
    this.error.set('');
    this.errs.set({});
    this.noteOpen.set(true);
  }

  protected async saveNote(a: Admission): Promise<void> {
    const editing = this.editing();
    const ok = await this.run(async () => {
      if (editing) {
        const saved = await this.api.editNote(a.id, editing, this.findings.trim(), this.plan.trim() || null);
        this.notes.set(this.notes().map((n) => (n.id === saved.id ? saved : n)));
      } else {
        const added = await this.api.addNote(a.id, this.findings.trim(), this.plan.trim() || null, null);
        this.notes.set([added, ...this.notes()]);
      }
    });
    if (ok) {
      this.noteOpen.set(false);
    }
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

  private blankOrder(): NewOrder {
    return { kind: 'Medicine', text: '', dose: null, route: 'Oral', times: '', asNeeded: false, note: null, startAt: null, endAt: null };
  }
}
