// Parent drawer (ARCHITECTURE §4, §7): CMS drawer keys → screens. Routes stay here in code; labels, groups,
// order and badges come from GET /cms/config and GET /badges (for the active child). A key the CMS sends that
// is not listed here is hidden. Keys without a screen yet are placeholders until their card lands.
// `children` is not a route: `childSwitcher` makes it open the #39 sheet (ADR-031).
// The shared S/P screens read the active child themselves (useStudentScope, ADR-032). Detail screens sit in the stack
// of their key, as in the student drawer: the Material viewer in every key that opens files.
import {
  AgendaScreen,
  AttendanceScreen,
  CHAT_ROUTE,
  CalendarScreen,
  ChatScreen,
  ConductScreen,
  ExamTimetableScreen,
  GradesScreen,
  HelpScreen,
  HomeworkScreen,
  MaterialViewerScreen,
  MaterialsScreen,
  MessagesScreen,
  NotificationsScreen,
  ParentHomeScreen,
  ParentProfileScreen,
  REPORT_CARD_ROUTE,
  ReportCardScreen,
  ReportCardsScreen,
  SchoolNewsScreen,
  AnnouncementDetailScreen,
  NEWS_DETAIL_ROUTE,
  SettingsScreen,
  TimetableScreen,
  createPlaceholderScreen,
  createRoleDrawer,
  viewerRouteFor,
  type RoleDrawerScreen,
} from '@skl/shared/index';
import { ParentFeesScreen } from '../features/checkout/screens/ParentFeesScreen';
import { ChildProfileScreen } from '../features/child-profile/screens/ChildProfileScreen';
import { DocumentsScreen } from '../features/parent-services/screens/DocumentsScreen';
import { MeetingsScreen } from '../features/parent-services/screens/MeetingsScreen';
import { SlipsScreen } from '../features/parent-services/screens/SlipsScreen';

export const PARENT_DRAWER_KEYS = [
  'home',
  // Academics
  'agenda',
  'attendance',
  'grades',
  'materials',
  'reportCards',
  'homework',
  'examTimetable',
  'timetable',
  'conduct',
  // Communication
  'messages',
  'notifications',
  'news',
  'meetings',
  // School life
  'calendar',
  'slips',
  'fees',
  'documents',
  // Account
  'profile',
  'childProfile',
  'settings',
  'help',
] as const;

export type ParentDrawerKey = (typeof PARENT_DRAWER_KEYS)[number];

/** Every key has a real screen (C28). */
const BUILT: Partial<Record<ParentDrawerKey, RoleDrawerScreen>> = {
  home: ParentHomeScreen,
  agenda: AgendaScreen,
  attendance: AttendanceScreen,
  grades: GradesScreen,
  materials: { root: MaterialsScreen, details: { [viewerRouteFor('materials')]: MaterialViewerScreen } },
  reportCards: { root: ReportCardsScreen, details: { [REPORT_CARD_ROUTE]: ReportCardScreen } },
  homework: { root: HomeworkScreen, details: { [viewerRouteFor('homework')]: MaterialViewerScreen } },
  examTimetable: ExamTimetableScreen,
  timetable: TimetableScreen,
  conduct: ConductScreen,
  messages: { root: MessagesScreen, details: { [CHAT_ROUTE]: ChatScreen } },
  notifications: NotificationsScreen,
  news: {
    root: SchoolNewsScreen,
    details: { [viewerRouteFor('news')]: MaterialViewerScreen, [NEWS_DETAIL_ROUTE]: AnnouncementDetailScreen },
  },
  meetings: MeetingsScreen,
  calendar: CalendarScreen,
  slips: SlipsScreen,
  fees: ParentFeesScreen,
  documents: DocumentsScreen,
  profile: ParentProfileScreen,
  childProfile: ChildProfileScreen,
  settings: SettingsScreen,
  help: HelpScreen,
};

/** These work with no linked child; the other sections wait for one. */
const WITHOUT_CHILD: readonly ParentDrawerKey[] = ['home', 'notifications', 'profile', 'settings', 'help'];

const screens = Object.fromEntries(
  PARENT_DRAWER_KEYS.map(key => [key, BUILT[key] ?? createPlaceholderScreen(key)]),
) as Record<ParentDrawerKey, RoleDrawerScreen>;

export const ParentDrawer = createRoleDrawer<ParentDrawerKey>({
  screens,
  initialRouteName: 'home',
  childSwitcher: true,
  withoutChild: WITHOUT_CHILD,
});
