import { describe, expect, it } from 'vitest';
import {
  ORG_PLANS,
  PLANS_FETCHED_AT,
  findPlan,
  formatPlanPrice,
  monthsFreeOnAnnual,
  type OrgPlan,
} from './org-plans';

/** A plan shaped like the snapshot, for the pure formatting/derivation paths. */
function plan(overrides: Partial<OrgPlan> = {}): OrgPlan {
  return {
    plan: 'business',
    interval: 'month',
    unit_amount: 4900,
    currency: 'usd',
    active: true,
    ...overrides,
  };
}

describe('the committed snapshot', () => {
  it('records when it was taken', () => {
    expect(Number.isNaN(Date.parse(PLANS_FETCHED_AT))).toBe(false);
  });

  it('carries both plans on both intervals', () => {
    for (const name of ['business', 'enterprise'] as const) {
      for (const interval of ['month', 'year'] as const) {
        expect(findPlan(name, interval)).toBeDefined();
      }
    }
  });

  it('stores amounts in minor units, as Stripe does', () => {
    for (const p of ORG_PLANS) {
      expect(Number.isInteger(p.unit_amount)).toBe(true);
      expect(p.unit_amount).toBeGreaterThan(0);
    }
  });

  it('stores the currency lower-case, as Stripe returns it', () => {
    for (const p of ORG_PLANS) expect(p.currency).toBe(p.currency.toLowerCase());
  });

  it('prices a year above a month for the same plan', () => {
    for (const name of ['business', 'enterprise'] as const) {
      expect(findPlan(name, 'year')!.unit_amount).toBeGreaterThan(
        findPlan(name, 'month')!.unit_amount,
      );
    }
  });
});

describe('findPlan', () => {
  it('matches on both plan and interval, not just the plan', () => {
    const monthly = findPlan('business', 'month')!;
    const annual = findPlan('business', 'year')!;
    expect(monthly.interval).toBe('month');
    expect(annual.interval).toBe('year');
    expect(monthly).not.toBe(annual);
  });

  it('returns undefined for a combination that does not exist', () => {
    expect(findPlan('business', 'week' as never)).toBeUndefined();
  });
});

describe('formatPlanPrice', () => {
  it('drops the decimals on a whole amount — a pricing page says $49', () => {
    expect(formatPlanPrice(plan({ unit_amount: 4900 }))).toBe('$49');
  });

  it('keeps the decimals when the amount genuinely has them', () => {
    expect(formatPlanPrice(plan({ unit_amount: 4950 }))).toBe('$49.50');
  });

  it('renders whatever currency Stripe reports, not an assumed one', () => {
    // The site once advertised $49 against Prices denominated in EUR for two months.
    expect(formatPlanPrice(plan({ currency: 'eur' }))).toContain('49');
    expect(formatPlanPrice(plan({ currency: 'eur' }))).not.toContain('$');
  });

  it('pins the notation to en-US so the price reads the same in all five languages', () => {
    const pinned = formatPlanPrice(plan());
    // Passing a page locale would yield "49,00 USD" under it and "49,00 $" under de.
    expect(pinned).toBe('$49');
    expect(formatPlanPrice(plan(), 'it-IT')).not.toBe(pinned);
  });

  it('formats every shipped plan without producing a bare number', () => {
    for (const p of ORG_PLANS) expect(formatPlanPrice(p)).toMatch(/\d/);
  });
});

describe('monthsFreeOnAnnual', () => {
  it('derives the claim from the two prices rather than asserting it', () => {
    // Nothing enforced "2 months free"; it is true only while annual == 10 × monthly.
    for (const name of ['business', 'enterprise'] as const) {
      const monthly = findPlan(name, 'month')!;
      const annual = findPlan(name, 'year')!;
      const expected = 12 - annual.unit_amount / monthly.unit_amount;
      const actual = monthsFreeOnAnnual(name);
      if (Number.isInteger(expected) && expected > 0) {
        expect(actual).toBe(expected);
      } else {
        expect(actual).toBeNull();
      }
    }
  });

  it('returns a whole number of months or nothing at all', () => {
    for (const name of ['business', 'enterprise'] as const) {
      const months = monthsFreeOnAnnual(name);
      if (months !== null) {
        expect(Number.isInteger(months)).toBe(true);
        expect(months).toBeGreaterThan(0);
        expect(months).toBeLessThan(12);
      }
    }
  });

  it('returns null for a plan the snapshot does not carry', () => {
    expect(monthsFreeOnAnnual('startup' as never)).toBeNull();
  });
});
