// Discord CDN avatar URL for a site user, or undefined if they have none
// (callers fall back to initials).
export function discordAvatarUrl(user, size = 64) {
  return user?.discordAvatar && user?.discordUserId
    ? `https://cdn.discordapp.com/avatars/${user.discordUserId}/${user.discordAvatar}.png?size=${size}`
    : undefined;
}

export function memberName(member) {
  const u = member?.user;
  return u?.rsn || u?.displayName || u?.username || 'Detective';
}
