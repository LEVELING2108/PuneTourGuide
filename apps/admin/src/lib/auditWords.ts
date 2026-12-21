/** What each audit action means, in words; anything new still shows, as its code. The Audit page and the search box share them. */
export const ACTIONS: Record<string, string> = {
  'admin.login': 'Signed in',
  'admin.login.failed': 'Sign-in failed',
  'admin.logout': 'Signed out',
  'admin.setup': 'Set up their account',
  'admin.created': 'Account created',
  'admin.setup.relinked': 'Got a new setup link',
  'admin.invite': 'Invited an admin',
  'admin.invite.resend': 'Sent an invite again',
  'admin.role': 'Changed an admin’s role',
  'admin.disable': 'Disabled an admin',
  'admin.enable': 'Enabled an admin again',
  'role.edit': 'Changed what a role can do',
  'user.search': 'Searched users by contact',
  'user.view': 'Opened a profile',
  'user.reveal': 'Revealed a contact detail',
  'user.password.reset': 'Sent a password reset',
  'user.signout': 'Signed a user out everywhere',
  'user.suspend': 'Suspended an account',
  'user.restore': 'Restored an account',
  'user.export': 'Exported users as CSV',
  'user.delete': 'Deleted an account',
  'sos.view': 'Opened an SOS alert',
  'share.view': 'Opened a live share',
  'place.create': 'Added a place (draft)',
  'place.edit': 'Edited a place',
  'place.publish': 'Published a place',
  'place.hide': 'Hid a place',
  'place.show': 'Showed a place again',
  'place.discard': 'Deleted a draft place',
  'place.reports.fix': 'Fixed what people reported',
  'place.reports.dismiss': 'Dismissed user reports',
};

/** Actions whose words contain what was typed, for the search box. */
export function actionsMatching(q: string) {
  const words = q.trim().toLowerCase();
  if (words.length < 3) return [];
  return Object.entries(ACTIONS)
    .filter(([, label]) => label.toLowerCase().replace(/’/g, "'").includes(words.replace(/’/g, "'")))
    .map(([action]) => action)
    .slice(0, 20);
}
