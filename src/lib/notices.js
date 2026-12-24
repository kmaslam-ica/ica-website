// Announcement types an admin can pick in /admin/ (site.json "notices[].type").
// Shared by the site (Base.astro) and the admin page. Each type says what it is in words, not only by colour.
export const NOTICES = {
  general: { name: 'General', icon: 'bell', lead: '' },
  urgent: { name: 'Urgent alert', icon: 'triangle-alert', lead: 'Urgent:' },
  schedule: { name: 'Schedule change', icon: 'calendar-clock', lead: 'Schedule change:' },
  janazah: { name: 'Janazah', icon: '', lead: "Inna lillahi wa inna ilayhi raji'un." },
  celebration: { name: 'Celebration', icon: 'sparkles', lead: '' },
};
