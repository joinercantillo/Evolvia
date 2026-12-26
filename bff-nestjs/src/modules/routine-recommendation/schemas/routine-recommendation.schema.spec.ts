import * as fs from 'fs';
import * as path from 'path';
const Ajv2020 = require('ajv/dist/2020');
import { ROUTINE_RECOMMENDATION_JSON_SCHEMA } from './routine-recommendation.schema';

describe('routine-recommendation.schema', () => {
  it('es sincrono con el contrato contracts/schemas/routine-recommendation.schema.json', () => {
    const contractPath = path.resolve(process.cwd(), '..', 'contracts/schemas/routine-recommendation.schema.json');
    const contract = JSON.parse(fs.readFileSync(contractPath, 'utf8'));
    expect(ROUTINE_RECOMMENDATION_JSON_SCHEMA).toEqual(contract);
  });

  it('compila con ajv sin errores de schema', () => {
    const ajv = new Ajv2020({ allErrors: true, strict: false });
    expect(() => ajv.compile(ROUTINE_RECOMMENDATION_JSON_SCHEMA as object)).not.toThrow();
  });
});
