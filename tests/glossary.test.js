import { test } from 'node:test'
import assert from 'node:assert/strict'
import { BOILER_FIELDS } from '../src/boiler.js'
import { GLOSSARY, GLOSSARY_GROUPS, GLOSSARY_BY_FIELD, searchGlossary } from '../src/glossary.js'

test('jedes Feld des Gerätestatus hat einen Glossar-Eintrag', () => {
  for (const f of BOILER_FIELDS) assert.ok(GLOSSARY_BY_FIELD[f.id], `fehlt: ${f.id}`)
})

test('Einträge sind eindeutig, vollständig und gültigen Gruppen zugeordnet', () => {
  const ids = new Set()
  for (const e of GLOSSARY) {
    assert.ok(!ids.has(e.id), `doppelt: ${e.id}`); ids.add(e.id)
    assert.ok(GLOSSARY_GROUPS.includes(e.group), `Gruppe: ${e.id}`)
    assert.ok(e.term && e.text, `Text fehlt: ${e.id}`)
  }
})

test('Suche ignoriert Groß-/Kleinschreibung und Umlaute', () => {
  assert.ok(searchGlossary('MODULATION').some((e) => e.id === 'modulation'))
  assert.ok(searchGlossary('rucklauf').some((e) => e.id === 'ruecklauf'))
  assert.ok(searchGlossary('aussentemperatur').some((e) => e.id === 'aussenTemp'))
  assert.equal(searchGlossary('').length, GLOSSARY.length)
})
