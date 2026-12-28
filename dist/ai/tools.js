import { COMMANDS, VERBS } from './commands.js';
export const TOOL_PREFIX = 'character_';
function schema(verb, rules, allRequired) {
    const out = { type: 'object', properties: {}, required: [], additionalProperties: false };
    for (const f of COMMANDS[verb].fields) {
        const values = f.from ? rules.vocabulary[f.from] : undefined;
        if (f.name === 'who' && (values?.length ?? 0) < 2)
            continue;
        if (values && !values.length)
            return null;
        const nullable = allRequired && f.optional;
        out.properties[f.name] = {
            type: nullable ? [f.type, 'null'] : f.type,
            description: f.about,
            ...(values ? { enum: nullable ? [...values, null] : [...values] } : {}),
        };
        if (allRequired || !f.optional)
            out.required.push(f.name);
    }
    return out;
}
export function buildTools(rules, format, opts = {}) {
    const strict = opts.strict === true;
    const openai = format === 'openai' || format === 'openai-chat';
    const tools = [];
    for (const verb of VERBS) {
        if (!rules.verbs.has(verb))
            continue;
        const s = schema(verb, rules, strict && openai);
        if (s)
            tools.push({ name: TOOL_PREFIX + verb, description: COMMANDS[verb].about, schema: s });
    }
    const shapes = {
        'json-schema': () => tools,
        anthropic: () => tools.map((t) => ({ name: t.name, description: t.description, input_schema: t.schema, ...(strict ? { strict: true } : {}) })),
        openai: () => tools.map((t) => ({ type: 'function', name: t.name, description: t.description, parameters: t.schema, strict })),
        'openai-chat': () => tools.map((t) => ({ type: 'function', function: { name: t.name, description: t.description, parameters: t.schema, strict } })),
        gemini: () => tools.map((t) => ({ type: 'function', name: t.name, description: t.description, parameters: t.schema })),
        'gemini-generate': () => [{ functionDeclarations: tools.map((t) => ({ name: t.name, description: t.description, parametersJsonSchema: t.schema })) }],
    };
    if (!Object.prototype.hasOwnProperty.call(shapes, format))
        throw new TypeError(`unknown tool format ${String(format)}`);
    return shapes[format]();
}
