/**
 * Code search MCP tools
 * Tool definitions for searching code, finding definitions, etc.
 */

import type { ToolDefinition } from '../types/tool-types.js';

/**
 * Search operation tools
 */
export const SEARCH_TOOLS: ToolDefinition[] = [
    {
        name: 'search_code',
        description: 'Search for text patterns in code files. Returns matching lines with context.',
        inputSchema: {
            type: 'object',
            properties: {
                pattern: {
                    type: 'string',
                    description: 'Search pattern (can be regex)'
                },
                file_glob: {
                    type: 'string',
                    description: 'File pattern to search (e.g., "**/*.ts" for TypeScript files)',
                    default: '**/*'
                },
                case_sensitive: {
                    type: 'boolean',
                    description: 'Case-sensitive search',
                    default: false
                },
                whole_word: {
                    type: 'boolean',
                    description: 'Match whole words only',
                    default: false
                },
                max_results: {
                    type: 'number',
                    description: 'Maximum number of results to return',
                    default: 100
                },
                include_context: {
                    type: 'boolean',
                    description: 'Include surrounding lines for context',
                    default: true
                },
                context_lines: {
                    type: 'number',
                    description: 'Number of context lines before and after match',
                    default: 3
                }
            },
            required: ['pattern']
        }
    },
    {
        name: 'find_definition',
        description: 'Find the definition location of a symbol (class, function, variable, etc.).',
        inputSchema: {
            type: 'object',
            properties: {
                symbol: {
                    type: 'string',
                    description: 'Symbol name to find (e.g., "MyClass", "myFunction")'
                },
                file_type: {
                    type: 'string',
                    description: 'Optional file extension filter (e.g., "ts", "js", "py")'
                }
            },
            required: ['symbol']
        }
    },
    {
        name: 'find_references',
        description: 'Find all references to a symbol across the codebase.',
        inputSchema: {
            type: 'object',
            properties: {
                symbol: {
                    type: 'string',
                    description: 'Symbol name to find references for'
                },
                max_results: {
                    type: 'number',
                    description: 'Maximum number of results to return',
                    default: 100
                }
            },
            required: ['symbol']
        }
    },
    {
        name: 'find_files',
        description: 'Find files by name or path pattern.',
        inputSchema: {
            type: 'object',
            properties: {
                pattern: {
                    type: 'string',
                    description: 'File name or path pattern (e.g., "**/auth*.ts")'
                }
            },
            required: ['pattern']
        }
    },
    {
        name: 'find_imports',
        description: 'Find all places where a module is imported.',
        inputSchema: {
            type: 'object',
            properties: {
                module: {
                    type: 'string',
                    description: 'Module name to find imports for (e.g., "react", "./utils")'
                }
            },
            required: ['module']
        }
    },
    {
        name: 'get_file_structure',
        description: 'Get the directory tree structure of the workspace or a subdirectory.',
        inputSchema: {
            type: 'object',
            properties: {
                path: {
                    type: 'string',
                    description: 'Path to start from (defaults to workspace root)',
                    default: '.'
                },
                max_depth: {
                    type: 'number',
                    description: 'Maximum depth to traverse',
                    default: 3
                },
                exclude: {
                    type: 'array',
                    description: 'Patterns to exclude',
                    items: { type: 'string' }
                }
            }
        }
    },
    {
        name: 'get_file_symbols',
        description: 'Get all symbols (classes, functions, etc.) defined in a file.',
        inputSchema: {
            type: 'object',
            properties: {
                path: {
                    type: 'string',
                    description: 'Path to the file relative to workspace root'
                }
            },
            required: ['path']
        }
    },
    {
        name: 'search_symbols',
        description: 'Search for symbols by name pattern across the codebase.',
        inputSchema: {
            type: 'object',
            properties: {
                pattern: {
                    type: 'string',
                    description: 'Symbol name pattern (can be regex)'
                },
                case_sensitive: {
                    type: 'boolean',
                    description: 'Case-sensitive search',
                    default: false
                }
            },
            required: ['pattern']
        }
    },
    {
        name: 'get_workspace_info',
        description: 'Get information about the workspace (file count, languages, project type, etc.).',
        inputSchema: {
            type: 'object',
            properties: {}
        }
    }
];
