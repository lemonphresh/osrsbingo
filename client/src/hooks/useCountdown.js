import { useEffect, useState } from 'react';

export function formatCountdown(target, now = Date.now()) {
  if (!target) return null;
  const diff = new Date(target) - now;
  if (diff <= 0) return 'Ended';
  const hours = Math.floor(diff / 3_600_000);
  const minutes = Math.floor((diff % 3_600_000) / 60_000);
  const seconds = Math.floor((diff % 60_000) / 1_000);
  if (hours > 48) return `${Math.floor(hours / 24)}d ${hours % 24}h remaining`;
  if (hours > 0) return `${hours}h ${minutes}m ${seconds}s remaining`;
  if (minutes > 0) return `${minutes}m ${seconds}s remaining`;
  return `${seconds}s remaining`;
}

export default function useCountdown(target) {
  const [label, setLabel] = useState(() => formatCountdown(target));

  useEffect(() => {
    if (!target) return undefined;
    const id = setInterval(() => setLabel(formatCountdown(target)), 1_000);
    return () => clearInterval(id);
  }, [target]);

  return label;
}
