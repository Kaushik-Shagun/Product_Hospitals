import { EnvironmentProviders, Provider, Type } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

export async function openPage(page: Type<unknown>, providers: (Provider | EnvironmentProviders)[], inputs: Record<string, unknown> = {}) {
  TestBed.configureTestingModule({ providers: [provideRouter([]), ...providers] });
  const fixture = TestBed.createComponent(page);
  Object.entries(inputs).forEach(([k, v]) => fixture.componentRef.setInput(k, v));
  const root: HTMLElement = fixture.nativeElement;
  const settle = async () => {
    for (let i = 0; i < 4; i++) {
      await new Promise((done) => setTimeout(done));
      await fixture.whenStable();
    }
  };
  await settle();
  const press = async (text: string, within = '') => {
    [...root.querySelectorAll<HTMLElement>(`${within} button, ${within} a, ${within} tr, ${within} label`)].reverse().find((b) => b.textContent!.trim().startsWith(text))!.click();
    await settle();
  };
  const fill = async (name: string, value: string) => {
    const box = root.querySelector<HTMLInputElement>(`dialog [name="${name}"]`)!;
    box.value = value;
    box.dispatchEvent(new Event('input', { bubbles: true }));
    await settle();
  };
  const save = async () => {
    root.querySelector<HTMLElement>('dialog .yes')!.click();
    await settle();
  };
  const popup = () => root.querySelector('dialog');
  return { root, settle, press, fill, save, popup };
}

export function refusal(errors: Record<string, string[]>) {
  return { status: 400, error: { errors } };
}
