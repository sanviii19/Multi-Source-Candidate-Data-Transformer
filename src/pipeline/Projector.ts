import { CanonicalProfile, RuntimeConfig } from '../types';
import { Normalizer } from './Normalizer';
import { z } from 'zod';

export class Projector {
  static project(profile: CanonicalProfile, config: RuntimeConfig): any {
    const result: any = {};
    const schemaShape: Record<string, z.ZodTypeAny> = {};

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

      if (field.normalize && value != null) {
        value = Projector.applyNormalization(value, field.normalize);
      }

      result[field.path] = value;
      
      let fieldSchema = Projector.getZodType(field.type);
      if (!field.required) {
        fieldSchema = fieldSchema.nullable().optional();
      } else {
        // If it is required, ensure it isn't null.
        if (config.on_missing === 'null' && (value === null || value === undefined)) {
            // we will let it fail the Zod validation, which makes sense if the user required a field but set on_missing to null!
        }
      }
      schemaShape[field.path] = fieldSchema;
    }

    if (config.include_confidence) {
      result.overall_confidence = profile.overall_confidence;
      result.provenance = profile.provenance;
      schemaShape.overall_confidence = z.number().optional();
      schemaShape.provenance = z.array(z.any()).optional();
    }

    const schema = z.object(schemaShape).passthrough();
    return schema.parse(result);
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

  private static applyNormalization(value: any, method: string): any {
    if (value == null) return value;
    if (Array.isArray(value)) {
      return value.map(v => this.applyNormalizationToSingle(v, method));
    }
    return this.applyNormalizationToSingle(value, method);
  }

  private static applyNormalizationToSingle(value: any, method: string): any {
    if (typeof value !== 'string') return value;
    const norm = method.toLowerCase().replace('.', ''); // E.164 -> e164
    if (norm === 'e164') {
      return Normalizer.normalizePhone(value) || value;
    }
    if (norm === 'canonical') {
      return Normalizer.canonicalizeSkill(value);
    }
    return value;
  }

  private static getZodType(type: string): z.ZodTypeAny {
    switch (type.toLowerCase()) {
      case 'string': return z.string();
      case 'number': return z.number();
      case 'boolean': return z.boolean();
      case 'array': return z.array(z.any());
      case 'object': return z.record(z.string(), z.any());
      default: return z.any();
    }
  }
}
