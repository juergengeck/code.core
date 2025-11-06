/**
 * Glob pattern matching utilities
 * Uses micromatch for glob pattern matching
 */

import micromatch from 'micromatch';
import { normalizePath } from './path-utils.js';

/**
 * Match a path against a glob pattern
 */
export function matchGlob(path: string, pattern: string): boolean {
    const normalizedPath = normalizePath(path);
    const normalizedPattern = normalizePath(pattern);

    return micromatch.isMatch(normalizedPath, normalizedPattern);
}

/**
 * Match a path against multiple glob patterns
 */
export function matchGlobs(path: string, patterns: string[]): boolean {
    if (patterns.length === 0) {
        return true;
    }

    const normalizedPath = normalizePath(path);
    const normalizedPatterns = patterns.map(p => normalizePath(p));

    return micromatch.isMatch(normalizedPath, normalizedPatterns);
}

/**
 * Filter paths by glob patterns
 */
export function filterByGlob(paths: string[], pattern: string): string[] {
    const normalizedPaths = paths.map(p => normalizePath(p));
    const normalizedPattern = normalizePath(pattern);

    return micromatch(normalizedPaths, normalizedPattern);
}

/**
 * Filter paths by multiple glob patterns
 */
export function filterByGlobs(paths: string[], patterns: string[]): string[] {
    if (patterns.length === 0) {
        return paths;
    }

    const normalizedPaths = paths.map(p => normalizePath(p));
    const normalizedPatterns = patterns.map(p => normalizePath(p));

    return micromatch(normalizedPaths, normalizedPatterns);
}

/**
 * Check if path should be excluded based on patterns
 */
export function shouldExclude(path: string, excludePatterns: string[]): boolean {
    if (excludePatterns.length === 0) {
        return false;
    }

    return matchGlobs(path, excludePatterns);
}

/**
 * Check if path should be included based on patterns
 */
export function shouldInclude(path: string, includePatterns: string[]): boolean {
    if (includePatterns.length === 0) {
        return true;
    }

    return matchGlobs(path, includePatterns);
}

/**
 * Default exclude patterns for code projects
 */
export const DEFAULT_EXCLUDE_PATTERNS = [
    '**/node_modules/**',
    '**/.git/**',
    '**/.DS_Store',
    '**/dist/**',
    '**/build/**',
    '**/out/**',
    '**/*.min.js',
    '**/*.min.css',
    '**/coverage/**',
    '**/.next/**',
    '**/.nuxt/**',
    '**/.cache/**',
    '**/tmp/**',
    '**/temp/**',
    '**/.vscode/**',
    '**/.idea/**',
    '**/*.log',
    '**/package-lock.json',
    '**/yarn.lock',
    '**/pnpm-lock.yaml',
];

/**
 * Get language-specific file patterns
 */
export function getLanguagePatterns(language: string): string[] {
    const patterns: Record<string, string[]> = {
        typescript: ['**/*.ts', '**/*.tsx'],
        javascript: ['**/*.js', '**/*.jsx', '**/*.mjs', '**/*.cjs'],
        python: ['**/*.py'],
        rust: ['**/*.rs'],
        go: ['**/*.go'],
        java: ['**/*.java'],
        cpp: ['**/*.cpp', '**/*.cc', '**/*.cxx', '**/*.h', '**/*.hpp'],
        csharp: ['**/*.cs'],
        ruby: ['**/*.rb'],
        php: ['**/*.php'],
        swift: ['**/*.swift'],
        kotlin: ['**/*.kt'],
        scala: ['**/*.scala'],
        markdown: ['**/*.md'],
        json: ['**/*.json'],
        yaml: ['**/*.yaml', '**/*.yml'],
    };

    return patterns[language.toLowerCase()] || [];
}

/**
 * Detect language from file extension
 */
export function detectLanguage(filename: string): string | null {
    const ext = filename.substring(filename.lastIndexOf('.')).toLowerCase();

    const extensionMap: Record<string, string> = {
        '.ts': 'typescript',
        '.tsx': 'typescript',
        '.js': 'javascript',
        '.jsx': 'javascript',
        '.mjs': 'javascript',
        '.cjs': 'javascript',
        '.py': 'python',
        '.rs': 'rust',
        '.go': 'go',
        '.java': 'java',
        '.cpp': 'cpp',
        '.cc': 'cpp',
        '.cxx': 'cpp',
        '.h': 'cpp',
        '.hpp': 'cpp',
        '.cs': 'csharp',
        '.rb': 'ruby',
        '.php': 'php',
        '.swift': 'swift',
        '.kt': 'kotlin',
        '.scala': 'scala',
        '.md': 'markdown',
        '.json': 'json',
        '.yaml': 'yaml',
        '.yml': 'yaml',
    };

    return extensionMap[ext] || null;
}
