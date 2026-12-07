#!/usr/bin/env node
// Generate ER diagrams from apps/api/prisma/schema.prisma.
//
// Outputs (in docs/erd/):
//   erd.puml / erd-user.puml   PlantUML sources (render with scripts/erd.sh)
//   erd.mmd  / erd-user.mmd    Mermaid sources (paste into mermaid.live)
//   erd.dbml                   DBML source (paste into dbdiagram.io)
//
// The "user" variant keeps only User and the models directly related to it,
// which is the quickest way to see everything a user owns.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const schemaPath = resolve(root, 'apps/api/prisma/schema.prisma');
const outDir = resolve(root, 'docs/erd');

const source = readFileSync(schemaPath, 'utf8');

const models = new Map();
const enums = new Set();
let current = null;

for (const rawLine of source.split('\n')) {
  const line = rawLine.replace(/\/\/.*$/, '').trim();
  if (!line) continue;

  const enumMatch = line.match(/^enum\s+(\w+)\s*\{/);
  if (enumMatch) {
    enums.add(enumMatch[1]);
    current = null;
    continue;
  }

  const modelMatch = line.match(/^model\s+(\w+)\s*\{/);
  if (modelMatch) {
    current = { name: modelMatch[1], fields: [] };
    models.set(current.name, current);
    continue;
  }

  if (line === '}') {
    current = null;
    continue;
  }
  if (!current || line.startsWith('@@')) continue;

  const fieldMatch = line.match(/^(\w+)\s+(\w+)(\[\])?(\?)?\s*(.*)$/);
  if (!fieldMatch) continue;

  const [, name, type, listMark, optionalMark, attrs] = fieldMatch;
  const relation = attrs.match(/@relation\(([^)]*)\)/);
  const relationArgs = relation ? relation[1] : '';
  const relationName = relationArgs.match(/^"([^"]+)"/)?.[1];
  const relationFields = relationArgs.match(/fields:\s*\[([^\]]*)\]/)?.[1];
  const relationReferences = relationArgs.match(/references:\s*\[([^\]]*)\]/)?.[1];

  current.fields.push({
    name,
    type,
    list: Boolean(listMark),
    optional: Boolean(optionalMark),
    attrs,
    isId: /@id\b/.test(attrs),
    isUnique: /@unique\b/.test(attrs),
    relationName,
    relationFields: relationFields
      ? relationFields
          .split(',')
          .map((part) => part.trim())
          .filter(Boolean)
      : [],
    relationReferences: relationReferences
      ? relationReferences
          .split(',')
          .map((part) => part.trim())
          .filter(Boolean)
      : [],
  });
}

const edges = [];
for (const model of models.values()) {
  for (const field of model.fields) {
    if (field.list || !models.has(field.type)) continue;
    if (field.relationFields.length === 0) continue;

    const fkUnique = field.relationFields.some(
      (fkName) => model.fields.find((candidate) => candidate.name === fkName)?.isUnique,
    );

    edges.push({
      child: model.name,
      parent: field.type,
      parentCard: field.optional ? '|o' : '||',
      childCard: fkUnique ? '||' : 'o{',
      label: field.name,
      fk: field.relationFields[0],
      ref: field.relationReferences[0] ?? 'id',
      unique: fkUnique,
    });
  }
}

const userEdges = edges.filter((edge) => edge.child === 'User' || edge.parent === 'User');
const userModels = new Set(['User']);
for (const edge of userEdges) {
  userModels.add(edge.parent);
  userModels.add(edge.child);
}

const scalarTypeMap = {
  String: 'varchar',
  Int: 'int',
  BigInt: 'bigint',
  Float: 'float',
  Decimal: 'decimal',
  Boolean: 'boolean',
  DateTime: 'timestamp',
  Json: 'json',
  Bytes: 'blob',
};

function dbmlType(field) {
  if (models.has(field.type) || enums.has(field.type)) return field.type;
  return scalarTypeMap[field.type] ?? field.type.toLowerCase();
}

function pumlEntity(model) {
  const lines = model.fields.map((field) => {
    const type = field.list ? `${field.type}[]` : field.type;
    const optional = field.optional ? '?' : '';
    const marker = field.isId ? ' <<PK>>' : field.isUnique ? ' <<UK>>' : '';
    const star = field.isId || (!field.optional && !models.has(field.type)) ? '* ' : '';
    return `  ${star}${field.name} : ${type}${optional}${marker}`;
  });
  return [`entity "${model.name}" as ${model.name} {`, ...lines, '}'].join('\n');
}

function pumlDiagram(modelNames, diagramEdges, title) {
  const blocks = [...modelNames].sort().map((name) => pumlEntity(models.get(name)));
  const relations = diagramEdges.map(
    (edge) => `${edge.parent} ${edge.parentCard}--${edge.childCard} ${edge.child} : ${edge.label}`,
  );
  return [
    '@startuml',
    `title ${title}`,
    'hide circle',
    'skinparam linetype ortho',
    'skinparam nodesep 50',
    'skinparam ranksep 70',
    'skinparam entityBackgroundColor #FFFFFF',
    'skinparam entityBorderColor #4A5568',
    '',
    ...blocks,
    '',
    ...relations,
    '',
    'legend right',
    '  ||  exactly one',
    '  |o  zero or one',
    '  o{  zero or many',
    'endlegend',
    '@enduml',
    '',
  ].join('\n');
}

function mermaidDiagram(modelNames, diagramEdges, title) {
  const blocks = [...modelNames].sort().map((name) => {
    const model = models.get(name);
    const fields = model.fields
      .filter((field) => !models.has(field.type))
      .map((field) => {
        const type = dbmlType(field);
        const key = field.isId ? ' PK' : field.isUnique ? ' UK' : '';
        return `    ${type} ${field.name}${key}`;
      });
    return [`  ${name} {`, ...fields, '  }'].join('\n');
  });
  const relations = diagramEdges.map(
    (edge) =>
      `  ${edge.parent} ${edge.parentCard}--${edge.childCard} ${edge.child} : ${edge.label}`,
  );
  return [
    '%% Generated by scripts/erd.mjs',
    `%% ${title}`,
    'erDiagram',
    ...blocks,
    '',
    ...relations,
    '',
  ].join('\n');
}

function dbmlDocument() {
  const blocks = [...models.values()].map((model) => {
    const fields = model.fields
      .filter((field) => !models.has(field.type))
      .map((field) => {
        const settings = [];
        if (field.isId) settings.push('pk');
        if (field.isUnique) settings.push('unique');
        if (!field.optional && !field.list) settings.push('not null');
        const suffix = settings.length ? ` [${settings.join(', ')}]` : '';
        return `  ${field.name} ${dbmlType(field)}${suffix}`;
      });
    return [`Table ${model.name} {`, ...fields, '}'].join('\n');
  });

  const refs = edges.map(
    (edge) => `Ref: ${edge.child}.${edge.fk} ${edge.unique ? '-' : '>'} ${edge.parent}.${edge.ref}`,
  );

  return [
    '// Generated by scripts/erd.mjs — paste into https://dbdiagram.io',
    ...blocks,
    '',
    ...refs,
    '',
  ].join('\n');
}

mkdirSync(outDir, { recursive: true });

const allNames = [...models.keys()];
const files = {
  'erd.puml': pumlDiagram(allNames, edges, 'shomalicard — full schema'),
  'erd-user.puml': pumlDiagram(userModels, userEdges, 'shomalicard — User and direct relations'),
  'erd.mmd': mermaidDiagram(allNames, edges, 'shomalicard — full schema'),
  'erd-user.mmd': mermaidDiagram(userModels, userEdges, 'shomalicard — User and direct relations'),
  'erd.dbml': dbmlDocument(),
};

for (const [file, content] of Object.entries(files)) {
  writeFileSync(resolve(outDir, file), content);
}

console.log(`Models: ${models.size}, enums: ${enums.size}, relations: ${edges.length}`);
console.log(`User relations: ${userEdges.length} across ${userModels.size} models`);
console.log(`Wrote ${Object.keys(files).length} files to docs/erd/`);
