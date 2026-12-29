import { ChangeDetectionStrategy, Component, computed, inject, input, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { messageOf } from '@kaushik-shagun/hms-core';
import { Popup } from '../../../../Shared/popup';
import { fieldErrors, orderText, RequestLine, RequestTarget, RoundApi, TARGETS, WardOrder, WardRequest, whenText } from './round-api';

interface Pick {
  order: WardOrder;
  chosen: boolean;
  quantity: number | null;
}

@Component({
  selector: 'hms-ward-requests',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, Popup],
  template: `
    <section class="card">
      <div class="bar"><h2>Pharmacy and tests</h2>
        @if (canSend()) {
          <div class="act">
            @for (t of targets; track t.value) {
              <button type="button" class="btn secondary" (click)="start(t.value)">Send to {{ t.label }}</button>
            }
          </div>
        }
      </div>
      @if (error() && !cancelling()) { <p class="alert error" role="alert">{{ error() }}</p> }

      @if (open(); as target) {
        <hms-popup size="wide" mark="→" [heading]="'Send to ' + target" [about]="target === 'Pharmacy' ? 'Choose the medicines and how many units of each.' : 'Choose the test orders. The desk picks the matching tests from its list.'"
                   [action]="'Send to ' + target" [error]="messages().join(' ')" [busy]="busy()" (done)="send(target)" (closed)="open.set(null)">
          @for (p of picks(); track p.order.id) {
            <div class="pick" [class.on]="p.chosen">
              <label class="tick"><input type="checkbox" [name]="'c' + p.order.id" [(ngModel)]="p.chosen" /> {{ describe(p.order) }}</label>
              @if (target === 'Pharmacy' && p.chosen) {
                <label class="field units">Units<input type="number" [name]="'q' + p.order.id" [(ngModel)]="p.quantity" min="1" max="1000" [attr.aria-label]="'Units of ' + p.order.text" /></label>
              }
            </div>
          } @empty {
            <p class="muted">No active {{ target === 'Pharmacy' ? 'medicine' : 'test' }} orders. Add the order first, or write what is needed below.</p>
          }
          <div class="form">
            <label class="field" [class.full]="target !== 'Pharmacy'">Anything else
              <input name="extra" [(ngModel)]="extra" maxlength="300" [placeholder]="target === 'Pharmacy' ? 'e.g. IV set' : 'e.g. Chest X-ray PA view'" autocomplete="off" />
            </label>
            @if (target === 'Pharmacy') {
              <label class="field">Units
                <input type="number" name="extraQty" [(ngModel)]="extraQty" min="1" max="1000" />
              </label>
            }
            <label class="field full">Note
              <input name="note" [(ngModel)]="note" maxlength="300" placeholder="e.g. patient fasting from midnight" autocomplete="off" />
            </label>
            <label class="tick full"><input type="checkbox" name="urgent" [(ngModel)]="urgent" /> Urgent</label>
          </div>
        </hms-popup>
      }

      @if (cancelling(); as r) {
        <hms-popup mark="!" heading="Cancel this request" [about]="'Sent to ' + r.target + ' ' + when(r.sentAt)" action="Cancel request" back="Keep it" [danger]="true"
                   [error]="error()" [busy]="busy()" (done)="cancel(r)" (closed)="keep()">
          <label class="field">Reason (optional)
            <input name="why" [(ngModel)]="cancelReason" maxlength="200" placeholder="e.g. sent twice" autocomplete="off" />
          </label>
        </hms-popup>
      }

      <table class="list">
        <tbody>
          @for (r of requests(); track r.id) {
            <tr [class.dim]="r.status === 'Cancelled'">
              <td><span class="tag">{{ r.target }}</span>@if (r.urgent) { <span class="flag">Urgent</span> }</td>
              <td>
                @for (l of r.lines; track $index) { <div>{{ l.text }}@if (l.quantity) { × {{ l.quantity }} }</div> }
                @if (r.note) { <small class="muted">{{ r.note }}</small> }
              </td>
              <td>
                @switch (r.status) {
                  @case ('Sent') { <span class="muted">Sent {{ when(r.sentAt) }} by {{ r.byName }}</span> }
                  @case ('Done') {
                    <strong>{{ r.doneReference }}</strong>
                    <br /><small class="muted">{{ r.doneByName }}, {{ when(r.doneAt!) }}@if (r.doneNote) { · {{ r.doneNote }} }</small>
                    @if (r.target !== 'Pharmacy') { <br /><small class="muted">Signed reports are filed in the patient's record.</small> }
                  }
                  @case ('Cancelled') { <span class="muted">Cancelled by {{ r.cancelledByName }}@if (r.cancelReason) { ({{ r.cancelReason }})}</span> }
                }
              </td>
              <td class="end">
                @if (r.status === 'Sent' && canSend()) { <button type="button" class="btn ghost" (click)="askCancel(r)">Cancel</button> }
              </td>
            </tr>
          } @empty {
            <tr><td class="muted">Nothing sent to the pharmacy, Pathology or Radiology yet.</td></tr>
          }
        </tbody>
      </table>
    </section>
  `,
  styles: `
    .card { margin-bottom: 1rem; }
    h2 { font-size: 1.05rem; margin: 0 0 .5rem; }
    .bar { display: flex; justify-content: space-between; align-items: center; gap: .5rem; flex-wrap: wrap; }
    .pick { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: .3rem 1rem; padding: .4rem .9rem; border: 2px solid var(--hms-border); border-radius: 12px; }
    .pick.on { border-color: var(--hms-primary); background: var(--hms-tint); }
    .pick .tick { flex: 1 1 14rem; }
    .units { grid-template-columns: auto 7rem; align-items: center; }
    .act { display: flex; justify-content: flex-end; gap: .5rem; flex-wrap: wrap; }
    .end { text-align: right; white-space: nowrap; }
    .flag { display: inline-block; margin-left: .3rem; padding: 0 .4rem; border-radius: 999px; background: #fee2e2; color: #991b1b; font-size: .75rem; }
    .dim { color: var(--hms-muted, #6b7280); }
  `,
})
export class WardRequests implements OnInit {
  private readonly api = inject(RoundApi);

  readonly admissionId = input.required<string>();
  readonly admitted = input.required<boolean>();
  readonly orders = input.required<WardOrder[]>();

  protected readonly targets = TARGETS;
  protected readonly requests = signal<WardRequest[]>([]);
  protected readonly open = signal<RequestTarget | null>(null);
  protected readonly picks = signal<Pick[]>([]);
  protected readonly cancelling = signal<WardRequest | null>(null);
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly messages = signal<string[]>([]);
  protected readonly canSend = computed(() => this.admitted() && this.api.sendsRequests());
  protected extra = '';
  protected extraQty: number | null = null;
  protected note = '';
  protected urgent = false;
  protected cancelReason = '';

  async ngOnInit(): Promise<void> {
    try {
      this.requests.set(await this.api.requests(this.admissionId()));
    } catch (e) {
      this.error.set(messageOf(e));
    }
  }

  protected when(iso: string): string {
    return whenText(iso);
  }

  protected describe(o: WardOrder): string {
    return orderText(o);
  }

  protected start(target: RequestTarget): void {
    const kind = TARGETS.find((t) => t.value === target)!.kind;
    this.picks.set(this.orders().filter((o) => o.status === 'Active' && o.kind === kind).map((order) => ({ order, chosen: false, quantity: null })));
    this.extra = '';
    this.extraQty = null;
    this.note = '';
    this.urgent = false;
    this.messages.set([]);
    this.open.set(target);
  }

  protected async send(target: RequestTarget): Promise<void> {
    const pharmacy = target === 'Pharmacy';
    const lines: RequestLine[] = this.picks().filter((p) => p.chosen)
      .map((p) => ({ orderId: p.order.id, text: '', quantity: pharmacy ? p.quantity : null }));
    if (this.extra.trim()) {
      lines.push({ orderId: null, text: this.extra.trim(), quantity: pharmacy ? this.extraQty : null });
    }
    if (!lines.length) {
      this.messages.set(['Choose at least one order or write what is needed.']);
      return;
    }
    this.busy.set(true);
    this.messages.set([]);
    try {
      const sent = await this.api.sendRequest(this.admissionId(), { target, urgent: this.urgent, note: this.note.trim() || null, lines });
      this.requests.set([sent, ...this.requests()]);
      this.open.set(null);
    } catch (e) {
      const errs = fieldErrors(e);
      this.messages.set(errs ? [...new Set(Object.values(errs))] : [messageOf(e)]);
    } finally {
      this.busy.set(false);
    }
  }

  protected askCancel(r: WardRequest): void {
    this.cancelReason = '';
    this.error.set('');
    this.cancelling.set(r);
  }

  protected keep(): void {
    this.error.set('');
    this.cancelling.set(null);
  }

  protected async cancel(r: WardRequest): Promise<void> {
    this.busy.set(true);
    this.error.set('');
    try {
      const done = await this.api.cancelRequest(this.admissionId(), r.id, this.cancelReason.trim() || null);
      this.requests.set(this.requests().map((x) => (x.id === done.id ? done : x)));
      this.cancelling.set(null);
    } catch (e) {
      this.error.set(messageOf(e));
    } finally {
      this.busy.set(false);
    }
  }
}
