/**
 * Diff/Patch generation service
 * Generates and applies diffs for precise code edits
 */

import * as diff from 'diff';
import { ValidationError } from '../types/file-types.js';
import type { FileEdit } from '../types/file-types.js';

/**
 * Diff generation and application service
 */
export class DiffGenerator {
    /**
     * Generate unified diff between two strings
     */
    generateDiff(original: string, modified: string, filename: string = 'file'): string {
        return diff.createPatch(filename, original, modified);
    }

    /**
     * Apply unified diff patch to original content
     */
    applyPatch(original: string, patch: string): string {
        const result = diff.applyPatch(original, patch);

        if (result === false) {
            throw new ValidationError('Failed to apply patch - patch may be invalid or content has changed');
        }

        return result;
    }

    /**
     * Replace exact string match (Claude Code Edit tool style)
     */
    replaceString(content: string, oldString: string, newString: string, replaceAll: boolean = false): string {
        // Validate old string exists
        if (!content.includes(oldString)) {
            throw new ValidationError(
                `Old string not found in content. Looking for: "${oldString.substring(0, 100)}${oldString.length > 100 ? '...' : ''}"`
            );
        }

        // Check for multiple occurrences
        const occurrences = this.countOccurrences(content, oldString);

        if (occurrences > 1 && !replaceAll) {
            throw new ValidationError(
                `Old string appears ${occurrences} times in content. Use replaceAll=true to replace all occurrences, or provide a larger unique string.`
            );
        }

        if (replaceAll) {
            return content.split(oldString).join(newString);
        }

        // Replace first occurrence
        const index = content.indexOf(oldString);
        return content.substring(0, index) + newString + content.substring(index + oldString.length);
    }

    /**
     * Apply multiple edits atomically
     * Edits are applied in order, with content updated after each edit
     */
    applyEdits(content: string, edits: FileEdit[]): string {
        let result = content;

        for (const edit of edits) {
            result = this.replaceString(result, edit.oldString, edit.newString, edit.replaceAll);
        }

        return result;
    }

    /**
     * Generate structural diff (line-by-line changes)
     */
    generateStructuralDiff(original: string, modified: string): diff.Change[] {
        return diff.diffLines(original, modified);
    }

    /**
     * Generate word-level diff
     */
    generateWordDiff(original: string, modified: string): diff.Change[] {
        return diff.diffWords(original, modified);
    }

    /**
     * Generate character-level diff
     */
    generateCharDiff(original: string, modified: string): diff.Change[] {
        return diff.diffChars(original, modified);
    }

    /**
     * Preview edit without applying
     */
    previewEdit(content: string, oldString: string, newString: string): {
        success: boolean;
        result?: string;
        error?: string;
        diff?: string;
    } {
        try {
            const result = this.replaceString(content, oldString, newString, false);
            const diffText = this.generateDiff(content, result);

            return {
                success: true,
                result,
                diff: diffText
            };
        } catch (error) {
            return {
                success: false,
                error: error instanceof Error ? error.message : String(error)
            };
        }
    }

    /**
     * Validate edit can be applied
     */
    validateEdit(content: string, oldString: string): {
        valid: boolean;
        occurrences: number;
        positions: number[];
        error?: string;
    } {
        const occurrences = this.countOccurrences(content, oldString);
        const positions = this.findOccurrences(content, oldString);

        if (occurrences === 0) {
            return {
                valid: false,
                occurrences: 0,
                positions: [],
                error: 'Old string not found in content'
            };
        }

        return {
            valid: true,
            occurrences,
            positions
        };
    }

    /**
     * Count occurrences of substring
     */
    private countOccurrences(content: string, substring: string): number {
        let count = 0;
        let position = 0;

        while ((position = content.indexOf(substring, position)) !== -1) {
            count++;
            position += substring.length;
        }

        return count;
    }

    /**
     * Find all occurrence positions
     */
    private findOccurrences(content: string, substring: string): number[] {
        const positions: number[] = [];
        let position = 0;

        while ((position = content.indexOf(substring, position)) !== -1) {
            positions.push(position);
            position += substring.length;
        }

        return positions;
    }

    /**
     * Get context around position
     */
    getContext(content: string, position: number, contextLines: number = 3): {
        before: string[];
        line: string;
        after: string[];
    } {
        const lines = content.split('\n');
        let currentPos = 0;
        let lineIndex = 0;

        // Find line containing position
        for (let i = 0; i < lines.length; i++) {
            const lineLength = lines[i].length + 1; // +1 for newline
            if (currentPos + lineLength > position) {
                lineIndex = i;
                break;
            }
            currentPos += lineLength;
        }

        const startLine = Math.max(0, lineIndex - contextLines);
        const endLine = Math.min(lines.length - 1, lineIndex + contextLines);

        return {
            before: lines.slice(startLine, lineIndex),
            line: lines[lineIndex],
            after: lines.slice(lineIndex + 1, endLine + 1)
        };
    }

    /**
     * Smart indent-preserving replace
     * Preserves indentation when replacing code
     */
    replaceWithIndent(content: string, oldString: string, newString: string): string {
        const lines = content.split('\n');
        const oldLines = oldString.split('\n');
        const newLines = newString.split('\n');

        // Find the line containing the start of oldString
        const firstOldLine = oldLines[0];
        let indentation = '';

        for (const line of lines) {
            if (line.includes(firstOldLine)) {
                // Extract indentation (leading whitespace)
                const match = line.match(/^(\s*)/);
                if (match) {
                    indentation = match[1];
                }
                break;
            }
        }

        // Apply indentation to new string
        if (indentation && newLines.length > 1) {
            const indentedNewString = newLines
                .map((line, index) => {
                    // Don't indent first line (it inherits from old string)
                    if (index === 0) return line;
                    // Preserve existing indentation, add base indentation
                    return indentation + line;
                })
                .join('\n');

            return this.replaceString(content, oldString, indentedNewString, false);
        }

        return this.replaceString(content, oldString, newString, false);
    }

    /**
     * Calculate similarity between two strings (0-1)
     */
    calculateSimilarity(str1: string, str2: string): number {
        const changes = diff.diffChars(str1, str2);

        let totalLength = 0;
        let unchangedLength = 0;

        for (const change of changes) {
            totalLength += change.value.length;
            if (!change.added && !change.removed) {
                unchangedLength += change.value.length;
            }
        }

        return totalLength > 0 ? unchangedLength / totalLength : 0;
    }
}
