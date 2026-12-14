// C27: #44/#45 book a teacher, move the booking, see the clash from the other child, cancel; #46/#47 ask for a document;
// the empty and errors scenarios, Arabic. Mock clock: Mon 16 Nov 2026 09:41.
import { by, element, expect, waitFor } from 'detox';
import { launch, openFromDrawer, scrollTo, signIn, start, visible, DEMO_LOGINS, HOME_READY } from './helpers';

const toastGone = () => waitFor(element(by.id('toast'))).not.toBeVisible().withTimeout(10000);
/** Times inside a sentence carry bidi marks: match around them. */
const says = (text: string | RegExp) => waitFor(element(by.text(text))).toBeVisible().withTimeout(10000);

describe('meetings and document requests', () => {
  it('44 + 45: books Mr. Itani, moves it, sees the clash for Maya, cancels', async () => {
    await start();
    await toastGone();
    await openFromDrawer('meetings');
    await visible('meetings.event');
    await says('1 of 8 booked for Omar');
    await element(by.id('meetings.row.u-302')).tap();
    await visible('slotSheet.slots.15:40');
    await element(by.id('slotSheet.slots.15:40')).tap();
    await scrollTo('slotSheet', 'slotSheet.submit');
    await element(by.id('slotSheet.submit')).tap();
    await says('2 of 8 booked for Omar');
    await toastGone();

    await element(by.id('meetings.row.u-302')).tap();
    await visible('slotSheet.slots.15:50');
    await element(by.id('slotSheet.slots.15:50')).tap();
    await scrollTo('slotSheet', 'slotSheet.submit');
    await element(by.id('slotSheet.submit')).tap();
    await says(/.*Moved Mr\. Itani.*/);
    await says('2 of 8 booked for Omar');
    await toastGone();

    // Maya's teachers can't be booked at 15:50 now.
    await openFromDrawer('children', 'meetings');
    await visible('childSwitcher.stu-3188');
    await element(by.id('childSwitcher.stu-3188')).tap();
    await visible('meetings.row.u-309');
    await toastGone();
    await element(by.id('meetings.row.u-309')).tap();
    await visible('slotSheet.slots.15:50');
    await expect(element(by.label('15:50, You have another meeting'))).toExist();
    await element(by.id('slotSheet.close')).tap();
    await waitFor(element(by.id('slotSheet.slots'))).not.toBeVisible().withTimeout(5000);
  });

  it('45: cancelling asks first', async () => {
    await start();
    await toastGone();
    await openFromDrawer('meetings');
    await visible('meetings.row.u-301');
    await element(by.id('meetings.row.u-301')).tap();
    await visible('slotSheet.hint');
    await scrollTo('slotSheet', 'slotSheet.cancel');
    await element(by.id('slotSheet.cancel')).tap();
    await says('Cancel this meeting?');
    await element(by.text('Cancel meeting')).tap();
    await says('0 of 8 booked for Omar');
  });

  it('46 + 47: asks for two transcripts', async () => {
    await start();
    await toastGone();
    await openFromDrawer('documents');
    await visible('documents.card.doc-002');
    await element(by.id('documents.new')).tap();
    await visible('documentSheet.type.transcript');
    await element(by.id('documentSheet.type.transcript')).tap();
    await scrollTo('documentSheet', 'documentSheet.copies');
    await element(by.id('documentSheet.copies')).replaceText('2');
    await scrollTo('documentSheet', 'documentSheet.submit');
    await element(by.id('documentSheet.submit')).tap();
    await says('Request sent to the Registrar');
    await says('Transcript of marks');
  });

  it('errors: both sections show their error', async () => {
    await start();
    await launch({ scenario: 'errors', resetDb: false });
    await visible('home.hero.menu', 60000);
    await openFromDrawer('meetings');
    await visible('meetings.error', 30000);
    await openFromDrawer('documents', 'meetings');
    await visible('documents.error', 30000);
  });

  it('empty: no meetings; a first document can still be asked for', async () => {
    await start({ scenario: 'empty' });
    await openFromDrawer('meetings');
    await visible('meetings.empty');
    await openFromDrawer('documents', 'meetings');
    await visible('documents.empty');
    await element(by.text('New request')).tap();
    await visible('documentSheet.type.schoolCertificate');
  });

  it('Arabic: the slots and the request form', async () => {
    await launch({ language: 'ar' });
    await signIn(DEMO_LOGINS.parent);
    await visible(HOME_READY);
    await toastGone();
    await openFromDrawer('meetings');
    await visible('meetings.row.u-301');
    await element(by.id('meetings.row.u-301')).tap();
    await visible('slotSheet.slots.15:20');
    await element(by.id('slotSheet.close')).tap();
    await waitFor(element(by.id('slotSheet.slots'))).not.toBeVisible().withTimeout(5000);
    await openFromDrawer('documents', 'meetings');
    await visible('documents.card.doc-002');
    await element(by.id('documents.new')).tap();
    await visible('documentSheet.type.transcript');
  });
});
