import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import ts from 'typescript';

/**
 * Sentences the server writes into the system's step notes, the email previews and the assistant's answers.
 * Values become {0}, {1}… and every choice inside a sentence gives its own variant.
 */
const FILES = ['agent/agent.service.ts', 'agent/danger.ts', 'agent/output-gate.ts', 'agent/assessment.ts', 'agent/case.store.ts', 'agent/llm.service.ts', 'agent/answer-contract.ts', 'agent/material.ts', 'agent/evidence.analyzer.ts', 'agent/decision.policy.ts', 'agent/observation.ts', 'agent/case-lifecycle.builder.ts', 'tools/tools.service.ts', 'ml/ml.service.ts', 'procurement/demo-session.service.ts', 'procurement/procurement.math.ts', 'procurement/components.service.ts', 'tools/technician-assignment.ts', 'domain.ts'];
/** Lookup tables whose values end up inside a sentence. */
const TABLES = new Set(['FAULT_LABEL', 'FAULT_PART', 'QUESTION', 'KIND_ADVICE', 'HAZARD_LABEL', 'QUESTIONS', 'status']);
/** Sentences shared by several server files. */
const TEXTS = new Set(['HEAT_QUESTION', 'HEAT_SAFETY', 'DANGER', 'DANGER_UNIT', 'ESCALATION_FAILED', 'POTENTIAL', 'POTENTIAL_QUESTION', 'UNCLEAR', 'LOCKED', 'INFO_ONLY', 'LANGUAGE_NOTICE', 'BLOCKED', 'BLOCKED_NOTE', 'DANGER_HOLD', 'UNKNOWN_UNIT_ORDER',
  'REPORT_QUEUED', 'REPORT_SIMULATED', 'REPORT_UNCONFIRMED', 'REPORT_UNKNOWN_UNIT', 'STALE_NOTICE', 'IMAGE_LANGUAGE', 'SENSOR_ONLY', 'ASK_TECHNICIAN',
  'NOTE', 'NO_MATERIAL', 'NO_PROCEDURE', 'NO_PERMISSION', 'OFF_TOPIC', 'SERVER_ONLY', 'NAME_UNIT', 'CHECK_ORDER', 'SOURCES_ONLY', 'SOURCES_READ', 'CARD_CLOSED', 'SAFE_ANSWERING', 'DANGER_NOW_REQUIRED', 'NO_STEPS', 'PASSAGES_FOUND', 'PHOTO_LIMIT', 'MACHINE_STATE', 'OFF_QUESTION', 'OUT_OF_RANGE', 'SENSOR_SCOPE', 'PHOTO_SEEN', 'advice', 'recommendationBasis']);
/** Functions whose return value is shown as a sentence. */
const WRITERS = new Set(['short', 'staleReading', 'summaryAfter', 'adviceFrom', 'savedAction', 'serverAnswer', 'fleetStatus', 'clarifyingQuestion', 'escalationReason', 'sensorNotice', 'technicianReason', 'unassignedReason', 'planAdvice', 'machineAlert', 'movedBy']);
/** Object fields shown as a sentence, by the file that writes them. */
const FIELDS = { 'agent/agent.service.ts': ['message', 'error', 'summary', 'citation'], 'agent/case.store.ts': ['message'], 'agent/material.ts': ['text'], 'agent/evidence.analyzer.ts': ['message', 'source', 'summary'], 'agent/case-lifecycle.builder.ts': ['label', 'detail', 'reason', 'root_cause', 'action'], 'procurement/demo-session.service.ts': ['summary'], 'tools/tools.service.ts': ['error', 'notice'], 'procurement/procurement.math.ts': [], 'procurement/components.service.ts': ['status_text'], 'tools/technician-assignment.ts': [] };
/** Written by a person, a language model or a manual, so there is no fixed sentence to translate. */
const FREE_TEXT = new Set(['text', 'note', '...found', 'final', 'res.text', 'c.root_cause', 'elsewhere.text']);

/** Codes such as 'auto' are not sentences. */
const isText = (value) => !/^[a-z_]+$/.test(value) && /^\S/.test(value) && /\p{L}{3}/u.test(value.replace(/\{\d*\}/g, ''));

export function extractServer(root) {
  const found = new Map(), unknown = new Set();
  for (const name of FILES) {
    const file = ts.createSourceFile(name, readFileSync(join(root, name), 'utf8'), ts.ScriptTarget.Latest, true);
    const keep = (values) => values.filter(isText).forEach((value) => found.set(number(value), name));
    /** An answer has several lines, some with a list mark. Each line is translated on its own. */
    const keepLines = (values) => keep(values.flatMap((value) => value.split('\n')).map((line) => line.replace(/^(?:\{\}\.|-) /, '')));
    const number = (value) => { let n = 0; return value.replace(/\{\}/g, () => `{${n++}}`); };

    /** The value a name had at this point: the nearest declaration above it, or a later assignment such as error = '…'. */
    const declared = (id) => {
      for (let scope = id.parent; scope; scope = scope.parent) {
        if (!ts.isBlock(scope) && !ts.isSourceFile(scope) && !ts.isCaseClause(scope)) continue;
        for (const statement of scope.statements) {
          if (!ts.isVariableStatement(statement) || statement.pos > id.pos) continue;
          const hit = statement.declarationList.declarations.find((d) => ts.isIdentifier(d.name) && d.name.text === id.text);
          if (!hit) continue;
          const later = [];
          const look = (node) => {
            if (ts.isBinaryExpression(node) && ts.isIdentifier(node.left) && node.left.text === id.text && node.pos < id.pos) {
              if (node.operatorToken.kind === ts.SyntaxKind.EqualsToken) later.push({ set: node.right });
              if (node.operatorToken.kind === ts.SyntaxKind.PlusEqualsToken) later.push({ add: node.right });
            }
            ts.forEachChild(node, look);
          };
          look(scope);
          return { first: hit.initializer, later };
        }
      }
      return null;
    };

    /** Every form a text expression can take, with {} for a value. Null when it is not a sentence. */
    const forms = (node, depth = 0) => {
      if (!node || depth > 6) return null;
      if (ts.isParenthesizedExpression(node) || ts.isAsExpression(node) || ts.isNonNullExpression(node)) return forms(node.expression, depth);
      if (ts.isStringLiteralLike(node)) return [node.text];
      if (ts.isConditionalExpression(node)) return either(node.whenTrue, node.whenFalse, depth);
      if (ts.isBinaryExpression(node)) {
        const kind = node.operatorToken.kind;
        if (kind === ts.SyntaxKind.BarBarToken || kind === ts.SyntaxKind.QuestionQuestionToken) return either(node.left, node.right, depth);
        if (kind === ts.SyntaxKind.PlusToken) { const a = forms(node.left, depth), b = forms(node.right, depth); return a || b ? (a ?? ['{}']).flatMap((x) => (b ?? ['{}']).map((y) => x + y)) : null; }
        return null;
      }
      if (ts.isTemplateExpression(node)) {
        let out = [node.head.text];
        for (const span of node.templateSpans) {
          let inner = forms(span.expression, depth + 1);
          if (inner && ts.isIdentifier(span.expression) && inner.length > 1) { (inner.some((form) => form.includes('\n')) ? keepLines : keep)(inner); inner = null; }
          if (!inner) inside(span.expression);
          out = out.flatMap((start) => (inner ?? ['{}']).map((part) => start + part + span.literal.text));
        }
        return out;
      }
      if (ts.isIdentifier(node)) {
        const known = declared(node);
        if (!known) return null;
        let out = known.first ? forms(known.first, depth + 1) : null;
        for (const { set, add } of known.later) {
          const more = forms(set ?? add, depth + 1);
          if (more) out = set ? [...(out ?? []), ...more] : [...(out ?? []), ...(out ?? []).flatMap((a) => more.map((b) => a + b))];
        }
        if (out) return [...new Set(out)];
      }
      inside(node);
      return null;
    };
    const either = (a, b, depth) => {
      const left = forms(a, depth), right = forms(b, depth);
      return left || right ? [...new Set([...(left ?? ['{}']), ...(right ?? ['{}'])])] : null;
    };
    /** Sentences built inside a value, such as names.map((k) => `…`).join(). */
    const inside = (node) => {
      const look = (child) => {
        if (ts.isArrowFunction(child) && !ts.isBlock(child.body)) { const values = forms(child.body, 3); if (values) keep(values); return; }
        ts.forEachChild(child, look);
      };
      look(node);
    };
    const take = (node) => {
      if (!node) return;
      const values = forms(node);
      if (values) keep(values);
      else if (!FREE_TEXT.has(node.getText())) unknown.add(`${name}: ${node.getText().slice(0, 80)}`);
    };

    const visit = (node) => {
      if (ts.isCallExpression(node)) {
        const call = node.expression.getText();
        if (/(^|\.)trace\.add$|^this\.add$/.test(call)) { take(node.arguments[1]); if (node.arguments[2] && !/^short\(/.test(node.arguments[2].getText())) take(node.arguments[2]); }
        if (call === 'conflict') take(node.arguments[0]);
        // One fact of an answer: add('sensor', '…'). A card: system('K-…', title, text) or concept('K-…', title, …sources).
        if (call === 'add' && name === 'agent/answer-contract.ts') take(node.arguments[1]);
        if (name === 'agent/material.ts' && (call === 'system' || call === 'concept')) node.arguments.slice(1, call === 'system' ? 3 : 2).forEach(take);
        if (call === 'askApproval') take(node.arguments[2]);
        if (/^(notes|flags|acts)\.push$/.test(call)) take(node.arguments[0]);
        if (call === 'assumptions.push') node.arguments.forEach(take);
      }
      if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.EqualsToken && node.left.getText() === 'state.advice' && ts.isTemplateExpression(node.right)) take(node.right);
      // A failed AI run is written down with its reason.
      if (ts.isNewExpression(node) && name === 'agent/llm.service.ts' && node.expression.getText() === 'Error') { const values = node.arguments?.[0] && forms(node.arguments[0]); if (values) keep(values); }
      if (ts.isPropertyAssignment(node)) {
        const key = node.name.getText();
        if (key === 'reply') keepLines(forms(node.initializer) ?? []);
        const plain = ts.isStringLiteralLike(node.initializer) || ts.isTemplateExpression(node.initializer) || (name === 'agent/case-lifecycle.builder.ts' && forms(node.initializer));
        if ((FIELDS[name] ?? ['error']).includes(key) && (plain || key === 'message' || key === 'citation' || key === 'status_text' || (key === 'summary' && ts.isConditionalExpression(node.initializer)))) take(node.initializer);
      }
      if (ts.isShorthandPropertyAssignment(node) && node.name.text === 'reply') keepLines(forms(node.name) ?? []);
      if (ts.isReturnStatement(node) && node.expression) {
        let owner = node.parent;
        while (owner && !ts.isFunctionDeclaration(owner) && !ts.isMethodDeclaration(owner)) owner = owner.parent;
        const writer = owner?.name?.getText();
        if (writer === 'answerFromManual' || writer === 'areaReply') keepLines(forms(node.expression) ?? []);
        if (WRITERS.has(writer)) { const values = forms(node.expression); if (values) keep(values); }
        // decide() answers [status, summary, saved].
        if (writer === 'decide' && ts.isArrayLiteralExpression(node.expression)) take(node.expression.elements[1]);
      }
      if (ts.isVariableDeclaration(node) && TABLES.has(node.name.getText()) && node.initializer && ts.isObjectLiteralExpression(node.initializer)) node.initializer.properties.forEach((p) => take(p.initializer));
      if (ts.isVariableDeclaration(node) && TEXTS.has(node.name.getText())) take(node.initializer);
      // A writer in one line: const planAdvice = (hits) => ….
      if (ts.isVariableDeclaration(node) && WRITERS.has(node.name.getText()) && node.initializer && ts.isArrowFunction(node.initializer) && !ts.isBlock(node.initializer.body)) keep(forms(node.initializer.body) ?? []);
      // How two suppliers were compared: a list of fixed notes.
      if (ts.isVariableDeclaration(node) && ['assumptions', 'limitations'].includes(node.name.getText()) && node.initializer && ts.isArrayLiteralExpression(node.initializer)) node.initializer.elements.forEach(take);
      if (ts.isVariableDeclaration(node) && node.name.getText() === 'text' && node.initializer && ts.isConditionalExpression(node.initializer)) keepLines(forms(node.initializer) ?? []);
      // Why the AI could not answer. The chat puts the reason between brackets, without its full stop.
      if (ts.isVariableDeclaration(node) && name === 'agent/llm.service.ts' && node.name.getText() === 'messages' && node.initializer && ts.isObjectLiteralExpression(node.initializer)) node.initializer.properties.forEach((p) => keep(forms(p.initializer).map((value) => value.replace(/\.$/, ''))));
      ts.forEachChild(node, visit);
    };
    visit(file);
  }
  return { found, unknown };
}
