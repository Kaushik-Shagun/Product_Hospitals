import { ChangeDetectionStrategy, Component, computed, inject, input, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { messageOf } from '@kaushik-shagun/hms-core';
import { fieldErrors, orderText, RequestLine, RequestTarget, RoundApi, TARGETS, WardOrder, WardRequest, whenText } from './round-api';

interface Pick {
  order: WardOrder;
  chosen: boolean;
  quantity: number | null;
}

@Component({
  selector: 'hms-ward-requests',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule],
  template: `
    <section class="card">
      <div class="bar"><h2>Pharmacy and tests</h2>
        @if (canSend() && !open()) {
          <div class="act">
            @for (t of targets; track t.value) {
              <button type="button" class="btn secondary" (click)="start(t.value)">Send to {{ t.label }}</button>
            }
          </div>
        }
      </div>
      @if (error()) { <p class="alert error" role="alert">{{ error() }}</p> }

      @if (open(); as target) {
        <form class="form" (ngSubmit)="send(target)">
          <p class="muted">
            @if (target === 'Pharmacy') { Choose the medicines to supply and how many units of each. }
            @else { Choose the test orders for {{ target }}. The desk picks the matching tests from its list. }
          </p>
          @for (p of picks(); track p.order.id) {
            <label class="pick">
              <input type="checkbox" [name]="'c' + p.order.id" [(ngModel)]="p.chosen" />
              <span class="grow">{{ describe(p.order) }}</span>
              @if (target === 'Pharmacy') {
                <input type="number" class="qty" [name]="'q' + p.order.id" [(ngModel)]="p.quantity" min="1" max="1000" placeholder="Units"
                       [attr.aria-label]="'Units of ' + p.order.text" />
              }
            </label>
          } @empty {
            <p class="muted">No active {{ target === 'Pharmacy' ? 'medicine' : 'test' }} orders. Add the order first, or write what is needed below.</p>
          }
          <div class="row">
            <label class="field grow">Anything else
              <input name="extra" [(ngModel)]="extra" maxlength="300" [placeholder]="target === 'Pharmacy' ? 'e.g. IV set, 2 cannulas' : 'e.g. Chest X-ray PA view'" />
            </label>
            @if (target === 'Pharmacy') {
              <label class="field">Units
                <input type="number" name="extraQty" [(ngModel)]="extraQty" min="1" max="1000" />
              </label>
            }
          </div>
          <div class="row">
            <label class="field grow">Note
              <input name="note" [(ngModel)]="note" maxlength="300" placeholder="e.g. patient fasting from midnight" />
            </label>
            <label class="check"><input type="checkbox" name="urgent" [(ngModel)]="urgent" /> Urgent</label>
          </div>
          @for (m of messages(); track m) { <small class="why">{{ m }}</small> }
          <div class="act">
            <button type="button" class="btn secondary" (click)="open.set(null)">Close</button>
            <button class="btn" [disabled]="busy()">Send to {{ target }}</button>
          </div>
        </form>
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
                @if (r.status === 'Sent' && canSend()) {
                  @if (cancelling() === r.id) {
                    <input [(ngModel)]="cancelReason" name="why" maxlength="200" placeholder="Reason (optional)" aria-label="Reason for cancelling" />
                    <button type="button" class="btn danger" [disabled]="busy()" (click)="cancel(r)">Cancel request</button>
                    <button type="button" class="btn ghost" (click)="cancelling.set('')">Keep</button>
                  } @else {
                    <button type="button" class="btn ghost" (click)="cancelling.set(r.id); cancelReason = ''">Cancel</button>
                  }
                }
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
    .form { display: grid; gap: .5rem; margin-bottom: 1rem; }
    .pick { display: flex; gap: .6rem; align-items: center; }
    .pick input[type='checkbox'], .check input { width: auto; }
    .grow { flex: 1; }
    .qty { width: 6rem; }
    .row { display: flex; gap: .75rem; flex-wrap: wrap; align-items: end; }
    .row .field { flex: 1 1 8rem; }
    .row .grow { flex: 3 1 16rem; }
    .check { display: flex; gap: .4rem; align-items: center; }
    .act { display: flex; justify-content: flex-end; gap: .5rem; flex-wrap: wrap; }
    .end { text-align: right; white-space: nowrap; }
    .end input { width: 12rem; }
    .flag { display: inline-block; margin-left: .3rem; padding: 0 .4rem; border-radius: 999px; background: #fee2e2; color: #991b1b; font-size: .75rem; }
    .dim { color: var(--hms-muted, #6b7280); }
    .why { color: #b91c1c; }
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
  protected readonly cancelling = signal('');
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

  protected async cancel(r: WardRequest): Promise<void> {
    this.busy.set(true);
    this.error.set('');
    try {
      const done = await this.api.cancelRequest(this.admissionId(), r.id, this.cancelReason.trim() || null);
      this.requests.set(this.requests().map((x) => (x.id === done.id ? done : x)));
      this.cancelling.set('');
    } catch (e) {
      this.error.set(messageOf(e));
    } finally {
      this.busy.set(false);
    }
  }
}
