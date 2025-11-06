/**
 * Code Assistant Handler
 * Main orchestrator for AI coding assistant
 * Integrates with lama.core's AI infrastructure
 */

import type { FileSystemService } from '../services/FileSystemService.js';
import type { CodeSearchService } from '../services/CodeSearchService.js';
import type { CodebaseIndexer } from '../services/CodebaseIndexer.js';
import type { SandboxExecutor, CommandExecutor } from '../services/SandboxExecutor.js';
import type { SecurityPolicy, ToolInvocation, ToolResult } from '../types/tool-types.js';
import type { FileSystemAdapter } from '../types/file-types.js';
import { CodeToolExecutor } from '../tools/tool-executor.js';
import { CODE_TOOLS } from '../tools/index.js';
import { createDefaultSecurityPolicy } from '../utils/security-validator.js';

/**
 * Code assistant request
 */
export interface CodeAssistantRequest {
    message: string;
    topicId?: string;
    files?: string[];                // Relevant files to include in context
    symbols?: string[];              // Relevant symbols to include
    includeWorkspaceContext?: boolean;
}

/**
 * Code assistant response
 */
export interface CodeAssistantResponse {
    response: string;
    files?: string[];                // Files referenced or modified
    suggestions?: string[];          // Suggested next actions
    toolCalls?: ToolInvocation[];   // Tools that were called
}

/**
 * Codebase context for AI
 */
export interface CodebaseContext {
    workspaceRoot: string;
    recentFiles: string[];
    projectStructure?: any;
    relevantFiles?: string[];
    indexStats?: any;
}

/**
 * Code Assistant Handler
 *
 * This handler orchestrates code operations and integrates with lama.core's AI features:
 * - Uses AIPromptBuilder for context-aware prompts
 * - Leverages ContextEnrichmentService for semantic enhancement
 * - Integrates with TopicAnalysisHandler for subject-based file recommendations
 * - Stores code metadata in ONE.core for AI memory
 */
export class CodeAssistantHandler {
    private fsService: FileSystemService;
    private searchService: CodeSearchService;
    private indexer: CodebaseIndexer;
    private executor: SandboxExecutor;
    private toolExecutor: CodeToolExecutor;
    private securityPolicy: SecurityPolicy;

    constructor(
        fsAdapter: FileSystemAdapter,
        commandExecutor: CommandExecutor,
        workspaceRoot: string,
        securityPolicy?: SecurityPolicy
    ) {
        // Initialize security policy
        this.securityPolicy = securityPolicy || createDefaultSecurityPolicy(workspaceRoot);

        // Initialize services
        const FileSystemServiceClass = require('../services/FileSystemService.js').FileSystemService;
        const CodeSearchServiceClass = require('../services/CodeSearchService.js').CodeSearchService;
        const CodebaseIndexerClass = require('../services/CodebaseIndexer.js').CodebaseIndexer;
        const SandboxExecutorClass = require('../services/SandboxExecutor.js').SandboxExecutor;

        this.fsService = new FileSystemServiceClass(fsAdapter, workspaceRoot);
        this.indexer = new CodebaseIndexerClass(this.fsService, workspaceRoot);
        this.searchService = new CodeSearchServiceClass(this.fsService);
        this.executor = new SandboxExecutorClass(commandExecutor, this.securityPolicy, workspaceRoot);

        // Initialize tool executor
        this.toolExecutor = new CodeToolExecutor(
            this.fsService,
            this.searchService,
            this.indexer,
            this.executor
        );
    }

    /**
     * Initialize code assistant
     * Indexes workspace in background
     */
    async init(onProgress?: (progress: any) => void): Promise<void> {
        console.log('Indexing workspace...');

        const index = await this.indexer.indexWorkspace(onProgress);

        // Set index in search service
        this.searchService.setIndex(index);

        console.log('Workspace indexed:', this.indexer.getStats());
    }

    /**
     * Execute a tool
     */
    async executeTool(invocation: ToolInvocation): Promise<ToolResult> {
        return await this.toolExecutor.executeTool(invocation);
    }

    /**
     * Get all available tools
     */
    getTools() {
        return CODE_TOOLS;
    }

    /**
     * Get codebase context for AI prompts
     *
     * This context is used by lama.core's AIPromptBuilder and ContextEnrichmentService
     * to build context-aware prompts that include relevant code information.
     */
    async getCodebaseContext(request?: CodeAssistantRequest): Promise<CodebaseContext> {
        const context: CodebaseContext = {
            workspaceRoot: this.fsService.getWorkspaceRoot(),
            recentFiles: this.indexer.getRecentFiles(10),
            indexStats: this.indexer.getStats()
        };

        // Add project structure if requested
        if (request?.includeWorkspaceContext) {
            context.projectStructure = await this.fsService.getFileTree('.', 2);
        }

        // Add relevant files based on request
        if (request?.files && request.files.length > 0) {
            context.relevantFiles = request.files;
        }

        // Find relevant files by symbols if provided
        if (request?.symbols && request.symbols.length > 0) {
            const filesForSymbols = new Set<string>();

            for (const symbol of request.symbols) {
                const files = this.searchService.findFilesUsingSymbol(symbol);
                files.forEach(f => filesForSymbols.add(f));
            }

            context.relevantFiles = [
                ...(context.relevantFiles || []),
                ...Array.from(filesForSymbols)
            ];
        }

        return context;
    }

    /**
     * Find relevant files based on conversation subjects
     *
     * This method integrates with lama.core's TopicAnalysisHandler.
     * When the AI analyzes a conversation and extracts subjects like "authentication",
     * "API endpoints", etc., this method finds code files related to those subjects.
     *
     * @param subjects - Array of subjects from topic analysis
     * @returns Array of relevant file paths
     */
    async findRelevantFilesBySubjects(subjects: string[]): Promise<string[]> {
        return await this.indexer.findFilesBySubjects(subjects);
    }

    /**
     * Get workspace statistics
     */
    getWorkspaceStats() {
        return this.indexer.getStats();
    }

    /**
     * Update workspace index (incremental)
     */
    async updateIndex(changedFiles: string[]): Promise<void> {
        for (const file of changedFiles) {
            try {
                await this.indexer.updateFile(file);
            } catch (error) {
                console.warn(`Failed to update index for ${file}:`, error);
            }
        }

        // Update search service index
        this.searchService.setIndex(this.indexer.getIndex());
    }

    /**
     * Search code
     */
    async searchCode(pattern: string, options?: any) {
        return await this.searchService.searchText(pattern, options);
    }

    /**
     * Find symbol definition
     */
    async findDefinition(symbol: string) {
        return await this.searchService.findDefinition(symbol);
    }

    /**
     * Find symbol references
     */
    async findReferences(symbol: string) {
        return await this.searchService.findReferences(symbol);
    }

    /**
     * Get security policy
     */
    getSecurityPolicy(): SecurityPolicy {
        return this.securityPolicy;
    }

    /**
     * Update security policy
     */
    updateSecurityPolicy(policy: Partial<SecurityPolicy>): void {
        this.securityPolicy = {
            ...this.securityPolicy,
            ...policy
        };

        this.executor.updateSecurityPolicy(this.securityPolicy);
    }

    /**
     * Get workspace root
     */
    getWorkspaceRoot(): string {
        return this.fsService.getWorkspaceRoot();
    }

    /**
     * Set workspace root
     */
    async setWorkspaceRoot(path: string): Promise<void> {
        await this.fsService.setWorkspaceRoot(path);

        // Re-index new workspace
        await this.init();
    }

    /**
     * Get file system service (for platform integrations)
     */
    getFileSystemService(): FileSystemService {
        return this.fsService;
    }

    /**
     * Get search service (for platform integrations)
     */
    getSearchService(): CodeSearchService {
        return this.searchService;
    }

    /**
     * Get indexer (for platform integrations)
     */
    getIndexer(): CodebaseIndexer {
        return this.indexer;
    }

    /**
     * Get executor (for platform integrations)
     */
    getExecutor(): SandboxExecutor {
        return this.executor;
    }
}
