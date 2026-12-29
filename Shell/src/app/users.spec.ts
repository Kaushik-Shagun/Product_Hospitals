import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { AuthService } from '@kaushik-shagun/hms-core';
import { openPage } from '../../../Shared/testing';
import { Users } from './users';

const user = { id: 'u1', userName: 'rekha@example.test', displayName: 'Rekha', email: null, phone: null, isActive: true, isClientAdmin: false, lastSignInAt: null, moduleRoles: [], mfaEnabled: false };

async function start() {
  const opening = openPage(Users, [provideHttpClient(), provideHttpClientTesting(), { provide: AuthService, useValue: { portal: 'hospital' } }]);
  await new Promise((done) => setTimeout(done));
  const http = TestBed.inject(HttpTestingController);
  const list = async () => {
    await new Promise((done) => setTimeout(done, 5));
    http.expectOne('/api/identity/users').flush([user]);
  };
  http.expectOne('/api/identity/users/departments').flush([{ code: 'MAIN', name: 'City', type: 'hospital', isActive: true, modules: ['ipd'] }]);
  await list();
  const page = await opening;
  await page.settle();
  return { ...page, http, list };
}

describe('Staff user popups', () => {
  it('shows the temporary password in a popup that only its button closes', async () => {
    const { press, fill, save, popup, settle, http, list } = await start();
    await press('Add user');
    await fill('displayName', 'Asha');
    await fill('userName', 'asha@example.test');
    await save();
    http.expectOne({ method: 'POST', url: '/api/identity/users' }).flush({ user: { ...user, userName: 'asha@example.test' }, temporaryPassword: 'made-up' });
    await list();
    await settle();
    popup()!.dispatchEvent(new Event('cancel', { cancelable: true }));
    await settle();
    expect(popup()!.querySelector('code')!.textContent).toBe('made-up');
    expect(popup()!.querySelector('.x')).toBeNull();
    await save();
    expect(popup()).toBeNull();
  });

  it('asks before a password is reset', async () => {
    const { press, popup, settle, http } = await start();
    await press('Reset password');
    expect(popup()!.textContent).toContain('signed out everywhere');
    await press('Cancel', 'dialog');
    await settle();
    expect(popup()).toBeNull();
    http.verify();
  });
});
