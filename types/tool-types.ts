/**
 * MCP tool types for code.core
 * Model Context Protocol tool definitions and execution
 */

/**
 * Tool parameter schema
 */
export interface ToolParameterSchema {
    type: 'string' | 'number' | 'boolean' | 'object' | 'array';
    description?: string;
    enum?: any[];
    default?: any;
    items?: ToolParameterSchema;
    properties?: Record<string, ToolParameterSchema>;
    required?: string[];
}

/**
 * Tool definition (MCP format)
 */
export interface ToolDefinition {
    name: string;
    description: string;
    inputSchema: {
        type: 'object';
        properties: Record<string, ToolParameterSchema>;
        required?: string[];
    };
}

/**
 * Tool invocation request
 */
export interface ToolInvocation {
    name: string;
    arguments: Record<string, any>;
}

/**
 * Tool execution result
 */
export interface ToolResult {
    success: boolean;
    data?: any;
    error?: string;
    metadata?: Record<string, any>;
}

/**
 * Security policy for tool execution
 */
export interface SecurityPolicy {
    // Command execution
    allowedCommands: string[];
    blockedCommands?: string[];

    // File system access
    allowedPaths: string[];
    blockedPaths?: string[];

    // Resource limits
    maxExecutionTime: number;      // ms
    maxMemory?: number;             // bytes
    maxFileSize?: number;           // bytes

    // Network restrictions
    allowNetwork: boolean;
    allowedHosts?: string[];

    // Operation restrictions
    allowFileWrite: boolean;
    allowFileDelete: boolean;
    allowCommandExecution: boolean;
}

/**
 * Command execution options
 */
export interface CommandExecutionOptions {
    cwd?: string;
    timeout?: number;
    env?: Record<string, string>;
    shell?: boolean;
}

/**
 * Command execution result
 */
export interface CommandExecutionResult {
    exitCode: number;
    stdout: string;
    stderr: string;
    signal?: string;
    timedOut: boolean;
    duration: number;  // ms
}

/**
 * File operation request types
 */
export interface ReadFileRequest {
    path: string;
    encoding?: 'utf-8' | 'base64';
}

export interface WriteFileRequest {
    path: string;
    content: string;
    createDirs?: boolean;
}

export interface EditFileRequest {
    path: string;
    oldString: string;
    newString: string;
    replaceAll?: boolean;
}

export interface DeleteFileRequest {
    path: string;
}

export interface ListFilesRequest {
    glob?: string;
    exclude?: string[];
}

/**
 * Search operation request types
 */
export interface SearchFilesRequest {
    pattern: string;
    fileGlob?: string;
    caseSensitive?: boolean;
    maxResults?: number;
}

export interface FindDefinitionRequest {
    symbol: string;
    fileType?: string;
}

export interface GetFileStructureRequest {
    path?: string;
    maxDepth?: number;
    exclude?: string[];
}

/**
 * Execution operation request types
 */
export interface RunCommandRequest {
    command: string;
    args?: string[];
    cwd?: string;
    timeout?: number;
}

export interface RunTestsRequest {
    testPath?: string;
    pattern?: string;
}

/**
 * Tool executor interface
 */
export interface ToolExecutor {
    executeTool(invocation: ToolInvocation): Promise<ToolResult>;
    getTools(): ToolDefinition[];
}
