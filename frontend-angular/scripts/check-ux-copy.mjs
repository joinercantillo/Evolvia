#!/usr/bin/env node
/**
 * Guardarraíl automático de UX Writing y estándares UI/UX para frontend-angular.
 * Ver reglas completas en: frontend-angular/AGENTS.md (HU-039 / HU-038).
 *
 * Uso:
 *   node scripts/check-ux-copy.mjs         -> Modo estricto (exit 1 si hay hallazgos)
 *   node scripts/check-ux-copy.mjs --warn  -> Modo advertencia (reporta sin fallar build)
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const FRONTEND_ROOT = path.resolve(__dirname, '..');
const APP_DIR = path.join(FRONTEND_ROOT, 'src', 'app');
const SERVICES_DIR = path.join(APP_DIR, 'core', 'services');

const WARN_ONLY = process.argv.includes('--warn');
const IS_GH_ACTIONS = process.env.GITHUB_ACTIONS === 'true';

const VISIBLE_TEXT_RULES = [
  {
    id: 'no-internal-hu-ticket',
    regex: /\bHU-\d+\b/g,
    message: 'No mostrar códigos internos de Historias de Usuario (HU-xxx) en la interfaz.',
  },
  {
    id: 'no-rules-or-core-version',
    regex: /\b(?:Reglas|Core)\s+v(?:\d|\{\{)|\bReglas:\s*(?:\d|\{\{)|\bVersión de reglas\b/gi,
    message: 'No exponer versiones internas de reglas o del Core al usuario.',
  },
  {
    id: 'no-architecture-jargon',
    regex:
      /\b(?:BFF|LLM|allowlist|Structured Outputs|Postvalidación|Bypass de IA|WebSocket|endpoint|backend|persistir)\b|\/api\/v\d+\/|\(null\)/gi,
    message: 'Evitar jerga técnica/arquitectura o rutas internas de API en textos visibles.',
  },
  {
    id: 'no-core-mentions',
    regex: /\b(?:en el|en|del|al|por el|para|desde el)\s+Core\b/g,
    message: 'No mencionar "Core" al usuario; referirse a "tu perfil", "tu plan" o "EvolvIA".',
  },
  {
    id: 'no-raw-upper-snake-case',
    regex:
      /\b(?:PENDIENTE_VALIDACION|AVISO_PRIVACIDAD|DATOS_SENSIBLES|IA_EXTERNA|CONSENTIMIENTO_ENTRENADOR|CASA_SIN_EQUIPO|CASA_CON_EQUIPO|SIN_EQUIPO|PENDING_DELIVERY|NEEDS_CLARIFICATION|PERDER_GRASA|GANAR_MASA|GANAR_FUERZA|MEJORAR_RESISTENCIA)\b/g,
    message: 'No mostrar constantes en MAYUSCULAS_CON_GUION_BAJO; usar etiqueta humana en español.',
  },
  {
    id: 'no-raw-entity-attribute',
    regex: /\{\{\s*[a-zA-Z0-9_]+\.entity\s*\}\}\.\{\{\s*[a-zA-Z0-9_]+\.attribute\s*\}\}/g,
    message: 'No mostrar tabla.columna (entity.attribute) crudo; mapear a etiqueta legible.',
  },
  {
    id: 'no-shouting-select-option',
    regex: />\s*(?:LEVE|MODERADA|SEVERA|MANUAL|ATLETA|ENTRENADOR|ADMIN|ACTIVA|RESUELTA|ACTIVO|PAUSADO|COMPLETADO|CANCELADO)\s*</g,
    message: 'No usar valores gritando en MAYÚSCULAS dentro de etiquetas o <option>; usar Sentence case.',
  },
];

const SERVICE_ERROR_RULES = [
  {
    id: 'no-raw-http-error-message',
    regex: /(?::|\|\|)\s*error\.message\b/g,
    message:
      'No exponer `error.message` crudo de HttpErrorResponse en UI ("Http failure response for http://..."). Usar mensaje fallback en español.',
  },
];

function walkFiles(dir, predicate, acc = []) {
  if (!fs.existsSync(dir)) return acc;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkFiles(fullPath, predicate, acc);
    } else if (predicate(fullPath)) {
      acc.push(fullPath);
    }
  }
  return acc;
}

/**
 * Reemplaza comentarios HTML preservando saltos de línea para mantener números de línea exactos.
 */
function stripHtmlCommentsPreserveLines(content) {
  return content.replace(/<!--[\s\S]*?-->/g, (match) => match.replace(/[^\n]/g, ' '));
}

function stripAngularControlFlowPreserveLines(text) {
  return text.replace(/@(?:if|else\s+if|for|switch|case|let|defer)\b[^\n{]*\{?/g, (match) =>
    match.replace(/[^\n]/g, ' '),
  );
}

/**
 * Extrae fragmentos visibles de un template HTML (texto entre etiquetas, placeholders y titles)
 * junto con su número de línea de inicio.
 */
function extractVisibleChunks(rawHtml, baseLine = 1) {
  const cleaned = stripHtmlCommentsPreserveLines(rawHtml);
  const chunks = [];

  // 1. Texto visible entre > y < (incluyendo el > y < para detectar <option>LEVE</option>)
  const textRegex = />([^<]+)</g;
  let match;
  while ((match = textRegex.exec(cleaned)) !== null) {
    const innerCleaned = stripAngularControlFlowPreserveLines(match[1]);
    if (!innerCleaned.trim()) continue;
    const lineOffset = cleaned.slice(0, match.index).split('\n').length - 1;
    chunks.push({ text: `>${innerCleaned}<`, line: baseLine + lineOffset });
  }

  // 2. Atributos visibles al usuario: placeholder="..." y title="..."
  const attrRegex = /\b(?:placeholder|title)\s*=\s*"([^"]+)"/g;
  while ((match = attrRegex.exec(cleaned)) !== null) {
    const lineOffset = cleaned.slice(0, match.index).split('\n').length - 1;
    chunks.push({ text: match[1], line: baseLine + lineOffset });
  }

  return chunks;
}

function extractInlineTemplates(tsContent) {
  const templates = [];
  const tplRegex = /template\s*:\s*`([\s\S]*?)`/g;
  let match;
  while ((match = tplRegex.exec(tsContent)) !== null) {
    const baseLine = tsContent.slice(0, match.index).split('\n').length;
    templates.push({ html: match[1], baseLine });
  }
  return templates;
}

const findings = [];

function checkChunks(filePath, chunks) {
  const relPath = path.relative(FRONTEND_ROOT, filePath).replace(/\\/g, '/');
  for (const chunk of chunks) {
    for (const rule of VISIBLE_TEXT_RULES) {
      rule.regex.lastIndex = 0;
      let m;
      while ((m = rule.regex.exec(chunk.text)) !== null) {
        const subLineOffset = chunk.text.slice(0, m.index).split('\n').length - 1;
        findings.push({
          file: relPath,
          line: chunk.line + subLineOffset,
          ruleId: rule.id,
          match: m[0].replace(/\s+/g, ' ').trim(),
          message: rule.message,
        });
      }
    }
  }
}

// 1. Escanear templates .html
const htmlFiles = walkFiles(APP_DIR, (f) => f.endsWith('.html'));
for (const file of htmlFiles) {
  const content = fs.readFileSync(file, 'utf8');
  checkChunks(file, extractVisibleChunks(content, 1));
}

// 2. Escanear templates inline en componentes .ts (excluyendo specs)
const componentTsFiles = walkFiles(
  APP_DIR,
  (f) => f.endsWith('.ts') && !f.endsWith('.spec.ts'),
);
for (const file of componentTsFiles) {
  const content = fs.readFileSync(file, 'utf8');
  for (const tpl of extractInlineTemplates(content)) {
    checkChunks(file, extractVisibleChunks(tpl.html, tpl.baseLine));
  }
}

// 3. Escanear fugas de error.message en core/services/*.ts
const serviceFiles = walkFiles(
  SERVICES_DIR,
  (f) => f.endsWith('.ts') && !f.endsWith('.spec.ts'),
);
for (const file of serviceFiles) {
  const content = fs.readFileSync(file, 'utf8');
  const relPath = path.relative(FRONTEND_ROOT, file).replace(/\\/g, '/');
  for (const rule of SERVICE_ERROR_RULES) {
    rule.regex.lastIndex = 0;
    let m;
    while ((m = rule.regex.exec(content)) !== null) {
      const line = content.slice(0, m.index).split('\n').length;
      findings.push({
        file: relPath,
        line,
        ruleId: rule.id,
        match: m[0].trim(),
        message: rule.message,
      });
    }
  }
}

if (findings.length === 0) {
  console.log('✓ check-ux-copy: 0 hallazgos de jerga técnica, enums crudos o errores HTTP sin sanitizar.');
  process.exit(0);
}

const severity = WARN_ONLY ? 'warning' : 'error';
console.log(
  `\n[${severity.toUpperCase()}] check-ux-copy encontró ${findings.length} hallazgo(s) en frontend-angular:\n`,
);

for (const f of findings) {
  if (IS_GH_ACTIONS) {
    console.log(
      `::${severity} file=frontend-angular/${f.file},line=${f.line},title=${f.ruleId}::[${f.match}] ${f.message}`,
    );
  } else {
    console.log(`  - ${f.file}:${f.line} [${f.ruleId}] "${f.match}" -> ${f.message}`);
  }
}

if (WARN_ONLY) {
  console.log(
    '\nModo advertencia (--warn) activo mientras se completa HU-038. El build continúa.\n',
  );
  process.exit(0);
} else {
  console.log('\nCorrige los hallazgos según frontend-angular/AGENTS.md antes de hacer merge.\n');
  process.exit(1);
}
