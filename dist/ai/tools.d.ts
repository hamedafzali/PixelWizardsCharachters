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
import { type ParseRules } from './commands.js';
export declare const TOOL_PREFIX = "character_";
export interface ToolSchema {
    type: 'object';
    properties: Record<string, {
        type: string | string[];
        description: string;
        enum?: (string | null)[];
    }>;
    required: string[];
    additionalProperties: false;
}
export interface JsonTool {
    name: string;
    description: string;
    schema: ToolSchema;
}
export interface ToolFormats {
    'json-schema': JsonTool[];
    anthropic: {
        name: string;
        description: string;
        input_schema: ToolSchema;
        strict?: true;
    }[];
    openai: {
        type: 'function';
        name: string;
        description: string;
        parameters: ToolSchema;
        strict: boolean;
    }[];
    'openai-chat': {
        type: 'function';
        function: {
            name: string;
            description: string;
            parameters: ToolSchema;
            strict: boolean;
        };
    }[];
    gemini: {
        type: 'function';
        name: string;
        description: string;
        parameters: ToolSchema;
    }[];
    'gemini-generate': {
        functionDeclarations: {
            name: string;
            description: string;
            parametersJsonSchema: ToolSchema;
        }[];
    }[];
}
export type ToolFormat = keyof ToolFormats;
export interface ToolOptions {
    /**
     * Ask the provider to hold the model to the schema (Claude and OpenAI).
     * For OpenAI this lists every field as required and allows `null` for the
     * optional ones, as its strict mode wants.
     */
    strict?: boolean;
}
export declare function buildTools<F extends ToolFormat>(rules: ParseRules, format: F, opts?: ToolOptions): ToolFormats[F];
