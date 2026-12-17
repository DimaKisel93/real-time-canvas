import type { PresenceUser } from '../../../entities/canvasElement/model';

interface OnlineUsersProps {
  onlineUsers: PresenceUser[];
}

export function OnlineUsers({ onlineUsers }: OnlineUsersProps) {
  return (
    <ul className="list-disc ml-5 space-y-1">
      {onlineUsers.map((u) => (
        <li key={u.id}>{u.displayName}</li>
      ))}
    </ul>
  );
}