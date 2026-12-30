export type NexusCallStatus = "ringing" | "active" | "ended" | "missed" | "rejected";
export type CallJoinTransition = "keep-ringing" | "activate" | "already-active" | "already-ended";

/**
 * Resolves the call status transition for a user entering a call room.
 * The caller can open their room without accepting their own invitation.
 */
export function getCallJoinTransition(
  status: NexusCallStatus,
  startedBy: string,
  actorId: string
): CallJoinTransition {
  if (status === "ended" || status === "missed" || status === "rejected") {
    return "already-ended";
  }
  if (status === "ringing" && startedBy === actorId) {
    return "keep-ringing";
  }
  if (status === "ringing") {
    return "activate";
  }
  return "already-active";
}
