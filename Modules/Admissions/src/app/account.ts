import { ChangeDetectionStrategy, Component, computed, inject, input, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { appLink, inr, messageOf } from '@kaushik-shagun/hms-core';
import { AccountApi, Deposit, MODES, PaymentMode, PriceItem, Statement, StatementLine } from './account-api';
import { fieldErrors, whenText } from './admission-api';

type Panel = 'charge' | 'deposit' | 'refund' | 'bill' | null;

@Component({
  selector: 'hms-admission-account',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule],
  template: `
    <section class="card account">
      <div class="head">
        <h2>Account</h2>
        @if (s(); as s) {
          <div class="act no-print">
            @if (open(s) && canCharge) {
              <button type="button" class="btn secondary" (click)="show('charge')">Add a charge</button>
              <button type="button" class="btn secondary" (click)="show('deposit')">Take a deposit</button>
              <button type="button" class="btn" (click)="show('bill')">Make the final bill</button>
            }
            <button type="button" class="btn ghost" (click)="print()">Print statement</button>
          </div>
        }
      </div>
      @if (error()) { <p class="alert error" role="alert">{{ error() }}</p> }
      @if (done()) { <p class="alert ok no-print" role="status">{{ done() }}</p> }

      @if (s(); as s) {
        <div class="print-only">
          <h1>Interim statement</h1>
          <p>{{ s.patientName }} ({{ s.patientUhid }}) · Admission {{ s.admissionNumber }} · {{ s.bedCode }}, {{ s.wardName }} · {{ s.treatingDoctorName }}</p>
          <p>Admitted {{ when(s.admittedAt) }} · Charged up to {{ when(s.until) }}</p>
        </div>

        @if (s.notRead.length) {
          <p class="alert warn">Could not read {{ s.notRead.join(' and ') }} just now, so the total leaves them out.</p>
        }

        @if (panel() === 'charge') {
          <form class="box form no-print" (ngSubmit)="addCharge()">
            <h3>Add a charge</h3>
            <div class="row">
              <label class="field grow">From the price list
                <select name="item" [(ngModel)]="itemId">
                  <option value="">Choose…</option>
                  @for (p of prices(); track p.id) { <option [value]="p.id">{{ p.name }} · {{ money(p.price) }}@if (p.taxRate) { + {{ p.taxRate }}% GST}</option> }
                </select>
              </label>
              <label class="field qty">Quantity
                <input type="number" name="qty" min="1" max="999" [(ngModel)]="quantity" />
              </label>
            </div>
            @if (senior) {
              <p class="muted">Or a charge not on the price list:</p>
              <div class="row">
                <label class="field grow">Description
                  <input name="desc" [(ngModel)]="typed" maxlength="200" [disabled]="!!itemId" placeholder="e.g. Oxygen, 6 hours" />
                </label>
                <label class="field qty">Price
                  <input type="number" name="price" min="0" step="0.01" [(ngModel)]="typedPrice" [disabled]="!!itemId" />
                </label>
                <label class="field qty">GST %
                  <select name="tax" [(ngModel)]="typedTax" [disabled]="!!itemId">
                    @for (t of taxRates; track t) { <option [ngValue]="t">{{ t }}</option> }
                  </select>
                </label>
              </div>
            }
            @for (e of errList(); track e) { <small class="why">{{ e }}</small> }
            <div class="act">
              <button type="button" class="btn secondary" (click)="panel.set(null)">Close</button>
              <button class="btn" [disabled]="busy()">Add</button>
            </div>
          </form>
        }

        @if (panel() === 'deposit') {
          <form class="box form no-print" (ngSubmit)="takeDeposit()">
            <h3>Take a deposit</h3>
            <div class="row">
              <label class="field">Amount
                <input type="number" name="amount" min="1" step="0.01" [(ngModel)]="amount" />
                @if (errs()['amount']) { <small>{{ errs()['amount'] }}</small> }
              </label>
              <label class="field">Mode
                <select name="mode" [(ngModel)]="mode">
                  @for (m of modes; track m.value) { <option [value]="m.value">{{ m.label }}</option> }
                </select>
              </label>
              <label class="field grow">Reference
                <input name="ref" [(ngModel)]="reference" maxlength="100" placeholder="UPI or card reference" />
              </label>
            </div>
            <div class="act">
              <button type="button" class="btn secondary" (click)="panel.set(null)">Close</button>
              <button class="btn" [disabled]="busy()">Take deposit</button>
            </div>
          </form>
        }

        @if (panel() === 'refund' && refunding(); as d) {
          <form class="box form no-print" (ngSubmit)="refund(d)">
            <h3>Return deposit {{ d.number }}</h3>
            <div class="row">
              <label class="field">Amount (up to {{ money(d.unused) }})
                <input type="number" name="back" min="1" step="0.01" [(ngModel)]="amount" />
                @if (errs()['amount']) { <small>{{ errs()['amount'] }}</small> }
              </label>
              <label class="field">Mode
                <select name="backMode" [(ngModel)]="mode">
                  @for (m of modes; track m.value) { <option [value]="m.value">{{ m.label }}</option> }
                </select>
              </label>
              <label class="field grow">Reason
                <input name="why" [(ngModel)]="reason" maxlength="300" placeholder="e.g. patient shifted to another hospital" />
                @if (errs()['reason']) { <small>{{ errs()['reason'] }}</small> }
              </label>
            </div>
            <div class="act">
              <button type="button" class="btn secondary" (click)="panel.set(null)">Close</button>
              <button class="btn" [disabled]="busy()">Return</button>
            </div>
          </form>
        }

        @if (panel() === 'bill') {
          <form class="box form no-print" (ngSubmit)="makeBill()">
            <h3>Make the final bill</h3>
            <p class="muted">Bed days and visits are charged up to now and the beds are locked. {{ money(s.depositsHeld) }} in deposits is applied.
              Pharmacy and Diagnosis bills stay on their own desks.</p>
            <div class="row">
              <label class="field">Payment now (optional)
                <input type="number" name="pay" min="0" step="0.01" [(ngModel)]="amount" />
                @if (errs()['amount']) { <small>{{ errs()['amount'] }}</small> }
              </label>
              <label class="field">Mode
                <select name="payMode" [(ngModel)]="mode">
                  @for (m of modes; track m.value) { <option [value]="m.value">{{ m.label }}</option> }
                </select>
              </label>
              <label class="field grow">Reference
                <input name="payRef" [(ngModel)]="reference" maxlength="100" />
              </label>
            </div>
            <div class="act">
              <button type="button" class="btn secondary" (click)="panel.set(null)">Close</button>
              <button class="btn" [disabled]="busy()">Make bill</button>
            </div>
          </form>
        }

        <h3>Hospital charges</h3>
        @if (s.finalBill; as b) {
          <p class="billed">Final bill <strong>{{ b.number }}</strong> · Total {{ money(b.total - b.credited) }} · Paid {{ money(b.paid) }}
            @if (b.balance > 0) { · <strong class="due">Due {{ money(b.balance) }}</strong> }
            <a class="btn secondary no-print" [href]="billUrl(b.id)">Open in Billing</a></p>
        }
        <table class="list">
          <thead><tr><th>Item</th><th class="money">Qty</th><th class="money">Rate</th><th class="money">GST</th><th class="money">Amount</th><th class="no-print"></th></tr></thead>
          <tbody>
            @for (l of s.lines; track $index) {
              <tr>
                <td>{{ l.description }}@if (l.byName) {<br /><small class="muted">{{ when(l.at!) }} · {{ l.byName }}</small>}</td>
                <td class="money">{{ l.quantity }}</td>
                <td class="money">{{ money(l.unitPrice) }}</td>
                <td class="money">{{ l.taxRate ? l.taxRate + '%' : '' }}</td>
                <td class="money">{{ money(l.amount) }}</td>
                <td class="no-print">
                  @if (l.chargeId && canCharge && open(s)) { <button type="button" class="link" (click)="cancelCharge(l)">Cancel</button> }
                </td>
              </tr>
            } @empty {
              <tr><td colspan="6" class="muted">Nothing charged yet.</td></tr>
            }
          </tbody>
          <tfoot><tr><th colspan="4">Hospital total</th><th class="money">{{ money(s.hospitalTotal) }}</th><th class="no-print"></th></tr></tfoot>
        </table>

        <h3>Deposits</h3>
        @if (s.deposits.length) {
          <table class="list">
            <thead><tr><th>Receipt</th><th>Taken</th><th class="money">Amount</th><th class="money">Used</th><th class="money">Returned</th><th class="no-print"></th></tr></thead>
            <tbody>
              @for (d of s.deposits; track d.id) {
                <tr>
                  <td>{{ d.number }}<br /><small class="muted">{{ modeLabel(d.mode) }}@if (d.reference) { · {{ d.reference }}}</small></td>
                  <td>{{ when(d.at) }}<br /><small class="muted">{{ d.byName }}</small></td>
                  <td class="money">{{ money(d.amount) }}</td>
                  <td class="money">{{ d.applied ? money(d.applied) : '' }}</td>
                  <td class="money">@if (d.refunded) { {{ money(d.refunded) }}<br /><small class="muted">{{ d.refundReason }}</small> }</td>
                  <td class="no-print">@if (senior && d.unused > 0) { <button type="button" class="link" (click)="startRefund(d)">Return</button> }</td>
                </tr>
              }
            </tbody>
          </table>
        } @else {
          <p class="muted">No deposit taken.</p>
        }

        @if (s.pharmacy.length || s.diagnosis.length) {
          <h3>Other desks</h3>
          <table class="list">
            <thead><tr><th>Desk</th><th>Number</th><th class="money">Billed</th><th class="money">Paid</th><th class="money">Due</th></tr></thead>
            <tbody>
              @for (o of others(); track o.id) {
                <tr>
                  <td>{{ o.kind }}</td>
                  <td>{{ o.number }}@if (o.billNumber && o.billNumber !== o.number) {<br /><small class="muted">Bill {{ o.billNumber }}</small>}
                    @if (!o.billId) {<br /><small class="muted">Not billed yet</small>}</td>
                  <td class="money">{{ o.billed === null ? 'No price' : money(o.billed) }}</td>
                  <td class="money">{{ money(o.paid) }}</td>
                  <td class="money">{{ money(o.balance) }}</td>
                </tr>
              }
            </tbody>
          </table>
        }

        <dl class="sum">
          <div><dt>Hospital charges</dt><dd>{{ money(s.finalBill ? s.finalBill.balance : s.hospitalTotal) }}</dd></div>
          <div><dt>Less deposits held</dt><dd>{{ money(s.depositsHeld) }}</dd></div>
          @if (s.pharmacy.length || s.diagnosis.length) { <div><dt>Other desks due</dt><dd>{{ money(othersDue()) }}</dd></div> }
          <div class="total"><dt>{{ s.totalDue < 0 ? 'To return to the patient' : 'Due' }}</dt><dd>{{ money(abs(s.totalDue)) }}</dd></div>
        </dl>
      } @else if (!error()) {
        <p class="muted">Loading…</p>
      }
    </section>
  `,
  styles: `
    .account { margin-bottom: 1rem; }
    .head { display: flex; justify-content: space-between; align-items: center; gap: 1rem; flex-wrap: wrap; }
    h2 { font-size: 1.05rem; margin: 0; }
    h3 { font-size: .95rem; margin: 1rem 0 .4rem; }
    .act { display: flex; justify-content: flex-end; gap: .5rem; flex-wrap: wrap; }
    .box { border: 1px solid var(--hms-border, #e5e7eb); border-radius: 6px; padding: .75rem; margin-top: .75rem; }
    .form { display: grid; gap: .6rem; }
    .form h3 { margin: 0; }
    .row { display: flex; gap: .75rem; flex-wrap: wrap; align-items: end; }
    .row .field { flex: 1 1 10rem; }
    .row .grow { flex: 3 1 16rem; }
    .row .qty { flex: 0 1 7rem; }
    .why { color: #b91c1c; display: block; }
    .money { text-align: right; }
    .link { background: none; border: 0; color: var(--hms-primary, #2563eb); cursor: pointer; padding: 0; }
    .billed { display: flex; gap: .5rem; align-items: center; flex-wrap: wrap; }
    .due { color: #92400e; }
    .sum { display: grid; gap: .2rem; justify-content: end; margin: 1rem 0 0; }
    .sum div { display: flex; justify-content: space-between; gap: 2rem; }
    .sum dt { color: var(--hms-muted, #6b7280); }
    .sum dd { margin: 0; text-align: right; }
    .sum .total { font-weight: 600; font-size: 1.05rem; border-top: 1px solid var(--hms-border, #e5e7eb); padding-top: .3rem; }
    .print-only { display: none; }
    @media print {
      .no-print { display: none !important; }
      .print-only { display: block; }
      .print-only h1 { font-size: 1.2rem; margin: 0 0 .3rem; }
    }
  `,
})
export class AdmissionAccount implements OnInit {
  private readonly api = inject(AccountApi);

  readonly admissionId = input.required<string>();

  protected readonly canCharge = this.api.canCharge();
  protected readonly senior = this.api.isSenior();
  protected readonly modes = MODES;
  protected readonly taxRates = [0, 5, 12, 18, 28];
  protected readonly s = signal<Statement | null>(null);
  protected readonly prices = signal<PriceItem[]>([]);
  protected readonly panel = signal<Panel>(null);
  protected readonly refunding = signal<Deposit | null>(null);
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly done = signal('');
  protected readonly errs = signal<Record<string, string>>({});
  protected readonly errList = computed(() => Object.values(this.errs()));
  protected readonly others = computed(() => [...(this.s()?.pharmacy ?? []), ...(this.s()?.diagnosis ?? [])]);
  protected readonly othersDue = computed(() => this.others().reduce((t, o) => t + o.balance, 0));
  protected itemId = '';
  protected quantity = 1;
  protected typed = '';
  protected typedPrice: number | null = null;
  protected typedTax = 0;
  protected amount: number | null = null;
  protected mode: PaymentMode = 'Cash';
  protected reference = '';
  protected reason = '';

  async ngOnInit(): Promise<void> {
    await this.load();
  }

  protected when(iso: string): string {
    return whenText(iso);
  }

  protected money(n: number): string {
    return inr(n);
  }

  protected abs(n: number): number {
    return Math.abs(n);
  }

  protected modeLabel(m: PaymentMode): string {
    return MODES.find((x) => x.value === m)?.label ?? m;
  }

  protected open(s: Statement): boolean {
    return s.status !== 'Cancelled' && !s.finalBill;
  }

  protected billUrl(id: string): string {
    return appLink('billing', 'hospital', id);
  }

  protected print(): void {
    window.print();
  }

  protected async show(panel: Exclude<Panel, null>): Promise<void> {
    this.errs.set({});
    this.error.set('');
    this.done.set('');
    this.amount = null;
    this.reference = '';
    this.mode = 'Cash';
    if (panel === 'charge') {
      this.itemId = '';
      this.quantity = 1;
      this.typed = '';
      this.typedPrice = null;
      this.typedTax = 0;
      if (!this.prices().length) {
        try {
          this.prices.set(await this.api.prices());
        } catch (e) {
          this.error.set(messageOf(e));
          return;
        }
      }
    }
    this.panel.set(panel);
  }

  protected startRefund(d: Deposit): void {
    this.errs.set({});
    this.done.set('');
    this.refunding.set(d);
    this.amount = d.unused;
    this.mode = d.mode;
    this.reason = '';
    this.panel.set('refund');
  }

  protected addCharge(): Promise<void> {
    const line = this.itemId
      ? { priceItemId: this.itemId, quantity: this.quantity || 1 }
      : { description: this.typed.trim(), unitPrice: this.typedPrice ?? undefined, taxRate: this.typedTax, quantity: this.quantity || 1 };
    if (!this.itemId && !this.typed.trim()) {
      this.errs.set({ item: 'Choose an item from the price list.' });
      return Promise.resolve();
    }
    return this.run(() => this.api.addCharges(this.admissionId(), [line]), 'Charge added.');
  }

  protected async cancelCharge(l: StatementLine): Promise<void> {
    const reason = window.prompt(`Why is "${l.description}" cancelled?`)?.trim();
    if (!reason) {
      return;
    }
    await this.run(() => this.api.cancelCharge(this.admissionId(), l.chargeId!, reason), 'Charge cancelled.');
  }

  protected takeDeposit(): Promise<void> {
    return this.run(
      () => this.api.takeDeposit(this.admissionId(), this.mode, this.amount ?? 0, this.reference.trim() || null),
      'Deposit taken.',
    );
  }

  protected refund(d: Deposit): Promise<void> {
    return this.run(() => this.api.refundDeposit(this.admissionId(), d, this.mode, this.amount ?? 0, this.reason.trim()), 'Deposit returned.');
  }

  protected makeBill(): Promise<void> {
    const pay = this.amount ? { mode: this.mode, amount: this.amount, reference: this.reference.trim() || null } : null;
    return this.run(async () => {
      const bill = await this.api.finalBill(this.admissionId(), pay);
      return `Final bill ${bill.number} made.`;
    }, '');
  }

  private async run(work: () => Promise<unknown>, message: string): Promise<void> {
    this.busy.set(true);
    this.error.set('');
    this.errs.set({});
    try {
      const result = await work();
      this.panel.set(null);
      this.done.set(typeof result === 'string' ? result : message);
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

  private async load(): Promise<void> {
    try {
      this.s.set(await this.api.statement(this.admissionId()));
    } catch (e) {
      this.error.set(messageOf(e));
    }
  }
}
