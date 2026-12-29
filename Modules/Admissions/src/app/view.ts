import { ChangeDetectionStrategy, Component, computed, inject, input, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { inr, messageOf } from '@kaushik-shagun/hms-core';
import { Popup } from '../../../../Shared/popup';
import { Admission, AdmissionApi, Details, DISCHARGE_LABELS, Doctor, fieldErrors, FreeWard, localInput, SOURCES, STATUS_LABELS, SummaryState, whenText } from './admission-api';
import { AdmissionAccount } from './account';
import { AccountApi } from './account-api';
import { BedPicker } from './bed-picker';

type Panel = 'edit' | 'transfer' | 'cancel' | 'discharge' | null;

@Component({
  selector: 'hms-admission-view',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, RouterLink, BedPicker, AdmissionAccount, Popup],
  template: `
    <div class="page-head">
      <h1>{{ a()?.patientName ?? 'Admission' }}</h1>
      <a routerLink="/" class="muted">← In-patients</a>
    </div>
    @if (error() && !panel()) { <p class="alert error" role="alert">{{ error() }}</p> }

    @if (a(); as a) {
      <section class="card head">
        <div>
          <div class="num">{{ a.number }} <span class="tag" [class.off]="a.status !== 'Admitted'">{{ status(a) }}</span></div>
          <div class="muted">{{ a.patientUhid }} · {{ a.patientGender }}@if (a.patientAge !== null) {, {{ a.patientAge }} y}@if (a.patientPhone) { · {{ a.patientPhone }}}</div>
        </div>
        <dl>
          <div><dt>Bed</dt><dd>{{ a.bedCode }} · {{ a.wardName }}</dd></div>
          <div><dt>Admitted</dt><dd>{{ when(a.admittedAt) }}</dd></div>
          @if (a.status === 'Admitted') { <div><dt>Bed days so far</dt><dd>{{ a.days }}</dd></div> }
          <div><dt>Treating doctor</dt><dd>{{ a.treatingDoctorName }}</dd></div>
          <div><dt>Admitted by</dt><dd>{{ a.admittingDoctorName }}</dd></div>
        </dl>
        @if (a.status === 'Admitted') {
          <div class="act">
            @if (canEdit) { <button type="button" class="btn secondary" (click)="open('edit')">Change details</button> }
            @if (canAdmit) { <button type="button" class="btn" (click)="open('discharge')">Discharge</button> }
            @if (canAdmit && !a.finalBillNumber) { <button type="button" class="btn secondary" (click)="open('transfer')">Move to another bed</button> }
            @if (canCancel) { <button type="button" class="btn ghost" (click)="open('cancel')">Cancel admission</button> }
          </div>
        }
      </section>

      @if (a.status === 'Discharged') {
        <section class="card left">
          <div>
            <strong>{{ dischargeLabel(a) }}</strong> on {{ when(a.dischargedAt!) }} · by {{ a.dischargedByName }}
            @if (a.finalBillNumber) { · Final bill {{ a.finalBillNumber }} }
            @if (a.unbilledReason) { <br /><span class="muted">Discharged before the final bill: {{ a.unbilledReason }}</span> }
          </div>
          <button type="button" class="btn secondary" (click)="openSummary(a)">Discharge summary</button>
        </section>
      }

      @if (panel() === 'discharge') {
        <hms-popup mark="✓" [heading]="'Discharge ' + a.patientName" [about]="'Bed ' + a.bedCode + ' goes for cleaning.'" [action]="ready(a) ? 'Discharge' : ''" [back]="ready(a) ? 'Cancel' : 'Close'"
                   [error]="error()" [busy]="busy()" (done)="discharge(a)" (closed)="shut()">
          <ul class="checks">
            <li [class.done]="summary()?.status === 'Signed'">
              @if (summary(); as s) {
                @if (s.status === 'Signed') { Summary signed by {{ s.signedByName }} ({{ typeOf(s) }}).
                  <button type="button" class="link" (click)="openSummary(a)">Open</button> }
                @else { The summary is a draft. {{ a.treatingDoctorName }} signs it in the ward round. }
              } @else { No discharge summary yet. {{ a.treatingDoctorName }} writes and signs it in the ward round. }
            </li>
            <li [class.done]="!!a.finalBillNumber">
              @if (a.finalBillNumber) { Final bill {{ a.finalBillNumber }} is made. }
              @else { The final bill is not made yet. Billing makes it from the account on this page. }
            </li>
          </ul>
          @if (ready(a)) {
            <label class="field">Left at
              <input type="datetime-local" name="leftAt" [(ngModel)]="leftAt" />
              @if (errs()['at']) { <small class="field-error">{{ errs()['at'] }}</small> }
            </label>
            @if (!a.finalBillNumber) {
              <label class="field">Discharge without the final bill, because
                <input name="unbilled" [(ngModel)]="unbilled" maxlength="300" placeholder="e.g. insurance settles later" />
                @if (errs()['withoutBillReason']) { <small class="field-error">{{ errs()['withoutBillReason'] }}</small> }
              </label>
            }
          }
        </hms-popup>
      }

      @if (a.status === 'Cancelled') {
        <p class="alert warn">Cancelled {{ when(a.cancelledAt!) }} by {{ a.cancelledByName }}: {{ a.cancelReason }}</p>
      }

      @if (panel() === 'transfer') {
        <hms-popup size="wide" mark="→" [heading]="'Move ' + a.patientName" [about]="'Now in ' + a.bedCode + ', ' + a.wardName + '. That bed goes for cleaning after the move.'" [action]="moveButton()"
                   [changed]="!!bedId()" [error]="error()" [busy]="busy()" [blocked]="!bedId()" (done)="transfer(a)" (closed)="shut()">
          <hms-bed-picker [wards]="wards()" [gender]="a.patientGender" [except]="a.bedId" [(value)]="bedId" />
          @if (errs()['bedId']) { <small class="field-error">{{ errs()['bedId'] }}</small> }
          <div class="form">
            <label class="field">Reason
              <input name="why" [(ngModel)]="moveReason" maxlength="200" placeholder="e.g. needs ICU care" />
              @if (errs()['reason']) { <small class="field-error">{{ errs()['reason'] }}</small> }
            </label>
            <label class="field">Moved at
              <input type="datetime-local" name="at" [(ngModel)]="moveAt" />
              @if (errs()['at']) { <small class="field-error">{{ errs()['at'] }}</small> }
            </label>
          </div>
        </hms-popup>
      }

      @if (panel() === 'cancel') {
        <hms-popup mark="!" heading="Cancel this admission" [about]="a.patientName + ' · ' + a.number" action="Cancel admission" back="Keep it" [danger]="true"
                   [error]="error()" [busy]="busy()" (done)="cancel(a)" (closed)="shut()">
          <p>Only for an admission entered by mistake. The bed is set free. A patient who leaves is discharged instead.</p>
          <label class="field">Reason
            <input name="cancelWhy" [(ngModel)]="cancelReason" maxlength="200" placeholder="e.g. entered for the wrong patient" />
            @if (errs()['reason']) { <small class="field-error">{{ errs()['reason'] }}</small> }
          </label>
        </hms-popup>
      }

      @if (panel() === 'edit') {
        <hms-popup size="wide" mark="✎" heading="Admission details" [about]="a.patientName + ' · ' + a.number" action="Save details"
                   [error]="error()" [busy]="busy()" (done)="saveDetails(a)" (closed)="shut()">
          <div class="form">
            <label class="field">Comes
              <select name="source" [(ngModel)]="d.source">
                @for (s of sources; track s.value) { <option [ngValue]="s.value">{{ s.label }}</option> }
              </select>
            </label>
            <label class="field">Note
              <input name="sourceNote" [(ngModel)]="d.sourceNote" maxlength="200" />
              @if (errs()['sourceNote']) { <small class="field-error">{{ errs()['sourceNote'] }}</small> }
            </label>
            <label class="field full">Treating doctor
              <select name="treating" [(ngModel)]="d.treatingDoctorId">
                @for (doc of doctors(); track doc.id) { <option [value]="doc.id">{{ doc.name }}</option> }
              </select>
              @if (errs()['treatingDoctorId']) { <small class="field-error">{{ errs()['treatingDoctorId'] }}</small> }
            </label>
            <label class="field full">Reason for admission
              <textarea name="reason" [(ngModel)]="d.reason" maxlength="500" rows="2"></textarea>
              @if (errs()['reason']) { <small class="field-error">{{ errs()['reason'] }}</small> }
            </label>
            <label class="field full">Provisional diagnosis
              <input name="dx" [(ngModel)]="d.provisionalDiagnosis" maxlength="500" />
              @if (errs()['provisionalDiagnosis']) { <small class="field-error">{{ errs()['provisionalDiagnosis'] }}</small> }
            </label>
            <label class="field full">Next of kin
              <input name="kinName" [(ngModel)]="d.kinName" maxlength="100" />
              @if (errs()['kinName']) { <small class="field-error">{{ errs()['kinName'] }}</small> }
            </label>
            <label class="field">Relation
              <input name="kinRelation" [(ngModel)]="d.kinRelation" maxlength="40" />
              @if (errs()['kinRelation']) { <small class="field-error">{{ errs()['kinRelation'] }}</small> }
            </label>
            <label class="field">Phone
              <input name="kinPhone" [(ngModel)]="d.kinPhone" maxlength="20" inputmode="tel" />
              @if (errs()['kinPhone']) { <small class="field-error">{{ errs()['kinPhone'] }}</small> }
            </label>
            <label class="tick full"><input type="checkbox" name="consent" [(ngModel)]="d.consentSigned" /> The admission consent form is signed</label>
            @if (d.consentSigned) {
              <label class="field full">Signed by
                <input name="consentBy" [(ngModel)]="d.consentSignedBy" maxlength="100" />
                @if (errs()['consentSignedBy']) { <small class="field-error">{{ errs()['consentSignedBy'] }}</small> }
              </label>
            }
          </div>
        </hms-popup>
      }

      <section class="card">
        <h2>Admission</h2>
        <dl class="facts">
          <div><dt>Comes</dt><dd>{{ sourceLabel(a) }}@if (a.sourceNote) { · {{ a.sourceNote }}}</dd></div>
          <div><dt>Reason</dt><dd>{{ a.reason }}</dd></div>
          <div><dt>Provisional diagnosis</dt><dd>{{ a.provisionalDiagnosis ?? '—' }}</dd></div>
          <div><dt>Next of kin</dt><dd>@if (a.kinName) { {{ a.kinName }}@if (a.kinRelation) { ({{ a.kinRelation }})}@if (a.kinPhone) { · {{ a.kinPhone }}} } @else { — }</dd></div>
          <div><dt>Consent</dt><dd>{{ a.consentSigned ? 'Signed by ' + a.consentSignedBy : 'Not signed yet' }}</dd></div>
          <div><dt>Entered by</dt><dd>{{ a.createdByName }}</dd></div>
        </dl>
      </section>

      @if (showAccount && a.status !== 'Cancelled') {
        <hms-admission-account [admissionId]="a.id" (billed)="reload()" />
      }

      <section class="card">
        <h2>Beds</h2>
        <table class="list">
          <thead><tr><th>Bed</th><th>Type</th><th class="money">Per day</th><th>From</th><th>Until</th><th>Reason</th></tr></thead>
          <tbody>
            @for (s of a.stays; track s.id) {
              <tr>
                <td>{{ s.bedCode }}<br /><small class="muted">{{ s.wardName }}</small></td>
                <td>{{ s.bedType }}</td>
                <td class="money">{{ money(s.dailyCharge) }}</td>
                <td>{{ when(s.from) }}</td>
                <td>{{ s.until ? when(s.until) : 'now' }}</td>
                <td>{{ s.reason ?? '' }}<br /><small class="muted">{{ s.byName }}</small></td>
              </tr>
            }
          </tbody>
        </table>
      </section>
    } @else if (!error()) {
      <p class="muted">Loading…</p>
    }
  `,
  styles: `
    .card { margin-bottom: 1rem; }
    h2 { font-size: 1.05rem; margin: 0 0 .5rem; }
    .head { display: grid; gap: .75rem; }
    .num { font-weight: 600; font-size: 1.05rem; }
    .tag.off { background: #f3f4f6; color: #4b5563; }
    dl { display: flex; flex-wrap: wrap; gap: .5rem 2rem; margin: 0; }
    dl.facts { display: grid; grid-template-columns: repeat(auto-fit, minmax(16rem, 1fr)); }
    dt { font-size: .8rem; color: var(--hms-muted, #6b7280); }
    dd { margin: 0; }
    .act { display: flex; justify-content: flex-end; gap: .5rem; flex-wrap: wrap; }
    .money { text-align: right; }
    .left { display: flex; justify-content: space-between; align-items: center; gap: 1rem; flex-wrap: wrap; }
    .checks { margin: 0; padding-left: 1.2rem; display: grid; gap: .3rem; }
    .checks li { color: #92400e; }
    .checks li.done { color: #166534; }
    .link { background: none; border: 0; color: var(--hms-primary, #2563eb); cursor: pointer; padding: 0; }
  `,
})
export class AdmissionView implements OnInit {
  private readonly api = inject(AdmissionApi);

  readonly id = input.required<string>();

  protected readonly sources = SOURCES;
  protected readonly canEdit = this.api.canEdit();
  protected readonly canAdmit = this.api.canAdmit();
  protected readonly canCancel = this.api.canCancel();
  protected readonly isManager = this.api.isManager();
  protected readonly summary = signal<SummaryState | null>(null);
  protected leftAt = '';
  protected unbilled = '';
  protected readonly showAccount = inject(AccountApi).canRead();
  protected readonly a = signal<Admission | null>(null);
  protected readonly panel = signal<Panel>(null);
  protected readonly doctors = signal<Doctor[]>([]);
  protected readonly wards = signal<FreeWard[]>([]);
  protected readonly bedId = signal('');
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly errs = signal<Record<string, string>>({});
  protected readonly moveButton = computed(() => {
    const bed = this.wards().flatMap((w) => w.beds).find((b) => b.id === this.bedId());
    return bed ? `Move to ${bed.code}` : 'Move';
  });
  protected d: Details = this.blank();
  protected moveReason = '';
  protected moveAt = '';
  protected cancelReason = '';

  ngOnInit(): Promise<void> {
    return this.reload();
  }

  protected async reload(): Promise<void> {
    try {
      this.a.set(await this.api.get(this.id()));
    } catch (e) {
      this.error.set(messageOf(e));
    }
  }

  protected ready(a: Admission): boolean {
    return this.summary()?.status === 'Signed' && (!!a.finalBillNumber || this.isManager);
  }

  protected shut(): void {
    this.error.set('');
    this.panel.set(null);
  }

  protected when(iso: string): string {
    return whenText(iso);
  }

  protected money(n: number): string {
    return inr(n);
  }

  protected status(a: Admission): string {
    return STATUS_LABELS[a.status];
  }

  protected sourceLabel(a: Admission): string {
    return SOURCES.find((s) => s.value === a.source)?.label ?? a.source;
  }

  protected async open(panel: Exclude<Panel, null>): Promise<void> {
    this.errs.set({});
    this.error.set('');
    try {
      const a = await this.api.get(this.id());
      this.a.set(a);
      if (a.status !== 'Admitted') {
        return;
      }
      if (panel === 'transfer' && a.finalBillNumber) {
        this.error.set(`Final bill ${a.finalBillNumber} is made, so the bed cannot be changed.`);
        return;
      }
      if (panel === 'edit') {
        this.d = {
          source: a.source, sourceNote: a.sourceNote, treatingDoctorId: a.treatingDoctorId, reason: a.reason,
          provisionalDiagnosis: a.provisionalDiagnosis, kinName: a.kinName, kinRelation: a.kinRelation, kinPhone: a.kinPhone,
          consentSigned: a.consentSigned, consentSignedBy: a.consentSignedBy,
        };
        const doctors = await this.api.doctors();
        this.doctors.set(doctors.some((x) => x.id === a.treatingDoctorId) ? doctors : [{ id: a.treatingDoctorId, name: a.treatingDoctorName }, ...doctors]);
      } else if (panel === 'discharge') {
        this.summary.set(await this.api.summary(a.id));
        this.leftAt = localInput(null);
        this.unbilled = '';
      } else if (panel === 'transfer') {
        this.bedId.set('');
        this.moveReason = '';
        this.moveAt = localInput(null);
        this.wards.set(await this.api.freeBeds());
      } else {
        this.cancelReason = '';
      }
      this.panel.set(panel);
    } catch (e) {
      this.error.set(messageOf(e));
    }
  }

  protected saveDetails(a: Admission): Promise<void> {
    return this.run(() => this.api.update(a.id, this.d));
  }

  protected transfer(a: Admission): Promise<void> {
    return this.run(() => this.api.transfer(a.id, this.bedId(), this.moveAt ? new Date(this.moveAt).toISOString() : null, this.moveReason.trim() || null));
  }

  protected dischargeLabel(a: Admission): string {
    return a.dischargeType ? DISCHARGE_LABELS[a.dischargeType] : 'Discharged';
  }

  protected typeOf(s: SummaryState): string {
    return DISCHARGE_LABELS[s.type];
  }

  protected async openSummary(a: Admission): Promise<void> {
    try {
      await this.api.openSummary(a.id);
    } catch (e) {
      this.error.set(messageOf(e));
    }
  }

  protected discharge(a: Admission): Promise<void> {
    return this.run(async () => {
      await this.api.discharge(a.id, this.leftAt ? new Date(this.leftAt).toISOString() : null, this.unbilled.trim() || null);
      return this.api.get(a.id);
    });
  }

  protected cancel(a: Admission): Promise<void> {
    return this.run(() => this.api.cancel(a.id, this.cancelReason.trim()));
  }

  private async run(work: () => Promise<Admission>): Promise<void> {
    this.busy.set(true);
    this.error.set('');
    this.errs.set({});
    try {
      this.a.set(await work());
      this.panel.set(null);
    } catch (e) {
      const fields = fieldErrors(e);
      if (fields) {
        this.errs.set(fields);
        this.error.set('Please check the marked fields.');
      } else {
        this.error.set(messageOf(e));
      }
    } finally {
      this.busy.set(false);
    }
  }

  private blank(): Details {
    return {
      source: 'Direct', sourceNote: null, treatingDoctorId: '', reason: '', provisionalDiagnosis: null, kinName: null, kinRelation: null,
      kinPhone: null, consentSigned: false, consentSignedBy: null,
    };
  }
}
