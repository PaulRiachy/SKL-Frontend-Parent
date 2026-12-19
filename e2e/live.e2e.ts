// C49: the parent app against the local backend (hybrid build: `npm.cmd run e2e:build:live`).
// Only flows that can be repeated: each one undoes itself. Once-only actions (slip answer, report-card signature,
// medical review, agenda signature) were checked by hand and are listed in API-DRIFT "C49".
// The password is never in the repo: `$env:SKL_LIVE_PASSWORD` = DEVELOPMENT_SEED_PASSWORD of Apex-School-Backend/.env.
import { by, device, element, expect, waitFor } from 'detox';
import { openFromDrawer, scrollTo, visible } from './helpers';

const EMAIL = 'parent@skl.test';
const MAYA = '01a28ef0-4fe7-7bae-b86e-dcaa20c8d749';
const TEACHER = '01a28ef0-42c6-7e0c-864a-92ae73f3795d';

const toastGone = () => waitFor(element(by.id('toast'))).not.toBeVisible().withTimeout(15000);
const toastSays = (text: string | RegExp) =>
  waitFor(element(by.text(text).withAncestor(by.id('toast')))).toBeVisible().withTimeout(15000);
const says = (text: string | RegExp) => waitFor(element(by.text(text))).toBeVisible().withTimeout(15000);

async function signInLive(): Promise<void> {
  const password = process.env.SKL_LIVE_PASSWORD;
  if (!password) {
    throw new Error('Set SKL_LIVE_PASSWORD (DEVELOPMENT_SEED_PASSWORD in Apex-School-Backend/.env)');
  }
  await device.launchApp({ newInstance: true, launchArgs: { resetDb: true } });
  await visible('signIn.email', 60000);
  await element(by.id('signIn.email')).replaceText(EMAIL);
  await element(by.id('signIn.password')).replaceText(password);
  await element(by.id('signIn.submit')).tap();
  await visible('home.hero.menu', 60000);
}

async function switchToMaya(): Promise<void> {
  await element(by.id('home.hero.identity')).tap();
  await visible(`childSwitcher.${MAYA}`);
  await element(by.id(`childSwitcher.${MAYA}`)).tap();
  await waitFor(element(by.text('Maya Haddad').withAncestor(by.id('home.hero.identity')))).toBeVisible().withTimeout(15000);
  await toastGone();
}

describe('parent app on the local backend', () => {
  beforeAll(signInLive);

  it('meetings: books Maya with the real teacher, moves, then cancels', async () => {
    await switchToMaya();
    await openFromDrawer('meetings');
    await visible('meetings.event', 30000);
    await element(by.id(`meetings.row.${TEACHER}`)).tap();
    await visible('slotSheet.slots.15:00');
    await element(by.id('slotSheet.slots.15:00')).tap();
    await scrollTo('slotSheet', 'slotSheet.submit');
    await element(by.id('slotSheet.submit')).tap();
    await says(/.*1 of 1 booked.*/);
    await toastGone();

    await element(by.id(`meetings.row.${TEACHER}`)).tap();
    await visible('slotSheet.slots.15:45');
    await element(by.id('slotSheet.slots.15:45')).tap();
    await scrollTo('slotSheet', 'slotSheet.submit');
    await element(by.id('slotSheet.submit')).tap();
    await says(/.*Moved.*/);
    await toastGone();

    await element(by.id(`meetings.row.${TEACHER}`)).tap();
    await visible('slotSheet.hint');
    await scrollTo('slotSheet', 'slotSheet.cancel');
    await element(by.id('slotSheet.cancel')).tap();
    await element(by.text('Cancel meeting')).tap();
    await says(/.*0 of 1 booked.*/);
  });

  it('documents: asks for a certificate and sees it listed', async () => {
    await openFromDrawer('documents', 'meetings');
    await visible('documents.new', 30000);
    await element(by.id('documents.new')).tap();
    await visible('documentSheet.type.cert');
    await element(by.id('documentSheet.type.cert')).tap();
    await scrollTo('documentSheet', 'documentSheet.submit');
    await element(by.id('documentSheet.submit')).tap();
    await toastSays(/.*Registrar.*/);
    await waitFor(element(by.text('Enrollment Certificate')).atIndex(0)).toBeVisible().withTimeout(15000);
  });

  it('child profile: authorises a person, sees the duplicate refused, removes the person', async () => {
    await toastGone();
    await openFromDrawer('childProfile', 'documents');
    await visible('childProfile.hero', 30000);
    const person = async () => {
      await scrollTo('childProfile.scroll', 'childProfile.addPerson');
      await element(by.id('childProfile.addPerson')).tap();
      await visible('pickupSheet.fullName');
      await element(by.id('pickupSheet.fullName')).replaceText('Live Check');
      await element(by.id('pickupSheet.relationship')).replaceText('Friend');
      await element(by.id('pickupSheet.phone')).replaceText('+961 70 555 123');
      await element(by.id('pickupSheet.submit')).tap();
    };
    await person();
    await toastSays('Live Check added');
    await toastGone();
    await person();
    await visible('pickupSheet.error');
    await element(by.id('pickupSheet.close')).tap();
    await waitFor(element(by.id('pickupSheet.fullName'))).not.toBeVisible().withTimeout(5000);
    // The ids are UUIDs, so the button is found by its label.
    const remove = element(by.label('Remove Live Check'));
    await waitFor(remove).toBeVisible(100).whileElement(by.id('childProfile.scroll')).scroll(250, 'down');
    await remove.tap();
    await waitFor(element(by.text('Remove Live Check?'))).toBeVisible().withTimeout(5000);
    await element(by.text('Remove')).tap();
    await toastSays('Live Check removed');
  });

  it('slips and fees show the live rows for Maya', async () => {
    await openFromDrawer('slips', 'childProfile');
    await says('School museum visit');
    await openFromDrawer('fees', 'slips');
    await says('Activities fee');
    await expect(element(by.id('fees.payAll'))).toExist();
  });
});
