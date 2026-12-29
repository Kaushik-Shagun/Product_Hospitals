import { ChangeDetectionStrategy, Component, inject, input, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { messageOf } from '@kaushik-shagun/hms-core';
import { Popup } from '../../../../Shared/popup';
import { problem } from '../../../../Shared/problem';
import { DISCHARGE_TYPES, DischargeApi, DischargeMedicine, DiagnosisHit, Signature, Summary, SummaryFields } from './discharge-api';
import { fieldErrors, localInput, RoundApi, WardOrder, whenText } from './round-api';

@Component({
  selector: 'hms-discharge-summary',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, Popup],
  template: `
    <section class="card">
      <div class="bar">
        <h2>Discharge summary</h2>
        @if (s(); as s) {
          <span class="tag" [class.ok]="s.status === 'Signed'">{{ s.status === 'Signed' ? 'Signed, version ' + s.version : 'Draft' }}</span>
        }
      </div>
      @if (error() && !editing() && !amending() && !signing()) { <p class="alert error" role="alert">{{ error() }}</p> }

      @if (editing()) {
        <hms-popup size="full" mark="✎" heading="Discharge summary" [about]="s()?.canSign ? 'Save a draft, or save and sign it.' : s() ? 'The treating doctor signs the summary.' : 'Save a draft first. The treating doctor then signs it.'" action="Save draft"
                   [changed]="touched" [error]="error()" [busy]="busy()" (done)="save(false)" (closed)="shut()">
          @if (s()?.canSign) { <button extra type="button" class="btn secondary" [disabled]="busy()" (click)="save(true)">Save and sign</button> }
          @if (s()?.amendReason) { <p class="alert warn">Amending: {{ s()!.amendReason }}</p> }
          <div class="form" (keydown.enter)="hold($event)">
            <label class="field full">The patient leaves
              <select name="type" [(ngModel)]="f.type">
                @for (t of types; track t.value) { <option [value]="t.value">{{ t.label }}</option> }
              </select>
            </label>
            <label class="field">Final diagnosis
              <input name="dx" [(ngModel)]="f.finalDiagnosis" maxlength="300" (input)="search()" list="dx-hits" autocomplete="off" />
              <datalist id="dx-hits">
                @for (h of hits(); track h.name) { <option [value]="h.name">{{ h.icd10 ?? '' }}</option> }
              </datalist>
              @if (errs()['finalDiagnosis']) { <small class="field-error">{{ errs()['finalDiagnosis'] }}</small> }
            </label>
            <label class="field">ICD-10
              <input name="icd" [(ngModel)]="f.finalIcd10" maxlength="10" placeholder="e.g. J18.9" autocomplete="off" />
              @if (errs()['finalIcd10']) { <small class="field-error">{{ errs()['finalIcd10'] }}</small> }
            </label>
            <label class="field full">Other diagnoses
              <input name="other" [(ngModel)]="f.otherDiagnoses" maxlength="1000" autocomplete="off" />
            </label>
            <label class="field full">Course in hospital
              <textarea name="course" [(ngModel)]="f.course" rows="5" maxlength="4000"></textarea>
              @if (errs()['course']) { <small class="field-error">{{ errs()['course'] }}</small> }
            </label>
            <label class="field full">Procedures
              <textarea name="proc" [(ngModel)]="f.procedures" rows="2" maxlength="2000"></textarea>
            </label>
            @if (f.type === 'Death') {
              <label class="field">Time of death
                <input type="datetime-local" name="died" [(ngModel)]="diedAt" />
                @if (errs()['diedAt']) { <small class="field-error">{{ errs()['diedAt'] }}</small> }
              </label>
              <label class="field">Cause of death
                <input name="cause" [(ngModel)]="f.causeOfDeath" maxlength="500" autocomplete="off" />
                @if (errs()['causeOfDeath']) { <small class="field-error">{{ errs()['causeOfDeath'] }}</small> }
              </label>
            } @else {
              <label class="field full">Condition at discharge
                <input name="cond" [(ngModel)]="f.condition" maxlength="500" placeholder="e.g. Stable, afebrile, walking unaided" autocomplete="off" />
                @if (errs()['condition']) { <small class="field-error">{{ errs()['condition'] }}</small> }
              </label>
            }
            @if (f.type === 'Referred') {
              <label class="field full">Referred to
                <input name="ref" [(ngModel)]="f.referredTo" maxlength="300" placeholder="Hospital and reason" autocomplete="off" />
                @if (errs()['referredTo']) { <small class="field-error">{{ errs()['referredTo'] }}</small> }
              </label>
            }
            @if (f.type !== 'Death') {
              <div class="full">
                <div class="bar">
                  <h3>Medicines on discharge</h3>
                  <span class="act">
                    @if (wardMedicines().length) { <button type="button" class="btn ghost" (click)="fromWard()">Copy the ward medicines</button> }
                    <button type="button" class="btn secondary" (click)="addMedicine()">Add a medicine</button>
                  </span>
                </div>
                @for (m of f.medicines; track m) {
                  <div class="med">
                    <input [name]="'mn' + $index" [(ngModel)]="m.name" maxlength="200" placeholder="Medicine" aria-label="Medicine" class="grow" />
                    <input [name]="'md' + $index" [(ngModel)]="m.dose" maxlength="100" placeholder="Dose" aria-label="Dose" />
                    <input [name]="'mf' + $index" [(ngModel)]="m.frequency" maxlength="100" placeholder="How often" aria-label="How often" />
                    <input [name]="'my' + $index" type="number" min="1" max="365" [(ngModel)]="m.days" placeholder="Days" aria-label="Days" class="days" />
                    <input [name]="'mo' + $index" [(ngModel)]="m.note" maxlength="200" placeholder="Note" aria-label="Note" />
                    <button type="button" class="link" (click)="dropMedicine($index)">Remove</button>
                  </div>
                } @empty {
                  <p class="muted">No medicines added.</p>
                }
              </div>
              <label class="field full">Advice
                <textarea name="advice" [(ngModel)]="f.advice" rows="2" maxlength="2000"></textarea>
              </label>
              <label class="field">Follow-up on
                <input type="date" name="fu" [(ngModel)]="f.followUpOn" />
                @if (errs()['followUpOn']) { <small class="field-error">{{ errs()['followUpOn'] }}</small> }
              </label>
              <label class="field">Follow-up note
                <input name="fun" [(ngModel)]="f.followUpNote" maxlength="300" placeholder="e.g. OPD with chest X-ray" autocomplete="off" />
              </label>
            }
          </div>
          @for (e of otherErrors(); track e) { <small class="field-error">{{ e }}</small> }
        </hms-popup>
      }
      @if (amending(); as s) {
        <hms-popup mark="✎" heading="Amend the signed summary" about="You change it, then sign it again." action="Continue"
                   [error]="error()" [busy]="busy()" [blocked]="!reason.trim()" (done)="amend(s)" (closed)="shut()">
          <label class="field">Why is it changed?
            <input name="amendWhy" [(ngModel)]="reason" maxlength="300" placeholder="e.g. follow-up date was wrong" autocomplete="off" />
            @if (errs()['reason']) { <small class="field-error">{{ errs()['reason'] }}</small> }
          </label>
        </hms-popup>
      }
      @if (signing()) {
        <hms-popup mark="✎" heading="My signature line" about="It prints under your name on summaries you sign." action="Save"
                   [error]="error()" [busy]="busy()" (done)="saveSignature()" (closed)="shut()">
          <label class="field">Qualification
            <input name="q" [(ngModel)]="qualification" maxlength="200" placeholder="e.g. MBBS, MD (Medicine)" />
          </label>
          <label class="field">Registration number
            <input name="r" [(ngModel)]="registration" maxlength="100" />
          </label>
        </hms-popup>
      }

      @if (s(); as s) {
        <dl class="facts">
          <div><dt>Leaves</dt><dd>{{ typeLabel(s) }}</dd></div>
          <div><dt>Final diagnosis</dt><dd>{{ s.finalDiagnosis ?? '—' }}@if (s.finalIcd10) { ({{ s.finalIcd10 }})}</dd></div>
          <div><dt>Written by</dt><dd>{{ s.writtenByName }}, {{ when(s.writtenAt) }}</dd></div>
          @if (s.signedAt) { <div><dt>Signed by</dt><dd>{{ s.signedByName }}, {{ when(s.signedAt) }}</dd></div> }
        </dl>
        @if (s.status === 'Signed' && !s.inRecord && s.filingNote) { <p class="alert warn">Not in the medical record: {{ s.filingNote }}</p> }
        <div class="act">
          @if (s.status === 'Signed') {
            <button type="button" class="btn secondary" (click)="pdf()">Open PDF</button>
            @if (s.canSign) { <button type="button" class="btn ghost" (click)="askAmend(s)">Amend</button> }
          } @else if (isDoctor) {
            <button type="button" class="btn" (click)="edit()">Continue the summary</button>
          }
        </div>
      } @else if (loaded()) {
        @if (isDoctor && admitted()) {
          <p class="muted">Write the summary before the patient goes home. The treating doctor signs it; the desk then discharges the patient.</p>
          <button type="button" class="btn" (click)="edit()">Start the discharge summary</button>
        } @else {
          <p class="muted">No discharge summary yet.</p>
        }
      }

      @if (isDoctor) {
        <div class="sig">
          <button type="button" class="link" [disabled]="busy()" (click)="openSignature()">My signature line</button>
          @if (sigSaved()) { <small class="muted" role="status">Saved. It prints under your name on summaries you sign.</small> }
        </div>
      }
    </section>
  `,
  styles: `
    .card { margin-bottom: 1rem; }
    h2 { font-size: 1.05rem; margin: 0; }
    h3 { font-size: .95rem; margin: .4rem 0 0; }
    .bar { display: flex; justify-content: space-between; align-items: center; gap: .5rem; flex-wrap: wrap; margin-bottom: .5rem; }
    .tag.ok { background: #dcfce7; color: #166534; }
    .med { display: flex; gap: .5rem; flex-wrap: wrap; align-items: center; padding: .6rem 0; border-top: 1px solid var(--hms-border); }
    @media (min-width: 900px) { .med { flex-wrap: nowrap; } .med input { min-width: 0; } }
    .med input { flex: 1 1 7rem; width: auto; }
    .med .grow { flex: 3 1 12rem; }
    .med .days { flex: 0 1 5rem; }
    .act { display: flex; justify-content: flex-end; gap: .5rem; flex-wrap: wrap; }
    .link { background: none; border: 0; color: var(--hms-primary, #2563eb); cursor: pointer; min-height: 44px; padding: 0; font: inherit; }
    dl.facts { display: grid; grid-template-columns: repeat(auto-fit, minmax(14rem, 1fr)); gap: .5rem 2rem; margin: 0 0 .75rem; }
    dt { font-size: .8rem; color: var(--hms-muted, #6b7280); }
    dd { margin: 0; }
    .sig { margin-top: .75rem; }
  `,
})
export class DischargeSummaryPanel implements OnInit {
  private readonly api = inject(DischargeApi);
  private readonly round = inject(RoundApi);

  readonly admissionId = input.required<string>();
  readonly admitted = input(true);
  readonly orders = input<WardOrder[]>([]);

  protected readonly isDoctor = this.round.isDoctor();
  protected readonly types = DISCHARGE_TYPES;
  protected readonly s = signal<Summary | null>(null);
  protected readonly loaded = signal(false);
  protected readonly editing = signal(false);
  protected readonly hits = signal<DiagnosisHit[]>([]);
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly errs = signal<Record<string, string>>({});
  protected readonly sigSaved = signal(false);
  protected readonly amending = signal<Summary | null>(null);
  protected readonly signing = signal(false);
  protected touched = false;
  protected reason = '';
  protected f: SummaryFields = this.blank();
  protected diedAt = '';
  protected qualification = '';
  protected registration = '';
  private searchTimer: ReturnType<typeof setTimeout> | undefined;

  protected wardMedicines(): WardOrder[] {
    return this.orders().filter((o) => o.kind === 'Medicine' && o.status === 'Active');
  }

  async ngOnInit(): Promise<void> {
    try {
      this.s.set(await this.api.summary(this.admissionId()));
    } catch (e) {
      this.error.set(messageOf(e));
    } finally {
      this.loaded.set(true);
    }
  }

  protected when(iso: string): string {
    return whenText(iso);
  }

  protected typeLabel(s: Summary): string {
    return DISCHARGE_TYPES.find((t) => t.value === s.type)?.label ?? s.type;
  }

  protected otherErrors(): string[] {
    const shown = ['finalDiagnosis', 'finalIcd10', 'course', 'condition', 'diedAt', 'causeOfDeath', 'referredTo', 'followUpOn'];
    return Object.entries(this.errs()).filter(([k]) => !shown.includes(k)).map(([, v]) => v);
  }

  protected edit(): void {
    const s = this.s();
    this.f = s
      ? {
          type: s.type, finalDiagnosis: s.finalDiagnosis, finalIcd10: s.finalIcd10, otherDiagnoses: s.otherDiagnoses, course: s.course,
          procedures: s.procedures, condition: s.condition, medicines: s.medicines.map((m) => ({ ...m })), advice: s.advice,
          followUpOn: s.followUpOn, followUpNote: s.followUpNote, referredTo: s.referredTo, diedAt: s.diedAt, causeOfDeath: s.causeOfDeath,
        }
      : this.blank();
    this.diedAt = this.f.diedAt ? localInput(this.f.diedAt) : '';
    this.touched = false;
    this.errs.set({});
    this.error.set('');
    this.editing.set(true);
  }

  protected shut(): void {
    this.error.set('');
    this.editing.set(false);
    this.amending.set(null);
    this.signing.set(false);
  }

  protected hold(e: Event): void {
    if (e.target instanceof HTMLInputElement) {
      e.preventDefault();
    }
  }

  protected search(): void {
    clearTimeout(this.searchTimer);
    const q = (this.f.finalDiagnosis ?? '').trim();
    if (!this.api.searchesDiagnoses() || q.length < 2) {
      return;
    }
    const hit = this.hits().find((h) => h.name === q);
    if (hit) {
      this.f.finalIcd10 = hit.icd10;
      return;
    }
    this.searchTimer = setTimeout(async () => {
      try {
        this.hits.set(await this.api.diagnoses(q));
      } catch {
        this.hits.set([]);
      }
    }, 250);
  }

  protected addMedicine(): void {
    this.touched = true;
    this.f.medicines = [...this.f.medicines, { name: '', dose: null, frequency: null, days: null, note: null }];
  }

  protected dropMedicine(i: number): void {
    this.touched = true;
    this.f.medicines = this.f.medicines.filter((_, j) => j !== i);
  }

  protected fromWard(): void {
    this.touched = true;
    const have = new Set(this.f.medicines.map((m) => m.name.toLowerCase()));
    const added: DischargeMedicine[] = this.wardMedicines()
      .filter((o) => !have.has(o.text.toLowerCase()))
      .map((o) => ({ name: o.text, dose: o.dose, frequency: o.asNeeded ? 'When needed' : o.times.length ? `${o.times.length} times a day` : null, days: null, note: null }));
    this.f.medicines = [...this.f.medicines, ...added];
  }

  protected async save(andSign: boolean): Promise<void> {
    this.busy.set(true);
    this.error.set('');
    this.errs.set({});
    try {
      const fields: SummaryFields = {
        ...this.f,
        medicines: this.f.type === 'Death' ? [] : this.f.medicines.filter((m) => m.name.trim()),
        diedAt: this.f.type === 'Death' && this.diedAt ? new Date(this.diedAt).toISOString() : null,
        followUpOn: this.f.followUpOn || null,
      };
      let s = await this.api.save(this.admissionId(), fields, this.s()?.rowVersion ?? null);
      this.s.set(s);
      if (andSign) {
        s = await this.api.sign(this.admissionId(), s.rowVersion);
        this.s.set(s);
      }
      this.editing.set(false);
    } catch (e) {
      const fields = fieldErrors(e);
      if (fields) {
        this.errs.set(fields);
        this.error.set(problem(fields));
      } else {
        this.error.set(messageOf(e));
      }
      try {
        this.s.set(await this.api.summary(this.admissionId()));
      } catch {
        return;
      }
    } finally {
      this.busy.set(false);
    }
  }

  protected askAmend(s: Summary): void {
    this.reason = '';
    this.error.set('');
    this.errs.set({});
    this.amending.set(s);
  }

  protected async amend(s: Summary): Promise<void> {
    this.busy.set(true);
    this.error.set('');
    this.errs.set({});
    try {
      this.s.set(await this.api.amend(this.admissionId(), this.reason.trim(), s.rowVersion));
      this.amending.set(null);
      this.edit();
    } catch (e) {
      const fields = fieldErrors(e);
      if (fields) {
        this.errs.set(fields);
      }
      this.error.set(fields ? problem(fields) : messageOf(e));
    } finally {
      this.busy.set(false);
    }
  }

  protected async pdf(): Promise<void> {
    try {
      await this.api.openPdf(this.admissionId());
    } catch (e) {
      this.error.set(messageOf(e));
    }
  }

  protected async openSignature(): Promise<void> {
    this.error.set('');
    this.sigSaved.set(false);
    this.busy.set(true);
    try {
      const sig: Signature = await this.api.signature();
      this.qualification = sig.qualification ?? '';
      this.registration = sig.registration ?? '';
      this.signing.set(true);
    } catch (e) {
      this.error.set(messageOf(e));
    } finally {
      this.busy.set(false);
    }
  }

  protected async saveSignature(): Promise<void> {
    this.busy.set(true);
    this.error.set('');
    try {
      await this.api.saveSignature(this.qualification.trim() || null, this.registration.trim() || null);
      this.signing.set(false);
      this.sigSaved.set(true);
    } catch (e) {
      const fields = fieldErrors(e);
      this.error.set(fields ? problem(fields) : messageOf(e));
    } finally {
      this.busy.set(false);
    }
  }

  private blank(): SummaryFields {
    return {
      type: 'Normal', finalDiagnosis: null, finalIcd10: null, otherDiagnoses: null, course: null, procedures: null, condition: null,
      medicines: [], advice: null, followUpOn: null, followUpNote: null, referredTo: null, diedAt: null, causeOfDeath: null,
    };
  }
}
