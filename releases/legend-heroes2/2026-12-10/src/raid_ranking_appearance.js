export const isRaidSaveId = id => /^(?:[a-f0-9]{64}|[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12})$/.test(id);
export const isRaidAccountSlot = key => typeof key === 'string' && key.startsWith('typing_rpg_save_v3::firebase::') && isRaidSaveId(key.split('::').at(-1));

// Only cosmetic IDs and their two foil switches belong in a shared portrait.
export function raidRankingAppearance(state) {
  const id = value => typeof value === 'string' && /^[A-Za-z0-9_.-]{1,100}$/.test(value) ? value : '';
  return {
    avatar: id(state?.avatar) || id(state?.player?.avatar),
    avatarBackground: id(state?.avatarBackground) || 'default',
    avatarDecoration: id(state?.avatarDecoration),
    avatarHolographic: state?.avatarHolographic === true,
    avatarBackgroundHolographic: state?.avatarBackgroundHolographic === true,
  };
}

// The save transaction has already committed. A raid outage must not block saves.
export function createRaidAppearancePublisher(send, isCurrent, schedule = setTimeout) {
  const pending = new Map();
  const known = new Map();
  let running = false;
  let timer;
  let delay = 1000;
  function wake(wait) {
    if (!running && timer == null && pending.size) timer = schedule(flush, wait);
  }
  async function flush() {
    timer = undefined;
    if (!isCurrent()) { pending.clear(); known.clear(); return; }
    running = true;
    const batch = [...pending.values()].slice(0, 100);
    let retry = 0;
    try {
      await send(batch);
      for (const row of batch) if (pending.get(row.key) === row) pending.delete(row.key);
      delay = 1000;
    } catch {
      retry = delay;
      delay = Math.min(60000, delay * 2);
    } finally {
      running = false;
      wake(retry);
    }
  }
  return (key, revision, state, refreshed = false) => {
    if (!isRaidAccountSlot(key) || !Number.isSafeInteger(revision) || revision < 1) return;
    const appearance = state ? raidRankingAppearance(state) : null;
    const signature = JSON.stringify(appearance);
    const previous = known.get(key);
    if (previous && revision <= previous.revision) return;
    known.set(key, {revision, signature});
    if (!refreshed && previous?.signature === signature && !pending.has(key)) return;
    pending.set(key, {key, revision, appearance});
    wake(0);
  };
}
