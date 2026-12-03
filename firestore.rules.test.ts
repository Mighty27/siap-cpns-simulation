import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const blueprint = JSON.parse(
  fs.readFileSync(path.resolve(process.cwd(), 'firebase-blueprint.json'), 'utf8')
);
const rules = fs.readFileSync(path.resolve(process.cwd(), 'firestore.rules'), 'utf8');

test('firestore.rules enforces Eight Pillars and covers all blueprint collections', () => {
  // Pillar 1 / Phase 4: Default-deny global catch-all
  assert.match(rules, /match \/\{document=\*\*\} \{\s*allow read, write: if false;/);

  // Every collection in firebase-blueprint.json has a matching rules block
  assert.ok(blueprint.firestore['/users/{userId}']);
  assert.ok(blueprint.firestore['/driveReferences/{refId}']);
  assert.ok(blueprint.firestore['/users/{userId}/scoreHistory/{entryId}']);
  assert.ok(blueprint.firestore['/learnerStats/{uid}']);
  assert.ok(blueprint.firestore['/friendLookups/{lookupKey}']);
  assert.ok(blueprint.firestore['/users/{userId}/friends/{friendUid}']);

  assert.match(rules, /match \/users\/\{userId\}/);
  assert.match(rules, /match \/scoreHistory\/\{entryId\}/);
  assert.match(rules, /match \/friends\/\{friendUid\}/);
  assert.match(rules, /match \/learnerStats\/\{uid\}/);
  assert.match(rules, /match \/friendLookups\/\{lookupKey\}/);
  assert.match(rules, /match \/driveReferences\/\{refId\}/);

  // PII isolation on users & no global scraping on learnerStats / friendLookups
  const allowListFalseMatches = rules.match(/allow list: if false;/g) ?? [];
  assert.ok(allowListFalseMatches.length >= 3);

  // Friend relational gate requires existing learnerStats and disallows self-friending
  assert.match(rules, /friendUid != userId/);
  assert.match(rules, /exists\(\/databases\/\$\(database\)\/documents\/learnerStats\/\$\(friendUid\)\)/);

  // Verified email enforcement & server timestamps
  assert.match(rules, /request\.auth\.token\.email_verified == true/);
  assert.match(rules, /request\.time/);

  // Drive URL regex matches blueprint pattern verbatim (accounting for CEL string literal escaping)
  const driveUrlPattern = blueprint.entities.DriveReference.properties.url.pattern as string;
  assert.ok(driveUrlPattern);
  assert.ok(rules.includes(driveUrlPattern.replace(/\\/g, '\\\\')));
});
