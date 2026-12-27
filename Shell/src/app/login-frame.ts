import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

export type LoginKind = 'clinic' | 'hospital' | 'pharmacy' | 'diagnosis' | 'superadmin' | 'patients';

interface Scene {
  readonly title: string;
  readonly points: readonly string[];
}

const SCENES: Record<LoginKind, Scene> = {
  clinic: { title: 'Your clinic day, in order.', points: ['Appointments and tokens', 'Prescriptions and records', 'Bills and payments'] },
  hospital: { title: 'Every ward and bed, in one view.', points: ['Admissions and beds', 'Ward rounds and nursing', 'Discharge and final bill'] },
  pharmacy: { title: 'From the shelf to the bill.', points: ['Counter sales', 'Purchases', 'Stock and expiry'] },
  diagnosis: { title: 'From the sample to the signed report.', points: ['Orders and samples', 'Results and scans', 'Signed reports'] },
  superadmin: { title: 'Everything behind the product.', points: ['Clients and modules', 'Billing', 'Branding'] },
  patients: { title: "Your family's health records, together.", points: ['Appointments', 'Prescriptions and reports', 'Bills'] },
};

@Component({
  selector: 'hms-login-frame',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[attr.data-kind]': 'kind()' },
  template: `
    <div class="scene">
      <p class="title">{{ scene().title }}</p>
      <svg viewBox="0 0 480 300" aria-hidden="true" focusable="false">
        @switch (kind()) {
          @case ('clinic') {
            <rect class="glass" x="96" y="40" width="300" height="236" rx="18" transform="rotate(-4 246 158)" />
            <rect class="paper" x="90" y="34" width="300" height="236" rx="18" />
            <path class="line" d="M90 82h300" />
            <rect class="ink" x="114" y="52" width="92" height="12" rx="6" />
            <circle class="soft" cx="132" cy="114" r="15" /><rect class="soft" x="162" y="104" width="120" height="8" rx="4" /><rect class="faint" x="162" y="118" width="76" height="7" rx="3.5" />
            <rect class="tint" x="102" y="138" width="276" height="48" rx="12" />
            <circle class="accent" cx="132" cy="162" r="15" /><path class="tick" d="M125 162l5 5 9-10" /><rect class="ink" x="162" y="152" width="138" height="8" rx="4" /><rect class="soft" x="162" y="166" width="92" height="7" rx="3.5" />
            <circle class="soft" cx="132" cy="210" r="15" /><rect class="soft" x="162" y="200" width="104" height="8" rx="4" /><rect class="faint" x="162" y="214" width="64" height="7" rx="3.5" />
            <circle class="soft" cx="132" cy="246" r="10" /><rect class="faint" x="162" y="242" width="88" height="8" rx="4" />
            <path class="tube" d="M322 20v46c0 28 22 44 44 44s44-16 44-44V20M366 110v62c0 30 48 30 48 0v-12" />
            <circle class="accent" cx="414" cy="146" r="17" /><circle class="paper" cx="414" cy="146" r="8" />
          }
          @case ('hospital') {
            <rect class="glass" x="36" y="24" width="408" height="252" rx="20" />
            <path class="route" d="M36 150h408" />
            @for (x of [62, 156, 250, 344]; track x) {
              <rect class="paper" [attr.x]="x" y="44" width="72" height="84" rx="11" />
              <rect class="faint" [attr.x]="x + 14" y="52" width="44" height="17" rx="7" />
              <rect class="paper" [attr.x]="x" y="172" width="72" height="84" rx="11" />
              <rect class="faint" [attr.x]="x + 14" y="231" width="44" height="17" rx="7" />
            }
            <path class="blanket" d="M62 82h72v35a11 11 0 0 1-11 11H73a11 11 0 0 1-11-11z" />
            <path class="blanket" d="M250 82h72v35a11 11 0 0 1-11 11h-50a11 11 0 0 1-11-11z" />
            <path class="blanket" d="M156 218h72v-35a11 11 0 0 0-11-11h-50a11 11 0 0 0-11 11z" />
            <path class="fill-accent" d="M344 218h72v-35a11 11 0 0 0-11-11h-50a11 11 0 0 0-11 11z" />
            <circle class="soft" cx="98" cy="61" r="10" /><circle class="soft" cx="286" cy="61" r="10" /><circle class="soft" cx="192" cy="239" r="10" /><circle class="soft" cx="380" cy="239" r="10" />
            <path class="pulse" d="M356 197h12l6-12 9 22 6-10h15" />
            <g class="walk"><circle class="accent" cx="60" cy="150" r="13" /><path class="tick" d="M60 144v12M54 150h12" /></g>
          }
          @case ('pharmacy') {
            <path class="shelf" d="M44 146h392M44 270h392" />
            <rect class="paper" x="66" y="70" width="54" height="72" rx="10" /><rect class="soft" x="76" y="52" width="34" height="18" rx="5" /><rect class="accent" x="66" y="92" width="54" height="26" />
            <rect class="paper" x="134" y="86" width="44" height="56" rx="9" /><rect class="soft" x="142" y="72" width="28" height="14" rx="4" /><path class="cross" d="M156 102v22M145 113h22" />
            <rect class="glass" x="200" y="60" width="78" height="82" rx="6" /><rect class="paper" x="200" y="84" width="78" height="30" /><rect class="ink" x="210" y="95" width="46" height="8" rx="4" />
            <rect class="paper" x="290" y="98" width="98" height="20" rx="4" /><rect class="soft" x="290" y="122" width="98" height="20" rx="4" /><rect class="accent" x="300" y="104" width="38" height="8" rx="4" />
            <rect class="paper" x="66" y="184" width="150" height="82" rx="12" />
            @for (x of [88, 118, 148, 178]; track x) {
              <rect class="soft" [attr.x]="x" y="196" width="18" height="26" rx="9" />
              <rect class="soft" [attr.x]="x" y="230" width="18" height="26" rx="9" />
            }
            <rect class="accent" x="118" y="196" width="18" height="26" rx="9" />
            <rect class="paper" x="246" y="196" width="60" height="70" rx="11" /><rect class="soft" x="257" y="178" width="38" height="18" rx="5" /><rect class="tint" x="246" y="218" width="60" height="28" />
            <g transform="rotate(-32 372 226)"><rect class="paper" x="330" y="208" width="84" height="36" rx="18" /><path class="fill-accent" d="M372 208h24a18 18 0 0 1 0 36h-24z" /></g>
          }
          @case ('diagnosis') {
            <rect class="paper" x="238" y="24" width="190" height="248" rx="16" />
            <rect class="ink" x="260" y="46" width="84" height="11" rx="5.5" />
            <path class="line" d="M238 74h190" />
            @for (r of [[98, 330], [138, 352], [178, 398], [218, 318]]; track r[0]) {
              <rect class="soft" x="260" [attr.y]="r[0] - 7" width="42" height="7" rx="3.5" />
              <rect class="faint" x="260" [attr.y]="r[0] + 8" width="146" height="8" rx="4" />
              <rect class="tint" x="306" [attr.y]="r[0] + 8" width="58" height="8" />
              <circle [class.accent]="r[1] > 364" [class.ink]="r[1] <= 364" [attr.cx]="r[1]" [attr.cy]="r[0] + 12" r="7" />
            }
            <path class="sign" d="M340 254c8-16 14-12 10-2s8 2 14-6 4 10 12 6 10-4 22-4" />
            <rect class="glass" x="40" y="126" width="172" height="22" rx="8" /><rect class="glass" x="40" y="222" width="172" height="22" rx="8" />
            @for (t of [[56, 150], [106, 118], [156, 172]]; track t[0]) {
              <path class="vial" [attr.d]="'M' + t[0] + ' 66h38v170a19 19 0 0 1-38 0z'" />
              <path [class.fill-accent]="t[0] === 106" [class.blanket]="t[0] !== 106" [attr.d]="'M' + (t[0] + 5) + ' ' + t[1] + 'h28V236a14 14 0 0 1-28 0z'" />
              <rect class="paper" [attr.x]="t[0] - 4" y="54" width="46" height="16" rx="6" />
            }
          }
          @case ('superadmin') {
            <path class="route" d="M240 150L98 74M240 150L382 74M240 150L82 214M240 150L398 214M240 150V262" />
            <rect class="paper" x="62" y="40" width="72" height="68" rx="16" /><path class="cross" d="M98 58v32M82 74h32" />
            <rect class="paper" x="346" y="40" width="72" height="68" rx="16" /><path class="mark" d="M362 88V62M362 80h40v8M402 80v-6a6 6 0 0 0-6-6h-20v12" />
            <rect class="paper" x="46" y="180" width="72" height="68" rx="16" /><g transform="rotate(-38 82 214)"><rect class="soft" x="62" y="205" width="40" height="18" rx="9" /><path class="blanket" d="M82 205h11a9 9 0 0 1 0 18H82z" /></g>
            <rect class="paper" x="362" y="180" width="72" height="68" rx="16" /><path class="mark" d="M390 194v32a8 8 0 0 0 16 0v-32M386 194h24M390 212h16" />
            <rect class="paper" x="204" y="228" width="72" height="62" rx="16" /><circle class="mark" cx="240" cy="259" r="17" /><path class="mark" d="M240 246v26M231 254h18M231 264h18" />
            <circle class="glass" cx="240" cy="146" r="60" /><circle class="fill-accent" cx="240" cy="146" r="40" />
            <path class="tick big" d="M224 147l12 12 22-25" />
          }
          @case ('patients') {
            <rect class="glass" x="72" y="26" width="236" height="150" rx="18" transform="rotate(-7 190 100)" />
            <rect class="tint" x="98" y="54" width="250" height="156" rx="18" transform="rotate(-2 223 132)" />
            <rect class="paper" x="118" y="92" width="264" height="172" rx="18" />
            <circle class="soft" cx="162" cy="138" r="13" /><path class="soft" d="M138 176a24 24 0 0 1 48 0z" />
            <circle class="accent" cx="206" cy="142" r="11" /><path class="fill-accent" d="M186 176a20 20 0 0 1 40 0z" />
            <circle class="blanket" cx="243" cy="150" r="9" /><path class="blanket" d="M227 176a16 16 0 0 1 32 0z" />
            <path class="line" d="M138 196h224" />
            <rect class="ink" x="138" y="212" width="112" height="9" rx="4.5" /><rect class="faint" x="138" y="232" width="168" height="8" rx="4" />
            <path class="heart" d="M330 170c-26-17-28-28-26-37 3-11 18-13 26-1 8-12 23-10 26 1 2 9 0 20-26 37z" />
          }
        }
      </svg>
      <ul>
        @for (p of scene().points; track p) {
          <li>{{ p }}</li>
        }
      </ul>
    </div>
    <div class="form"><div class="inner"><ng-content /></div></div>
  `,
  styles: `
    :host { --deep: #0f5257; display: grid; grid-template-columns: 1.1fr 1fr; width: 100%; max-width: 1120px; min-height: min(660px, calc(100vh - 14rem)); margin: 0 auto;
      background: #fff; border: 1px solid var(--hms-border); border-radius: 26px; overflow: hidden; box-shadow: var(--hms-shadow); }
    :host([data-kind='hospital']) { --deep: #1c3f77; }
    :host([data-kind='pharmacy']) { --deep: #1f5a3c; }
    :host([data-kind='diagnosis']) { --deep: #5a2d63; }
    :host([data-kind='superadmin']) { --deep: #262b38; }
    :host([data-kind='patients']) { --deep: #7d3a16; }
    .scene { display: flex; flex-direction: column; justify-content: space-between; gap: 1.5rem; padding: 2.5rem; background: var(--deep); color: #fff; }
    .title { margin: 0; max-width: 15ch; font-size: clamp(1.7rem, 2.6vw, 2.3rem); font-weight: 750; line-height: 1.15; letter-spacing: -.02em; text-wrap: balance; }
    svg { display: block; width: 100%; max-height: 300px; }
    ul { display: flex; flex-wrap: wrap; gap: .4rem 1.4rem; margin: 0; padding: 0; list-style: none; font-size: .92rem; color: rgba(255, 255, 255, .88); }
    li { display: flex; align-items: center; gap: .5rem; }
    li::before { content: ''; width: 7px; height: 7px; border-radius: 2px; background: var(--hms-primary); }
    .form { display: grid; place-items: center; padding: 2.5rem; }
    .inner { width: 100%; max-width: 380px; }
    .paper { fill: #fff; }
    .glass { fill: rgba(255, 255, 255, .16); }
    .tint { fill: color-mix(in srgb, var(--deep) 14%, #fff); }
    .faint { fill: color-mix(in srgb, var(--deep) 16%, #fff); }
    .soft { fill: color-mix(in srgb, var(--deep) 38%, #fff); }
    .blanket { fill: color-mix(in srgb, var(--deep) 55%, #fff); }
    .ink { fill: var(--deep); }
    .accent, .fill-accent, .heart { fill: var(--hms-primary); }
    .line, .tick, .tube, .route, .shelf, .pulse, .cross, .sign, .mark, .vial { fill: none; stroke-linecap: round; stroke-linejoin: round; }
    .line { stroke: color-mix(in srgb, var(--deep) 16%, #fff); stroke-width: 2; }
    .tick, .pulse { stroke: #fff; stroke-width: 3; }
    .tick.big { stroke-width: 6; }
    .tube { stroke: color-mix(in srgb, var(--deep) 45%, #fff); stroke-width: 7; }
    .route { stroke: rgba(255, 255, 255, .4); stroke-width: 3; stroke-dasharray: 2 10; }
    .shelf { stroke: rgba(255, 255, 255, .5); stroke-width: 7; }
    .cross { stroke: var(--hms-primary); stroke-width: 7; }
    .sign, .mark { stroke: var(--deep); stroke-width: 3; }
    .vial { fill: rgba(255, 255, 255, .28); }
    .walk { animation: walk 14s ease-in-out infinite alternate; }
    @keyframes walk { to { transform: translateX(360px); } }
    @media (prefers-reduced-motion: reduce) { .walk { animation: none; } }
    @media (max-width: 860px) {
      :host { grid-template-columns: 1fr; min-height: 0; max-width: 520px; border-radius: 22px; }
      .scene { flex-direction: row; align-items: center; gap: 1rem; padding: 1rem 1.25rem; }
      .title { font-size: 1.15rem; max-width: none; flex: 1; }
      svg { width: 116px; flex: none; }
      ul { display: none; }
      .form { padding: 1.75rem 1.25rem; }
      .inner { max-width: none; }
    }
  `,
})
export class LoginFrame {
  readonly kind = input.required<LoginKind>();
  protected readonly scene = computed(() => SCENES[this.kind()]);
}
