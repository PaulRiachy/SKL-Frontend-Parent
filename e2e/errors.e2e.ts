// C28: the `errors` scenario on every Parent section. Sign in normally, then relaunch on the same session with every GET
// answering 500: the drawer comes from the saved CMS config, each section shows an ErrorState with Try again, and the app
// stays usable. GET /me/children fails too, so a section about the child shows the ChildGate's error, named by its drawer
// key (`examTimetable.error`); the account sections show their own. Slips, fees, meetings, documents: their module's flow.
import { by, element } from 'detox';
import { launch, openFromDrawer, start, visible } from './helpers';

/** Two retries with backoff come before the error; the emulator can need more than 30 s (C28). */
const ERROR_TIMEOUT = 45000;

async function walk(keys: readonly (readonly [key: string, screen: string])[]) {
  await start();
  await launch({ scenario: 'errors', resetDb: false });
  let from = 'home';
  for (const [key, screen] of keys) {
    await openFromDrawer(key, from);
    await visible(`${screen}.error`, ERROR_TIMEOUT);
    await visible(`${screen}.error.retry`);
    from = screen;
  }
  return from;
}

describe('errors scenario', () => {
  it('Home keeps its hero and offers a retry', async () => {
    await start();
    await launch({ scenario: 'errors', resetDb: false });
    await visible('home.hero.menu', 60000);
    await visible('home.error', ERROR_TIMEOUT);
    await element(by.id('home.error.retry')).tap();
    await visible('home.error', ERROR_TIMEOUT);
  });

  it('learning', async () => {
    await walk([
      ['agenda', 'agenda'],
      ['homework', 'homework'],
      ['materials', 'materials'],
      ['timetable', 'timetable'],
      ['calendar', 'calendar'],
      // Last: its drawer key and screen prefix differ, so the header's menu id depends on which ErrorState is up.
      ['examTimetable', 'examTimetable'],
    ]);
  });

  it('results and school life', async () => {
    await walk([
      ['grades', 'grades'],
      ['reportCards', 'reportCards'],
      ['attendance', 'attendance'],
      ['conduct', 'conduct'],
      ['news', 'news'],
      ['messages', 'messages'],
      ['notifications', 'notifications'],
    ]);
  });

  it('account: profiles and help', async () => {
    const last = await walk([
      ['childProfile', 'childProfile'],
      ['profile', 'profile'],
      ['help', 'help'],
    ]);
    // Settings lives on the device: only the notification switches fail.
    await openFromDrawer('settings', last);
    await visible('settings.notifyError', ERROR_TIMEOUT);
  });
});
