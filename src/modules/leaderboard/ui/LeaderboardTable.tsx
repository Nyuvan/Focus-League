import { formatCreditedTime, type LeaderboardRow } from "../domain/leaderboard";

export function LeaderboardTable({ rows, ownParticipantId }: { rows: LeaderboardRow[]; ownParticipantId: string }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-left">
        <caption className="visually-hidden">League standings: position, alias, points and credited focus time</caption>
        <thead>
          <tr className="border-b border-rule-strong text-caption text-muted">
            <th scope="col" className="w-28 py-3 pr-4 font-medium">Position</th>
            <th scope="col" className="py-3 pr-4 font-medium">Alias</th>
            <th scope="col" className="w-32 py-3 text-right font-medium">Points</th>
            <th scope="col" className="w-36 py-3 text-right font-medium">Focus time</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const isOwn = row.participantId === ownParticipantId;
            return (
              <tr key={row.participantId} className={`border-b border-rule transition-colors hover:bg-surface-2 ${isOwn ? "bg-surface-2 font-semibold" : ""}`}>
                <td className="numeric py-3.5 pr-4 tabular-nums text-muted">{row.rank}</td>
                <td className="py-3.5 pr-4">
                  {row.alias}
                  {isOwn ? <span className="text-accent-text"> (you)</span> : null}
                </td>
                <td className="numeric py-3.5 text-right font-semibold tabular-nums">{row.points}</td>
                <td className="numeric py-3.5 text-right tabular-nums">{formatCreditedTime(row.minutes)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
