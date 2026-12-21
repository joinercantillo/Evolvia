import { LlmProviderInterface, LlmExtractResult } from '../../interfaces/llm-provider.interface';
import { LlmProposalItem } from '../../schemas/profile-proposal.schema';
import { AI_ASSISTANT_ADAPTER_VERSION } from '../../schemas/schema-version';

/**
 * Genera un identificador determinista con formato UUID a partir de una
 * cadena de entrada. El mismo input siempre produce el mismo proposalId, lo
 * que hace al adapter mock determinista sin necesidad de generar UUIDs al azar.
 */
function stableUuid(input: string): string {
  let hash = 0;
  for (const ch of input) {
    hash = ((hash << 5) - hash + ch.charCodeAt(0)) | 0;
  }
  const hex = Math.abs(hash)
    .toString(16)
    .padStart(32, '0')
    .slice(0, 32);
  // Forzar bits de version (4) y variant (10xx) para que sea un UUIDv4 valido
  // conforme a RFC 4122 (zod z.string().uuid() lo exige).
  const v = [...hex];
  v[12] = '4'; // version
  v[16] = '8'; // variant 10xx
  const h = v.join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20, 32)}`;
}

/**
 * Adapter mock determinista para pruebas y desarrollo.
 * No finge una llamada real al proveedor: devuelve un resultado fijo y
 * reproducible a partir del texto del prompt (deteccion de palabras clave).
 * Mismo prompt siempre produce el mismo resultado.
 */
export class MockLlmAdapter implements LlmProviderInterface {
  readonly provider = 'mock';
  readonly model: string;

  constructor(config: { model: string; timeoutMs: number }) {
    this.model = config.model;
  }

  async extract(params: {
    readonly conversationId: string;
    readonly prompt: string;
    readonly schemaVersion: string;
  }): Promise<LlmExtractResult> {
    const text = params.prompt.toLowerCase();
    const proposals: LlmProposalItem[] = [];

    const add = (
      entity: LlmProposalItem['entity'],
      attribute: string,
      value: unknown,
      dataType: LlmProposalItem['dataType'],
      evidence: string,
      status: LlmProposalItem['status'] = 'PENDING',
    ) => {
      proposals.push({
        proposalId: stableUuid(`${entity}:${attribute}:${evidence}`),
        entity,
        attribute,
        value,
        dataType,
        evidence,
        status,
        clarificationRequired: status === 'NEEDS_CLARIFICATION',
        clarificationQuestion:
          status === 'NEEDS_CLARIFICATION'
            ? `¿Podrias confirmar el valor de ${attribute}?`
            : undefined,
        confidence: 0.95,
      });
    };

    const mNombre = text.match(/me llamo ([a-záéíóúñ]+(?:\s[a-záéíóúñ]+)*)/i);
    if (mNombre) {
      const full = mNombre[0];
      add('USUARIO', 'nombre', mNombre[1], 'string', full);
    }

    const mNacimiento = text.match(/naci[oí] el? (\d{4}-\d{2}-\d{2})/i);
    if (mNacimiento) {
      const full = mNacimiento[0];
      add('USUARIO', 'fecha_nacimiento', mNacimiento[1], 'date', full);
    }

    const mGenero = text.match(/(soy|soy de genero|genero) (masculino|femenino|otro|no binario)/i);
    if (mGenero) {
      const full = mGenero[0];
      add('USUARIO', 'genero', mGenero[2], 'string', full);
    }

    const mEstatura = text.match(/mido (\d+(?:[.,]\d+)?)\s*cm/i);
    if (mEstatura) {
      const full = mEstatura[0];
      add('PERFIL_FISICO', 'estatura_cm', Number(mEstatura[1].replace(',', '.')), 'number', full);
    }

    const mPeso = text.match(/(peso|peso de|peso corporal) (?:de|es|de )?(\d+(?:[.,]\d+)?)\s*kg/i);
    if (mPeso) {
      const full = mPeso[0];
      add('PERFIL_FISICO', 'peso_kg', Number(mPeso[2].replace(',', '.')), 'number', full);
    }

    const mObjetivo = text.match(/(objetivo|meta|quiero) (.{5,80}?)(?:\.|$)/i);
    if (mObjetivo) {
      const full = mObjetivo[0];
      add('OBJETIVO', 'tipo', mObjetivo[2].trim(), 'string', full);
    }

    const mLesion = text.match(/(lesion|dolor|limitacion) (?:en|de la|del) ([a-záéíóúñ ]+)/i);
    if (mLesion) {
      const full = mLesion[0];
      add('LIMITACION', 'zona_corporal', mLesion[2].trim(), 'string', full);
    }

    if (proposals.length === 0) {
      proposals.push({
        proposalId: stableUuid('default:clarification'),
        entity: 'USUARIO',
        attribute: 'nombre',
        value: null,
        dataType: 'string',
        evidence: 'No se identificaron datos estructurados en el mensaje.',
        status: 'NEEDS_CLARIFICATION',
        clarificationRequired: true,
        clarificationQuestion: '¿Podrias decirme tu nombre y que datos deseas registrar?',
        confidence: 0.5,
      });
    }

    return {
      schemaVersion: params.schemaVersion,
      conversationId: params.conversationId,
      proposals,
      providerMetadata: {
        provider: this.provider,
        model: this.model,
        extractedAt: '1970-01-01T00:00:00.000Z',
        adapterVersion: AI_ASSISTANT_ADAPTER_VERSION,
      },
    };
  }
}
