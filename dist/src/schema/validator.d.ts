/**
 * FolioForge - Schema Validator & Default Factory
 *
 * Validates, repairs, and provides robust defaults for BookProject instances.
 */
import { BookProject, BookTheme, BookMetadata, TrimPreset } from '../types/book.js';
export declare const TRIM_PRESETS: Record<TrimPreset, {
    width: string;
    height: string;
    name: string;
}>;
export declare function createDefaultTheme(preset?: TrimPreset): BookTheme;
export declare function createDefaultMetadata(title?: string, author?: string): BookMetadata;
export interface ValidationIssue {
    field: string;
    message: string;
    severity: 'error' | 'warning';
}
export interface ValidationResult {
    valid: boolean;
    issues: ValidationIssue[];
    project: BookProject;
}
export declare function validateAndNormalizeBookProject(input: Partial<BookProject>): ValidationResult;
//# sourceMappingURL=validator.d.ts.map