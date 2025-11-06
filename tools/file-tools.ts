/**
 * File operation MCP tools
 * Tool definitions for file read, write, edit, delete operations
 */

import type { ToolDefinition } from '../types/tool-types.js';

/**
 * File operation tools
 */
export const FILE_TOOLS: ToolDefinition[] = [
    {
        name: 'read_file',
        description: 'Read the contents of a file. Returns the file content as a string.',
        inputSchema: {
            type: 'object',
            properties: {
                path: {
                    type: 'string',
                    description: 'Path to the file relative to workspace root'
                },
                encoding: {
                    type: 'string',
                    description: 'File encoding',
                    enum: ['utf-8', 'base64'],
                    default: 'utf-8'
                }
            },
            required: ['path']
        }
    },
    {
        name: 'write_file',
        description: 'Write content to a file. Creates the file if it does not exist, overwrites if it does.',
        inputSchema: {
            type: 'object',
            properties: {
                path: {
                    type: 'string',
                    description: 'Path to the file relative to workspace root'
                },
                content: {
                    type: 'string',
                    description: 'Content to write to the file'
                },
                createDirs: {
                    type: 'boolean',
                    description: 'Create parent directories if they do not exist',
                    default: true
                }
            },
            required: ['path', 'content']
        }
    },
    {
        name: 'edit_file',
        description: 'Edit an existing file by replacing an exact string match with new content. The old_string must exist exactly once in the file unless replace_all is true.',
        inputSchema: {
            type: 'object',
            properties: {
                path: {
                    type: 'string',
                    description: 'Path to the file relative to workspace root'
                },
                old_string: {
                    type: 'string',
                    description: 'The exact string to find and replace. Must match exactly including whitespace and indentation.'
                },
                new_string: {
                    type: 'string',
                    description: 'The new string to replace with'
                },
                replace_all: {
                    type: 'boolean',
                    description: 'Replace all occurrences of old_string. If false (default), old_string must appear exactly once.',
                    default: false
                }
            },
            required: ['path', 'old_string', 'new_string']
        }
    },
    {
        name: 'delete_file',
        description: 'Delete a file. This operation is irreversible.',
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
        name: 'list_files',
        description: 'List files in the workspace matching a glob pattern.',
        inputSchema: {
            type: 'object',
            properties: {
                glob: {
                    type: 'string',
                    description: 'Glob pattern to match files (e.g., "**/*.ts" for all TypeScript files)',
                    default: '**/*'
                },
                exclude: {
                    type: 'array',
                    description: 'Glob patterns to exclude (e.g., ["node_modules/**", "dist/**"])',
                    items: { type: 'string' }
                }
            }
        }
    },
    {
        name: 'create_directory',
        description: 'Create a directory. Can create parent directories recursively.',
        inputSchema: {
            type: 'object',
            properties: {
                path: {
                    type: 'string',
                    description: 'Path to the directory relative to workspace root'
                },
                recursive: {
                    type: 'boolean',
                    description: 'Create parent directories if they do not exist',
                    default: true
                }
            },
            required: ['path']
        }
    },
    {
        name: 'rename_file',
        description: 'Rename or move a file.',
        inputSchema: {
            type: 'object',
            properties: {
                old_path: {
                    type: 'string',
                    description: 'Current path to the file relative to workspace root'
                },
                new_path: {
                    type: 'string',
                    description: 'New path for the file relative to workspace root'
                }
            },
            required: ['old_path', 'new_path']
        }
    },
    {
        name: 'file_exists',
        description: 'Check if a file exists.',
        inputSchema: {
            type: 'object',
            properties: {
                path: {
                    type: 'string',
                    description: 'Path to check relative to workspace root'
                }
            },
            required: ['path']
        }
    }
];
