export function getUnverifiedMemberGroups(teams) {
  return teams
    .map((team) => ({
      teamId: team.teamId,
      teamName: team.teamName,
      members: (team.members || []).filter((member) => !member.username),
    }))
    .filter((team) => team.members.length > 0);
}

export function buildDiscordMentions(groups) {
  return groups
    .flatMap((team) => team.members)
    .map((member) => `<@${member.discordUserId}>`)
    .join(' ');
}
