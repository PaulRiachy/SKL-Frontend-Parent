// C23 #04 Home (parent) and #39 Child switcher: both children, from the hero, the drawer and the Home tile;
// the choice survives a restart; Arabic.
import { by, device, element, expect, waitFor } from 'detox';
import { launch, openFromDrawer, scrollTo, start, visible } from './helpers';

const toastGone = () => waitFor(element(by.id('toast'))).not.toBeVisible().withTimeout(10000);

/** In the hero, not the sheet: its cards carry the same names. */
const heroChild = (name: string) => element(by.text(name).withAncestor(by.id('home.hero.identity')));

async function pickMaya(): Promise<void> {
  await visible('childSwitcher.stu-3188');
  await element(by.id('childSwitcher.stu-3188')).tap();
  await waitFor(heroChild('Maya Haddad')).toBeVisible().withTimeout(10000);
}

describe('parent home and child switcher', () => {
  it('shows Omar first: KPIs, quick access, for-child rows, activity, fees', async () => {
    await start();
    await visible('home.kpi.attendance');
    await expect(heroChild('Omar Haddad')).toBeVisible();
    console.log('SHOT', await device.takeScreenshot('parent-home-top'));
    await toastGone();
    await scrollTo('home.scroll', 'home.forChild.missingHomework');
    await visible('home.mini.header');
    console.log('SHOT', await device.takeScreenshot('parent-home-for-child'));
    await scrollTo('home.scroll', 'home.fees');
    console.log('SHOT', await device.takeScreenshot('parent-home-fees'));
  });

  it('switches to Maya from the hero and keeps her after a restart', async () => {
    await start();
    await visible('home.kpi.attendance');
    await element(by.id('home.hero.identity')).tap();
    await visible('childSwitcher.stu-1041.selected');
    console.log('SHOT', await device.takeScreenshot('child-switcher'));
    await pickMaya();
    await visible('home.kpi.attendance');
    console.log('SHOT', await device.takeScreenshot('parent-home-maya'));
    await toastGone();
    await scrollTo('home.scroll', 'home.forChild.permissionSlip');
    await expect(element(by.id('home.forChild.missingHomework'))).not.toExist();

    await launch({ resetDb: false });
    await waitFor(heroChild('Maya Haddad')).toBeVisible().withTimeout(60000);
  });

  it('the drawer row opens the switcher over the current section', async () => {
    await start();
    await visible('home.kpi.attendance');
    await toastGone();
    await openFromDrawer('children');
    await pickMaya();
  });

  it('the Home tile opens the switcher too', async () => {
    await start();
    await toastGone();
    await scrollTo('home.scroll', 'home.quick.tile.children', 'down', 150, 100);
    await element(by.id('home.quick.tile.children')).tap();
    await pickMaya();
  });

  it('empty scenario: both lists say so', async () => {
    await start({ scenario: 'empty' });
    await toastGone();
    await scrollTo('home.scroll', 'home.recent.none');
  });

  it('Arabic: Home and the switcher in RTL', async () => {
    await start({ language: 'ar' });
    await visible('home.kpi.attendance');
    console.log('SHOT', await device.takeScreenshot('parent-home-ar'));
    await element(by.id('home.hero.identity')).tap();
    await visible('childSwitcher.stu-3188');
    console.log('SHOT', await device.takeScreenshot('child-switcher-ar'));
  });
});
