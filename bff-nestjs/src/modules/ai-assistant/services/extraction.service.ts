import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { z } from 'zod';
import {
  ProfileProposalOutputSchema,
  type ProfileProposalOutput,
} from '../schemas/profile-proposal.schema';
import { AI_ASSISTANT_SCHEMA_VERSION } from '../schemas/schema-version';
import {
  DER_CATALOG,
  findDerAttribute,
  isDerAttribute,
  isKnownDerEntity,
  validateDerAttributeValue,
} from '../schemas/der-catalog';
import { LlmProviderFactory } from '../adapters/llm/llm-provider.factory';
import { LlmProviderError } from '../interfaces/llm-provider.interface';
import { ManualFormRecommendedException } from '../exceptions/ai-assistant.exceptions';
import { Proposal } from '../interfaces/proposal';

const NOW = () => new Date().toISOString();

/**
 * Orquestacion de la extraccion estructurada.
 * Construye el prompt, invoca al proveedor LLM (a traves del factory, sin
 * importar el SDK del proveedor), valida la salida con JSON Schema versionado
 * y con el catalogo DER, y permite una recuperacion controlada y limitada.
 */
@Injectable()
export class ExtractionService {
  constructor(
    private readonly factory: LlmProviderFactory,
    private readonly config: ConfigService,
  ) {}

  async extract(params: {
    readonly conversationId: string;
    readonly userMessage: string;
    readonly conversationHistory: readonly string[];
  }): Promise<{ proposals: Proposal[]; manualFormRecommended: boolean }> {
    const provider = this.factory.create();
    const prompt = this.buildPrompt(params);

    let output: ProfileProposalOutput;
    try {
      const raw = await provider.extract({
        conversationId: params.conversationId,
        prompt,
        schemaVersion: AI_ASSISTANT_SCHEMA_VERSION,
      });

      const validated = ProfileProposalOutputSchema.safeParse(raw);
      if (!validated.success) {
        output = (await this.retryWithRepair(provider, params, prompt, raw, validated.error)) as ProfileProposalOutput;
      } else {
        output = validated.data;
      }
    } catch (error) {
      if (error instanceof LlmProviderError) {
        throw new ManualFormRecommendedException(`Proveedor LLM (${error.code}): ${error.message}`);
      }
      throw error;
    }

    // Validacion de dominio contra el catalogo DER.
    const proposals: Proposal[] = [];
    const maxProposals = Number(this.config.get('AI_ASSISTANT_MAX_PROPOSALS')) ?? 50;

    for (const item of output.proposals) {
      if (!isKnownDerEntity(item.entity)) {
        throw new ManualFormRecommendedException(`Entidad desconocida en el DER: ${item.entity}`);
      }
      if (!isDerAttribute(item.entity, item.attribute)) {
        throw new ManualFormRecommendedException(`Atributo desconocido en el DER: ${item.entity}.${item.attribute}`);
      }
      const def = findDerAttribute(item.entity, item.attribute);
      if (def?.systemSet) {
        throw new ManualFormRecommendedException(`Atributo de sistema no proposable: ${item.entity}.${item.attribute}`);
      }
      const valueOk = validateDerAttributeValue(item.entity, item.attribute, item.value);
      if (!valueOk.ok) {
        throw new ManualFormRecommendedException(`Valor invalido para ${item.entity}.${item.attribute}: ${valueOk.reason}`);
      }
      // La evidencia debe hacer referencia al mensaje del usuario (origen, no garantia de verdad).
      // Solo se aplica cuando hay un valor realmente extraído; las propuestas de
      // aclaración (valor nulo) no generan evidencia del usuario.
      if (item.value !== null && item.value !== undefined) {
        const evidenceLower = String(item.evidence ?? '').toLowerCase();
        const messageLower = params.userMessage.toLowerCase();
        if (!item.evidence || !messageLower.includes(evidenceLower)) {
          throw new ManualFormRecommendedException(`Evidencia no relacionada con el mensaje del usuario para ${item.entity}.${item.attribute}`);
        }
      }

      proposals.push({
        proposalId: item.proposalId,
        conversationId: params.conversationId,
        entity: item.entity,
        attribute: item.attribute,
        value: item.value,
        dataType: item.dataType,
        evidence: item.evidence,
        status: item.status,
        clarificationRequired: item.clarificationRequired,
        clarificationQuestion: item.clarificationQuestion,
        confidence: item.confidence,
        providerMetadata: output.providerMetadata ?? item.providerMetadata,
        createdAt: NOW(),
      });

      if (proposals.length >= maxProposals) break;
    }

    return {
      proposals,
      manualFormRecommended: output.manualFormRecommended === true,
    };
  }

  private async retryWithRepair(
    provider: ReturnType<LlmProviderFactory['create']>,
    params: { readonly conversationId: string; readonly userMessage: string },
    originalPrompt: string,
    raw: unknown,
    validationError: z.ZodError,
  ): Promise<ProfileProposalOutput> {
    const repairPrompt = [
      originalPrompt,
      '',
      '--- RECUPERACION CONTROLADA (intento 2 de 2) ---',
      'La salida anterior no es valida. Errores:',
      JSON.stringify(validationError.flatten().fieldErrors),
      'Corrige unicamente los elementos invalidos y devuelve de nuevo SOLO JSON valido',
      'que cumpla el esquema. No inventes datos ni atributos.',
    ].join('\n');

    const raw2 = await provider.extract({
      conversationId: params.conversationId,
      prompt: repairPrompt,
      schemaVersion: AI_ASSISTANT_SCHEMA_VERSION,
    });

    const validated2 = ProfileProposalOutputSchema.safeParse(raw2);
    if (!validated2.success) {
      throw new ManualFormRecommendedException('La salida del proveedor LLM sigue siendo invalida despues de la recuperacion.');
    }
    return validated2.data;
  }

  private buildPrompt(params: {
    readonly conversationId: string;
    readonly userMessage: string;
    readonly conversationHistory: readonly string[];
  }): string {
    const catalog = Object.entries(DER_CATALOG)
      .map(
        ([key, def]) =>
          `- ${key} (${def.dataType}, ${def.nullable ? 'opcional' : 'requerido'}${
            def.min !== undefined || def.max !== undefined ? `, rango [${def.min ?? '-inf'}, ${def.max ?? '+inf'}]` : ''
          }${def.maxLength !== undefined ? `, max ${def.maxLength} caracteres` : ''})`,
      )
      .join('\n');

    const history = params.conversationHistory.slice(-10).map((t, i) => `  ${i + 1}. ${t}`).join('\n') || '(sin historial previo)';

    return `
Eres un asistente de registro de perfil deportivo de EVOLVIA.
EXTRAES UNICAMENTE datos que el usuario haya declarado EXPLICITAMENTE en el mensaje actual.
NO inventes edad, medidas, lesiones ni objetivos. Si un dato falta o es ambiguo, no lo inventes: marca NEEDS_CLARIFICATION y haz una pregunta aclaratoria.

Entidades y atributos permitidos (catalogo DER, fuente: migracion SQL de core-springboot V1__init_schema.sql):
${catalog}

Atributos del sistema (id, usuario_id, rol, email, password_hash, fecha_registro, activo, estado, fecha_reporte, medicion_id) NO son proposables.
Disponibilidad y equipamiento no tienen entidad persistible en el DER: tratalos como contexto, no como columnas.

Reglas de extraccion:
1. Solo datos declarados por el usuario en este mensaje.
2. Cada propuesta debe identificar entity (una de: USUARIO, PERFIL_FISICO, OBJETIVO, MEDICION_ANTROPOMETRICA, LIMITACION, REGISTRO_PROGRESO) y attribute (nombre real de columna del DER).
3. value con el tipo dataType correcto (string, number, date ISO YYYY-MM-DD, boolean). Numeros finitos.
4. evidence: cita literal y breve del mensaje del usuario que origino la propuesta.
5. status: PENDING si el dato esta claro; NEEDS_CLARIFICATION si falta o es ambiguo (incluye clarificationQuestion).
6. No envies credenciales, tokens, claves ni datos de otros usuarios.
7. Minimiza el contenido: solo los datos necesarios para la propuesta.
8. Responde UNICAMENTE con JSON valido que cumpla el esquema, sin texto adicional.

Esquema de salida (version ${AI_ASSISTANT_SCHEMA_VERSION}):
{
  "schemaVersion": "${AI_ASSISTANT_SCHEMA_VERSION}",
  "conversationId": "${params.conversationId}",
  "proposals": [
    {
      "proposalId": "uuid",
      "entity": "USUARIO | PERFIL_FISICO | OBJETIVO | MEDICION_ANTROPOMETRICA | LIMITACION | REGISTRO_PROGRESO",
      "attribute": "nombre real de columna del DER",
      "value": <valor con el tipo dataType>,
      "dataType": "string | number | date | boolean",
      "evidence": "cita literal del usuario",
      "status": "PENDING | NEEDS_CLARIFICATION",
      "clarificationRequired": true/false,
      "clarificationQuestion": "pregunta si falta dato",
      "confidence": 0.0-1.0 opcional,
      "providerMetadata": { "provider", "model", "extractedAt", "adapterVersion" } opcional
    }
  ],
  "manualFormRecommended": true/false opcional
}

Historial de la conversacion (ultimos 10 mensajes):
${history}

Mensaje actual del usuario:
${params.userMessage}
`.trim();
  }
}
