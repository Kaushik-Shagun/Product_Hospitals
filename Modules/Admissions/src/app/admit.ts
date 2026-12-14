import { ChangeDetectionStrategy, Component, inject, input, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { appLink, messageOf } from '@kaushik-shagun/hms-core';
import { AdmissionApi, Details, Doctor, fieldErrors, FreeWard, localInput, PatientHit, SOURCES } from './admission-api';
import { BedPicker } from './bed-picker';

@Component({
  selector: 'hms-admit',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, RouterLink, BedPicker],
  template: `
    <div class="page-head">
      <h1>Admit a patient</h1>
      <a routerLink="/" class="muted">← In-patients</a>
    </div>
    @if (error()) { <p class="alert error" role="alert">{{ error() }}</p> }

    <section class="card">
      <h2>1. Patient</h2>
      @if (patient(); as p) {
        <div class="chosen">
          <div><strong>{{ p.name }}</strong> <span class="muted">{{ p.uhid }} · {{ p.gender }}@if (p.age !== null) {, {{ p.age }} y}@if (p.phone) { · {{ p.phone }}}</span></div>
          <button type="button" class="link" (click)="patient.set(null)">Change</button>
        </div>
      } @else if (!canFindPatients) {
        <p class="alert error">You need the Patients module to find patients. Ask your administrator.</p>
      } @else {
        <form class="row" (ngSubmit)="findPatients()">
          <input name="pq" [(ngModel)]="pq" placeholder="Name, phone or UHID" autofocus aria-label="Find a patient" />
          <button class="btn secondary">Find</button>
          <a class="btn secondary" [href]="registerUrl" target="_blank" rel="noopener">Register new patient</a>
        </form>
        <ul class="hits">
          @for (h of patients(); track h.id) {
            <li><button type="button" class="link" (click)="patient.set(h)">{{ h.name }}</button>
              <span class="muted">{{ h.uhid }} · {{ h.gender }}@if (h.age !== null) {, {{ h.age }} y}@if (h.phone) { · {{ h.phone }}}</span></li>
          } @empty {
            @if (searched()) { <li class="muted">No patient found. Register them, then find them again.</li> }
          }
        </ul>
      }
      @if (errs()['patientId']) { <small class="why">{{ errs()['patientId'] }}</small> }
    </section>

    <section class="card">
      <h2>2. Bed</h2>
      <hms-bed-picker [wards]="wards()" [gender]="patient()?.gender ?? null" [(value)]="bedId" />
      @if (errs()['bedId']) { <small class="why">{{ errs()['bedId'] }}</small> }
    </section>

    <form class="card form" (ngSubmit)="save()">
      <h2>3. Admission</h2>
      <div class="row">
        <label class="field">Comes
          <select name="source" [(ngModel)]="d.source">
            @for (s of sources; track s.value) { <option [ngValue]="s.value">{{ s.label }}</option> }
          </select>
        </label>
        <label class="field grow">Note
          <input name="sourceNote" [(ngModel)]="d.sourceNote" maxlength="200" placeholder="e.g. OPD visit today, or referred by Dr Shah, City Clinic" />
          @if (errs()['sourceNote']) { <small>{{ errs()['sourceNote'] }}</small> }
        </label>
      </div>
      <div class="row">
        <label class="field">Admitting doctor
          <select name="admitting" [(ngModel)]="admittingDoctorId" (ngModelChange)="d.treatingDoctorId = d.treatingDoctorId || $event">
            <option value="">Choose…</option>
            @for (doc of doctors(); track doc.id) { <option [value]="doc.id">{{ doc.name }}</option> }
          </select>
          @if (errs()['admittingDoctorId']) { <small>{{ errs()['admittingDoctorId'] }}</small> }
        </label>
        <label class="field">Treating doctor
          <select name="treating" [(ngModel)]="d.treatingDoctorId">
            <option value="">Same as admitting</option>
            @for (doc of doctors(); track doc.id) { <option [value]="doc.id">{{ doc.name }}</option> }
          </select>
          @if (errs()['treatingDoctorId']) { <small>{{ errs()['treatingDoctorId'] }}</small> }
        </label>
      </div>
      @if (doctorsLoaded() && doctors().length === 0) {
        <p class="alert warn">No doctor has the in-patients doctor role in this department. Give a doctor that role in Staff users.</p>
      }
      <label class="field">Reason for admission
        <textarea name="reason" [(ngModel)]="d.reason" maxlength="500" rows="2"></textarea>
        @if (errs()['reason']) { <small>{{ errs()['reason'] }}</small> }
      </label>
      <label class="field">Provisional diagnosis
        <input name="dx" [(ngModel)]="d.provisionalDiagnosis" maxlength="500" placeholder="optional" />
        @if (errs()['provisionalDiagnosis']) { <small>{{ errs()['provisionalDiagnosis'] }}</small> }
      </label>
      <label class="check"><input type="checkbox" name="earlier" [(ngModel)]="earlier" /> The patient came in earlier (enter up to 72 hours late)</label>
      @if (earlier) {
        <label class="field narrow">Admitted at
          <input type="datetime-local" name="at" [(ngModel)]="at" />
          @if (errs()['admittedAt']) { <small>{{ errs()['admittedAt'] }}</small> }
        </label>
      }

      <h2>4. Next of kin and consent</h2>
      <div class="row">
        <label class="field grow">Name
          <input name="kinName" [(ngModel)]="d.kinName" maxlength="100" />
          @if (errs()['kinName']) { <small>{{ errs()['kinName'] }}</small> }
        </label>
        <label class="field">Relation
          <input name="kinRelation" [(ngModel)]="d.kinRelation" maxlength="40" placeholder="e.g. wife" />
        </label>
        <label class="field">Phone
          <input name="kinPhone" [(ngModel)]="d.kinPhone" maxlength="20" inputmode="tel" />
          @if (errs()['kinPhone']) { <small>{{ errs()['kinPhone'] }}</small> }
        </label>
      </div>
      <label class="check"><input type="checkbox" name="consent" [(ngModel)]="d.consentSigned" /> The admission consent form is signed</label>
      @if (d.consentSigned) {
        <label class="field">Signed by
          <input name="consentBy" [(ngModel)]="d.consentSignedBy" maxlength="100" placeholder="e.g. the patient, or Ravi Patil (husband)" />
          @if (errs()['consentSignedBy']) { <small>{{ errs()['consentSignedBy'] }}</small> }
        </label>
      }
      <div class="act">
        <a class="btn secondary" routerLink="/">Close</a>
        <button class="btn" [disabled]="busy() || !patient() || !bedId()">Admit</button>
      </div>
    </form>
  `,
  styles: `
    .card { margin-bottom: 1rem; }
    h2 { font-size: 1.05rem; margin: 0 0 .5rem; }
    .form { display: grid; gap: .6rem; }
    .form h2 { margin-top: .5rem; }
    .row { display: flex; gap: .75rem; flex-wrap: wrap; }
    .row .field { flex: 1 1 12rem; }
    .row .grow { flex: 3 1 18rem; }
    .row input { flex: 1 1 260px; }
    .narrow { max-width: 16rem; }
    .hits { list-style: none; padding: 0; margin: .5rem 0; display: grid; gap: .2rem; }
    .chosen { display: flex; justify-content: space-between; align-items: center; gap: 1rem; }
    .link { background: none; border: 0; color: var(--hms-primary-text); cursor: pointer; padding: .2rem .4rem; }
    .why { color: #b91c1c; display: block; }
    .check { display: flex; gap: .4rem; align-items: center; }
    .check input { width: auto; }
    .act { display: flex; justify-content: flex-end; gap: .5rem; }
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

  protected async findPatients(): Promise<void> {
    const q = this.pq.trim();
    if (!q) {
      return;
    }
    try {
      this.patients.set(await this.api.patients(q));
      this.searched.set(true);
    } catch (e) {
      this.error.set(messageOf(e));
    }
  }

  protected async save(): Promise<void> {
    const p = this.patient();
    if (!p) {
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
        bedId: this.bedId(),
        admittingDoctorId: this.admittingDoctorId || null,
        admittedAt: this.earlier && this.at ? new Date(this.at).toISOString() : null,
      });
      await this.router.navigate(['/', saved.id]);
    } catch (e) {
      const fields = fieldErrors(e);
      if (fields) {
        this.errs.set(fields);
      } else {
        this.error.set(messageOf(e));
        this.wards.set(await this.api.freeBeds().catch(() => this.wards()));
      }
    } finally {
      this.busy.set(false);
    }
  }
}
