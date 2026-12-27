import { ChangeDetectionStrategy, Component, computed, DestroyRef, inject, input, isDevMode, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { BrandTile } from '@kaushik-shagun/hms-ui';
import { appUrl, AuthService, BrandService, CodeChannel, CodeMethod, CodeSent, PORTAL_LABELS, PORTAL_SHELLS } from '@kaushik-shagun/hms-core';
import { LoginFrame } from './login-frame';

const CHANNEL_TEXT: Record<CodeChannel, string> = { Sms: 'SMS', Email: 'email' };

type Step = 'password' | 'otp' | 'change-password';

@Component({
  selector: 'hms-login',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, BrandTile, LoginFrame],
  template: `
    <hms-login-frame [kind]="portal">
      <div class="mark"><hms-brand-tile /></div>
      <h1>{{ heading() }}</h1>
      @if (step() === 'password') {
        <p class="lead">Use the email or mobile your administrator registered.</p>
      } @else {
        <p class="lead">One more step to keep the account safe.</p>
      }

      @if (notice()) {
        <p class="notice" role="status">{{ notice() }}</p>
      }
      @if (error()) {
        <p class="error" role="alert">{{ error() }}</p>
      }

      @switch (step()) {
        @case ('password') {
          <form (ngSubmit)="submitPassword()">
            <label>Email or mobile
              <input name="userName" [(ngModel)]="userName" autocomplete="username" required autofocus />
            </label>
            <div class="field">
              <label for="login-password">Password</label>
              <div class="secret">
                <input id="login-password" name="password" [type]="showPassword() ? 'text' : 'password'" [(ngModel)]="password" autocomplete="current-password" required
                  (keydown)="checkCaps($event)" (keyup)="checkCaps($event)" (blur)="capsOn.set(false)" />
                <button type="button" [attr.aria-label]="showPassword() ? 'Hide password' : 'Show password'" (click)="showPassword.set(!showPassword())">{{ showPassword() ? 'Hide' : 'Show' }}</button>
              </div>
              @if (capsOn()) {
                <p class="caps" role="status">Caps Lock is on.</p>
              }
            </div>
            <button type="submit" [disabled]="busy() || !userName || !password">{{ busy() ? 'Signing in…' : 'Sign in' }}</button>
            <p class="hint">Forgot your password? Ask your administrator to reset it.</p>
          </form>
        }
        @case ('otp') {
          <form (ngSubmit)="submitOtp()">
            @if (method() === 'app') {
              <p class="hint">Open your authenticator app and type the 6-digit code. Lost your phone? Type one of your backup codes.</p>
            } @else if (sent(); as s) {
              <p class="hint">We sent a 6-digit code by {{ channelText(s.sentBy) }} to <strong>{{ s.sentTo }}</strong>.</p>
            }
            <label>{{ method() === 'app' ? 'Code from the app' : 'One-time code' }}
              <input name="code" class="code" [class.backup]="method() === 'app'" [(ngModel)]="code" [attr.inputmode]="method() === 'app' ? 'text' : 'numeric'" autocomplete="one-time-code"
                [attr.maxlength]="method() === 'app' ? 11 : 6" required autofocus />
            </label>
            <button type="submit" [disabled]="busy() || (method() === 'app' ? code.trim().length < 6 : code.length !== 6)">{{ busy() ? 'Checking…' : 'Verify' }}</button>
            @if (sent(); as s) {
              <div class="resend">
                @if (s.resendsLeft === 0) {
                  <span class="hint">No more codes can be sent. If it doesn't arrive, start again.</span>
                } @else if (resendIn() > 0) {
                  <span class="hint">Didn't get it? You can ask for a new code in {{ resendIn() }} s.</span>
                } @else {
                  <span class="hint">Didn't get it?</span>
                  <button type="button" class="link" [disabled]="busy()" (click)="resend()">Send a new code</button>
                  @for (c of otherChannels(); track c) {
                    <button type="button" class="link" [disabled]="busy()" (click)="resend(c)">Send by {{ channelText(c) }} instead</button>
                  }
                }
              </div>
            }
            <button type="button" class="link" (click)="restart()">Start again</button>
          </form>
        }
        @case ('change-password') {
          <form (ngSubmit)="submitNewPassword()">
            <p class="hint">You are using a temporary password. Please choose your own (at least 10 characters).</p>
            <label>New password
              <input name="newPassword" type="password" [(ngModel)]="newPassword" autocomplete="new-password" minlength="10" required />
            </label>
            <label>Repeat new password
              <input name="repeat" type="password" [(ngModel)]="repeat" autocomplete="new-password" required />
            </label>
            @if (repeat && newPassword !== repeat) {
              <p class="hint">The two passwords do not match yet.</p>
            }
            <button type="submit" [disabled]="busy() || !newPassword || newPassword !== repeat">{{ busy() ? 'Saving…' : 'Set password' }}</button>
          </form>
        }
      }
      @if (dev) {
        <p class="dev">Development: one-time codes appear in the Identity service's console.</p>
      }
    </hms-login-frame>
  `,
  styles: `
    :host { display: block; }
    .mark { margin-bottom: 1.25rem; }
    .mark hms-brand-tile { width: 48px; height: 48px; border-radius: 14px; }
    h1 { margin: 0; font-size: 1.6rem; line-height: 1.2; letter-spacing: -.02em; text-wrap: balance; }
    .lead { margin: .4rem 0 1.5rem; color: var(--hms-muted); }
    form { display: grid; gap: 1.1rem; }
    label { display: grid; gap: .4rem; font-size: .92rem; font-weight: 600; }
    .field { display: grid; gap: .4rem; }
    .secret { position: relative; }
    .secret input { width: 100%; padding-right: 4.5rem; }
    .secret button { position: absolute; right: .35rem; top: 50%; transform: translateY(-50%); padding: .45rem .7rem; border-radius: 8px; background: none;
      color: var(--hms-primary-text); font-size: .88rem; font-weight: 600; }
    .secret button:hover { background: var(--hms-tint); }
    input { min-height: 48px; padding: .7rem .9rem; border: 1px solid #c9cdd4; border-radius: 12px; background: #fff; font: inherit; font-size: 1rem; font-weight: 400; }
    input:focus { outline: none; border-color: var(--hms-primary-text); box-shadow: 0 0 0 4px color-mix(in srgb, var(--hms-primary) 22%, transparent); }
    input.code { font-size: 1.35rem; letter-spacing: .3em; font-variant-numeric: tabular-nums; }
    input.code.backup { font-size: 1.1rem; letter-spacing: .12em; }
    button { padding: .8rem; border: 0; border-radius: 12px; background: var(--hms-primary); color: var(--hms-on-primary); font: inherit; font-weight: 700; cursor: pointer;
      transition: filter .15s; }
    button[type='submit'] { min-height: 48px; }
    button[type='submit']:hover:not(:disabled) { filter: brightness(.95); }
    button:disabled { opacity: .55; cursor: default; }
    button.link { justify-self: start; background: none; color: var(--hms-primary-text); padding: 0; font-weight: 600; text-decoration: underline; border-radius: 4px; }
    .resend { display: flex; flex-wrap: wrap; gap: .35rem .75rem; align-items: baseline; font-size: .9rem; }
    .hint { margin: 0; color: var(--hms-muted); font-size: .9rem; }
    .caps { margin: 0; color: #92400e; font-size: .88rem; font-weight: 600; }
    .error, .notice { margin: 0 0 1.1rem; padding: .75rem .9rem; border-radius: 12px; font-size: .92rem; }
    .error { background: #fee2e2; color: #991b1b; }
    .notice { background: #dcfce7; color: #166534; }
    .dev { margin: 1.25rem 0 0; background: #fef3c7; padding: .55rem .8rem; border-radius: 12px; font-size: .8rem; }
    @media (max-width: 860px) { .mark { display: none; } }
  `,
})
export class Login {
  private readonly auth = inject(AuthService);
  protected readonly brand = inject(BrandService);

  readonly returnUrl = input<string | undefined>('');

  protected readonly dev = isDevMode();
  protected readonly portal = this.auth.portal;
  protected readonly step = signal<Step>('password');
  protected readonly busy = signal(false);
  protected readonly showPassword = signal(false);
  protected readonly capsOn = signal(false);
  protected readonly error = signal('');
  protected readonly notice = signal('');
  protected readonly sent = signal<CodeSent | null>(null);
  protected readonly resendIn = signal(0);
  protected readonly method = signal<CodeMethod>('code');
  protected readonly otherChannels = computed(() => {
    const s = this.sent();
    return s ? s.channels.filter((c) => c !== s.sentBy) : [];
  });
  protected readonly channelText = (c: CodeChannel) => CHANNEL_TEXT[c];
  private timer: ReturnType<typeof setInterval> | undefined;

  constructor() {
    inject(DestroyRef).onDestroy(() => clearInterval(this.timer));
  }

  protected userName = '';
  protected password = '';
  protected code = '';
  protected newPassword = '';
  protected repeat = '';
  private challengeId = '';

  protected readonly heading = computed(() =>
    this.step() === 'otp' ? 'Enter code' : this.step() === 'change-password' ? 'Set your password' : `Sign in to ${this.brand.displayName()}${this.auth.portal === 'clinic' ? '' : ' ' + PORTAL_LABELS[this.auth.portal]}`,
  );

  protected checkCaps(event: KeyboardEvent): void {
    this.capsOn.set(event.getModifierState?.('CapsLock') ?? false);
  }

  protected async submitPassword(): Promise<void> {
    this.showPassword.set(false);
    await this.run(async () => {
      const result = await this.auth.signIn(this.userName.trim(), this.password);
      if (result.status === 'otp-required') {
        this.challengeId = result.challengeId;
        this.method.set(result.method);
        if (result.sent) {
          this.codeSent(result.sent);
        }
        this.step.set('otp');
      } else if (result.status === 'signed-in') {
        this.afterSignIn(result.mustChangePassword);
      } else {
        this.error.set(result.message);
      }
    });
  }

  protected async submitOtp(): Promise<void> {
    await this.run(async () => {
      const result = await this.auth.verifyOtp(this.challengeId, this.code.trim());
      if (result.status === 'signed-in') {
        this.afterSignIn(result.mustChangePassword);
      } else {
        this.error.set(result.status === 'failed' ? result.message : 'Please try again.');
        this.restart(false);
      }
    });
  }

  protected async resend(channel?: CodeChannel): Promise<void> {
    await this.run(async () => {
      const result = await this.auth.resendOtp(this.challengeId, channel);
      if (result.ok) {
        this.code = '';
        this.codeSent(result.sent);
        this.notice.set(`A new code has been sent by ${this.channelText(result.sent.sentBy)}. The earlier code no longer works.`);
      } else if (result.waitSeconds) {
        this.countDown(result.waitSeconds);
      } else {
        this.error.set(result.message);
      }
    });
  }

  protected async submitNewPassword(): Promise<void> {
    await this.run(async () => {
      const problem = await this.auth.changePassword(this.password, this.newPassword);
      if (problem) {
        this.error.set(problem);
        return;
      }
      this.password = '';
      this.newPassword = '';
      this.repeat = '';
      this.step.set('password');
      this.notice.set('Password changed. Please sign in with your new password.');
    });
  }

  protected restart(clearError = true): void {
    this.step.set('password');
    this.code = '';
    this.challengeId = '';
    this.method.set('code');
    this.sent.set(null);
    this.countDown(0);
    if (clearError) {
      this.error.set('');
    }
  }

  private codeSent(sent: CodeSent): void {
    this.sent.set(sent);
    this.countDown(sent.resendAfterSeconds);
  }

  private countDown(seconds: number): void {
    clearInterval(this.timer);
    this.resendIn.set(seconds);
    if (seconds > 0) {
      this.timer = setInterval(() => {
        this.resendIn.update((s) => Math.max(0, s - 1));
        if (this.resendIn() === 0) {
          clearInterval(this.timer);
        }
      }, 1000);
    }
  }

  private afterSignIn(mustChangePassword: boolean): void {
    if (mustChangePassword) {
      this.step.set('change-password');
      return;
    }
    window.location.href = this.destination();
  }

  private destination(): string {
    const url = this.returnUrl() ?? '';
    const ownApp = url.startsWith('/') && !url.startsWith('//');
    const devApp = this.dev && /^http:\/\/localhost:\d+\//.test(url);
    if ((ownApp || devApp) && !url.includes('/login')) {
      return url;
    }
    return appUrl(PORTAL_SHELLS[this.auth.portal]);
  }

  private async run(action: () => Promise<void>): Promise<void> {
    this.busy.set(true);
    this.error.set('');
    this.notice.set('');
    try {
      await action();
    } finally {
      this.busy.set(false);
    }
  }
}
