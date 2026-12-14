import { ChangeDetectionStrategy, Component, inject, Injectable, model, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { messageOf } from '@kaushik-shagun/hms-core';
import { NursingApi, WardRef } from './nursing-api';

const Key = 'hms.nursing.ward';

@Injectable({ providedIn: 'root' })
export class WardChoice {
  private readonly api = inject(NursingApi);
  private loaded: Promise<void> | null = null;

  readonly wards = signal<WardRef[]>([]);
  readonly wardId = signal(sessionStorage.getItem(Key) ?? '');

  load(): Promise<void> {
    this.loaded ??= (async () => {
      const [wards, now] = await Promise.all([this.api.wards(), this.api.dutyNow().catch(() => null)]);
      this.wards.set(wards);
      const known = wards.some((w) => w.id === this.wardId());
      if (!known) {
        this.choose(now?.duty?.wardId ?? wards[0]?.id ?? '');
      }
    })().catch((e) => {
      this.loaded = null;
      throw e;
    });
    return this.loaded;
  }

  choose(id: string): void {
    this.wardId.set(id);
    sessionStorage.setItem(Key, id);
  }

  nameOf(id: string): string {
    return this.wards().find((w) => w.id === id)?.name ?? '';
  }
}

@Component({
  selector: 'hms-ward-select',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule],
  template: `
    <label class="ward">Ward
      <select [ngModel]="choice.wardId()" (ngModelChange)="pick($event)" name="ward">
        @for (w of choice.wards(); track w.id) { <option [value]="w.id">{{ w.name }}</option> }
      </select>
    </label>
    @if (error()) { <span class="alert error">{{ error() }}</span> }
  `,
  styles: `
    :host { display: inline-flex; gap: .5rem; align-items: center; }
    .ward { display: inline-flex; gap: .4rem; align-items: center; font-weight: 600; }
    select { min-width: 12rem; }
  `,
})
export class WardSelect implements OnInit {
  protected readonly choice = inject(WardChoice);
  protected readonly error = signal('');

  readonly changed = model(0);

  async ngOnInit(): Promise<void> {
    try {
      await this.choice.load();
      this.changed.set(this.changed() + 1);
    } catch (e) {
      this.error.set(messageOf(e));
    }
  }

  protected pick(id: string): void {
    this.choice.choose(id);
    this.changed.set(this.changed() + 1);
  }
}
