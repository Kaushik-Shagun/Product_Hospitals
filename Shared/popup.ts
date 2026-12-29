import { DOCUMENT } from '@angular/common';
import { AfterViewInit, ChangeDetectionStrategy, Component, effect, ElementRef, inject, input, OnDestroy, output, signal, viewChild } from '@angular/core';

let made = 0;

@Component({
  selector: 'hms-popup',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <dialog #box tabindex="-1" [class]="size()" [attr.aria-labelledby]="id" (cancel)="escape($event)" (close)="shut()"
            (mousedown)="press($event)" (click)="release($event)">
      <form novalidate (submit)="send($event)" (input)="typed = true" (change)="typed = true">
        <div class="head">
          @if (mark()) { <span class="mark" aria-hidden="true">{{ mark() }}</span> }
          <div class="names">
            <h2 [id]="id">{{ heading() }}</h2>
            @if (about()) { <p>{{ about() }}</p> }
          </div>
          @if (!firm()) {
            <button type="button" class="x" aria-label="Close" [disabled]="busy()" (click)="leave()">
              <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
            </button>
          }
        </div>
        <div class="body" #body><ng-content /></div>
        @if (error()) { <p class="wrong" role="alert">{{ error() }}</p> }
        @if (asking()) {
          <div class="foot ask" role="alert">
            <strong>Close without saving?</strong>
            <button type="button" class="no" (click)="asking.set(false)">Keep editing</button>
            <button type="button" class="yes danger" (click)="closed.emit()">Close it</button>
          </div>
        } @else {
          <div class="foot">
            <ng-content select="[extra]" />
            @if (!firm()) { <button type="button" class="no" [disabled]="busy()" (click)="closed.emit()">{{ back() }}</button> }
            @if (action()) { <button type="submit" class="yes" [class.danger]="danger()" [disabled]="busy() || blocked()">{{ busy() ? 'Please wait…' : action() }}</button> }
          </div>
        }
      </form>
    </dialog>
  `,
  styles: `
    :host { display: contents; --ink: color-mix(in srgb, var(--hms-secondary) 75%, #000); --stop: #c2152c; --rule: #d9dce3; --display: system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif; }
    dialog { width: min(100% - 2rem, 34rem); max-width: none; max-height: min(100dvh - 3rem, 54rem); margin: auto; padding: 0; border: 0; border-radius: 18px;
      overflow: hidden; background: #fff; color: var(--ink); font: inherit; text-align: left; box-shadow: 0 24px 70px rgb(8 16 40 / .38); }
    dialog[open] { display: flex; animation: rise .22s cubic-bezier(.2, .8, .3, 1); }
    dialog.wide { width: min(100% - 2rem, 50rem); }
    dialog.full { width: min(100% - 2rem, 64rem); }
    dialog::backdrop { background: rgb(8 16 40 / .55); animation: fade .2s; }
    dialog:focus { outline: 0; }
    form { display: flex; flex-direction: column; flex: 1; min-width: 0; min-height: 0; margin: 0; }
    .head { display: flex; align-items: center; gap: .9rem; padding: 1rem 1.1rem 1rem 1.4rem; background: var(--ink); color: #fff; }
    .mark { flex: none; display: grid; place-items: center; min-width: 46px; height: 46px; padding: 0 .5rem; border-radius: 13px; background: var(--hms-primary); color: var(--ink); font: 700 1.5rem/1 var(--display); }
    .names { flex: 1; min-width: 0; overflow-wrap: anywhere; }
    .head .names h2 { margin: 0; color: #fff; font-size: 1.35rem; font-weight: 700; }
    .head .names p { margin: .15rem 0 0; line-height: 1.35; opacity: .85; }
    .x { flex: none; display: grid; place-items: center; width: 44px; height: 44px; border: 0; border-radius: 50%; background: rgb(255 255 255 / .14); color: #fff; cursor: pointer; }
    .x:hover { background: rgb(255 255 255 / .28); }
    .x:focus-visible { outline-color: #fff; }
    .body { flex: 1 1 auto; min-height: 0; overflow-y: auto; overscroll-behavior: contain; display: grid; align-content: start; gap: 1.1rem; padding: 1.3rem 1.4rem; }
    .wrong { margin: 0; padding: .7rem 1.4rem; background: #fdecee; color: #a11226; font-weight: 600; }
    .foot { display: flex; flex-wrap: wrap; align-items: center; justify-content: flex-end; gap: .6rem; padding: .9rem 1.4rem; border-top: 1px solid var(--rule); background: #fff; }
    .ask { background: var(--hms-soft); }
    .ask strong { flex: 1 1 10rem; }
    .yes, .no { min-height: 48px; padding: .4rem 1.4rem; border: 0; border-radius: 12px; font: inherit; font-weight: 700; cursor: pointer; }
    .no { background: #eef0f4; color: var(--ink); }
    .no:hover { background: #dfe3ea; }
    .yes { background: var(--hms-primary); color: var(--ink); }
    .yes:hover { filter: brightness(.94); }
    .yes.danger { background: var(--stop); color: #fff; }
    .yes:disabled, .no:disabled { opacity: .5; cursor: default; }
    @keyframes rise { from { opacity: 0; transform: translateY(18px) scale(.98); } }
    @keyframes slide { from { transform: translateY(100%); } }
    @keyframes fade { from { opacity: 0; } }
    @media (max-width: 720px) {
      dialog, dialog.wide, dialog.full { width: 100%; max-height: 92dvh; margin: auto 0 0; border-radius: 20px 20px 0 0; }
      dialog[open] { animation-name: slide; }
      .head { padding: .85rem .8rem .85rem 1.1rem; }
      .body { padding: 1.1rem; }
      .foot { padding: .8rem 1.1rem max(.8rem, env(safe-area-inset-bottom)); }
      .yes, .no { flex: 1 1 auto; }
    }
    @media (prefers-reduced-motion: reduce) { dialog[open], dialog::backdrop { animation: none; } }
  `,
})
export class Popup implements AfterViewInit, OnDestroy {
  private readonly page = inject(DOCUMENT);
  private readonly from = this.page.activeElement as HTMLElement | null;
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('box');
  private readonly body = viewChild.required<ElementRef<HTMLElement>>('body');

  readonly heading = input.required<string>();
  readonly about = input('');
  readonly mark = input('');
  readonly action = input('');
  readonly back = input('Cancel');
  readonly error = input('');
  readonly busy = input(false);
  readonly blocked = input(false);
  readonly danger = input(false);
  readonly firm = input(false);
  readonly changed = input(false);
  readonly size = input<'' | 'wide' | 'full'>('');
  readonly done = output<void>();
  readonly closed = output<void>();

  protected readonly id = `popup-${++made}`;
  protected readonly asking = signal(false);
  private outside = false;
  protected typed = false;

  constructor() {
    effect(() => {
      if (this.error()) {
        setTimeout(() => this.body().nativeElement.querySelector('.invalid, .field-error, [role=alert]')?.scrollIntoView?.({ block: 'center' }));
      }
    });
  }

  ngAfterViewInit(): void {
    const dialog = this.dialog().nativeElement;
    dialog.showModal?.();
    const touch = this.page.defaultView?.matchMedia?.('(pointer: coarse)').matches;
    const first = this.body().nativeElement.querySelector<HTMLElement>('input:not([type=radio], [type=checkbox], [type=file], :disabled), select, textarea');
    (touch || !first ? dialog : first).focus();
  }

  ngOnDestroy(): void {
    setTimeout(() => {
      if (this.from?.isConnected) {
        this.from.focus({ preventScroll: true });
      }
    });
  }

  protected press(e: Event): void {
    this.outside = e.target === this.dialog().nativeElement;
  }

  protected release(e: Event): void {
    if (this.outside && e.target === this.dialog().nativeElement) {
      this.leave();
    }
  }

  protected escape(e: Event): void {
    if (e.target !== this.dialog().nativeElement) {
      return;
    }
    e.preventDefault();
    this.leave();
  }

  protected shut(): void {
    if (this.firm() || this.busy()) {
      this.dialog().nativeElement.showModal();
    } else {
      this.closed.emit();
    }
  }

  protected leave(): void {
    if (this.busy() || this.firm()) {
      return;
    }
    if ((this.typed || this.changed()) && this.action()) {
      this.asking.set(true);
    } else {
      this.closed.emit();
    }
  }

  protected send(e: Event): void {
    e.preventDefault();
    if (this.action() && !this.busy() && !this.blocked()) {
      this.done.emit();
    }
  }
}
