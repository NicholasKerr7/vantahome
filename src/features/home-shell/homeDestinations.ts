/** Only secondary destinations belong in More. The main dock owns the primary sections. */
export const HOME_MENU_PAGES = [
  { title: 'House', description: 'The spaces, people, and preferences that make it yours.', items: [
    { id: 'rooms', title: 'Rooms', detail: 'Organize your spaces', icon: 'grid-outline' },
    { id: 'cameras', title: 'Cameras', detail: 'Camera Center & activity', icon: 'videocam-outline' },
    { id: 'household', title: 'Household', detail: 'Profile & permissions', icon: 'people-outline' },
    { id: 'settings', title: 'Settings', detail: 'Your preferences', icon: 'options-outline' },
  ] },
  { title: 'Connections', description: 'Bring your home and its services together.', items: [
    { id: 'integrations', title: 'Integrations', detail: 'Assistants & bridges', icon: 'link-outline' },
    { id: 'health', title: 'Device Health', detail: 'Connections & care', icon: 'pulse-outline' },
  ] },
  { title: 'Activity', description: 'Keep up with what is happening at home.', items: [
    { id: 'notifications', title: 'Notifications', detail: 'What needs attention', icon: 'notifications-outline' },
    { id: 'activity', title: 'Command activity', detail: 'Delivery & failures', icon: 'pulse-outline' },
    { id: 'audit', title: 'History', detail: 'Your home’s audit log', icon: 'time-outline' },
  ] },
] as const;

export type HomeDestination = (typeof HOME_MENU_PAGES)[number]['items'][number]['id'];
