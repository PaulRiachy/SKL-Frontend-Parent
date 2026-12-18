// C26: #30 pay a selection (#31 checkout, receipt), a declined card and then a good one, #42/#43 sign the trip slip and
// find its fee, decline a slip, the empty and errors scenarios, Arabic. Mock clock: Mon 16 Nov 2026 09:41.
import { by, element, expect, waitFor } from 'detox';
import { launch, openFromDrawer, scrollTo, signIn, start, visible, DEMO_LOGINS, HOME_READY } from './helpers';

const toastGone = () => waitFor(element(by.id('toast'))).not.toBeVisible().withTimeout(10000);
const says = (text: string | RegExp) => waitFor(element(by.text(text))).toBeVisible().withTimeout(10000);

/** Scrolls an open sheet until `id` shows, starting above its bottom edge. */
async function scrollSheetTo(sheet: string, id: string): Promise<void> {
  await waitFor(element(by.id(id))).toBeVisible(95).whileElement(by.id(sheet)).scroll(150, 'down', 0.5, 0.6);
  await new Promise(r => setTimeout(r, 600));
}

describe('fees, checkout and permission slips', () => {
  it('30 + 31 + 32: pays the bus, opens the receipt, and finds it in History (no receipt there)', async () => {
    await start({ stubExternal: true });
    await toastGone();
    await openFromDrawer('fees');
    await visible('fees.payAll');
    await scrollTo('fees.scroll', 'fees.row.fee-1');
    await element(by.id('fees.row.fee-1')).tap();
    await says('Pay selected · $320');
    await element(by.id('fees.paySelected')).tap();
    await visible('checkout.card.4242');
    await scrollSheetTo('checkout', 'checkout.pay');
    await element(by.id('checkout.pay')).tap();
    await visible('checkout.receipt');
    await expect(element(by.text('ARZ-FO-1112'))).toBeVisible();
    await element(by.id('checkout.download')).tap();
    await says('Receipt opened (PDF)');
    await element(by.id('checkout.finish')).tap();
    await waitFor(element(by.id('fees.row.fee-1'))).not.toExist().withTimeout(10000);
    await toastGone();
    await element(by.id('fees.tabs.paid')).tap();
    await scrollTo('fees.scroll', 'fees.row.fee-1');
    // History has no receipt button: the backend can't reopen an old one (ADR-054).
    await visible('fees.row.fee-1');
  });

  it('31: a declined card pays nothing, another card pays everything', async () => {
    await start();
    await toastGone();
    await openFromDrawer('fees');
    await visible('fees.payAll');
    await element(by.id('fees.payAll')).tap();
    await scrollSheetTo('checkout', 'checkout.addCard');
    await element(by.id('checkout.addCard')).tap();
    await visible('addCard.number');
    await element(by.id('addCard.holder')).replaceText('Fadi Haddad');
    await element(by.id('addCard.number')).replaceText('4000000000000002');
    await element(by.id('addCard.expiry')).replaceText('0330');
    await element(by.id('addCard.cvc')).replaceText('123');
    await scrollSheetTo('checkout', 'addCard.submit');
    await element(by.id('addCard.submit')).tap();
    await visible('checkout.card.0002');
    await toastGone();
    await scrollSheetTo('checkout', 'checkout.pay');
    await element(by.id('checkout.pay')).tap();
    await says('The bank declined this card. Nothing was paid. Try another card.');
    await waitFor(element(by.id('checkout.card.4242'))).toBeVisible(95).whileElement(by.id('checkout')).scroll(150, 'up', 0.5, 0.4);
    await element(by.id('checkout.card.4242')).tap();
    await scrollSheetTo('checkout', 'checkout.pay');
    await element(by.id('checkout.pay')).tap();
    await visible('checkout.receipt');
    await element(by.id('checkout.finish')).tap();
    await visible('fees.invoices.empty');
    await expect(element(by.id('fees.payAll'))).not.toExist();
  });

  it('42 + 43: signs the trip, its $15 is in Fees; declines the media consent', async () => {
    await start();
    await toastGone();
    await openFromDrawer('slips');
    await visible('slips.card.slip-s2.decline');
    await element(by.id('slips.card.slip-s2.decline')).tap();
    await says('Decline this slip?');
    // The alert is its own window, so the card's button with the same label isn't matched.
    await element(by.text('Decline')).tap();
    await says('Response sent to the school');
    await toastGone();
    await scrollTo('slips.scroll', 'slips.card.slip-s1.sign');
    await element(by.id('slips.card.slip-s1.sign')).tap();
    await visible('slipSheet.details');
    await scrollSheetTo('slipSheet', 'slipSheet.consent');
    await element(by.id('slipSheet.consent')).tap();
    await scrollSheetTo('slipSheet', 'slipSheet.submit');
    await element(by.id('slipSheet.submit')).tap();
    await says('Slip signed · $15 added to Fees');
    await toastGone();
    await openFromDrawer('fees', 'slips');
    await says('$1,785');
    await waitFor(element(by.text('National Museum of Beirut'))).toBeVisible().whileElement(by.id('fees.scroll')).scroll(200, 'down');
  });

  it('errors: both sections show their error', async () => {
    await start();
    await launch({ scenario: 'errors', resetDb: false });
    await visible('home.hero.menu', 60000);
    await openFromDrawer('slips');
    await visible('slips.error', 30000);
    await openFromDrawer('fees', 'slips');
    await visible('fees.error', 30000);
  });

  it('empty: nothing to sign, nothing to pay', async () => {
    await start({ scenario: 'empty' });
    await openFromDrawer('slips');
    await visible('slips.empty');
    await openFromDrawer('fees', 'slips');
    await visible('fees.empty');
  });

  it('Arabic: slips, the sign sheet and the checkout', async () => {
    await launch({ language: 'ar' });
    await signIn(DEMO_LOGINS.parent);
    await visible(HOME_READY);
    await toastGone();
    await openFromDrawer('slips');
    await scrollTo('slips.scroll', 'slips.card.slip-s1.sign');
    await element(by.id('slips.card.slip-s1.sign')).tap();
    await visible('slipSheet.details');
    await element(by.id('slipSheet.close')).tap();
    await waitFor(element(by.id('slipSheet.details'))).not.toBeVisible().withTimeout(5000);
    await openFromDrawer('fees', 'slips');
    await visible('fees.payAll');
    await element(by.id('fees.payAll')).tap();
    await visible('checkout.card.4242');
  });
});
