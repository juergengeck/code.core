/**
 * Path utilities for code.core
 * Platform-agnostic path operations
 */

import { SecurityError, ValidationError } from '../types/file-types.js';

/**
 * Normalize path to use forward slashes
 */
export function normalizePath(path: string): string {
    // Replace backslashes with forward slashes
    let normalized = path.replace(/\\/g, '/');

    // Remove duplicate slashes
    normalized = normalized.replace(/\/+/g, '/');

    // Remove trailing slash (except for root)
    if (normalized.length > 1 && normalized.endsWith('/')) {
        normalized = normalized.slice(0, -1);
    }

    return normalized;
}

/**
 * Join path segments
 */
export function joinPath(...segments: string[]): string {
    const joined = segments
        .filter(segment => segment && segment.length > 0)
        .join('/');

    return normalizePath(joined);
}

/**
 * Get directory name from path
 */
export function dirname(path: string): string {
    const normalized = normalizePath(path);
    const lastSlash = normalized.lastIndexOf('/');

    if (lastSlash === -1) {
        return '.';
    }

    if (lastSlash === 0) {
        return '/';
    }

    return normalized.substring(0, lastSlash);
}

/**
 * Get base name from path
 */
export function basename(path: string, ext?: string): string {
    const normalized = normalizePath(path);
    const lastSlash = normalized.lastIndexOf('/');
    let base = lastSlash === -1 ? normalized : normalized.substring(lastSlash + 1);

    if (ext && base.endsWith(ext)) {
        base = base.substring(0, base.length - ext.length);
    }

    return base;
}

/**
 * Get file extension
 */
export function extname(path: string): string {
    const base = basename(path);
    const lastDot = base.lastIndexOf('.');

    if (lastDot === -1 || lastDot === 0) {
        return '';
    }

    return base.substring(lastDot);
}

/**
 * Check if path is absolute
 */
export function isAbsolute(path: string): boolean {
    const normalized = normalizePath(path);

    // Unix-style absolute path
    if (normalized.startsWith('/')) {
        return true;
    }

    // Windows-style absolute path (C:/, D:/, etc.)
    if (/^[A-Za-z]:\//.test(normalized)) {
        return true;
    }

    return false;
}

/**
 * Resolve path relative to base
 */
export function resolvePath(base: string, relative: string): string {
    const normalizedBase = normalizePath(base);
    const normalizedRelative = normalizePath(relative);

    // If relative is absolute, return it
    if (isAbsolute(normalizedRelative)) {
        return normalizedRelative;
    }

    // Join and normalize
    const segments = [...normalizedBase.split('/'), ...normalizedRelative.split('/')];
    const resolved: string[] = [];

    for (const segment of segments) {
        if (segment === '' || segment === '.') {
            continue;
        }

        if (segment === '..') {
            if (resolved.length > 0 && resolved[resolved.length - 1] !== '..') {
                resolved.pop();
            } else {
                resolved.push('..');
            }
        } else {
            resolved.push(segment);
        }
    }

    let result = resolved.join('/');

    // Preserve leading slash for absolute paths
    if (normalizedBase.startsWith('/') && !result.startsWith('/')) {
        result = '/' + result;
    }

    return result || '.';
}

/**
 * Get relative path from base to target
 */
export function relativePath(from: string, to: string): string {
    const normalizedFrom = normalizePath(from);
    const normalizedTo = normalizePath(to);

    const fromSegments = normalizedFrom.split('/').filter(s => s && s !== '.');
    const toSegments = normalizedTo.split('/').filter(s => s && s !== '.');

    // Find common prefix length
    let commonLength = 0;
    while (
        commonLength < fromSegments.length &&
        commonLength < toSegments.length &&
        fromSegments[commonLength] === toSegments[commonLength]
    ) {
        commonLength++;
    }

    // Build relative path
    const upSegments = new Array(fromSegments.length - commonLength).fill('..');
    const downSegments = toSegments.slice(commonLength);

    const allSegments = [...upSegments, ...downSegments];

    return allSegments.length > 0 ? allSegments.join('/') : '.';
}

/**
 * Validate path is within workspace
 */
export function validatePathWithinWorkspace(
    path: string,
    workspaceRoot: string
): string {
    const normalized = normalizePath(path);
    const normalizedWorkspace = normalizePath(workspaceRoot);

    // Resolve relative path
    const resolved = isAbsolute(normalized)
        ? normalized
        : resolvePath(normalizedWorkspace, normalized);

    // Check if resolved path is within workspace
    if (!resolved.startsWith(normalizedWorkspace)) {
        throw new SecurityError(
            `Path outside workspace: ${path}`,
            path
        );
    }

    // Check for directory traversal attempts
    if (normalized.includes('..')) {
        const segments = normalized.split('/');
        let depth = 0;

        for (const segment of segments) {
            if (segment === '..') {
                depth--;
                if (depth < 0) {
                    throw new SecurityError(
                        `Directory traversal attempt: ${path}`,
                        path
                    );
                }
            } else if (segment && segment !== '.') {
                depth++;
            }
        }
    }

    return resolved;
}

/**
 * Check if path matches any of the patterns
 */
export function matchesAnyPattern(path: string, patterns: string[]): boolean {
    const normalized = normalizePath(path);

    for (const pattern of patterns) {
        const normalizedPattern = normalizePath(pattern);

        // Exact match
        if (normalized === normalizedPattern) {
            return true;
        }

        // Prefix match for directories
        if (normalizedPattern.endsWith('/')) {
            if (normalized.startsWith(normalizedPattern)) {
                return true;
            }
        } else {
            // Check if path contains pattern as segment
            const segments = normalized.split('/');
            if (segments.includes(normalizedPattern)) {
                return true;
            }
        }
    }

    return false;
}

/**
 * Validate path string
 */
export function validatePath(path: string): void {
    if (!path || path.length === 0) {
        throw new ValidationError('Path cannot be empty');
    }

    // Check for null bytes
    if (path.includes('\0')) {
        throw new ValidationError('Path contains null byte');
    }

    // Check for invalid characters (platform-specific)
    const invalidChars = /[<>"|?*]/;
    if (invalidChars.test(path)) {
        throw new ValidationError(`Path contains invalid characters: ${path}`);
    }
}

/**
 * Ensure path ends with separator
 */
export function ensureTrailingSlash(path: string): string {
    const normalized = normalizePath(path);
    return normalized.endsWith('/') ? normalized : normalized + '/';
}

/**
 * Remove leading slash
 */
export function removeLeadingSlash(path: string): string {
    const normalized = normalizePath(path);
    return normalized.startsWith('/') ? normalized.substring(1) : normalized;
}
