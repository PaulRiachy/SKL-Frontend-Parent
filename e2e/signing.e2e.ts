// C25: what a parent signs and answers. #23/#24 sign one agenda day with a finger and view it, Sign all for Maya,
// #26 excuse the late arrival, #18 acknowledge the report card, #20/#21 acknowledge and reply to conduct notes (the
// reply is in Messages), Arabic. Mock clock: Mon 16 Nov 2026 09:41.
import { by, element, expect, waitFor } from 'detox';
import { launch, openFromDrawer, scrollTo, start, visible } from './helpers';

const toastGone = () => waitFor(element(by.id('toast'))).not.toBeVisible().withTimeout(10000);
const says = (text: string) => waitFor(element(by.text(text))).toBeVisible().withTimeout(10000);
const heroChild = (name: string) => element(by.text(name).withAncestor(by.id('home.hero.identity')));

async function switchToMaya(): Promise<void> {
  await visible('home.kpi.attendance');
  await element(by.id('home.hero.identity')).tap();
  await visible('childSwitcher.stu-3188');
  await element(by.id('childSwitcher.stu-3188')).tap();
  await waitFor(heroChild('Maya Haddad')).toBeVisible().withTimeout(10000);
  await toastGone();
}

/** Two strokes. A vertical one too: it must draw, not scroll or close the sheet. */
async function drawSignature(): Promise<void> {
  await visible('signSheet.pad');
  await waitFor(element(by.id('signSheet.pad.hint'))).toBeVisible().withTimeout(5000);
  await element(by.id('signSheet.pad')).swipe('right', 'slow', 0.6, 0.2, 0.5);
  await element(by.id('signSheet.pad')).swipe('down', 'slow', 0.6, 0.5, 0.2);
  await expect(element(by.id('signSheet.pad.hint'))).not.toExist();
  await expect(element(by.id('signSheet.pad'))).toBeVisible();
}

/** Scrolls the sign sheet from near its bottom edge: a drag that starts on the pad draws. */
async function scrollSignSheetTo(id: string): Promise<void> {
  // Not 100: at the end of the sheet, rounding can leave a pixel of the last row uncounted (C28: Sign at 99 %).
  await waitFor(element(by.id(id)))
    .toBeVisible(95)
    .whileElement(by.id('signSheet'))
    .scroll(150, 'down', 0.5, 0.85);
  await new Promise(r => setTimeout(r, 600));
}

async function tickAndSign(): Promise<void> {
  await scrollSignSheetTo('signSheet.read');
  await element(by.id('signSheet.read')).tap();
  await scrollSignSheetTo('signSheet.submit');
  await element(by.id('signSheet.submit')).tap();
}

describe('parent signing and replies', () => {
  it('Omar: signs Friday with a finger, then views the signature', async () => {
    await start();
    await toastGone();
    await openFromDrawer('agenda');
    await visible('agenda.toSign');
    await element(by.id('agenda.toSign')).tap();
    await scrollTo('agenda.scroll', 'agenda.sign', 'down', 250, 100);
    await element(by.id('agenda.sign')).tap();
    await drawSignature();
    await tickAndSign();
    await says('Agenda signed ✓');
    await waitFor(element(by.id('agenda.toSign'))).not.toExist().withTimeout(10000);
    await toastGone();
    await scrollTo('agenda.scroll', 'agenda.signature.view', 'down', 250, 100);
    await element(by.id('agenda.signature.view')).tap();
    // The picture is the PNG exported from the pad.
    await visible('signatureSheet.image');
    await element(by.id('signatureSheet.closeButton')).tap();
  });

  it('Maya: signs both days at once', async () => {
    await start();
    await toastGone();
    await switchToMaya();
    await openFromDrawer('agenda');
    await visible('agenda.signAll');
    await element(by.id('agenda.signAll')).tap();
    await drawSignature();
    await tickAndSign();
    await says('2 days signed ✓');
    await waitFor(element(by.id('agenda.toSign'))).not.toExist().withTimeout(10000);
  });

  it('excuses the late arrival with a reason and a document', async () => {
    await start({ stubPicker: true });
    await toastGone();
    await openFromDrawer('attendance');
    await visible('attendance.hero');
    await scrollTo('attendance.scroll', 'attendance.alert.att-8841.explain', 'down', 250, 100);
    await element(by.id('attendance.alert.att-8841.explain')).tap();
    await visible('excuseSheet.reason.medicalAppointment');
    await element(by.id('excuseSheet.reason.medicalAppointment')).tap();
    await scrollTo('excuseSheet', 'excuseSheet.file.files', 'down', 150);
    await element(by.id('excuseSheet.file.files')).tap();
    await scrollTo('excuseSheet', 'excuseSheet.submit', 'down', 150);
    await element(by.id('excuseSheet.submit')).tap();
    await says('Reason sent to the school ✓');
    await waitFor(element(by.text('Change the reason'))).toExist().withTimeout(10000);
  });

  it('acknowledges the report card', async () => {
    await start();
    await toastGone();
    await openFromDrawer('reportCards');
    await waitFor(element(by.text('Signature needed')).atIndex(0)).toBeVisible().withTimeout(10000);
    await element(by.text('Signature needed')).atIndex(0).tap();
    await visible('reportCard.subjects');
    await scrollTo('reportCard.scroll', 'reportCard.acknowledge', 'down', 250, 100);
    await element(by.id('reportCard.acknowledge')).tap();
    await visible('ackSheet.submit');
    await element(by.id('ackSheet.submit')).tap();
    await visible('ackSheet.tick');
    await element(by.id('ackSheet.read')).tap();
    await element(by.id('ackSheet.submit')).tap();
    await says('Report card acknowledged ✓');
    await waitFor(element(by.id('reportCard.acknowledge'))).not.toExist().withTimeout(10000);
  });

  it('conduct: acknowledges a note, replies to another; the reply is in Messages', async () => {
    await start();
    await toastGone();
    await openFromDrawer('conduct');
    await visible('conduct.list');
    await scrollTo('conduct.scroll', 'conduct.note.cn-803.acknowledge', 'down', 200, 100);
    await element(by.id('conduct.note.cn-803.acknowledge')).tap();
    await says('Note acknowledged ✓');
    await toastGone();
    await scrollTo('conduct.scroll', 'conduct.note.cn-802.reply', 'down', 200, 100);
    await element(by.id('conduct.note.cn-802.reply')).tap();
    await visible('replySheet.text');
    await element(by.id('replySheet.text')).replaceText('He will hand it in tomorrow.');
    await element(by.id('replySheet.submit')).tap();
    await says('Reply sent to Ms. Salameh ✓');
    await toastGone();
    await openFromDrawer('messages', 'conduct');
    // The teacher may have answered already, so look inside the chat.
    await waitFor(element(by.text('Ms. Salameh'))).toBeVisible().withTimeout(10000);
    await element(by.text('Ms. Salameh')).tap();
    await waitFor(element(by.text(/.*He will hand it in tomorrow\..*/)).atIndex(0)).toExist().withTimeout(10000);
  });

  it('Arabic: the sign sheet in RTL, drawing included', async () => {
    await start({ language: 'ar' });
    await toastGone();
    await openFromDrawer('agenda');
    await visible('agenda.toSign');
    await element(by.id('agenda.toSign')).tap();
    await scrollTo('agenda.scroll', 'agenda.sign', 'down', 250, 100);
    await element(by.id('agenda.sign')).tap();
    // The "few" plural: Hermes has no Intl.PluralRules (i18n/pluralRules).
    await waitFor(element(by.text('7 حصص'))).toBeVisible().withTimeout(5000);
    await drawSignature();
    await launch(); // back to English for the next file
  });
});
