// C24: the shared S/P screens in the parent app, for both children. Mock clock: Mon 16 Nov 2026 09:41.
// Omar's agenda day to sign, then every section for Maya; a notification about Maya switches to Maya;
// Message teacher from a homework; My profile; Arabic.
import { by, element, expect, waitFor } from 'detox';
import { openFromDrawer, scrollTo, start, visible } from './helpers';

const toastGone = () => waitFor(element(by.id('toast'))).not.toBeVisible().withTimeout(10000);
const heroChild = (name: string) => element(by.text(name).withAncestor(by.id('home.hero.identity')));

async function switchToMaya(): Promise<void> {
  await visible('home.kpi.attendance');
  await element(by.id('home.hero.identity')).tap();
  await visible('childSwitcher.stu-3188');
  await element(by.id('childSwitcher.stu-3188')).tap();
  await waitFor(heroChild('Maya Haddad')).toBeVisible().withTimeout(10000);
  await toastGone();
}

/** The header's second line names the child. (Detox: a regex with withAncestor never matches.) */
async function headerNames(key: string, child: string): Promise<void> {
  await visible(`${key}.subtitle`);
  const { text } = (await element(by.id(`${key}.subtitle`)).getAttributes()) as { text?: string };
  if (!text?.includes(child)) {
    throw new Error(`${key}: the header says "${text}", not ${child}`);
  }
}

describe('shared screens, parent', () => {
  it('Omar: the agenda day to sign, the late arrival, the report card to sign, fees', async () => {
    await start();
    await toastGone();
    await openFromDrawer('agenda');
    await visible('agenda.toSign');
    await element(by.id('agenda.toSign')).tap();
    await waitFor(element(by.id('agenda.dayTitle'))).toHaveText('Fri 13 Nov').withTimeout(10000);
    await openFromDrawer('attendance', 'agenda');
    await visible('attendance.hero');
    await waitFor(element(by.id('attendance.alert.att-8841'))).toExist().withTimeout(10000);
    await openFromDrawer('reportCards', 'attendance');
    await waitFor(element(by.text('Signature needed')).atIndex(0)).toBeVisible().withTimeout(10000);
    await openFromDrawer('fees', 'reportCards');
    await visible('fees.hero');
    await expect(element(by.id('fees.managed'))).not.toExist();
  });

  it('Maya: every section shows her data', async () => {
    await start();
    await toastGone();
    await switchToMaya();
    const steps: [key: string, testID: string, from: string][] = [
      ['grades', 'grades.hero', 'home'],
      ['homework', 'homework.card.hw-503', 'grades'],
      ['messages', 'messages.row.cnv-97', 'homework'],
      ['timetable', 'timetable.header', 'messages'],
      ['calendar', 'calendar.header', 'timetable'],
      ['conduct', 'conduct.list', 'calendar'],
      ['materials', 'materials.header', 'conduct'],
    ];
    for (const [key, testID, from] of steps) {
      await openFromDrawer(key, from);
      await visible(testID);
      await headerNames(key, 'Maya');
    }
  });

  it('a notification about Maya switches to her, then opens its screen', async () => {
    await start();
    await toastGone();
    await openFromDrawer('notifications');
    await visible('notifications.row.ntf-43');
    await element(by.id('notifications.row.ntf-43')).tap();
    await headerNames('materials', 'Maya Haddad');
  });

  it('homework → Message teacher: a new chat about Omar', async () => {
    await start();
    await toastGone();
    await openFromDrawer('homework');
    await visible('homework.stats');
    await scrollTo('homework.scroll', 'homework.card.hw-366');
    await element(by.id('homework.card.hw-366')).tap();
    await visible('homeworkSheet.messageTeacher');
    await element(by.id('homeworkSheet.messageTeacher')).tap();
    await visible('chat.newThreadHint');
    await waitFor(element(by.text(/.*about Omar.*/))).toBeVisible().withTimeout(5000);
    await element(by.id('chat.composer.input')).replaceText('Bonjour');
    await element(by.id('chat.composer.send')).tap();
    await waitFor(element(by.text('Bonjour'))).toBeVisible().withTimeout(5000);
  });

  it('my profile lists both children', async () => {
    await start();
    await toastGone();
    await openFromDrawer('profile');
    await visible('profile.hero');
    await waitFor(element(by.id('profile.children.stu-3188'))).toExist().withTimeout(5000);
  });

  it('Arabic: agenda and homework in RTL', async () => {
    await start({ language: 'ar' });
    await toastGone();
    await openFromDrawer('agenda');
    await visible('agenda.toSign');
    await openFromDrawer('homework', 'agenda');
    await visible('homework.stats');
  });
});
