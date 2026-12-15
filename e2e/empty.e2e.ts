// C28: the `empty` scenario on every Parent section whose own flow has no empty case: every list comes back empty and the
// screen says so. Home, fees, slips, meetings, documents and the child profile have theirs in their module's flow.
import { by, element, waitFor } from 'detox';
import { openFromDrawer, start } from './helpers';

const toastGone = () => waitFor(element(by.id('toast'))).not.toBeVisible().withTimeout(10000);

async function walk(steps: readonly (readonly [key: string, screen: string, id: string])[]) {
  await start({ scenario: 'empty' });
  await toastGone();
  let from = 'home';
  for (const [key, screen, id] of steps) {
    await openFromDrawer(key, from);
    await waitFor(element(by.id(id))).toExist().withTimeout(15000);
    from = screen;
  }
}

describe('empty scenario', () => {
  it('learning', async () => {
    await walk([
      ['agenda', 'agenda', 'agenda.nothingYet'],
      ['homework', 'homework', 'homework.empty'],
      ['materials', 'materials', 'materials.empty'],
      ['timetable', 'timetable', 'timetable.empty'],
      ['examTimetable', 'exams', 'exams.empty'],
      ['calendar', 'calendar', 'calendar.empty'],
    ]);
  });

  it('results and school life', async () => {
    await walk([
      ['grades', 'grades', 'grades.empty'],
      ['reportCards', 'reportCards', 'reportCards.empty'],
      ['attendance', 'attendance', 'attendance.empty'],
      ['conduct', 'conduct', 'conduct.empty'],
      ['news', 'news', 'news.empty'],
      ['messages', 'messages', 'messages.empty'],
      ['notifications', 'notifications', 'notifications.empty'],
    ]);
  });
});
