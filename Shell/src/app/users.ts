import { HttpClient } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AuthService, findModule, messageOf, SUBSCRIBABLE_MODULES } from '@kaushik-shagun/hms-core';
import { firstValueFrom } from 'rxjs';
import { Popup } from '../../../Shared/popup';

interface ModuleRole {
  module: string;
  role: string;
  department?: string | null;
}

interface StaffDepartment {
  code: string;
  name: string;
  type: string;
  isActive: boolean;
  modules: string[];
}

interface StaffUser {
  id: string;
  userName: string;
  displayName: string;
  email: string | null;
  phone: string | null;
  isActive: boolean;
  isClientAdmin: boolean;
  lastSignInAt: string | null;
  moduleRoles: ModuleRole[];
  mfaEnabled?: boolean;
}

interface Question {
  heading: string;
  text: string;
  action: string;
  run: () => Promise<void>;
}

interface Draft {
  id: string | null;
  userName: string;
  displayName: string;
  email: string;
  phone: string;
  roles: Record<string, string>;
}

const ROLES = ['doctor', 'nurse', 'receptionist', 'pharmacist', 'technician', 'accountant', 'manager', 'viewer'];

const MODULE_ROLES: Record<string, string[]> = {
  medicines: ['pharmacist', 'manager', 'viewer'],
  pharmacy: ['pharmacist', 'storekeeper', 'accountant', 'manager', 'viewer'],
  ipd: ['receptionist', 'doctor', 'manager', 'viewer'],
  nursing: ['nurse', 'incharge', 'viewer'],
};

const MODULE_LABELS: Record<string, string> = { ipd: 'In-patients', nursing: 'Nursing' };

const ROLE_LABELS: Record<string, string> = { incharge: 'nurse in charge' };

@Component({
  selector: 'hms-users',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, Popup],
  template: `
    <div class="head">
      <h1>Staff users</h1>
      <button type="button" (click)="startNew()">Add user</button>
    </div>

    @if (error() && !draft() && !question()) {
      <p class="error" role="alert">{{ error() }}</p>
    }
    @if (secret(); as s) {
      <hms-popup mark="✓" heading="Temporary password" [about]="'For ' + s.userName" action="I have noted it" [firm]="true" (done)="secret.set(null)">
        <code>{{ s.password }}</code>
        <p>Give it to them privately. They must change it at first sign-in. It will not be shown again.</p>
      </hms-popup>
    }

    @if (question(); as q) {
      <hms-popup mark="!" [heading]="q.heading" [action]="q.action" [danger]="true" [error]="error()" [busy]="busy()" (done)="q.run()" (closed)="shut()">
        <p>{{ q.text }}</p>
      </hms-popup>
    }

    @if (draft(); as d) {
      <hms-popup size="wide" [mark]="d.id ? '✎' : '+'" [heading]="d.id ? 'Change user' : 'Add user'" [about]="d.id ? d.userName : 'They get a temporary password to sign in with.'" [action]="d.id ? 'Save user' : 'Add user'"
                 [error]="error()" [busy]="busy()" (done)="save()" (closed)="shut()">
        <div class="form">
          <label class="field">Name<input name="displayName" [(ngModel)]="d.displayName" autocomplete="off" /></label>
          <label class="field">Sign-in (email or mobile)<input name="userName" [(ngModel)]="d.userName" [disabled]="!!d.id" autocomplete="off" /></label>
          <label class="field">Email<input name="email" type="email" [(ngModel)]="d.email" autocomplete="off" /></label>
          <label class="field">Mobile<input name="phone" type="tel" [(ngModel)]="d.phone" autocomplete="off" /></label>
        </div>
        @for (dep of departments(); track dep.code) {
          <section>
            <h3>{{ departments().length > 1 ? dep.name + ' (' + dep.code + ')' : 'What they can open' }}</h3>
            <div class="form">
              @for (m of dep.modules; track m) {
                <label class="field">{{ label(m) }}
                  <select [name]="'role-' + dep.code + '-' + m" [(ngModel)]="d.roles[key(dep.code, m)]">
                    <option value="">No access</option>
                    @for (r of rolesFor(m); track r) { <option [value]="r">{{ roleName(r) }}</option> }
                  </select>
                </label>
              }
            </div>
          </section>
        } @empty {
          <p class="muted">No unit is open for sign-in yet.</p>
        }
      </hms-popup>
    }

    <table>
      <thead>
        <tr><th>Name</th><th>Sign-in</th><th>Access</th><th>Status</th><th></th></tr>
      </thead>
      <tbody>
        @for (u of users(); track u.id) {
          <tr [class.inactive]="!u.isActive">
            <td>{{ u.displayName }} @if (u.isClientAdmin) { <span class="tag">Admin</span> }</td>
            <td>{{ u.userName }}</td>
            <td>{{ describe(u) }}</td>
            <td>{{ u.isActive ? 'Active' : 'Disabled' }}</td>
            <td class="row-actions">
              @if (!u.isClientAdmin) {
                <button type="button" class="link" (click)="edit(u)">Edit</button>
                @if (u.isActive) {
                  <button type="button" class="link" (click)="setActive(u, false)">Disable</button>
                } @else {
                  <button type="button" class="link" (click)="setActive(u, true)">Enable</button>
                }
                <button type="button" class="link" (click)="resetPassword(u)">Reset password</button>
                @if (u.mfaEnabled) {
                  <button type="button" class="link" (click)="resetMfa(u)">Reset two-step</button>
                }
              }
            </td>
          </tr>
        } @empty {
          <tr><td colspan="5">{{ loading() ? 'Loading…' : 'No users yet.' }}</td></tr>
        }
      </tbody>
    </table>
  `,
  styles: `
    .head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 1rem; }
    h1 { margin: 0; color: var(--hms-secondary); }
    h3 { margin: 0 0 .7rem; font-size: 1.05rem; color: var(--hms-secondary); }
    section { padding-top: 1.1rem; border-top: 1px solid var(--hms-border); }
    button { padding: .5rem .9rem; border: 0; border-radius: 8px; background: var(--hms-primary); color: var(--hms-on-primary); font: inherit; cursor: pointer; }
    button.link { background: none; color: var(--hms-primary-text); padding: 0 .4rem; }
    button:disabled { opacity: .6; }
    input, select { width: 100%; padding: .5rem .6rem; border: 1px solid var(--hms-border); border-radius: 8px; font: inherit; }
    table { width: 100%; border-collapse: collapse; background: #fff; border: 1px solid var(--hms-border); border-radius: 12px; overflow: hidden; }
    th, td { text-align: left; padding: .6rem .75rem; border-bottom: 1px solid var(--hms-border); font-size: .9rem; }
    th { background: #f1f5f9; font-weight: 600; }
    tr.inactive td { color: var(--hms-muted); }
    .row-actions { white-space: nowrap; text-align: right; }
    .muted { color: var(--hms-muted); }
    .tag { background: #e0e7ff; color: #3730a3; font-size: .7rem; padding: .1rem .4rem; border-radius: 4px; margin-left: .3rem; }
    .error { background: #fee2e2; color: #991b1b; padding: .6rem .75rem; border-radius: 8px; }
    code { justify-self: start; padding: .5rem 1rem; border: 2px solid var(--hms-primary); border-radius: 12px; background: var(--hms-tint); font-size: 1.3rem; overflow-wrap: anywhere; user-select: all; }
    @media (max-width: 720px) { table { display: block; overflow-x: auto; } }
  `,
})
export class Users implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly portal = inject(AuthService).portal;

  protected readonly users = signal<StaffUser[]>([]);
  protected readonly loading = signal(true);
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly draft = signal<Draft | null>(null);
  protected readonly question = signal<Question | null>(null);
  protected readonly secret = signal<{ userName: string; password: string } | null>(null);

  protected readonly departments = signal<StaffDepartment[]>([]);

  async ngOnInit(): Promise<void> {
    try {
      const list = await firstValueFrom(this.http.get<StaffDepartment[]>('/api/identity/users/departments'));
      const active = list.filter((d) => d.isActive);
      this.departments.set(active.filter((d) => d.type === this.portal));
    } catch (e) {
      this.error.set(messageOf(e));
    }
    await this.load();
  }

  protected key(department: string, module: string): string {
    return `${department}|${module}`;
  }

  protected label(code: string): string {
    return MODULE_LABELS[code] ?? SUBSCRIBABLE_MODULES.find((m) => m.code === code)?.label ?? findModule(code)?.label ?? code;
  }

  protected roleName(role: string): string {
    return ROLE_LABELS[role] ?? role.replace('_', ' ');
  }

  protected rolesFor(module: string): string[] {
    return MODULE_ROLES[module] ?? ROLES;
  }

  protected describe(u: StaffUser): string {
    if (u.isClientAdmin) {
      return 'Administrator';
    }
    const many = new Set(u.moduleRoles.map((r) => r.department ?? 'MAIN')).size > 1;
    return u.moduleRoles.map((r) => `${many && r.department ? r.department + ' · ' : ''}${this.label(r.module)}: ${this.roleName(r.role)}`).join(', ') || 'No access';
  }

  protected shut(): void {
    this.error.set('');
    this.draft.set(null);
    this.question.set(null);
  }

  protected startNew(): void {
    this.error.set('');
    this.draft.set({ id: null, userName: '', displayName: '', email: '', phone: '', roles: this.emptyRoles() });
  }

  protected edit(u: StaffUser): void {
    this.error.set('');
    const roles = this.emptyRoles();
    for (const r of u.moduleRoles) {
      roles[this.key(r.department ?? 'MAIN', r.module)] = r.role;
    }
    this.draft.set({ id: u.id, userName: u.userName, displayName: u.displayName, email: u.email ?? '', phone: u.phone ?? '', roles });
  }

  protected async save(): Promise<void> {
    const d = this.draft();
    if (!d) {
      return;
    }
    const moduleRoles = Object.entries(d.roles)
      .filter(([, role]) => role)
      .map(([k, role]) => {
        const [department, module] = k.split('|');
        return { module, role, department };
      });
    const body = { userName: d.userName, displayName: d.displayName, email: d.email || null, phone: d.phone || null, moduleRoles };

    await this.act(async () => {
      if (d.id) {
        await firstValueFrom(this.http.put(`/api/identity/users/${d.id}`, body));
      } else {
        const created = await firstValueFrom(
          this.http.post<{ user: StaffUser; temporaryPassword: string }>('/api/identity/users', body),
        );
        this.secret.set({ userName: created.user.userName, password: created.temporaryPassword });
      }
      this.draft.set(null);
    });
  }

  protected async setActive(u: StaffUser, active: boolean): Promise<void> {
    await this.act(() => firstValueFrom(this.http.post(`/api/identity/users/${u.id}/${active ? 'enable' : 'disable'}`, null)));
  }

  protected resetPassword(u: StaffUser): void {
    this.ask({
      heading: 'Reset password',
      text: `${u.displayName} will be signed out everywhere and gets a new temporary password.`,
      action: 'Reset password',
      run: () => this.act(async () => {
        const result = await firstValueFrom(this.http.post<{ temporaryPassword: string }>(`/api/identity/users/${u.id}/reset-password`, null));
        this.question.set(null);
        this.secret.set({ userName: u.userName, password: result.temporaryPassword });
      }),
    });
  }

  protected resetMfa(u: StaffUser): void {
    this.ask({
      heading: 'Reset two-step sign-in',
      text: `${u.displayName} will be signed out everywhere and can sign in with their password, then set up the app again.`,
      action: 'Reset two-step',
      run: () => this.act(async () => {
        await firstValueFrom(this.http.post(`/api/identity/users/${u.id}/reset-mfa`, null));
        this.question.set(null);
      }),
    });
  }

  private ask(question: Question): void {
    this.error.set('');
    this.question.set(question);
  }

  private async act(action: () => Promise<unknown>): Promise<void> {
    this.busy.set(true);
    this.error.set('');
    try {
      await action();
      await this.load();
    } catch (e) {
      this.error.set(messageOf(e));
    } finally {
      this.busy.set(false);
    }
  }

  private async load(): Promise<void> {
    try {
      this.users.set(await firstValueFrom(this.http.get<StaffUser[]>('/api/identity/users')));
    } catch (e) {
      this.error.set(messageOf(e));
    } finally {
      this.loading.set(false);
    }
  }

  private emptyRoles(): Record<string, string> {
    return Object.fromEntries(this.departments().flatMap((d) => d.modules.map((m) => [this.key(d.code, m), ''])));
  }
}
