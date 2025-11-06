/**
 * Sandbox executor service
 * Safe command execution with security controls
 */

import type {
    SecurityPolicy,
    CommandExecutionOptions,
    CommandExecutionResult
} from '../types/tool-types.js';
import { SecurityError } from '../types/file-types.js';
import { validateCommand, validateFileOperation, sanitizeErrorMessage } from '../utils/security-validator.js';
import { validatePathWithinWorkspace, normalizePath } from '../utils/path-utils.js';

/**
 * Platform-specific command executor interface
 * Platforms (Electron, React Native, Browser) must provide implementation
 */
export interface CommandExecutor {
    /**
     * Execute command with arguments
     * @param command - Command to execute (e.g., 'npm', 'git')
     * @param args - Command arguments
     * @param options - Execution options (cwd, timeout, env)
     * @returns Promise with execution result
     */
    execute(
        command: string,
        args: string[],
        options: CommandExecutionOptions
    ): Promise<CommandExecutionResult>;
}

/**
 * Sandbox executor with security controls
 */
export class SandboxExecutor {
    constructor(
        private executor: CommandExecutor,
        private securityPolicy: SecurityPolicy,
        private workspaceRoot: string
    ) {}

    /**
     * Execute command with security validation
     */
    async executeCommand(
        command: string,
        args: string[] = [],
        options: CommandExecutionOptions = {}
    ): Promise<CommandExecutionResult> {
        // Validate command against security policy
        validateCommand(command, this.securityPolicy);

        // Validate working directory
        const cwd = options.cwd || this.workspaceRoot;
        const validatedCwd = this.validateWorkingDirectory(cwd);

        // Apply timeout from policy if not specified
        const timeout = options.timeout || this.securityPolicy.maxExecutionTime;

        // Execute command
        const startTime = Date.now();

        try {
            const result = await this.executor.execute(command, args, {
                ...options,
                cwd: validatedCwd,
                timeout
            });

            return {
                ...result,
                duration: Date.now() - startTime
            };
        } catch (error) {
            // Sanitize error message
            const sanitizedMessage = sanitizeErrorMessage(
                error instanceof Error ? error : new Error(String(error)),
                this.workspaceRoot
            );

            throw new SecurityError(sanitizedMessage);
        }
    }

    /**
     * Execute npm command
     */
    async npm(args: string[], options: CommandExecutionOptions = {}): Promise<CommandExecutionResult> {
        return this.executeCommand('npm', args, options);
    }

    /**
     * Execute git command
     */
    async git(args: string[], options: CommandExecutionOptions = {}): Promise<CommandExecutionResult> {
        return this.executeCommand('git', args, options);
    }

    /**
     * Execute node script
     */
    async node(scriptPath: string, args: string[] = [], options: CommandExecutionOptions = {}): Promise<CommandExecutionResult> {
        // Validate script path is within workspace
        const validatedPath = validatePathWithinWorkspace(scriptPath, this.workspaceRoot);

        return this.executeCommand('node', [validatedPath, ...args], options);
    }

    /**
     * Execute TypeScript compiler
     */
    async tsc(args: string[] = [], options: CommandExecutionOptions = {}): Promise<CommandExecutionResult> {
        return this.executeCommand('tsc', args, options);
    }

    /**
     * Execute tests (auto-detect test framework)
     */
    async test(
        testPath?: string,
        pattern?: string,
        options: CommandExecutionOptions = {}
    ): Promise<CommandExecutionResult> {
        // Detect test framework from package.json or default to npm test
        const testCommand = await this.detectTestCommand();

        const args: string[] = [];

        if (testPath) {
            const validatedPath = validatePathWithinWorkspace(testPath, this.workspaceRoot);
            args.push(validatedPath);
        }

        if (pattern) {
            args.push('--grep', pattern);
        }

        return this.executeCommand(testCommand, args, options);
    }

    /**
     * Execute linter (eslint, prettier, etc.)
     */
    async lint(
        linter: 'eslint' | 'prettier',
        args: string[] = [],
        options: CommandExecutionOptions = {}
    ): Promise<CommandExecutionResult> {
        return this.executeCommand(linter, args, options);
    }

    /**
     * Execute build command
     */
    async build(
        buildCommand: string = 'build',
        options: CommandExecutionOptions = {}
    ): Promise<CommandExecutionResult> {
        // Typically "npm run build" or similar
        return this.npm(['run', buildCommand], options);
    }

    /**
     * Check if command is allowed
     */
    isCommandAllowed(command: string): boolean {
        try {
            validateCommand(command, this.securityPolicy);
            return true;
        } catch {
            return false;
        }
    }

    /**
     * Get list of allowed commands
     */
    getAllowedCommands(): string[] {
        return [...this.securityPolicy.allowedCommands];
    }

    /**
     * Update security policy
     */
    updateSecurityPolicy(policy: Partial<SecurityPolicy>): void {
        this.securityPolicy = {
            ...this.securityPolicy,
            ...policy
        };
    }

    /**
     * Validate working directory is within workspace
     */
    private validateWorkingDirectory(cwd: string): string {
        try {
            return validatePathWithinWorkspace(cwd, this.workspaceRoot);
        } catch (error) {
            throw new SecurityError(
                `Working directory must be within workspace: ${cwd}`
            );
        }
    }

    /**
     * Detect test command from package.json
     */
    private async detectTestCommand(): Promise<string> {
        // For now, default to 'npm test'
        // TODO: Read package.json to detect jest, mocha, etc.
        return 'npm';
    }

    /**
     * Parse command output for errors
     */
    parseErrors(output: string): string[] {
        const errors: string[] = [];

        // Common error patterns
        const errorPatterns = [
            /error\s*:/i,
            /error\s+\w+/i,
            /✖/,
            /failed/i,
            /exception/i,
        ];

        const lines = output.split('\n');

        for (const line of lines) {
            for (const pattern of errorPatterns) {
                if (pattern.test(line)) {
                    errors.push(line.trim());
                    break;
                }
            }
        }

        return errors;
    }

    /**
     * Parse command output for warnings
     */
    parseWarnings(output: string): string[] {
        const warnings: string[] = [];

        // Common warning patterns
        const warningPatterns = [
            /warning\s*:/i,
            /warn\s*:/i,
            /⚠/,
        ];

        const lines = output.split('\n');

        for (const line of lines) {
            for (const pattern of warningPatterns) {
                if (pattern.test(line)) {
                    warnings.push(line.trim());
                    break;
                }
            }
        }

        return warnings;
    }

    /**
     * Check if command output indicates success
     */
    isSuccess(result: CommandExecutionResult): boolean {
        return result.exitCode === 0 && !result.timedOut;
    }

    /**
     * Get formatted summary of execution result
     */
    getSummary(result: CommandExecutionResult): string {
        const lines: string[] = [];

        lines.push(`Exit Code: ${result.exitCode}`);
        lines.push(`Duration: ${result.duration}ms`);

        if (result.timedOut) {
            lines.push('⚠️ TIMED OUT');
        }

        if (result.signal) {
            lines.push(`Signal: ${result.signal}`);
        }

        const errors = this.parseErrors(result.stderr);
        if (errors.length > 0) {
            lines.push(`\nErrors (${errors.length}):`);
            errors.slice(0, 5).forEach(err => lines.push(`  ${err}`));
            if (errors.length > 5) {
                lines.push(`  ... and ${errors.length - 5} more`);
            }
        }

        const warnings = this.parseWarnings(result.stdout + result.stderr);
        if (warnings.length > 0) {
            lines.push(`\nWarnings (${warnings.length}):`);
            warnings.slice(0, 3).forEach(warn => lines.push(`  ${warn}`));
            if (warnings.length > 3) {
                lines.push(`  ... and ${warnings.length - 3} more`);
            }
        }

        return lines.join('\n');
    }
}
