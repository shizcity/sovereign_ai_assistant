import { trpc } from "@/lib/trpc";

interface SentinelAvatarProps {
  sentinelId: number | null | undefined;
  size?: "sm" | "md" | "lg";
}

export function SentinelAvatar({ sentinelId, size = "sm" }: SentinelAvatarProps) {
  const { data: allSentinels } = trpc.sentinels.list.useQuery();

  const sentinel = allSentinels?.find((s) => s.id === sentinelId);

  const name  = sentinel?.name ?? "AI";
  const color = (sentinel as any)?.primaryColor ?? "#22d3ee";
  const avatarUrl = (sentinel as any)?.avatarUrl;
  const emoji = (sentinel as any)?.symbolEmoji ?? "✦";

  const sizeClass = size === "lg" ? "w-12 h-12 text-xl" : size === "md" ? "w-10 h-10 text-base" : "w-8 h-8 text-sm";

  return (
    <div
      className={`${sizeClass} rounded-full flex items-center justify-center flex-shrink-0 mt-1 select-none overflow-hidden`}
      style={{
        border: `1.5px solid ${color}66`,
        boxShadow: `0 0 12px ${color}44, 0 0 4px ${color}22`,
      }}
      title={name}
    >
      {avatarUrl ? (
        <img
          src={avatarUrl}
          alt={name}
          className="w-full h-full object-cover"
        />
      ) : (
        <div
          className="w-full h-full flex items-center justify-center font-semibold"
          style={{ background: `${color}22`, color }}
        >
          {emoji}
        </div>
      )}
    </div>
  );
}
