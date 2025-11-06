/**
 * Command execution MCP tools
 * Tool definitions for running commands, tests, build, etc.
 */

import type { ToolDefinition } from '../types/tool-types.js';

/**
 * Execution operation tools
 */
export const EXECUTION_TOOLS: ToolDefinition[] = [
    {
        name: 'run_command',
        description: 'Execute a shell command (sandboxed). Only allowed commands can be executed.',
        inputSchema: {
            type: 'object',
            properties: {
                command: {
                    type: 'string',
                    description: 'Command to execute (e.g., "npm", "git", "node")'
                },
                args: {
                    type: 'array',
                    description: 'Command arguments',
                    items: { type: 'string' },
                    default: []
                },
                cwd: {
                    type: 'string',
                    description: 'Working directory (relative to workspace root)'
                },
                timeout: {
                    type: 'number',
                    description: 'Execution timeout in milliseconds',
                    default: 30000
                }
            },
            required: ['command']
        }
    },
    {
        name: 'run_tests',
        description: 'Run tests. Auto-detects test framework (Jest, Mocha, etc.).',
        inputSchema: {
            type: 'object',
            properties: {
                test_path: {
                    type: 'string',
                    description: 'Path to test file or directory (optional, runs all tests if not specified)'
                },
                pattern: {
                    type: 'string',
                    description: 'Test name pattern to filter which tests to run'
                }
            }
        }
    },
    {
        name: 'run_build',
        description: 'Run the project build command.',
        inputSchema: {
            type: 'object',
            properties: {
                build_command: {
                    type: 'string',
                    description: 'Build command name (e.g., "build", "compile")',
                    default: 'build'
                }
            }
        }
    },
    {
        name: 'run_lint',
        description: 'Run linter on the codebase.',
        inputSchema: {
            type: 'object',
            properties: {
                linter: {
                    type: 'string',
                    description: 'Linter to use',
                    enum: ['eslint', 'prettier'],
                    default: 'eslint'
                },
                fix: {
                    type: 'boolean',
                    description: 'Automatically fix issues',
                    default: false
                },
                path: {
                    type: 'string',
                    description: 'Path to lint (optional, lints all files if not specified)'
                }
            }
        }
    },
    {
        name: 'npm_install',
        description: 'Install npm dependencies.',
        inputSchema: {
            type: 'object',
            properties: {
                package: {
                    type: 'string',
                    description: 'Package name to install (optional, installs all dependencies if not specified)'
                },
                dev: {
                    type: 'boolean',
                    description: 'Install as dev dependency',
                    default: false
                }
            }
        }
    },
    {
        name: 'git_status',
        description: 'Get git status of the workspace.',
        inputSchema: {
            type: 'object',
            properties: {}
        }
    },
    {
        name: 'git_diff',
        description: 'Show git diff of changes.',
        inputSchema: {
            type: 'object',
            properties: {
                path: {
                    type: 'string',
                    description: 'Path to show diff for (optional, shows all changes if not specified)'
                },
                staged: {
                    type: 'boolean',
                    description: 'Show staged changes only',
                    default: false
                }
            }
        }
    },
    {
        name: 'git_log',
        description: 'Show git commit history.',
        inputSchema: {
            type: 'object',
            properties: {
                limit: {
                    type: 'number',
                    description: 'Number of commits to show',
                    default: 10
                },
                path: {
                    type: 'string',
                    description: 'Path to show history for (optional)'
                }
            }
        }
    },
    {
        name: 'check_syntax',
        description: 'Check syntax of a file without executing it.',
        inputSchema: {
            type: 'object',
            properties: {
                path: {
                    type: 'string',
                    description: 'Path to the file to check'
                }
            },
            required: ['path']
        }
    }
];
