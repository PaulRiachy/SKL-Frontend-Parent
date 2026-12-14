// Parent drawer (ARCHITECTURE §4, §7): CMS drawer keys → screens. Routes stay here in code; labels, groups,
// order and badges come from GET /cms/config and GET /badges (for the active child). A key the CMS sends that
// is not listed here is hidden. Keys without a screen yet are placeholders until their card lands.
// `children` is not a route: `childSwitcher` makes it open the #39 sheet (ADR-031).
import { ParentHomeScreen, createPlaceholderScreen, createRoleDrawer, type RoleDrawerScreen } from '@skl/shared/index';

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

/** Keys with a real screen. The shared screens come with C24, the parent-only ones with C25–C28. */
const BUILT: Partial<Record<ParentDrawerKey, RoleDrawerScreen>> = {
  home: ParentHomeScreen,
};

const screens = Object.fromEntries(
  PARENT_DRAWER_KEYS.map(key => [key, BUILT[key] ?? createPlaceholderScreen(key)]),
) as Record<ParentDrawerKey, RoleDrawerScreen>;

export const ParentDrawer = createRoleDrawer<ParentDrawerKey>({ screens, initialRouteName: 'home', childSwitcher: true });
