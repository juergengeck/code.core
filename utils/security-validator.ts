/**
 * Security validation utilities
 * Validates operations against security policies
 */

import { SecurityError } from '../types/file-types.js';
import type { SecurityPolicy } from '../types/tool-types.js';
import { validatePathWithinWorkspace, normalizePath } from './path-utils.js';

/**
 * Validate file operation against security policy
 */
export function validateFileOperation(
    path: string,
    workspaceRoot: string,
    policy: SecurityPolicy,
    operation: 'read' | 'write' | 'delete'
): void {
    // Validate path is within workspace
    const resolvedPath = validatePathWithinWorkspace(path, workspaceRoot);

    // Check if path is blocked
    if (policy.blockedPaths && policy.blockedPaths.length > 0) {
        for (const blockedPath of policy.blockedPaths) {
            const normalizedBlocked = normalizePath(blockedPath);
            if (resolvedPath.startsWith(normalizedBlocked)) {
                throw new SecurityError(
                    `Access denied to blocked path: ${path}`,
                    path
                );
            }
        }
    }

    // Check if path is in allowed paths
    let isAllowed = false;
    for (const allowedPath of policy.allowedPaths) {
        const normalizedAllowed = normalizePath(allowedPath);
        if (resolvedPath.startsWith(normalizedAllowed)) {
            isAllowed = true;
            break;
        }
    }

    if (!isAllowed) {
        throw new SecurityError(
            `Access denied to path outside allowed paths: ${path}`,
            path
        );
    }

    // Check operation-specific permissions
    if (operation === 'write' && !policy.allowFileWrite) {
        throw new SecurityError(`File write operations are not allowed`);
    }

    if (operation === 'delete' && !policy.allowFileDelete) {
        throw new SecurityError(`File delete operations are not allowed`);
    }
}

/**
 * Validate command against security policy
 */
export function validateCommand(
    command: string,
    policy: SecurityPolicy
): void {
    if (!policy.allowCommandExecution) {
        throw new SecurityError(`Command execution is not allowed`);
    }

    // Extract base command (first word)
    const baseCommand = command.trim().split(/\s+/)[0];

    // Check if command is blocked
    if (policy.blockedCommands && policy.blockedCommands.includes(baseCommand)) {
        throw new SecurityError(
            `Command is blocked: ${baseCommand}`
        );
    }

    // Check if command is allowed
    if (!policy.allowedCommands.includes(baseCommand)) {
        throw new SecurityError(
            `Command not in allowlist: ${baseCommand}`
        );
    }

    // Check for dangerous patterns
    validateCommandSafety(command);
}

/**
 * Validate command for dangerous patterns
 */
function validateCommandSafety(command: string): void {
    // Check for shell operators that could be dangerous
    const dangerousPatterns = [
        /[;&|`$()]/,  // Shell operators and command substitution
        />\s*\/dev/, // Redirecting to devices
        /rm\s+-rf/, // Dangerous rm commands
        /:\(\)\{.*\}/, // Fork bombs
    ];

    for (const pattern of dangerousPatterns) {
        if (pattern.test(command)) {
            throw new SecurityError(
                `Command contains potentially dangerous pattern: ${command}`
            );
        }
    }
}

/**
 * Validate file size against policy
 */
export function validateFileSize(
    size: number,
    policy: SecurityPolicy
): void {
    if (policy.maxFileSize && size > policy.maxFileSize) {
        throw new SecurityError(
            `File size (${size} bytes) exceeds maximum allowed (${policy.maxFileSize} bytes)`
        );
    }
}

/**
 * Validate network access against policy
 */
export function validateNetworkAccess(
    host: string,
    policy: SecurityPolicy
): void {
    if (!policy.allowNetwork) {
        throw new SecurityError(`Network access is not allowed`);
    }

    if (policy.allowedHosts && policy.allowedHosts.length > 0) {
        if (!policy.allowedHosts.includes(host)) {
            throw new SecurityError(
                `Network access denied to host: ${host}`
            );
        }
    }
}

/**
 * Create default security policy
 */
export function createDefaultSecurityPolicy(workspaceRoot: string): SecurityPolicy {
    return {
        // Command execution
        allowedCommands: [
            'npm',
            'yarn',
            'pnpm',
            'git',
            'node',
            'python',
            'python3',
            'tsc',
            'eslint',
            'prettier',
            'mocha',
            'jest',
            'cargo',
            'go',
            'rustc',
        ],
        blockedCommands: [
            'rm',
            'del',
            'format',
            'shutdown',
            'reboot',
            'sudo',
            'su',
        ],

        // File system access
        allowedPaths: [workspaceRoot],
        blockedPaths: [
            '/etc',
            '/sys',
            '/proc',
            'C:/Windows',
            'C:/Program Files',
        ],

        // Resource limits
        maxExecutionTime: 60000,  // 60 seconds
        maxMemory: 512 * 1024 * 1024,  // 512 MB
        maxFileSize: 10 * 1024 * 1024,  // 10 MB

        // Network restrictions
        allowNetwork: false,

        // Operation restrictions
        allowFileWrite: true,
        allowFileDelete: true,
        allowCommandExecution: true,
    };
}

/**
 * Create restricted security policy (read-only)
 */
export function createRestrictedSecurityPolicy(workspaceRoot: string): SecurityPolicy {
    return {
        allowedCommands: [],
        blockedCommands: [],
        allowedPaths: [workspaceRoot],
        blockedPaths: [],
        maxExecutionTime: 30000,
        maxFileSize: 5 * 1024 * 1024,
        allowNetwork: false,
        allowFileWrite: false,
        allowFileDelete: false,
        allowCommandExecution: false,
    };
}

/**
 * Sanitize error message to remove sensitive information
 */
export function sanitizeErrorMessage(error: Error, workspaceRoot: string): string {
    let message = error.message;

    // Replace absolute paths with relative paths
    const workspacePattern = new RegExp(normalizePath(workspaceRoot), 'g');
    message = message.replace(workspacePattern, '<workspace>');

    // Remove potential environment variable values
    message = message.replace(/([A-Z_]+)=([^\s]+)/g, '$1=***');

    // Remove potential API keys or tokens
    message = message.replace(/([a-zA-Z0-9_-]{20,})/g, '***');

    return message;
}
