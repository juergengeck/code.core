/**
 * MCP tools export
 * Combined export of all code.core tools
 */

import { FILE_TOOLS } from './file-tools.js';
import { SEARCH_TOOLS } from './search-tools.js';
import { EXECUTION_TOOLS } from './execution-tools.js';
import type { ToolDefinition } from '../types/tool-types.js';

/**
 * All code.core MCP tools
 */
export const CODE_TOOLS: ToolDefinition[] = [
    ...FILE_TOOLS,
    ...SEARCH_TOOLS,
    ...EXECUTION_TOOLS
];

export { FILE_TOOLS, SEARCH_TOOLS, EXECUTION_TOOLS };
export * from './tool-executor.js';
