/**
 * Tool executor
 * Implements execution logic for all code.core MCP tools
 */

import type {
    ToolInvocation,
    ToolResult,
    ToolExecutor,
    ToolDefinition
} from '../types/tool-types.js';
import { CODE_TOOLS } from './index.js';
import type { FileSystemService } from '../services/FileSystemService.js';
import type { CodeSearchService } from '../services/CodeSearchService.js';
import type { CodebaseIndexer } from '../services/CodebaseIndexer.js';
import type { SandboxExecutor } from '../services/SandboxExecutor.js';
import { ValidationError } from '../types/file-types.js';
import { DEFAULT_EXCLUDE_PATTERNS } from '../utils/glob-matcher.js';

/**
 * Code tools executor
 */
export class CodeToolExecutor implements ToolExecutor {
    constructor(
        private fsService: FileSystemService,
        private searchService: CodeSearchService,
        private indexer: CodebaseIndexer,
        private executor: SandboxExecutor
    ) {}

    /**
     * Execute a tool
     */
    async executeTool(invocation: ToolInvocation): Promise<ToolResult> {
        try {
            const result = await this.executeToolInternal(invocation);
            return {
                success: true,
                data: result
            };
        } catch (error) {
            return {
                success: false,
                error: error instanceof Error ? error.message : String(error)
            };
        }
    }

    /**
     * Get all tool definitions
     */
    getTools(): ToolDefinition[] {
        return CODE_TOOLS;
    }

    /**
     * Internal tool execution
     */
    private async executeToolInternal(invocation: ToolInvocation): Promise<any> {
        const { name, arguments: args } = invocation;

        switch (name) {
            // File operations
            case 'read_file':
                return await this.readFile(args);
            case 'write_file':
                return await this.writeFile(args);
            case 'edit_file':
                return await this.editFile(args);
            case 'delete_file':
                return await this.deleteFile(args);
            case 'list_files':
                return await this.listFiles(args);
            case 'create_directory':
                return await this.createDirectory(args);
            case 'rename_file':
                return await this.renameFile(args);
            case 'file_exists':
                return await this.fileExists(args);

            // Search operations
            case 'search_code':
                return await this.searchCode(args);
            case 'find_definition':
                return await this.findDefinition(args);
            case 'find_references':
                return await this.findReferences(args);
            case 'find_files':
                return await this.findFiles(args);
            case 'find_imports':
                return await this.findImports(args);
            case 'get_file_structure':
                return await this.getFileStructure(args);
            case 'get_file_symbols':
                return await this.getFileSymbols(args);
            case 'search_symbols':
                return await this.searchSymbols(args);
            case 'get_workspace_info':
                return await this.getWorkspaceInfo(args);

            // Execution operations
            case 'run_command':
                return await this.runCommand(args);
            case 'run_tests':
                return await this.runTests(args);
            case 'run_build':
                return await this.runBuild(args);
            case 'run_lint':
                return await this.runLint(args);
            case 'npm_install':
                return await this.npmInstall(args);
            case 'git_status':
                return await this.gitStatus(args);
            case 'git_diff':
                return await this.gitDiff(args);
            case 'git_log':
                return await this.gitLog(args);
            case 'check_syntax':
                return await this.checkSyntax(args);

            default:
                throw new ValidationError(`Unknown tool: ${name}`);
        }
    }

    // File operations

    private async readFile(args: any): Promise<any> {
        const content = await this.fsService.readFile(args.path, args.encoding || 'utf-8');
        return { content };
    }

    private async writeFile(args: any): Promise<any> {
        await this.fsService.writeFile(args.path, args.content, args.createDirs !== false);
        return { success: true, path: args.path };
    }

    private async editFile(args: any): Promise<any> {
        await this.fsService.editFile(args.path, {
            oldString: args.old_string,
            newString: args.new_string,
            replaceAll: args.replace_all || false
        });
        return { success: true, path: args.path };
    }

    private async deleteFile(args: any): Promise<any> {
        await this.fsService.deleteFile(args.path);
        return { success: true, path: args.path };
    }

    private async listFiles(args: any): Promise<any> {
        const files = await this.fsService.listFiles({
            pattern: args.glob || '**/*',
            exclude: args.exclude || DEFAULT_EXCLUDE_PATTERNS
        });
        return { files: files.map(f => ({ path: f.path, size: f.size, mtime: f.mtime })) };
    }

    private async createDirectory(args: any): Promise<any> {
        await this.fsService.mkdir(args.path, args.recursive !== false);
        return { success: true, path: args.path };
    }

    private async renameFile(args: any): Promise<any> {
        await this.fsService.rename(args.old_path, args.new_path);
        return { success: true, old_path: args.old_path, new_path: args.new_path };
    }

    private async fileExists(args: any): Promise<any> {
        const exists = await this.fsService.exists(args.path);
        return { exists, path: args.path };
    }

    // Search operations

    private async searchCode(args: any): Promise<any> {
        const results = await this.searchService.searchText(args.pattern, {
            fileGlob: args.file_glob,
            caseSensitive: args.case_sensitive || false,
            wholeWord: args.whole_word || false,
            maxResults: args.max_results || 100,
            includeContext: args.include_context !== false,
            contextLines: args.context_lines || 3
        });
        return { results, count: results.length };
    }

    private async findDefinition(args: any): Promise<any> {
        const locations = await this.searchService.findDefinition(args.symbol);
        return { locations, count: locations.length };
    }

    private async findReferences(args: any): Promise<any> {
        const results = await this.searchService.findReferences(args.symbol);
        return { results, count: results.length };
    }

    private async findFiles(args: any): Promise<any> {
        const files = await this.searchService.findFiles(args.pattern);
        return { files, count: files.length };
    }

    private async findImports(args: any): Promise<any> {
        const results = await this.searchService.findImports(args.module);
        return { results, count: results.length };
    }

    private async getFileStructure(args: any): Promise<any> {
        const tree = await this.fsService.getFileTree(
            args.path || '.',
            args.max_depth || 3,
            args.exclude || DEFAULT_EXCLUDE_PATTERNS
        );
        return { tree };
    }

    private async getFileSymbols(args: any): Promise<any> {
        const symbols = this.searchService.getFileSymbols(args.path);
        return { symbols, count: symbols.length };
    }

    private async searchSymbols(args: any): Promise<any> {
        const results = this.searchService.searchSymbols(args.pattern, args.case_sensitive || false);
        return { results, count: results.length };
    }

    private async getWorkspaceInfo(args: any): Promise<any> {
        const stats = this.indexer.getStats();
        const recentFiles = this.indexer.getRecentFiles(10);

        return {
            workspaceRoot: this.fsService.getWorkspaceRoot(),
            stats,
            recentFiles
        };
    }

    // Execution operations

    private async runCommand(args: any): Promise<any> {
        const result = await this.executor.executeCommand(
            args.command,
            args.args || [],
            {
                cwd: args.cwd,
                timeout: args.timeout || 30000
            }
        );

        return {
            exitCode: result.exitCode,
            stdout: result.stdout,
            stderr: result.stderr,
            duration: result.duration,
            timedOut: result.timedOut,
            summary: this.executor.getSummary(result)
        };
    }

    private async runTests(args: any): Promise<any> {
        const result = await this.executor.test(args.test_path, args.pattern);

        return {
            exitCode: result.exitCode,
            stdout: result.stdout,
            stderr: result.stderr,
            duration: result.duration,
            success: this.executor.isSuccess(result),
            summary: this.executor.getSummary(result)
        };
    }

    private async runBuild(args: any): Promise<any> {
        const result = await this.executor.build(args.build_command || 'build');

        return {
            exitCode: result.exitCode,
            stdout: result.stdout,
            stderr: result.stderr,
            duration: result.duration,
            success: this.executor.isSuccess(result),
            summary: this.executor.getSummary(result)
        };
    }

    private async runLint(args: any): Promise<any> {
        const lintArgs: string[] = args.fix ? ['--fix'] : [];
        if (args.path) lintArgs.push(args.path);

        const result = await this.executor.executeCommand(args.linter || 'eslint', lintArgs);

        return {
            exitCode: result.exitCode,
            stdout: result.stdout,
            stderr: result.stderr,
            duration: result.duration,
            success: this.executor.isSuccess(result),
            errors: this.executor.parseErrors(result.stdout + result.stderr),
            warnings: this.executor.parseWarnings(result.stdout + result.stderr)
        };
    }

    private async npmInstall(args: any): Promise<any> {
        const npmArgs = ['install'];

        if (args.package) {
            npmArgs.push(args.package);
            if (args.dev) npmArgs.push('--save-dev');
        }

        const result = await this.executor.npm(npmArgs);

        return {
            exitCode: result.exitCode,
            stdout: result.stdout,
            stderr: result.stderr,
            duration: result.duration,
            success: this.executor.isSuccess(result)
        };
    }

    private async gitStatus(args: any): Promise<any> {
        const result = await this.executor.git(['status', '--short']);

        return {
            stdout: result.stdout,
            files: result.stdout.split('\n').filter(line => line.trim()).map(line => {
                const match = line.match(/^(.{2})\s+(.+)$/);
                return match ? { status: match[1], path: match[2] } : null;
            }).filter(Boolean)
        };
    }

    private async gitDiff(args: any): Promise<any> {
        const gitArgs = ['diff'];

        if (args.staged) gitArgs.push('--staged');
        if (args.path) gitArgs.push(args.path);

        const result = await this.executor.git(gitArgs);

        return {
            diff: result.stdout
        };
    }

    private async gitLog(args: any): Promise<any> {
        const gitArgs = ['log', `--max-count=${args.limit || 10}`, '--oneline'];
        if (args.path) gitArgs.push(args.path);

        const result = await this.executor.git(gitArgs);

        return {
            stdout: result.stdout,
            commits: result.stdout.split('\n').filter(line => line.trim())
        };
    }

    private async checkSyntax(args: any): Promise<any> {
        // Use tsc or node for syntax checking
        const ext = args.path.split('.').pop();

        if (ext === 'ts' || ext === 'tsx') {
            const result = await this.executor.tsc(['--noEmit', args.path]);
            return {
                valid: result.exitCode === 0,
                errors: result.stderr ? result.stderr.split('\n').filter(line => line.includes('error')) : []
            };
        } else if (ext === 'js' || ext === 'jsx') {
            const result = await this.executor.node(args.path, ['--check']);
            return {
                valid: result.exitCode === 0,
                errors: result.stderr ? [result.stderr] : []
            };
        }

        throw new ValidationError('Unsupported file type for syntax check');
    }
}
