import { HttpClient } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { appLink, AuthService, DepartmentService, modulesFor, opensWith } from '@kaushik-shagun/hms-core';
import { firstValueFrom } from 'rxjs';

interface WardsToday {
  bedsFree: number;
  bedsOccupied: number;
  bedsCleaning: number;
  bedsBlocked: number;
  inPatients: number;
  admittedToday: number;
  dischargedToday: number;
  draftSummaries: number;
  readyToGo: number;
}

interface Count {
  label: string;
  value: number;
  href: string;
}

@Component({
  selector: 'hms-home',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink],
  template: `
    <h1>Welcome{{ name() ? ', ' + name() : '' }}</h1>

    @if (departments.needsChoice()) {
      <p class="lead">You work in more than one hospital department. Choose where to start. You can switch later from the top bar.</p>
      @if (problem()) {
        <p class="error" role="alert">{{ problem() }}</p>
      }
      <div class="grid">
        @for (d of departments.departments(); track d.code) {
          <button type="button" class="tile pick" (click)="open(d.code)" [disabled]="opening()">
            <strong>{{ d.name }}</strong>
            <span>{{ d.code }}</span>
          </button>
        }
      </div>
    } @else {
      <p class="lead">
        {{ departments.organisationName() || 'Hospital' }}
        @if (departments.current(); as d) { · {{ d.name }} }
        @else if (showOverview()) { · All departments }
      </p>

      @if (isClientAdmin()) {
        <p class="admin"><a routerLink="/users">Manage staff users</a></p>
      }

      @if (showOverview()) {
        <h2>Your departments</h2>
        <p class="note">The organisation view is read-only. Open a department to make changes.</p>
        @if (problem()) {
          <p class="error" role="alert">{{ problem() }}</p>
        }
        <div class="cards">
          @for (d of departments.departments(); track d.code) {
            <article class="card">
              <header>
                <strong>{{ d.name }}</strong>
                <span>{{ d.code }} · Hospital</span>
              </header>
              <button type="button" (click)="open(d.code)" [disabled]="opening()">Open {{ d.name }}</button>
            </article>
          }
        </div>
        <h2>Modules</h2>
      }

      @if (today().length > 0) {
        <h2>Today</h2>
        <div class="today">
          @for (c of today(); track c.title) {
            <article class="card">
              <header><strong>{{ c.title }}</strong></header>
              <div class="counts">
                @for (n of c.counts; track n.label) {
                  <a [href]="n.href" [class.zero]="n.value === 0"><b>{{ n.value }}</b><span>{{ n.label }}</span></a>
                }
              </div>
            </article>
          }
        </div>
        <h2>Modules</h2>
      }

      <div class="grid">
        @for (m of modules(); track m.code) {
          <a class="tile" [href]="url(m.code)">
            <strong>{{ m.label }}</strong>
            <span>{{ m.description }}</span>
          </a>
        } @empty {
          <p>You don't have access to any hospital module yet. Please contact your administrator.</p>
        }
      </div>
    }
  `,
  styles: `
    h1 { margin: 0 0 .25rem; color: var(--hms-secondary); }
    h2 { margin: 1.5rem 0 .5rem; font-size: 1.1rem; color: var(--hms-secondary); }
    .lead { color: var(--hms-muted); margin: 0 0 1.5rem; }
    .note { color: var(--hms-muted); margin: 0 0 1rem; font-size: .9rem; }
    .admin { margin: -.75rem 0 1.25rem; }
    .grid { display: grid; gap: 1rem; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); }
    .tile { display: flex; flex-direction: column; gap: .35rem; padding: 1.1rem 1.25rem; border: 1px solid var(--hms-border);
      border-radius: 12px; background: #fff; text-decoration: none; color: var(--hms-text); transition: border-color .15s, box-shadow .15s; }
    .tile:hover { border-color: var(--hms-primary); box-shadow: 0 2px 10px rgba(0,0,0,.06); }
    .tile strong { color: var(--hms-primary-text); font-size: 1.05rem; }
    .tile span { color: var(--hms-muted); font-size: .9rem; }
    .pick { font: inherit; text-align: left; cursor: pointer; }
    .cards { display: grid; gap: 1rem; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); }
    .card { background: #fff; border: 1px solid var(--hms-border); border-radius: 12px; padding: 1rem 1.25rem; display: grid; gap: .75rem; }
    .card header { display: grid; gap: .15rem; }
    .card header strong { color: var(--hms-primary-text); font-size: 1.05rem; }
    .card header span, .muted { color: var(--hms-muted); font-size: .85rem; }
    .card button { justify-self: start; padding: .45rem .85rem; border: 0; border-radius: 8px; background: var(--hms-primary); color: var(--hms-on-primary); font: inherit; cursor: pointer; }
    button:disabled { opacity: .6; }
    .today { display: grid; gap: 1rem; grid-template-columns: repeat(auto-fill, minmax(320px, 1fr)); margin-bottom: .5rem; }
    .counts { display: grid; grid-template-columns: repeat(auto-fill, minmax(90px, 1fr)); gap: .5rem; }
    .counts a { display: grid; gap: .1rem; padding: .5rem .6rem; border-radius: 8px; background: #f3f4f6; color: var(--hms-text); text-decoration: none; }
    .counts a:hover { background: #e5e7eb; }
    .counts b { font-size: 1.4rem; color: var(--hms-primary-text); }
    .counts span { font-size: .8rem; color: var(--hms-muted); }
    .counts a.zero b { color: var(--hms-muted); }
    .error { background: #fee2e2; color: #991b1b; padding: .6rem .75rem; border-radius: 8px; }
  `,
})
export class Home implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly http = inject(HttpClient);
  protected readonly departments = inject(DepartmentService);

  protected readonly name = computed(() => this.auth.claims()?.name ?? '');
  protected readonly modules = computed(() => modulesFor('hospital').filter((m) => opensWith(m, (code) => this.auth.hasModule(code))));
  protected readonly isClientAdmin = computed(() => this.auth.hasRole('client_admin'));
  protected readonly showOverview = computed(
    () => this.departments.inOrganisationView() && this.departments.canSwitch(),
  );
  protected readonly opening = signal(false);

  protected readonly problem = signal('');
  protected readonly today = signal<{ title: string; counts: Count[] }[]>([]);

  async ngOnInit(): Promise<void> {
    if (!this.departments.currentCode() || !(this.auth.hasModule('ipd') || this.auth.hasModule('nursing'))) {
      return;
    }
    let w: WardsToday;
    try {
      w = await firstValueFrom(this.http.get<WardsToday>('/api/ipd/dashboard'));
    } catch {
      return;
    }
    const board = appLink('wards', 'hospital');
    const admissions = appLink('admissions', 'hospital');
    const round = appLink('ward-round', 'hospital');
    this.today.set([
      {
        title: 'Beds',
        counts: [
          { label: 'Free', value: w.bedsFree, href: board },
          { label: 'Occupied', value: w.bedsOccupied, href: board },
          { label: 'Cleaning', value: w.bedsCleaning, href: board },
          { label: 'Blocked', value: w.bedsBlocked, href: board },
        ],
      },
      {
        title: 'In-patients',
        counts: [
          { label: 'In hospital', value: w.inPatients, href: admissions },
          { label: 'Admitted today', value: w.admittedToday, href: admissions },
          { label: 'Discharged today', value: w.dischargedToday, href: admissions },
          { label: 'Summaries in draft', value: w.draftSummaries, href: round },
          { label: 'Ready to go home', value: w.readyToGo, href: admissions },
        ],
      },
    ]);
  }

  protected url(code: string): string {
    return appLink(code, 'hospital');
  }

  protected async open(code: string): Promise<void> {
    this.opening.set(true);
    this.problem.set('');
    const problem = await this.departments.switchTo(code);
    if (problem) {
      this.problem.set(problem);
      this.opening.set(false);
      return;
    }
    window.location.reload();
  }
}
