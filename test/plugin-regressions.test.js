import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'

import { apply, internals } from '../index.js'

test('preview driver avoids World.use_nodes deprecation warning on Blender 5+', async () => {
  const source = await readFile(new URL('../scripts/dsh_blender_driver.py', import.meta.url), 'utf8')
  assert.doesNotMatch(
    source,
    /scene\.world = bpy\.data\.worlds\.new\([^\n]+\)\s*\n\s*scene\.world\.use_nodes\s*=\s*True\s*$/mu,
    'driver must not unconditionally set World.use_nodes after creating/finding a world (deprecated warning in Blender 5.x; removal path in 6.0)',
  )
  assert.match(source, /getattr\(scene\.world, "node_tree", None\) is None/u, 'driver should guard legacy use_nodes fallback on missing node_tree')
  assert.match(source, /Blender 6\.0/u, 'compatibility comment should document the removal path')
})

test('analysis setup hint is actionable when dependencies are unavailable', () => {
  const hint = internals.analysisSetupHint('/usr/bin/python3')
  assert.match(hint, /setup-analysis\.js/u)
  assert.match(hint, /requirements-analysis\.txt/u)
  assert.match(hint, /DSH_BLENDER_ANALYSIS_PYTHON|analysisPythonExecutable/u)
  assert.match(hint, /opencv-python-headless/u)
})

test('validation summary compacts errors/warnings for tool output', () => {
  const summary = internals.summarizeValidation({
    passed: false,
    errors: [{ object: 'A', code: 'bad' }, { object: 'B', code: 'worse', message: 'detail' }],
    warnings: [{ object: 'C', code: 'missing-uv' }],
    objects: [{ name: 'A' }, { name: 'B' }, { name: 'C' }],
  }, { profile: 'web' })
  assert.deepEqual(summary, {
    profile: 'web',
    passed: false,
    errorCount: 2,
    warningCount: 1,
    objectCount: 3,
    topErrors: [{ object: 'A', code: 'bad' }, { object: 'B', code: 'worse', message: 'detail' }],
    topWarnings: [{ object: 'C', code: 'missing-uv' }],
  })
})

test('validation tools declare and return summary fields', () => {
  const tools = []
  apply({
    tools: { register(tool) { tools.push(tool) } },
    skills: { register() {} },
  }, {
    blenderExecutable: 'blender',
    analysisPythonExecutable: '',
    timeoutMs: 180000,
    helperTimeoutMs: 120000,
    maxOutputChars: 20000,
    restrictToWorkspace: true,
    enablePython: true,
    enableHelpers: true,
    enableMaintenanceHelpers: false,
    registerSkill: true,
    registerModuleSkills: true,
  })
  const byName = new Map(tools.map((tool) => [tool.name, tool]))
  for (const name of ['blender_validate_scene', 'blender_validate_export']) {
    const tool = byName.get(name)
    assert.ok(tool, `${name} must be registered`)
    // defineTool compiles author-schema `required: true` into a root `required` array.
    assert.ok(tool.output?.schema?.required?.includes('summary'), `${name} schema must require summary`)
  }
})

test('blender_status and helper_catalog schemas accept analysis hint metadata', () => {
  const tools = []
  apply({
    tools: { register(tool) { tools.push(tool) } },
    skills: { register() {} },
  }, {
    blenderExecutable: 'blender',
    analysisPythonExecutable: '',
    timeoutMs: 180000,
    helperTimeoutMs: 120000,
    maxOutputChars: 20000,
    restrictToWorkspace: true,
    enablePython: true,
    enableHelpers: true,
    enableMaintenanceHelpers: false,
    registerSkill: false,
    registerModuleSkills: false,
  })
  const byName = new Map(tools.map((tool) => [tool.name, tool]))
  assert.equal(byName.get('blender_status').output.schema.properties.analysis.additionalProperties, true)
  assert.equal(byName.get('blender_helper_catalog').output.schema.properties.analysis.additionalProperties, true)
})

function mockSetTimeout(t, { expireRange } = {}) {
  const originalSetTimeout = globalThis.setTimeout
  const originalClearTimeout = globalThis.clearTimeout
  const recorded = []
  const fakeHandles = new Set()

  t.mock.method(globalThis, 'setTimeout', (fn, delay, ...args) => {
    recorded.push(delay)
    if (expireRange && delay >= expireRange[0] && delay <= expireRange[1]) {
      const handle = {
        cancelled: false,
        unref() { return handle },
        ref() { return handle },
      }
      fakeHandles.add(handle)
      queueMicrotask(() => {
        if (!handle.cancelled) fn(...args)
      })
      return handle
    }
    return originalSetTimeout(fn, delay, ...args)
  })
  t.mock.method(globalThis, 'clearTimeout', (handle) => {
    if (fakeHandles.has(handle)) {
      handle.cancelled = true
      return
    }
    return originalClearTimeout(handle)
  })

  return recorded
}

const statusBaseConfig = {
  blenderExecutable: process.execPath,
  analysisPythonExecutable: process.execPath,
  timeoutMs: 180000,
  helperTimeoutMs: 120000,
  maxOutputChars: 20000,
  restrictToWorkspace: true,
  enablePython: false,
  enableHelpers: false,
  enableMaintenanceHelpers: false,
  registerSkill: false,
  registerModuleSkills: false,
}

test('blender_status survives a 15 s cold start when timeoutMs allows longer', async (t) => {
  const recorded = mockSetTimeout(t, { expireRange: [5000, 15000] })
  const tool = internals.createTools(statusBaseConfig).find((item) => item.name === 'blender_status')
  const exec = {
    signal: new AbortController().signal,
    agent: { session: { header: { cwd: process.cwd() } } },
  }

  const status = await tool.execute({}, exec)
  assert.equal(status.available, true, status.version)
  assert.ok(recorded.includes(60000), `expected a 60000 ms probe timeout, got: ${recorded.join(', ')}`)
  assert.equal(recorded.some((delay) => delay >= 5000 && delay <= 15000), false, `unexpected <=15 s probe timeout: ${recorded.join(', ')}`)
  assert.ok(status.version.length > 0)
})

test('blender_status respects a timeoutMs smaller than the probe cap', async (t) => {
  const recorded = mockSetTimeout(t)
  const tool = internals.createTools({ ...statusBaseConfig, timeoutMs: 5000 }).find((item) => item.name === 'blender_status')
  const exec = {
    signal: new AbortController().signal,
    agent: { session: { header: { cwd: process.cwd() } } },
  }

  const status = await tool.execute({}, exec)
  assert.equal(status.available, true, status.version)
  assert.ok(recorded.includes(5000), `expected configured 5000 ms probe timeout, got: ${recorded.join(', ')}`)
})

test('probeAnalysisRuntime allows cold-start imports beyond 15 s and respects helperTimeoutMs', async (t) => {
  const recordedDefault = mockSetTimeout(t, { expireRange: [5000, 15000] })
  await internals.probeAnalysisRuntime(statusBaseConfig, new AbortController().signal)
  assert.ok(recordedDefault.includes(60000), `expected 60000 ms analysis probe timeout, got: ${recordedDefault.join(', ')}`)
  assert.equal(recordedDefault.some((delay) => delay >= 5000 && delay <= 15000), false, `unexpected <=15 s analysis probe timeout: ${recordedDefault.join(', ')}`)

  t.mock.restoreAll()
  const recordedSmall = mockSetTimeout(t)
  await internals.probeAnalysisRuntime({ ...statusBaseConfig, helperTimeoutMs: 4500 }, new AbortController().signal)
  assert.ok(recordedSmall.includes(4500), `expected configured 4500 ms analysis probe timeout, got: ${recordedSmall.join(', ')}`)
})

test('blender_status handles a missing exec.signal without throwing', async () => {
  const missingTool = internals.createTools({
    ...statusBaseConfig,
    blenderExecutable: 'definitely-missing-dsh-blender-executable',
  }).find((item) => item.name === 'blender_status')

  const status = await missingTool.execute({}, {})
  assert.equal(status.available, false)
})
