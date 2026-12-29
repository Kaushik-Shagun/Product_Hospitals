import { ChangeDetectionStrategy, Component, computed, inject, input, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { appLink, messageOf } from '@kaushik-shagun/hms-core';
import { Popup } from '../../../../Shared/popup';
import { AdmissionApi, Details, Doctor, fieldErrors, fitsWard, FreeWard, localInput, PatientHit, SOURCES } from './admission-api';
import { BedPicker } from './bed-picker';

@Component({
  selector: 'hms-admit',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, BedPicker, Popup],
  template: `
    <hms-popup size="wide" mark="+" heading="Admit a patient" about="Choose the patient and the bed, then fill in the admission." [action]="button()"
               [changed]="touched" [busy]="busy()" [blocked]="!patient() || !chosen()" [error]="error()" (done)="save()" (closed)="close()">
      <section>
        <h3>1. Patient</h3>
        @if (patient(); as p) {
          <div class="chosen">
            <div><strong>{{ p.name }}</strong> <span class="muted">{{ p.uhid }} · {{ p.gender }}@if (p.age !== null) {, {{ p.age }} y}@if (p.phone) { · {{ p.phone }}}</span></div>
            <button type="button" class="link" (click)="choose(null)">Change</button>
          </div>
        } @else if (!canFindPatients) {
          <p class="alert error">You need the Patients module to find patients. Ask your administrator.</p>
        } @else {
          <div class="find">
            <input name="pq" [(ngModel)]="pq" placeholder="Name, phone or UHID" autocomplete="off" aria-label="Find a patient" (keydown.enter)="enter($event)" />
            <button type="button" class="btn secondary" (click)="findPatients()">Find</button>
            <a [href]="registerUrl" target="_blank" rel="noopener">Register a new patient</a>
          </div>
          @for (h of patients(); track h.id) {
            <button type="button" class="hit" (click)="choose(h)"><strong>{{ h.name }}</strong>
              <span class="muted">{{ h.uhid }} · {{ h.gender }}@if (h.age !== null) {, {{ h.age }} y}@if (h.phone) { · {{ h.phone }}}</span></button>
          } @empty {
            @if (searched()) { <p class="muted">No patient found. Register them, then find them again.</p> }
          }
        }
        @if (errs()['patientId']) { <small class="field-error">{{ errs()['patientId'] }}</small> }
      </section>

      <section>
        <h3>2. Bed</h3>
        <hms-bed-picker [wards]="wards()" [gender]="patient()?.gender ?? null" [value]="bedId()" (valueChange)="pick($event)" />
        @if (errs()['bedId']) { <small class="field-error">{{ errs()['bedId'] }}</small> }
      </section>

      <section>
        <h3>3. Admission</h3>
        <div class="form">
          <label class="field">Comes
            <select name="source" [(ngModel)]="d.source">
              @for (s of sources; track s.value) { <option [ngValue]="s.value">{{ s.label }}</option> }
            </select>
          </label>
          <label class="field">Note
            <input name="sourceNote" [(ngModel)]="d.sourceNote" maxlength="200" placeholder="e.g. referred by Dr Shah, City Clinic" />
            @if (errs()['sourceNote']) { <small class="field-error">{{ errs()['sourceNote'] }}</small> }
          </label>
          <label class="field">Admitting doctor
            <select name="admitting" [(ngModel)]="admittingDoctorId">
              <option value="">Choose…</option>
              @for (doc of doctors(); track doc.id) { <option [value]="doc.id">{{ doc.name }}</option> }
            </select>
            @if (errs()['admittingDoctorId']) { <small class="field-error">{{ errs()['admittingDoctorId'] }}</small> }
          </label>
          <label class="field">Treating doctor
            <select name="treating" [(ngModel)]="d.treatingDoctorId">
              <option value="">Same as admitting</option>
              @for (doc of doctors(); track doc.id) { <option [value]="doc.id">{{ doc.name }}</option> }
            </select>
            @if (errs()['treatingDoctorId']) { <small class="field-error">{{ errs()['treatingDoctorId'] }}</small> }
          </label>
          @if (doctorsLoaded() && doctors().length === 0) {
            <p class="alert warn full">No doctor has the in-patients doctor role in this unit. Give a doctor that role in Staff users.</p>
          }
          <label class="field full">Reason for admission
            <textarea name="reason" [(ngModel)]="d.reason" maxlength="500" rows="2"></textarea>
            @if (errs()['reason']) { <small class="field-error">{{ errs()['reason'] }}</small> }
          </label>
          <label class="field full">Provisional diagnosis
            <input name="dx" [(ngModel)]="d.provisionalDiagnosis" maxlength="500" placeholder="optional" />
            @if (errs()['provisionalDiagnosis']) { <small class="field-error">{{ errs()['provisionalDiagnosis'] }}</small> }
          </label>
          <label class="tick full"><input type="checkbox" name="earlier" [(ngModel)]="earlier" /> The patient came in earlier (enter up to 72 hours late)</label>
          @if (earlier) {
            <label class="field">Admitted at
              <input type="datetime-local" name="at" [(ngModel)]="at" />
              @if (errs()['admittedAt']) { <small class="field-error">{{ errs()['admittedAt'] }}</small> }
            </label>
          }
        </div>
      </section>

      <section>
        <h3>4. Next of kin and consent</h3>
        <div class="form">
          <label class="field full">Name
            <input name="kinName" [(ngModel)]="d.kinName" maxlength="100" />
            @if (errs()['kinName']) { <small class="field-error">{{ errs()['kinName'] }}</small> }
          </label>
          <label class="field">Relation
            <input name="kinRelation" [(ngModel)]="d.kinRelation" maxlength="40" placeholder="e.g. wife" />
            @if (errs()['kinRelation']) { <small class="field-error">{{ errs()['kinRelation'] }}</small> }
          </label>
          <label class="field">Phone
            <input name="kinPhone" [(ngModel)]="d.kinPhone" maxlength="20" inputmode="tel" />
            @if (errs()['kinPhone']) { <small class="field-error">{{ errs()['kinPhone'] }}</small> }
          </label>
          <label class="tick full"><input type="checkbox" name="consent" [(ngModel)]="d.consentSigned" /> The admission consent form is signed</label>
          @if (d.consentSigned) {
            <label class="field full">Signed by
              <input name="consentBy" [(ngModel)]="d.consentSignedBy" maxlength="100" placeholder="e.g. the patient, or Ravi Patil (husband)" />
              @if (errs()['consentSignedBy']) { <small class="field-error">{{ errs()['consentSignedBy'] }}</small> }
            </label>
          }
        </div>
      </section>
    </hms-popup>
  `,
  styles: `
    :host { display: contents; }
    section { min-width: 0; }
    section + section { padding-top: 1.1rem; border-top: 1px solid var(--hms-border); }
    h3 { font-size: 1.1rem; margin: 0 0 .7rem; color: var(--hms-secondary); }
    .find { display: flex; flex-wrap: wrap; align-items: center; gap: .6rem 1rem; margin-bottom: .5rem; }
    .find input { flex: 1 1 14rem; min-width: 0; }
    .hit { display: block; width: 100%; min-height: 48px; padding: .5rem .9rem; border: 0; border-bottom: 1px solid var(--hms-border); background: #fff; color: inherit; font: inherit; text-align: left; cursor: pointer; }
    .hit:hover { background: var(--hms-tint); }
    .chosen { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: .3rem 1rem; padding: .4rem 1rem; border: 2px solid var(--hms-primary); border-radius: 14px; background: var(--hms-tint); }
    .chosen > div { display: flex; flex-wrap: wrap; gap: 0 .5rem; }
    .link { min-height: 44px; border: 0; background: none; color: var(--hms-secondary); font: inherit; text-decoration: underline; cursor: pointer; }
  `,
})
export class Admit implements OnInit {
  private readonly api = inject(AdmissionApi);
  private readonly router = inject(Router);

  readonly patientId = input<string>();

  protected readonly sources = SOURCES;
  protected readonly canFindPatients = this.api.canFindPatients();
  protected readonly registerUrl = appLink('patients', 'hospital', 'new');
  protected readonly patient = signal<PatientHit | null>(null);
  protected readonly patients = signal<PatientHit[]>([]);
  protected readonly searched = signal(false);
  protected readonly doctors = signal<Doctor[]>([]);
  protected readonly doctorsLoaded = signal(false);
  protected readonly wards = signal<FreeWard[]>([]);
  protected readonly bedId = signal('');
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly errs = signal<Record<string, string>>({});
  protected readonly chosen = computed(() => {
    const gender = this.patient()?.gender;
    return this.wards().filter((w) => !gender || fitsWard(w.gender, gender)).flatMap((w) => w.beds).find((b) => b.id === this.bedId()) ?? null;
  });
  protected readonly button = computed(() => {
    const p = this.patient();
    const b = this.chosen();
    return p && b ? `Admit ${p.name} to ${b.code}` : 'Admit';
  });
  protected touched = false;
  protected pq = '';
  protected admittingDoctorId = '';
  protected earlier = false;
  protected at = localInput(null);
  protected d: Details = {
    source: 'Opd', sourceNote: null, treatingDoctorId: '', reason: '', provisionalDiagnosis: null, kinName: null, kinRelation: null,
    kinPhone: null, consentSigned: false, consentSignedBy: null,
  };

  async ngOnInit(): Promise<void> {
    try {
      const id = this.patientId();
      const [doctors, wards, patient] = await Promise.all([
        this.api.doctors(),
        this.api.freeBeds(),
        id && this.canFindPatients ? this.api.patient(id) : Promise.resolve(null),
      ]);
      this.doctors.set(doctors);
      this.doctorsLoaded.set(true);
      this.wards.set(wards);
      this.patient.set(patient);
    } catch (e) {
      this.error.set(messageOf(e));
    }
  }

  protected close(): void {
    void this.router.navigate(['/']);
  }

  protected choose(p: PatientHit | null): void {
    this.touched = true;
    this.patient.set(p);
  }

  protected pick(id: string): void {
    this.touched = true;
    this.bedId.set(id);
  }

  protected enter(e: Event): void {
    e.preventDefault();
    void this.findPatients();
  }

  protected async findPatients(): Promise<void> {
    const q = this.pq.trim();
    if (!q) {
      return;
    }
    this.error.set('');
    try {
      this.patients.set(await this.api.patients(q));
      this.searched.set(true);
    } catch (e) {
      this.error.set(messageOf(e));
    }
  }

  protected async save(): Promise<void> {
    const p = this.patient();
    const bed = this.chosen();
    if (!p || !bed) {
      return;
    }
    this.busy.set(true);
    this.error.set('');
    this.errs.set({});
    try {
      const saved = await this.api.admit({
        ...this.d,
        treatingDoctorId: this.d.treatingDoctorId || this.admittingDoctorId || null,
        patientId: p.id,
        bedId: bed.id,
        admittingDoctorId: this.admittingDoctorId || null,
        admittedAt: this.earlier && this.at ? new Date(this.at).toISOString() : null,
      });
      await this.router.navigate(['/', saved.id]);
    } catch (e) {
      const fields = fieldErrors(e);
      if (fields) {
        this.errs.set(fields);
        this.error.set('Please check the marked fields.');
      } else {
        this.error.set(messageOf(e));
        this.wards.set(await this.api.freeBeds().catch(() => this.wards()));
      }
    } finally {
      this.busy.set(false);
    }
  }
}
