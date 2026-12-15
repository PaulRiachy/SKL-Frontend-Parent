// C28: #40 Child profile and #41 Authorise a person on the mock backend: Omar's health and contacts, ask the nurse for a
// review, authorise a person, remove one after the native confirmation, Maya's allergy after a switch, and the empty
// pickup list.
import { by, element, expect, waitFor } from 'detox';
import { openFromDrawer, scrollTo, start, visible } from './helpers';

const toastGone = () => waitFor(element(by.id('toast'))).not.toBeVisible().withTimeout(10000);
const toastSays = (text: string) =>
  waitFor(element(by.text(text).withAncestor(by.id('toast')))).toBeVisible().withTimeout(10000);

describe('child profile', () => {
  it("Omar: health, contacts, the nurse review and the pickup list", async () => {
    await start();
    await toastGone();
    await openFromDrawer('childProfile');
    await visible('childProfile.hero');
    await visible('childProfile.health.notes');
    await expect(element(by.text('O+'))).toBeVisible();

    await scrollTo('childProfile.scroll', 'childProfile.updateMedical');
    await element(by.id('childProfile.updateMedical')).tap();
    await toastSays('Update request sent to the school nurse');
    await visible('childProfile.reviewOpen');

    await scrollTo('childProfile.scroll', 'childProfile.contacts.call.0');
    await scrollTo('childProfile.scroll', 'childProfile.addPerson');
    await element(by.id('childProfile.addPerson')).tap();
    await visible('pickupSheet.fullName');
    await element(by.id('pickupSheet.fullName')).replaceText('Joanna Haddad');
    await element(by.id('pickupSheet.relationship')).replaceText('Aunt');
    await element(by.id('pickupSheet.phone')).replaceText('+961 70 987 654');
    await element(by.id('pickupSheet.submit')).tap();
    await toastSays('Joanna Haddad added');
    await waitFor(element(by.text('Joanna Haddad'))).toExist().withTimeout(10000);
    await toastGone();

    await scrollTo('childProfile.scroll', 'childProfile.pickups.remove.pk-2');
    await element(by.id('childProfile.pickups.remove.pk-2')).tap();
    await waitFor(element(by.text('Remove Georges Haddad?'))).toBeVisible().withTimeout(5000);
    await element(by.text('Remove')).tap();
    await toastSays('Georges Haddad removed');
    await waitFor(element(by.id('childProfile.pickups.pk-2'))).not.toExist().withTimeout(10000);
  });

  it('a duplicate stays in the sheet with its message', async () => {
    await start();
    await toastGone();
    await openFromDrawer('childProfile');
    await scrollTo('childProfile.scroll', 'childProfile.addPerson');
    await element(by.id('childProfile.addPerson')).tap();
    await visible('pickupSheet.fullName');
    await element(by.id('pickupSheet.fullName')).replaceText('Someone');
    await element(by.id('pickupSheet.relationship')).replaceText('Uncle');
    await element(by.id('pickupSheet.phone')).replaceText('+961 71 330 912');
    await element(by.id('pickupSheet.submit')).tap();
    await visible('pickupSheet.error');
  });

  it("Maya: the switch button and her peanut allergy", async () => {
    await start();
    await toastGone();
    await openFromDrawer('childProfile');
    await visible('childProfile.switchChild');
    await element(by.id('childProfile.switchChild')).tap();
    await visible('childSwitcher.stu-3188');
    await element(by.id('childSwitcher.stu-3188')).tap();
    await waitFor(element(by.text('Maya Haddad'))).toBeVisible().withTimeout(10000);
    await waitFor(element(by.text('Peanuts'))).toBeVisible().withTimeout(10000);
  });

  it('empty scenario: only the parents can pick up', async () => {
    await start({ scenario: 'empty' });
    await toastGone();
    await openFromDrawer('childProfile');
    await visible('childProfile.hero');
    await scrollTo('childProfile.scroll', 'childProfile.pickups.empty');
  });
});
