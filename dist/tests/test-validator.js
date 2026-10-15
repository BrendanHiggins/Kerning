/**
 * Unit Tests for Schema Validator & Project Factory
 */
import { validateAndNormalizeBookProject, createDefaultTheme, TRIM_PRESETS } from '../src/schema/validator.js';
export function runValidatorTests() {
    const results = [];
    function test(name, fn) {
        try {
            fn();
            results.push({ name, passed: true });
        }
        catch (err) {
            results.push({ name, passed: false, error: err.message });
        }
    }
    test('Validates minimal project and populates defaults', () => {
        const input = {
            metadata: {
                title: 'Test Novel',
                authors: ['Alice Smith'],
                language: 'en-US'
            },
            sections: [
                {
                    id: 'sec-1',
                    type: 'body',
                    subType: 'chapter',
                    title: 'Chapter 1',
                    htmlContent: '<p>Hello book world.</p>'
                }
            ]
        };
        const res = validateAndNormalizeBookProject(input);
        if (!res.valid)
            throw new Error('Expected project to be valid');
        if (res.project.metadata.title !== 'Test Novel')
            throw new Error('Title mismatch');
        if (!res.project.theme)
            throw new Error('Theme not populated');
        if (res.project.theme.trim.preset !== 'trade_5.5x8.5')
            throw new Error('Default trim size should be trade_5.5x8.5');
        if (res.project.sections.length !== 1)
            throw new Error('Section count mismatch');
        if (res.project.sections[0].number !== 1)
            throw new Error('Chapter number should be automatically assigned as 1');
    });
    test('Catches missing required title and author', () => {
        const input = {
            metadata: {
                title: '',
                authors: [],
                language: 'en'
            }
        };
        const res = validateAndNormalizeBookProject(input);
        const errors = res.issues.filter(i => i.severity === 'error');
        if (errors.length < 2)
            throw new Error('Expected at least 2 errors for missing title and author');
        if (res.valid)
            throw new Error('Project should be marked invalid');
    });
    test('Correctly configures trim presets', () => {
        const presets = Object.keys(TRIM_PRESETS);
        for (const preset of presets) {
            const theme = createDefaultTheme(preset);
            if (!theme.trim.width || !theme.trim.height) {
                throw new Error(`Trim preset ${preset} has invalid dimensions`);
            }
            if (theme.margins.inner !== '0.85in') {
                throw new Error(`Expected inner gutter margin to be 0.85in for preset ${preset}`);
            }
        }
    });
    return results;
}
//# sourceMappingURL=test-validator.js.map