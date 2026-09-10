// A bounded illustration, not the production Swift scheduler.
// Each day can hold two one-hour sessions. Reserve Sunday when possible.
export function distributeHours(hours, busyDays = [], safeZone = true) {
  const count = Math.max(1, Math.min(10, Math.round(Number(hours) || 1)));
  const busy = new Set(busyDays);
  const available = Array.from({ length: 7 }, (_, day) => day).filter(day => !busy.has(day));
  const preferred = available.filter(day => !safeZone || day < 6);
  const usable = preferred.length * 2 >= count ? preferred : available;
  const loads = Array(7).fill(0);
  const placed = Math.min(count, usable.length * 2);
  const distinct = Math.min(placed, usable.length);
  // Use the extent of the available window before adding a second session.
  for (let i = 0; i < distinct; i++) {
    const position = distinct === 1 ? 0 : Math.round(i * (usable.length - 1) / (distinct - 1));
    loads[usable[position]]++;
  }
  for (let i = distinct; i < placed; i++) {
    const day = usable.find(day => loads[day] < 2);
    loads[day]++;
  }
  return { loads, placed, shortfall: count - placed, usedSafeZone: safeZone && loads[6] > 0 };
}
