/**
 * Tool definitions for a model, made from {@link COMMANDS}: standard JSON
 * Schema, and the few shapes providers wrap it in. Nothing here calls anyone.
 *
 * Shapes were checked against each provider's documentation in December 2026:
 * - Claude: https://platform.claude.com/docs/en/agents-and-tools/tool-use/define-tools
 * - OpenAI Responses: https://developers.openai.com/api/docs/guides/function-calling
 * - OpenAI Chat Completions: https://developers.openai.com/api/reference/resources/chat/subresources/completions/methods/create
 * - Gemini Interactions: https://aistudio.google.com/docs/function-calling
 * - Gemini generateContent: https://aistudio.google.com/api-reference/caching (FunctionDeclaration)
 */
import { COMMANDS, VERBS, type ParseRules, type Verb } from './commands.js'

export const TOOL_PREFIX = 'character_'

export interface ToolSchema {
  type: 'object'
  properties: Record<string, { type: string | string[]; description: string; enum?: (string | null)[] }>
  required: string[]
  additionalProperties: false
}

export interface JsonTool {
  name: string
  description: string
  schema: ToolSchema
}

export interface ToolFormats {
  'json-schema': JsonTool[]
  anthropic: { name: string; description: string; input_schema: ToolSchema; strict?: true }[]
  openai: { type: 'function'; name: string; description: string; parameters: ToolSchema; strict: boolean }[]
  'openai-chat': { type: 'function'; function: { name: string; description: string; parameters: ToolSchema; strict: boolean } }[]
  gemini: { type: 'function'; name: string; description: string; parameters: ToolSchema }[]
  'gemini-generate': { functionDeclarations: { name: string; description: string; parametersJsonSchema: ToolSchema }[] }[]
}

export type ToolFormat = keyof ToolFormats

export interface ToolOptions {
  /**
   * Ask the provider to hold the model to the schema (Claude and OpenAI).
   * For OpenAI this lists every field as required and allows `null` for the
   * optional ones, as its strict mode wants.
   */
  strict?: boolean
}

/**
 * No numeric or length keywords: strict modes reject some of them, and
 * `parseCommand` enforces every bound itself.
 */
function schema(verb: Verb, rules: ParseRules, allRequired: boolean): ToolSchema | null {
  const out: ToolSchema = { type: 'object', properties: {}, required: [], additionalProperties: false }
  for (const f of COMMANDS[verb].fields) {
    const values = f.from ? rules.vocabulary[f.from] : undefined
    // One character needs no `who`; a verb with nothing to choose from is not offered.
    if (f.name === 'who' && (values?.length ?? 0) < 2) continue
    if (values && !values.length) return null
    const nullable = allRequired && f.optional
    out.properties[f.name] = {
      type: nullable ? [f.type, 'null'] : f.type,
      description: f.about,
      ...(values ? { enum: nullable ? [...values, null] : [...values] } : {}),
    }
    if (allRequired || !f.optional) out.required.push(f.name)
  }
  return out
}

export function buildTools<F extends ToolFormat>(rules: ParseRules, format: F, opts: ToolOptions = {}): ToolFormats[F] {
  const strict = opts.strict === true
  const openai = format === 'openai' || format === 'openai-chat'
  const tools: JsonTool[] = []
  for (const verb of VERBS) {
    if (!rules.verbs.has(verb)) continue
    const s = schema(verb, rules, strict && openai)
    if (s) tools.push({ name: TOOL_PREFIX + verb, description: COMMANDS[verb].about, schema: s })
  }
  const shapes: { [K in ToolFormat]: () => ToolFormats[K] } = {
    'json-schema': () => tools,
    anthropic: () => tools.map((t) => ({ name: t.name, description: t.description, input_schema: t.schema, ...(strict ? { strict: true as const } : {}) })),
    openai: () => tools.map((t) => ({ type: 'function' as const, name: t.name, description: t.description, parameters: t.schema, strict })),
    'openai-chat': () => tools.map((t) => ({ type: 'function' as const, function: { name: t.name, description: t.description, parameters: t.schema, strict } })),
    gemini: () => tools.map((t) => ({ type: 'function' as const, name: t.name, description: t.description, parameters: t.schema })),
    'gemini-generate': () => [{ functionDeclarations: tools.map((t) => ({ name: t.name, description: t.description, parametersJsonSchema: t.schema })) }],
  }
  if (!Object.prototype.hasOwnProperty.call(shapes, format)) throw new TypeError(`unknown tool format ${String(format)}`)
  return (shapes[format] as () => ToolFormats[F])()
}
