import { describe, expect, it } from 'vitest';
import {
  PHONE_CAPABILITIES,
  availableCapabilities,
  phoneFaq,
  type PhoneCapabilityKey,
} from './phone-capabilities';

const KEYS = Object.keys(PHONE_CAPABILITIES) as PhoneCapabilityKey[];

describe('the capability table', () => {
  it('states a yes-or-no and a reason for every entry', () => {
    for (const key of KEYS) {
      const capability = PHONE_CAPABILITIES[key];
      expect(typeof capability.available).toBe('boolean');
      expect(capability.note.trim().length).toBeGreaterThan(0);
    }
  });

  it('writes every note as prose, since it is rendered verbatim', () => {
    for (const key of KEYS) {
      const note = PHONE_CAPABILITIES[key].note;
      expect(note).toMatch(/[.!?]$/);
      expect(note[0]).toBe(note[0]!.toUpperCase());
    }
  });

  it('holds mainland China back until real handsets have been called', () => {
    // Gated off in code on purpose: a VPN test does not count.
    expect(PHONE_CAPABILITIES.china.available).toBe(false);
    expect(PHONE_CAPABILITIES.china.note.toLowerCase()).toContain('not yet');
  });

  it('refuses to claim EU-only processing while the AI step runs outside the EU', () => {
    expect(PHONE_CAPABILITIES.euOnlyProcessing.available).toBe(false);
    // The infrastructure claim is separate, and is true.
    expect(PHONE_CAPABILITIES.euInfrastructure.available).toBe(true);
  });

  it('keeps the two unshipped call shapes off the page', () => {
    expect(PHONE_CAPABILITIES.inbound.available).toBe(false);
    expect(PHONE_CAPABILITIES.pstnBridge.available).toBe(false);
  });

  it('advertises the thing the product actually is', () => {
    expect(PHONE_CAPABILITIES.outboundCalls.available).toBe(true);
    expect(PHONE_CAPABILITIES.recipientNeedsNothing.available).toBe(true);
  });

  it('reads every unavailable note as a plan rather than a flat refusal', () => {
    for (const key of KEYS) {
      const capability = PHONE_CAPABILITIES[key];
      if (!capability.available) expect(capability.note.length).toBeGreaterThan(40);
    }
  });
});

describe('availableCapabilities', () => {
  it('returns exactly the entries marked available', () => {
    const listed = availableCapabilities();
    for (const key of KEYS) {
      expect(listed.includes(key)).toBe(PHONE_CAPABILITIES[key].available);
    }
  });

  it('never advertises China or EU-only processing', () => {
    const listed = availableCapabilities();
    expect(listed).not.toContain('china');
    expect(listed).not.toContain('euOnlyProcessing');
  });

  it('returns something — an empty list would mean a blank page', () => {
    expect(availableCapabilities().length).toBeGreaterThan(0);
  });
});

describe('phoneFaq', () => {
  const faq = phoneFaq();

  it('asks and answers, with nothing blank', () => {
    for (const entry of faq) {
      expect(entry.question.endsWith('?')).toBe(true);
      expect(entry.answer.trim().length).toBeGreaterThan(0);
    }
  });

  it('asks no question twice', () => {
    expect(new Set(faq.map((e) => e.question)).size).toBe(faq.length);
  });

  it('cannot say yes to China while the code says no', () => {
    // The whole reason this FAQ is generated rather than authored.
    const china = faq.find((e) => e.question.includes('China'))!;
    expect(china.answer).toBe(PHONE_CAPABILITIES.china.note);
  });

  it('answers the inbound question from the capability, not from copy', () => {
    const inbound = faq.find((e) => e.question === 'Can I receive calls?')!;
    expect(inbound.answer).toBe(PHONE_CAPABILITIES.inbound.note);
  });

  it('answers the GDPR question with both halves, never with one word', () => {
    const gdpr = faq.find((e) => e.question.includes('GDPR'))!;
    expect(gdpr.answer).toContain(PHONE_CAPABILITIES.euInfrastructure.note);
    expect(gdpr.answer).toContain(PHONE_CAPABILITIES.euOnlyProcessing.note);
  });

  it('says the disclosure is not optional when anything is kept', () => {
    const disclosure = faq.find((e) => e.question.includes('tell the other person'))!;
    expect(disclosure.answer).toMatch(/not optional/i);
  });

  it('covers the questions a buyer asks first', () => {
    const questions = faq.map((e) => e.question.toLowerCase()).join(' ');
    for (const topic of ['china', 'record', 'cost', 'gdpr', 'caller id']) {
      expect(questions).toContain(topic);
    }
  });

  it('names only the tiers a telephone can use', () => {
    const tiers = faq.find((e) => e.question.includes('tiers'))!;
    expect(tiers.answer).toMatch(/^Standard and Premium\./);
    expect(tiers.answer).toContain('Enhanced works in meetings only');
  });

  it('is rebuilt on each call, so a caller cannot mutate the shared answer', () => {
    const first = phoneFaq();
    first[0]!.answer = 'tampered';
    expect(phoneFaq()[0]!.answer).not.toBe('tampered');
  });
});
