export function canRemoveAdminRole(
	adminCount: number,
	sessionUserId: string,
	targetUserId: string,
): boolean {
	return !(adminCount <= 1 && sessionUserId === targetUserId);
}
