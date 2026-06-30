import { parsePhoneNumberFromString } from 'libphonenumber-js';

export class Normalizer {
  static normalizePhone(phone: string): string | null {
    if (!phone) return null;
    // Attempt to parse. If no country code, libphonenumber might need a default.
    // Let's use 'US' as default if it's missing, but preferably we want generic parsing.
    let phoneNumber = parsePhoneNumberFromString(phone);
    if (!phoneNumber) {
        phoneNumber = parsePhoneNumberFromString(phone, 'US');
    }
    if (phoneNumber && phoneNumber.isValid()) {
      return phoneNumber.format('E.164');
    }
    return null; // or throw/keep original depending on strictness
  }

  static normalizeDate(dateStr: string): string | null {
    if (!dateStr) return null;
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr; // fallback to string if unparseable
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    return `${year}-${month}`;
  }

  static canonicalizeSkill(skill: string): string {
    return skill.trim().toLowerCase();
  }
}
