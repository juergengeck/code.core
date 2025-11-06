# CLAUDE.md

This file provides guidance to Claude Code when working with code.core.

# code.core

Platform-agnostic AI coding assistant business logic for LAMA applications.

## Deployment Model

**IMPORTANT**: code.core is a **library**, not a standalone application. It should be deployed via **lama.code** standalone server:

```
code.core (library)         → Used by → lama.code (standalone server)
                                     ↓
                            Desktop runs lama.code server
                                     ↓
                            Mobile/browser connects via P2P
```

**Why separate?**
- ✅ Keeps lama focused on chat/AI (no code bloat)
- ✅ Optional feature (install only if needed)
- ✅ Security isolation (file system access in separate process)
- ✅ Works everywhere (mobile, browser, desktop can all connect)

**lama.code** follows the exact same pattern as `connection.core/test/integration/chat-core-test-server.js`:
- Initializes ONE.core instance
- Initializes LeuteModel, ChannelManager, ConnectionsModel
- Initializes CodeAssistantHandler (from code.core)
- Exposes HTTP API + MCP via P2P
- Handles pairing for secure remote access

See `LAMA-CODE-ARCHITECTURE.md` for full details.

## Build Commands

```bash
# Compile TypeScript (compiles to same directory as source - generates .js, .d.ts, .js.map files)
npm run build

# Watch mode for development (auto-recompile on changes)
npm run watch

# Clean generated JS/map files (preserves packages/ and node_modules/)
npm run clean

# Run tests (mocha with 10s timeout)
npm test

# Watch tests during development
npm run test:watch
```

**Important Build Notes**:
- TypeScript output is co-located with source files (no separate `dist/` or `build/`)
- Generated files (.js, .d.ts, .js.map) are gitignored
- `packages/` contains symlinks to `../lama.core/packages/{one.core,one.models}` for build-time types only
- After building, consuming apps import compiled .js files directly

## Architecture Overview

### Dependency Chain

code.core **extends** lama.core with code-specific AI assistant capabilities:

```
one.core/one.models (foundation)
    ↓
lama.core (AI/LLM + MCP + AI memory + context)
    ↓
code.core (code-specific AI assistant)
    ↓
Platform (lama.electron/lama/lama.browser)
```

**Key Point**: code.core leverages lama.core's powerful features:
- **AIPromptBuilder** - Context-aware prompt construction
- **ContextEnrichmentService** - Semantic enhancement
- **Topic Analysis** - Keyword extraction and subject detection
- **AI Memory** - Conversation history and learning
- **Subject-specific recommendations** - Based on conversation context
- **MCP infrastructure** - Tool registration and execution

### Build-Time vs Runtime Dependency Model

**Critical**: code.core imports from lama.core at runtime.

```
BUILD TIME:
  tsconfig.json paths: "@refinio/*" → "./packages/*"
  TypeScript compiles using local type definitions
  Result: Compiled .js/.d.ts files with no imports

RUNTIME:
  Consuming app (lama.electron/lama.browser/lama) imports code.core
  Consuming app provides its own @refinio/* instances
  code.core handlers use injected dependencies
  Result: Single shared instance across entire app
```

**Package Structure**:
- `packages/` - Build-time type definitions only (symlinks to `../lama.core/packages/`)
  - `packages/one.core` → `../../lama.core/packages/one.core`
  - `packages/one.models` → `../../lama.core/packages/one.models`
- Compiled JS output is co-located with source files (no `dist/` or `build/`)
- tsconfig.json uses path mapping: `"@refinio/*": ["./packages/*"]`

### Directory Structure

```
code.core/
├── handlers/              # Plan implementations (business logic)
│   └── CodeAssistantHandler.ts  # Main coding assistant Plan orchestrator
├── services/              # Reusable service layer
│   ├── FileSystemService.ts     # File operations (read, write, edit)
│   ├── CodebaseIndexer.ts       # Codebase indexing and search
│   ├── DiffGenerator.ts         # Diff/patch generation
│   ├── SandboxExecutor.ts       # Safe command execution
│   └── CodeSearchService.ts     # Code search and symbol lookup
├── models/                # Domain models
│   ├── Workspace.ts            # Workspace/project model
│   ├── CodeFile.ts             # File metadata model
│   └── CodeIndex.ts            # Search index model
├── tools/                 # MCP tool definitions
│   ├── file-tools.ts           # File operation tools
│   ├── search-tools.ts         # Code search tools
│   ├── execution-tools.ts      # Command execution tools
│   └── tool-executor.ts        # Tool execution logic
├── types/                 # Type definitions
│   ├── workspace-types.ts      # Workspace interfaces
│   ├── file-types.ts           # File operation types
│   ├── search-types.ts         # Search/index types
│   └── tool-types.ts           # MCP tool types
├── utils/                 # Utility functions
│   ├── path-utils.ts           # Path normalization
│   ├── glob-matcher.ts         # Glob pattern matching
│   └── security-validator.ts   # Security checks
└── packages/              # Build-time only (git-ignored symlinks)
    ├── one.core/
    └── one.models/
```

### Plan Pattern (Dependency Injection)

**Terminology**: In ONE's architecture, "handlers" are implementations of **Plans**. From ONE's first principles:
> "Transactions in ONE are defined in ONE objects called **Plan**. Plan objects reference immutable functions and their parameters."

In code.core, Plans follow this pattern:
- **Variables/types** define the Plan's parameters (request/response objects)
- **Folders** organize related Plans (handlers/, services/, tools/)
- **Functions** implement the actual Plan execution (methods on Plan classes)

All Plans follow this dependency injection pattern:

```typescript
export class CodeAssistantHandler {
  constructor(
    private fileSystemAdapter: FileSystemAdapter,  // Platform's FS implementation
    private commandExecutor?: CommandExecutor,     // Platform's command runner
    private securityPolicy?: SecurityPolicy        // Platform's security rules
  ) {}

  async someMethod(request: SomeRequest): Promise<SomeResponse> {
    // Pure business logic using injected dependencies
    // Returns success/error response objects
  }
}
```

**Key Points**:
- Plans are platform-agnostic (work in Electron, React Native, Browser)
- All platform-specific operations injected via adapters
- Methods accept typed request objects (Plan parameters), return typed response objects
- No direct imports of platform-specific code
- Can be registered in PlanRegistry for universal access via MCP/QUIC/REST/IPC
- After execution, Plan + result are stored in **Story** objects for audit trail

## Core Concepts

### 1. File System Abstraction

**FileSystemAdapter Interface**:
```typescript
interface FileSystemAdapter {
  // Read operations
  readFile(path: string, encoding?: string): Promise<string | Buffer>;
  readDir(path: string): Promise<FileEntry[]>;
  stat(path: string): Promise<FileStats>;
  exists(path: string): Promise<boolean>;

  // Write operations
  writeFile(path: string, content: string | Buffer): Promise<void>;
  deleteFile(path: string): Promise<void>;
  rename(oldPath: string, newPath: string): Promise<void>;

  // Directory operations
  mkdir(path: string, recursive?: boolean): Promise<void>;

  // Workspace operations
  getWorkspaceRoot(): Promise<string | null>;
  setWorkspaceRoot(path: string): Promise<void>;
}
```

**Platform Implementations**:
- **Electron**: Node.js `fs` module
- **React Native**: `expo-file-system` or `react-native-fs`
- **Browser**: Virtual file system or IndexedDB-backed storage

### 2. Codebase Indexing

**Purpose**: Enable fast code search without external dependencies

**Index Structure**:
```typescript
interface CodeIndex {
  files: Map<string, FileMetadata>;        // path → metadata
  symbols: Map<string, SymbolLocation[]>;  // symbol name → locations
  imports: Map<string, ImportReference[]>; // module → import sites
  exports: Map<string, ExportLocation>;    // symbol → export location
  lastIndexed: number;                     // timestamp
}

interface FileMetadata {
  path: string;
  size: number;
  mtime: number;
  language: string;
  symbols: string[];      // Symbols defined in file
  imports: string[];      // Modules imported
  exports: string[];      // Symbols exported
}
```

**Indexing Strategy**:
1. Traverse workspace directory tree
2. Filter by language (`.ts`, `.tsx`, `.js`, `.jsx`, `.py`, etc.)
3. Parse file for symbols, imports, exports (regex-based, no AST)
4. Build reverse indexes for fast lookup
5. Store in ONE.core for persistence and sync

**Search Capabilities**:
- Find files by name/pattern
- Find symbol definitions
- Find symbol references
- Find imports of module
- Full-text search with context

### 3. Diff/Patch Generation

**Purpose**: Enable AI to make precise code edits

**Operations**:
```typescript
interface DiffGenerator {
  // Generate unified diff
  generateDiff(original: string, modified: string): string;

  // Apply unified diff patch
  applyPatch(original: string, patch: string): string;

  // Edit-style replacement (Claude Code style)
  replaceString(content: string, oldString: string, newString: string): string;

  // Apply multiple edits atomically
  applyEdits(content: string, edits: Edit[]): string;
}
```

**Edit Validation**:
- Verify old_string exists exactly once (or use replace_all)
- Preserve indentation and whitespace
- Validate syntax after edit (optional)
- Support undo/redo

### 4. Sandbox Execution

**Purpose**: Safe command execution with security controls

**Security Layers**:
```typescript
interface SecurityPolicy {
  // Command whitelist
  allowedCommands: string[];          // ['npm', 'git', 'node', 'python']

  // Path restrictions
  allowedPaths: string[];             // Only workspace directories

  // Resource limits
  maxExecutionTime: number;           // Timeout in ms
  maxMemory?: number;                 // Memory limit

  // Network restrictions
  allowNetwork: boolean;
  allowedHosts?: string[];
}
```

**Execution Flow**:
1. Validate command against whitelist
2. Validate paths are within workspace
3. Execute in isolated process
4. Apply timeout
5. Capture stdout/stderr
6. Return results safely

**Supported Commands** (default whitelist):
- `npm`, `yarn`, `pnpm` - Package management
- `git` - Version control
- `node`, `python`, `cargo`, `go` - Script execution
- `tsc`, `eslint`, `prettier` - Linting/formatting
- `mocha`, `jest`, `pytest` - Testing

### 5. MCP Tool System

**File Operation Tools**:
```typescript
const FILE_TOOLS = [
  {
    name: "read_file",
    description: "Read contents of a file",
    inputSchema: {
      type: "object",
      properties: {
        path: { type: "string", description: "File path relative to workspace" },
        encoding: { type: "string", enum: ["utf-8", "base64"], default: "utf-8" }
      },
      required: ["path"]
    }
  },
  {
    name: "write_file",
    description: "Write or create a file",
    inputSchema: {
      type: "object",
      properties: {
        path: { type: "string" },
        content: { type: "string" },
        createDirs: { type: "boolean", default: true }
      },
      required: ["path", "content"]
    }
  },
  {
    name: "edit_file",
    description: "Edit existing file by replacing string",
    inputSchema: {
      type: "object",
      properties: {
        path: { type: "string" },
        oldString: { type: "string" },
        newString: { type: "string" },
        replaceAll: { type: "boolean", default: false }
      },
      required: ["path", "oldString", "newString"]
    }
  },
  {
    name: "delete_file",
    description: "Delete a file",
    inputSchema: {
      type: "object",
      properties: {
        path: { type: "string" }
      },
      required: ["path"]
    }
  }
];
```

**Search Tools**:
```typescript
const SEARCH_TOOLS = [
  {
    name: "search_files",
    description: "Search codebase for text pattern",
    inputSchema: {
      type: "object",
      properties: {
        pattern: { type: "string", description: "Search pattern (regex)" },
        fileGlob: { type: "string", description: "File pattern (e.g., '**/*.ts')" },
        caseSensitive: { type: "boolean", default: false },
        maxResults: { type: "number", default: 100 }
      },
      required: ["pattern"]
    }
  },
  {
    name: "list_files",
    description: "List files matching glob pattern",
    inputSchema: {
      type: "object",
      properties: {
        glob: { type: "string", default: "**/*" },
        exclude: { type: "array", items: { type: "string" }, default: ["node_modules", ".git"] }
      }
    }
  },
  {
    name: "find_definition",
    description: "Find symbol definition location",
    inputSchema: {
      type: "object",
      properties: {
        symbol: { type: "string" },
        fileType: { type: "string", description: "File extension filter (e.g., 'ts')" }
      },
      required: ["symbol"]
    }
  },
  {
    name: "get_file_structure",
    description: "Get directory tree structure",
    inputSchema: {
      type: "object",
      properties: {
        path: { type: "string", default: "." },
        maxDepth: { type: "number", default: 3 },
        exclude: { type: "array", items: { type: "string" }, default: ["node_modules", ".git"] }
      }
    }
  }
];
```

**Execution Tools**:
```typescript
const EXECUTION_TOOLS = [
  {
    name: "run_command",
    description: "Execute shell command (sandboxed)",
    inputSchema: {
      type: "object",
      properties: {
        command: { type: "string" },
        args: { type: "array", items: { type: "string" }, default: [] },
        cwd: { type: "string", description: "Working directory" },
        timeout: { type: "number", default: 30000 }
      },
      required: ["command"]
    }
  },
  {
    name: "run_tests",
    description: "Execute test suite",
    inputSchema: {
      type: "object",
      properties: {
        testPath: { type: "string", description: "Path to test file or directory" },
        pattern: { type: "string", description: "Test name pattern" }
      }
    }
  }
];
```

## Scope Boundaries

### ✅ What IS in code.core

Code-specific business logic that:
- Operates on files and code
- Provides AI coding assistant capabilities
- Is platform-agnostic
- Integrates with lama.core's AI infrastructure

**Contents**:
- File system operations (via adapter)
- Codebase indexing and search
- Diff/patch generation
- Command execution (sandboxed)
- MCP tools for code operations
- Workspace management
- Code analysis (basic symbol extraction)

### ❌ What is NOT in code.core

- AI/LLM functionality → See lama.core
- Chat UI → See lama/src/components
- Platform infrastructure (Electron/Browser/RN specifics) → See lama.electron/lama.browser/lama
- ONE platform core models → See one.models
- Advanced code parsing (AST) → Keep it simple with regex
- LSP integration → Future enhancement

## Key Implementation Details

### Using ONE.core for Storage

**Critical**: code.core stores all metadata, indexes, and workspace info in ONE.core for AI memory:

```typescript
// Store codebase index in ONE.core
import { storeArrayBufferAsBlob } from '@refinio/one.core';

class CodebaseIndexer {
  async persistIndex(index: CodeIndex): Promise<SHA256IdHash<CodeIndexRecipe>> {
    // Store index as ONE.core object
    const indexData = JSON.stringify(index);
    const indexHash = await storeObject({
      $type$: 'CodeIndexRecipe',
      workspaceRoot: index.workspaceRoot,
      indexData,
      lastIndexed: index.lastIndexed
    });

    // Now index is:
    // 1. Persisted locally
    // 2. Synced across devices
    // 3. Available to AI for memory/context
    return indexHash;
  }
}
```

**Benefits**:
- Cross-device sync (code context follows you)
- AI can remember codebase discussions
- Subject-specific recommendations based on code topics
- Integration with lama.core's topic analysis

### FileSystemService

Provides high-level file operations with validation:

**Features**:
- Path validation (prevent directory traversal)
- Workspace-relative path resolution
- File encoding detection
- Large file handling
- Atomic writes (write to temp, then rename)
- Error handling with descriptive messages

**Usage Pattern**:
```typescript
const fileService = new FileSystemService(fsAdapter, workspaceRoot);

// Read file
const content = await fileService.readFile('src/index.ts');

// Write file (atomic)
await fileService.writeFile('src/new-file.ts', code);

// Edit file
await fileService.editFile('src/index.ts', {
  oldString: 'const foo = 1;',
  newString: 'const foo = 2;'
});

// List files
const files = await fileService.listFiles('**/*.ts', { exclude: ['**/*.test.ts'] });
```

### CodebaseIndexer

Fast codebase indexing without external dependencies:

**Indexing Strategy**:
- Incremental indexing (only changed files)
- Background indexing (non-blocking)
- Persisted in ONE.core (cross-device sync)
- Regex-based symbol extraction (no AST parsing)

**Symbol Extraction Patterns**:
```typescript
// TypeScript/JavaScript
const SYMBOL_PATTERNS = {
  class: /class\s+(\w+)/g,
  function: /function\s+(\w+)/g,
  const: /const\s+(\w+)\s*=/g,
  interface: /interface\s+(\w+)/g,
  type: /type\s+(\w+)\s*=/g,
  import: /import\s+.*from\s+['"](.+)['"]/g,
  export: /export\s+(?:default\s+)?(?:class|function|const|interface|type)\s+(\w+)/g
};
```

**Search Capabilities**:
```typescript
const indexer = new CodebaseIndexer(fsAdapter, workspaceRoot);

// Index workspace (incremental)
await indexer.indexWorkspace();

// Search code
const results = await indexer.searchCode('function handle', {
  fileGlob: '**/*.ts',
  maxResults: 50
});

// Find definitions
const locations = await indexer.findDefinition('handleMessage');

// Find references
const refs = await indexer.findReferences('MessageHandler');
```

### DiffGenerator

Generate and apply diffs for precise code edits:

**Features**:
- Unified diff format
- Edit-style replacements (Claude Code pattern)
- Multi-edit support (apply multiple edits atomically)
- Conflict detection
- Preview mode (dry-run)

**Usage**:
```typescript
const diffGen = new DiffGenerator();

// Generate diff
const diff = diffGen.generateDiff(originalCode, modifiedCode);

// Apply patch
const result = diffGen.applyPatch(originalCode, patchString);

// Replace string (Edit tool style)
const updated = diffGen.replaceString(code,
  'const foo = 1;',
  'const foo = 2;'
);

// Apply multiple edits
const final = diffGen.applyEdits(code, [
  { oldString: 'foo', newString: 'bar' },
  { oldString: 'baz', newString: 'qux' }
]);
```

### SandboxExecutor

Safe command execution with security controls:

**Features**:
- Command whitelist validation
- Path restriction enforcement
- Timeout enforcement
- Resource limits
- stdout/stderr capture
- Exit code handling
- Error sanitization (no sensitive paths in output)

**Usage**:
```typescript
const executor = new SandboxExecutor(securityPolicy);

// Execute command
const result = await executor.executeCommand('npm', ['test'], {
  cwd: workspaceRoot,
  timeout: 60000
});

if (result.exitCode === 0) {
  console.log('Tests passed:', result.stdout);
} else {
  console.error('Tests failed:', result.stderr);
}
```

## Dependencies

**Runtime Dependencies** (all platform-agnostic):
```json
{
  "dependencies": {
    "@lama/core": "file:../lama.core",           // AI/LLM infrastructure (imported at runtime)
    "@refinio/one.core": "file:../packages/one.core",     // Build-time types only
    "@refinio/one.models": "file:../packages/one.models", // Build-time types only
    "micromatch": "^4.0.8",    // Glob pattern matching
    "diff": "^7.0.0"            // Diff/patch generation
  },
  "devDependencies": {
    "@types/diff": "^6.0.0",
    "@types/micromatch": "^4.0.9",
    "@types/node": "^22.10.5",
    "typescript": "^5.7.2"
  }
}
```

**Critical Understanding**:
- `@lama/core` is imported and used at runtime (code.core extends lama.core)
- `@refinio/one.core` and `@refinio/one.models` are build-time type references only
- Consuming apps provide the actual one.core/one.models instances at runtime
- `micromatch` and `diff` are bundled dependencies used directly by code.core

## Type Safety

**Path Handling**: Always use platform-agnostic paths
- Use `/` as separator internally
- Convert to platform-specific in adapter
- Validate paths before file operations
- Use branded types for absolute vs relative paths

**SHA256Hash and SHA256IdHash**: Branded string types from one.core
- Runtime: Just strings
- Compile-time: Type-safe to prevent mixing hash types
- Never cast these - use helper functions from one.core

## Consuming code.core

Projects reference via `file:` dependency:

```json
// lama.core/package.json or lama.code/package.json
{
  "dependencies": {
    "@code/core": "file:../code.core",
    "@chat/core": "file:../chat.core",
    "@refinio/one.core": "file:./packages/one.core",
    "@refinio/one.models": "file:./packages/one.models"
  }
}
```

**Runtime behavior**:
1. lama.electron/lama/lama.browser (or lama.code server) loads its own one.core/one.models instances
2. Creates Plan instances (handlers) with platform adapters
3. code.core uses platform's instances (single shared instance)
4. Plans can be registered in PlanRegistry for remote access

## Integration with lama.core

code.core **imports and extends** lama.core's capabilities:

**CodeAssistantHandler Plan extends AI features**:
```typescript
// In code.core/handlers/CodeAssistantHandler.ts
import { AIPromptBuilder } from '@lama/core/models/ai/AIPromptBuilder.js';
import { ContextEnrichmentService } from '@lama/core/services/ContextEnrichmentService.js';
import type { LLMManager } from '@lama/core/services/llm-manager.js';

export class CodeAssistantHandler {
  constructor(
    private fsAdapter: FileSystemAdapter,
    private llmManager: LLMManager,              // From lama.core
    private promptBuilder: AIPromptBuilder,       // From lama.core
    private contextService: ContextEnrichmentService  // From lama.core
  ) {}

  async processCodeRequest(request: CodeRequest, topicId: string) {
    // Build context-aware prompt using lama.core's AIPromptBuilder
    const prompt = await this.promptBuilder.buildPrompt({
      userMessage: request.message,
      topicId,
      includeCodeContext: true,  // Add codebase context
      includeFileStructure: true
    });

    // Enrich with semantic context from lama.core
    const enrichedContext = await this.contextService.enrichContext(
      prompt,
      { codebase: await this.getCodebaseContext() }
    );

    // Execute with LLM
    return await this.llmManager.chat(enrichedContext);
  }

  private async getCodebaseContext(): Promise<CodebaseContext> {
    // Provide codebase-specific context for enrichment
    return {
      workspaceInfo: await this.getWorkspaceInfo(),
      recentFiles: await this.indexer.getRecentFiles(),
      projectStructure: await this.getProjectStructure()
    };
  }
}
```

**Leveraging AI Memory**:
```typescript
// code.core uses lama.core's topic analysis for code context
import { TopicAnalysisHandler } from '@lama/core/handlers/TopicAnalysisHandler.js';

// When user works on code:
// 1. lama.core's topic analysis extracts subjects (e.g., "authentication", "API endpoints")
// 2. code.core uses these subjects to provide relevant code context
// 3. AI remembers previous code discussions and suggests related files

async function provideRelevantFiles(topicId: string): Promise<string[]> {
  // Get subjects from lama.core's topic analysis
  const subjects = await topicAnalysisHandler.getTopicSubjects(topicId);

  // Find code files related to these subjects
  return await codeIndexer.findFilesBySubjects(subjects);
}
```

**MCP Tool Registration**:
```typescript
// In lama.core/services/mcp/tool-definitions.ts
import { CODE_TOOLS } from '@code/core/tools/file-tools.js';

// code.core provides its tools to lama.core's MCP system
export const ALL_TOOLS = [
  ...EXISTING_TOOLS,
  ...CODE_TOOLS  // Imported from code.core
];
```

## Version Synchronization

All projects must use synchronized versions:

```
Current versions (see package.json in each project):
- @refinio/one.core:   0.6.1-beta-3
- @refinio/one.models: 14.1.0-beta-5
```

**When updating**: Update code.core/packages/ together with lama.core/packages/ and all consuming projects' packages/.

## Engineering Principles

From ~/.claude/CLAUDE.md:
- **No fallbacks**: Fail fast and throw - fix problems, don't mitigate
- **No delays**: Operations should be immediate or properly async
- **Use what you have**: Don't create redundant abstractions
- **Fix, do not mitigate**: Understand before implementing
- **SHA256Hash and SHA256IdHash are branded types**: Strings with type safety
- **Use one.helpers**: Don't reimplement what one.core provides

## Security Considerations

### File System Access

**Path Validation**:
- Always normalize paths
- Reject `..` segments that escape workspace
- Reject absolute paths outside workspace
- Use allowlist approach (only workspace dirs)

**Example**:
```typescript
function validatePath(path: string, workspaceRoot: string): void {
  const normalized = normalizePath(path);
  const resolved = resolvePath(workspaceRoot, normalized);

  if (!resolved.startsWith(workspaceRoot)) {
    throw new SecurityError('Path outside workspace');
  }
}
```

### Command Execution

**Whitelist Approach**:
- Only allow known-safe commands
- Validate all arguments
- No shell execution (use spawn, not exec)
- Apply strict timeouts
- Sanitize error messages

**Example Security Policy**:
```typescript
const DEFAULT_SECURITY_POLICY: SecurityPolicy = {
  allowedCommands: ['npm', 'git', 'node', 'tsc', 'eslint'],
  allowedPaths: [workspaceRoot],
  maxExecutionTime: 60000,  // 60s
  allowNetwork: false,      // No network by default
};
```

### User Confirmation

For destructive operations:
- File deletion → Require confirmation
- Multiple file edits → Show preview, require confirmation
- Command execution → Show command, require confirmation
- Workspace changes → Require confirmation

## Testing Strategy

**Current Status**: Tests not yet implemented. The examples below show the intended testing approach.

### Unit Tests

Test each service in isolation:

```typescript
// tests/services/FileSystemService.test.ts
describe('FileSystemService', () => {
  let fsAdapter: MockFileSystemAdapter;
  let service: FileSystemService;

  beforeEach(() => {
    fsAdapter = new MockFileSystemAdapter();
    service = new FileSystemService(fsAdapter, '/workspace');
  });

  it('should read file content', async () => {
    fsAdapter.files.set('/workspace/file.ts', 'const foo = 1;');
    const content = await service.readFile('file.ts');
    expect(content).to.equal('const foo = 1;');
  });

  it('should reject paths outside workspace', async () => {
    await expect(
      service.readFile('../outside.ts')
    ).to.be.rejectedWith('Path outside workspace');
  });
});
```

### Integration Tests

Test end-to-end tool execution:

```typescript
// tests/integration/CodeAssistant.test.ts
describe('CodeAssistantHandler Integration', () => {
  let handler: CodeAssistantHandler;
  let tmpWorkspace: string;

  beforeEach(async () => {
    tmpWorkspace = await createTempWorkspace();
    handler = new CodeAssistantHandler(new NodeFSAdapter(), tmpWorkspace);
  });

  it('should read, edit, and save file', async () => {
    // Create file
    await handler.executeTool({
      name: 'write_file',
      arguments: { path: 'index.ts', content: 'const x = 1;' }
    });

    // Edit file
    await handler.executeTool({
      name: 'edit_file',
      arguments: {
        path: 'index.ts',
        oldString: 'const x = 1;',
        newString: 'const x = 2;'
      }
    });

    // Verify
    const result = await handler.executeTool({
      name: 'read_file',
      arguments: { path: 'index.ts' }
    });
    expect(result.content).to.equal('const x = 2;');
  });
});
```

## Related Documentation

- `../lama.core/CLAUDE.md` - AI assistant core architecture
- `../chat.core/CLAUDE.md` - Chat messaging architecture
- `../trust.core/CLAUDE.md` - Trust and identity management
- `../code.md` - VSCode API comparison and implementation plan

## Future Enhancements

### Planned Features
- **LSP Integration** - Language server protocol support
- **AST-based Analysis** - More accurate symbol extraction
- **Semantic Search** - Embedding-based code search
- **Code Completion** - Context-aware suggestions
- **Refactoring Tools** - Rename, extract, inline operations
- **Test Generation** - Auto-generate tests from code
- **Documentation Generation** - Auto-generate docs from code
- **Git Integration** - Commit, diff, blame operations

### Extensibility
- Custom tool definitions
- Pluggable analyzers
- Custom security policies
- Language-specific extensions
