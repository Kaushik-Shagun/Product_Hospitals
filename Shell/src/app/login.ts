import { ChangeDetectionStrategy, Component, computed, DestroyRef, inject, input, isDevMode, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { BrandTile } from '@kaushik-shagun/hms-ui';
import { appUrl, AuthService, BrandService, CodeChannel, CodeMethod, CodeSent, PORTAL_LABELS, PORTAL_SHELLS } from '@kaushik-shagun/hms-core';

const CHANNEL_TEXT: Record<CodeChannel, string> = { Sms: 'SMS', Email: 'email' };

type Step = 'password' | 'otp' | 'change-password';

@Component({
  selector: 'hms-login',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, BrandTile],
  template: `
    <div class="stage">
    <section class="card">
      <div class="mark"><hms-brand-tile /></div>
      <h1>{{ heading() }}</h1>
      <p class="lead">Welcome back. Sign in to continue.</p>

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
            <label>Password
              <input name="password" type="password" [(ngModel)]="password" autocomplete="current-password" required />
            </label>
            <button type="submit" [disabled]="busy() || !userName || !password">{{ busy() ? 'Signing in…' : 'Sign in' }}</button>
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
              <input name="code" [(ngModel)]="code" [attr.inputmode]="method() === 'app' ? 'text' : 'numeric'" autocomplete="one-time-code"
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
            <button type="submit" [disabled]="busy() || !newPassword || newPassword !== repeat">{{ busy() ? 'Saving…' : 'Set password' }}</button>
          </form>
        }
      }
      @if (dev) {
        <p class="dev">Development: one-time codes appear in the Identity service's console.</p>
      }
    </section>
    </div>
  `,
  styles: `
    :host { display: block; }
    .stage { min-height: calc(100vh - 16rem); display: grid; place-items: center; padding: 2rem 1rem; border-radius: 28px;
      background: radial-gradient(circle at 15% 10%, color-mix(in srgb, var(--hms-primary) 18%, transparent), transparent 45%),
        radial-gradient(circle at 90% 90%, color-mix(in srgb, var(--hms-secondary) 12%, transparent), transparent 50%), var(--hms-tint); }
    .card { width: 100%; max-width: 420px; padding: 2rem; background: #fff; border: 1px solid var(--hms-border); border-radius: 24px;
      box-shadow: var(--hms-shadow-lg); }
    .mark { margin-bottom: 1rem; }
    .mark hms-brand-tile { width: 48px; height: 48px; border-radius: 14px; }
    h1 { margin: 0; font-size: 1.5rem; letter-spacing: -.01em; }
    .lead { margin: .35rem 0 1.25rem; color: var(--hms-muted); font-size: .92rem; }
    form { display: grid; gap: .9rem; }
    label { display: grid; gap: .35rem; font-size: .9rem; font-weight: 600; }
    input { padding: .7rem .85rem; border: 1px solid var(--hms-border); border-radius: 12px; font: inherit; font-weight: 400; }
    input:focus { outline: none; border-color: var(--hms-primary); box-shadow: 0 0 0 4px color-mix(in srgb, var(--hms-primary) 18%, transparent); }
    button { padding: .75rem; border: 0; border-radius: 999px; background: var(--hms-primary); color: var(--hms-on-primary); font: inherit; font-weight: 700;
      cursor: pointer; box-shadow: 0 10px 22px color-mix(in srgb, var(--hms-primary) 28%, transparent); }
    button:disabled { opacity: .6; cursor: default; box-shadow: none; }
    button.link { background: none; color: var(--hms-primary-text); padding: 0; font-weight: 600; box-shadow: none; border-radius: 0; }
    .resend { display: flex; flex-wrap: wrap; gap: .35rem .75rem; align-items: baseline; font-size: .9rem; }
    .resend button.link { text-decoration: underline; }
    .hint { margin: 0; color: var(--hms-muted); font-size: .9rem; }
    .error { background: #fee2e2; color: #991b1b; padding: .7rem .85rem; border-radius: 12px; font-size: .9rem; }
    .notice { background: #dcfce7; color: #166534; padding: .7rem .85rem; border-radius: 12px; font-size: .9rem; }
    .dev { margin: 1.25rem 0 0; background: #fef3c7; padding: .55rem .8rem; border-radius: 12px; font-size: .8rem; }
    @media (max-width: 520px) { .stage { padding: 1rem .25rem; border-radius: 20px; } .card { padding: 1.5rem 1.25rem; } }
  `,
})
export class Login {
  private readonly auth = inject(AuthService);
  protected readonly brand = inject(BrandService);

  readonly returnUrl = input<string | undefined>('');

  protected readonly dev = isDevMode();
  protected readonly step = signal<Step>('password');
  protected readonly busy = signal(false);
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

  protected async submitPassword(): Promise<void> {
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
