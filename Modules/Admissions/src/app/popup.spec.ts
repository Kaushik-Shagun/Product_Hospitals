import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Popup } from '../../../../Shared/popup';

@Component({
  imports: [Popup],
  template: `
    <button class="from" (click)="open.set(true)">Open</button>
    @if (open()) {
      <hms-popup heading="Add" action="Save" [firm]="firm()" [blocked]="blocked()" (done)="saved = saved + 1" (closed)="open.set(false)"><input name="a" /></hms-popup>
    }
  `,
})
class Host {
  readonly open = signal(false);
  readonly firm = signal(false);
  readonly blocked = signal(false);
  saved = 0;
}

describe('Popup', () => {
  const start = async () => {
    const fixture = TestBed.createComponent(Host);
    document.body.append(fixture.nativeElement);
    const page: HTMLElement = fixture.nativeElement;
    const settle = async () => {
      await new Promise((done) => setTimeout(done));
      await fixture.whenStable();
    };
    await settle();
    page.querySelector<HTMLElement>('.from')!.focus();
    page.querySelector<HTMLElement>('.from')!.click();
    await settle();
    const escape = async () => {
      page.querySelector('dialog')!.dispatchEvent(new Event('cancel', { cancelable: true }));
      await settle();
    };
    return { page, host: fixture.componentInstance, settle, escape };
  };

  it('closes at once when nothing was typed and goes back to the button', async () => {
    const { page, escape, settle } = await start();
    await escape();
    await settle();
    expect(page.querySelector('dialog')).toBeNull();
    expect(document.activeElement).toBe(page.querySelector('.from'));
  });

  it('asks before losing what was typed', async () => {
    const { page, escape, settle } = await start();
    page.querySelector('input')!.dispatchEvent(new Event('input', { bubbles: true }));
    await escape();
    expect(page.textContent).toContain('Close without saving?');
    page.querySelector<HTMLElement>('.ask .yes')!.click();
    await settle();
    expect(page.querySelector('dialog')).toBeNull();
  });

  it('stays open when firm and does not save while blocked', async () => {
    const { page, host, escape, settle } = await start();
    host.firm.set(true);
    host.blocked.set(true);
    await settle();
    await escape();
    expect(page.querySelector('dialog')).not.toBeNull();
    page.querySelector('form')!.dispatchEvent(new Event('submit'));
    expect(host.saved).toBe(0);
    host.blocked.set(false);
    await settle();
    page.querySelector('form')!.dispatchEvent(new Event('submit'));
    expect(host.saved).toBe(1);
  });
});
