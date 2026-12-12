/** Counts actions as totals per day. The person is never recorded. */
export function usageRepository(db) {
  return {
    /** The demo account is left out. Never fails the request it belongs to. */
    async count(user, feature) {
      if (user.username === 'demo') return;
      try {
        await db.run(`INSERT INTO usage_daily (day, feature, uses) VALUES (CURRENT_DATE, $1, 1)
          ON CONFLICT (day, feature) DO UPDATE SET uses = usage_daily.uses + 1`, feature);
      } catch (error) {
        console.error(`Usage was not counted: ${error.message}`);
      }
    },
  };
}
