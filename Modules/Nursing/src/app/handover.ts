import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { messageOf } from '@kaushik-shagun/hms-core';
import { fieldErrors, Handover, NursingApi, shiftLabel, Shift, whenText } from './nursing-api';
import { WardChoice, WardSelect } from './ward-choice';

@Component({
  selector: 'hms-handover',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, RouterLink, WardSelect],
  template: `
    <div class="page-head">
      <h1>Shift handover</h1>
      <a routerLink="/" class="muted">← Nurse's station</a>
    </div>
    <div class="bar"><hms-ward-select (changedChange)="load()" /></div>
    @if (error()) { <p class="alert error" role="alert">{{ error() }}</p> }

    @if (canWrite) {
      <form class="card form" (ngSubmit)="save()">
        <label class="field">{{ editing() ? 'Change your handover' : 'Handover for this shift' }}
          <textarea name="summary" [(ngModel)]="summary" rows="6" maxlength="4000"
            placeholder="Patients to watch, doses due soon, pending tests, new admissions, anything the next shift must do"></textarea>
          @if (errs()['summary']) { <small>{{ errs()['summary'] }}</small> }
        </label>
        <div class="act">
          @if (editing()) { <button type="button" class="btn secondary" (click)="reset()">Cancel</button> }
          <button class="btn" [disabled]="busy()">{{ editing() ? 'Save' : 'Write handover' }}</button>
        </div>
      </form>
    }

    @for (h of items(); track h.id) {
      <article class="card">
        <div class="top">
          <strong>{{ h.wardName }} · {{ day(h.date) }} · {{ shift(h.shift) }}</strong>
          @if (h.acceptedAt) {
            <span class="tag">Taken over by {{ h.acceptedByName }}, {{ when(h.acceptedAt) }}</span>
          } @else {
            <span class="tag open">Not taken over yet</span>
          }
        </div>
        <p>{{ h.summary }}</p>
        <div class="muted small">Written by {{ h.byName }}, {{ when(h.writtenAt) }}</div>
        <div class="act">
          @if (h.canEdit) { <button type="button" class="btn ghost" (click)="edit(h)">Change</button> }
          @if (h.canAccept) { <button type="button" class="btn" [disabled]="busy()" (click)="accept(h)">Take over</button> }
        </div>
      </article>
    } @empty {
      <p class="muted">{{ loading() ? 'Loading…' : 'No handover in the last 7 days.' }}</p>
    }
  `,
  styles: `
    .bar { margin-bottom: 1rem; }
    .form { display: grid; gap: .6rem; margin-bottom: 1rem; }
    .card { margin-bottom: .75rem; }
    .top { display: flex; justify-content: space-between; gap: .5rem; flex-wrap: wrap; }
    .tag.open { background: #fef3c7; color: #92400e; }
    p { white-space: pre-line; margin: .5rem 0; }
    .small { font-size: .85rem; }
    .act { display: flex; justify-content: flex-end; gap: .5rem; }
  `,
})
export class HandoverPage {
  private readonly api = inject(NursingApi);
  private readonly choice = inject(WardChoice);

  protected readonly canWrite = this.api.isNurse();
  protected readonly items = signal<Handover[]>([]);
  protected readonly editing = signal('');
  protected readonly loading = signal(true);
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly errs = signal<Record<string, string>>({});
  protected summary = '';

  protected when(iso: string): string {
    return whenText(iso);
  }

  protected day(date: string): string {
    return new Date(`${date}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
  }

  protected shift(s: Shift): string {
    return shiftLabel(s);
  }

  protected edit(h: Handover): void {
    this.editing.set(h.id);
    this.summary = h.summary;
  }

  protected reset(): void {
    this.editing.set('');
    this.summary = '';
    this.errs.set({});
  }

  protected async load(): Promise<void> {
    const ward = this.choice.wardId();
    if (!ward) {
      this.loading.set(false);
      return;
    }
    this.error.set('');
    try {
      this.items.set(await this.api.handovers(ward));
    } catch (e) {
      this.error.set(messageOf(e));
    } finally {
      this.loading.set(false);
    }
  }

  protected async save(): Promise<void> {
    const editing = this.editing();
    await this.run(async () => {
      if (editing) {
        await this.api.editHandover(editing, this.summary.trim());
      } else {
        await this.api.writeHandover(this.choice.wardId(), this.summary.trim());
      }
      this.reset();
    });
  }

  protected accept(h: Handover): Promise<void> {
    return this.run(async () => {
      await this.api.acceptHandover(h.id);
    });
  }

  private async run(work: () => Promise<void>): Promise<void> {
    this.busy.set(true);
    this.error.set('');
    this.errs.set({});
    try {
      await work();
      await this.load();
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
