# code.core

Platform-agnostic AI coding assistant business logic for LAMA applications.

## Overview

**code.core** provides code-specific AI assistant capabilities that extend **lama.core**'s AI/LLM infrastructure with:
- File system operations (read, write, edit, search)
- Codebase indexing and search
- Diff/patch generation
- Sandboxed command execution
- MCP tools for code operations

## Deployment

**code.core is a library**. For production use, deploy via **lama.code** standalone server:

```bash
# Install lama.code (uses code.core internally)
npm install -g @lama/code

# Start server
lama-code start --workspace ~/projects/myapp

# Connect from mobile/browser via P2P pairing
# See LAMA-CODE-ARCHITECTURE.md for details
```

**Why lama.code?**
- Keeps lama app focused on chat/AI
- Optional install (only for users who need coding)
- Security isolation (separate process)
- P2P remote access (mobile, browser, desktop)
- Follows proven pattern from connection.core

See `CODE-CORE-COMPLETE.md` and `LAMA-CODE-ARCHITECTURE.md` for full architecture details.

## Architecture

```
one.core/one.models (foundation)
    ↓
lama.core (AI/LLM + MCP + AI memory + context)
    ↓
code.core (code-specific AI assistant)  ← WE ARE HERE
    ↓
Platform (lama.electron/lama/lama.browser)
```

**Key Point**: code.core **uses** lama.core's features:
- `AIPromptBuilder` - Context-aware prompt construction
- `ContextEnrichmentService` - Semantic enhancement
- `TopicAnalysisHandler` - Subject extraction from conversations
- `LLMManager` - Multi-provider LLM execution
- MCP infrastructure - Tool registration and execution

## Installation

```bash
npm install
npm run build
```

## Build Commands

```bash
npm run build   # Compile TypeScript
npm run watch   # Watch mode for development
npm run clean   # Remove compiled files
npm test        # Run tests (when implemented)
```

## Project Structure

```
code.core/
├── types/                  # Type definitions
│   ├── file-types.ts          # FileSystemAdapter, FileEntry, etc.
│   ├── workspace-types.ts     # Workspace configuration
│   ├── search-types.ts        # CodeIndex, SymbolLocation, etc.
│   └── tool-types.ts          # MCP tool types, SecurityPolicy
├── utils/                  # Utility functions
│   ├── path-utils.ts          # Path operations & validation
│   ├── glob-matcher.ts        # Glob pattern matching
│   └── security-validator.ts  # Security policy enforcement
├── services/               # Core services
│   ├── FileSystemService.ts   # High-level file operations
│   ├── DiffGenerator.ts       # Diff/patch generation
│   ├── SandboxExecutor.ts     # Safe command execution (TODO)
│   └── CodebaseIndexer.ts     # Codebase indexing (TODO)
├── tools/                  # MCP tool definitions (TODO)
├── models/                 # Domain models (TODO)
├── handlers/               # Request handlers (TODO)
└── packages/               # Build-time symlinks to one.core/one.models
```

## Usage Example

```typescript
import { FileSystemService } from '@code/core/services/FileSystemService.js';
import { DiffGenerator } from '@code/core/services/DiffGenerator.js';

// Platform provides FileSystemAdapter implementation
const fsService = new FileSystemService(fsAdapter, workspaceRoot);

// Read file
const content = await fsService.readFile('src/index.ts');

// Edit file
await fsService.editFile('src/index.ts', {
  oldString: 'const foo = 1;',
  newString: 'const foo = 2;'
});

// Generate diff
const diffGen = new DiffGenerator();
const diff = diffGen.generateDiff(oldContent, newContent, 'index.ts');
```

## Integration with lama.core

code.core extends lama.core's AI capabilities with code-specific features:

```typescript
import { AIPromptBuilder } from '@lama/core/models/ai/AIPromptBuilder.js';
import { CodeAssistantHandler } from '@code/core/handlers/CodeAssistantHandler.js';

// CodeAssistantHandler uses lama.core's AI features
const codeAssistant = new CodeAssistantHandler(
  fsAdapter,
  llmManager,      // From lama.core
  promptBuilder,   // From lama.core
  contextService   // From lama.core
);

// Process code request with AI memory and context
const response = await codeAssistant.processCodeRequest({
  message: "Refactor the authentication logic",
  topicId: "conversation-123"
});
```

## AI Memory Benefits

By storing code metadata in ONE.core:
1. **Cross-device sync** - Code context syncs across all devices
2. **AI remembers** - Past code discussions inform future suggestions
3. **Subject-specific** - Recommends files based on conversation topics
4. **Contextual** - Suggests relevant code based on what you're discussing

## Security

code.core implements multiple security layers:

### Path Validation
- All paths validated against workspace root
- No directory traversal attacks
- No access to system directories

### Command Execution
- Whitelist-based command validation
- No shell execution (direct spawn)
- Timeout enforcement
- Resource limits

### File Operations
- Workspace-relative paths only
- File size limits
- Operation confirmations for destructive changes

## Dependencies

- **@lama/core** - AI/LLM infrastructure and context management
- **@refinio/one.core** - Storage and sync
- **@refinio/one.models** - Data models
- **micromatch** - Glob pattern matching
- **diff** - Diff/patch generation

## Development Status

### ✅ Completed
- Package structure and configuration
- Type definitions (file, workspace, search, tool)
- Utilities (path, glob, security)
- DiffGenerator service
- FileSystemService

### ⏳ In Progress
- SandboxExecutor service
- CodebaseIndexer service
- MCP tool definitions
- CodeAssistantHandler
- ONE.core recipes
- Tests

## Documentation

See [CLAUDE.md](./CLAUDE.md) for comprehensive architecture documentation, including:
- Build-time vs runtime dependency model
- Handler patterns
- Integration with lama.core
- Security considerations
- Type safety guidelines

## Related Projects

- **lama.core** - AI/LLM infrastructure that code.core extends
- **chat.core** - Chat/messaging business logic (similar pattern)
- **trust.core** - Trust and identity management (similar pattern)
- **connection.core** - P2P connection management

## License

MIT - See LICENSE file

## Authors

lama.one Team
