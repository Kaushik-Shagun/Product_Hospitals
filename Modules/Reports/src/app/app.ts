import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { Layout } from '@kaushik-shagun/hms-ui';

@Component({
  selector: 'hms-root',
  imports: [RouterOutlet, Layout],
  template: `<hms-layout current="hospital-reports"><router-outlet /></hms-layout>`,
})
export class App {}
