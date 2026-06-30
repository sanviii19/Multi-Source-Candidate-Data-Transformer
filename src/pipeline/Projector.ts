import { CanonicalProfile, RuntimeConfig } from '../types';

export class Projector {
  static project(profile: CanonicalProfile, config: RuntimeConfig): any {
    const result: any = {};

    for (const field of config.fields) {
      const sourcePath = field.from || field.path;
      let value = Projector.getValueByPath(profile, sourcePath);

      if (value === undefined || value === null || (Array.isArray(value) && value.length === 0)) {
        if (config.on_missing === 'error') {
          throw new Error(`Missing required field: ${sourcePath}`);
        } else if (config.on_missing === 'omit') {
          continue;
        } else {
          value = null;
        }
      }

      result[field.path] = value;
    }

    if (config.include_confidence) {
      result.overall_confidence = profile.overall_confidence;
      result.provenance = profile.provenance;
    }

    return result;
  }

  private static getValueByPath(obj: any, path: string): any {
    // Convert paths like "emails[0]" to "emails.0"
    const parts = path.replace(/\[(\w+)\]/g, '.$1').split('.');
    let current = obj;
    for (const part of parts) {
      if (current === undefined || current === null) return undefined;
      current = current[part];
    }
    return current;
  }
}
